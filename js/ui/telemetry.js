import {
    MAX_THERMAL_POWER_MW,
    MAX_COOLANT_FLOW_M3H,
    OVERPOWER_FACTOR,
    ROD_GROUP_COUNT,
    MCP_DISPLAY_COUNT,
    CAVITATION_ACTIVE_THRESHOLD,
    ALARM_FUEL_OVERHEAT_C,
    ALARM_CRITICAL_REACTIVITY_BETA,
    ALARM_BOILING_VOID_FRACTION,
    ALARM_FEEDWATER_LEVEL_PERCENT,
    CHANNEL_RUPTURE_PRESSURE_MPA
} from '../config.js';
import { clamp, finiteOr } from '../physics/math_utils.js';

const TEXT_AZ5_LOCKED_HINT = 'Sterowanie prętami zablokowane — trwa wsuwanie wszystkich grup.';
const TEXT_AZ5_FLAP_CLOSED_HINT = 'Otwórz klapkę zabezpieczającą (kliknij lub naciśnij A), aby odblokować AZ-5.';
const TEXT_AZ5_FLAP_OPEN_HINT = 'Klapka otwarta — naciśnij AZ-5 (przycisk lub spacja), aby uruchomić wsuwanie!';

/**
 * Warstwa telemetrii pulpitu BŚU-4: odczyty mocy, reaktywności, zatrucia Xe-135,
 * parametrów obiegu chłodzenia, stanu grup prętów, pomp MCP, zaworu wody zasilającej
 * oraz stanów awaryjnych. Moduł wykonuje wyłącznie aktualizację DOM na podstawie
 * stanu fizycznego i stanu wyboru operatora (uiState) – nie zmienia fizyki.
 */
export class Telemetry {
    /** @param {Document|null} doc Dokument strony (domyślnie globalny `document`) */
    constructor(doc = typeof document !== 'undefined' ? document : null) {
        this.doc = doc;
        this.elements = new Map();

        const ids = [
            'sim-time', 'scenario-label', 'reactor-state',
            'val-power', 'bar-power',
            'val-reactivity', 'bar-reactivity',
            'val-xenon', 'bar-xenon',
            'val-void', 'bar-void',
            'val-fuel-temp', 'bar-fuel-temp',
            'val-coolant-temp', 'bar-coolant-temp',
            'val-flow', 'bar-flow',
            'val-pressure', 'bar-pressure',
            'val-withdrawal', 'bar-withdrawal',
            'lamp-critical', 'lamp-boiling', 'lamp-overheat', 'lamp-az5',
            'lamp-cavitation', 'lamp-rupture', 'lamp-explosion', 'lamp-feedwater',
            'lbl-rods', 'lbl-pumps',
            'input-rods', 'input-pumps',
            'input-group-rods', 'lbl-group-id', 'lbl-group-rods', 'lbl-group-actual',
            'input-pump-selected', 'lbl-pump-id', 'lbl-pump-power', 'lbl-pump-status', 'lbl-npsh',
            'btn-pump-toggle', 'btn-pump-reset',
            'input-feedwater', 'lbl-feedwater', 'lbl-sep-level',
            'btn-az5', 'az5-hint', 'az5-guard', 'btn-az5-flap', 'btn-audio'
        ];

        for (let i = 0; i < ROD_GROUP_COUNT; i++) {
            ids.push(`rod-bar-${i}`, `rod-val-${i}`, `rod-group-btn-${i}`);
        }
        for (let i = 0; i < MCP_DISPLAY_COUNT; i++) {
            ids.push(`mcp-bar-${i}`, `mcp-btn-${i}`);
        }

        for (const id of ids) {
            this.elements.set(id, this.getElement(id));
        }
    }

    /** Bezpieczny pobór elementu (obsługuje również testy ze stubem DOM). */
    getElement(id) {
        return this.doc && typeof this.doc.getElementById === 'function'
            ? this.doc.getElementById(id)
            : null;
    }

    /** Zapisuje tekst, jeśli element istnieje i treść się zmieniła. */
    setText(id, text) {
        const element = this.elements.get(id);
        if (element && element.textContent !== text) {
            element.textContent = text;
        }
    }

    /** Ustawia szerokość paska wskaźnika w procentach i poziom alarmu. */
    setBar(id, percent, level = 'normal') {
        const element = this.elements.get(id);
        if (!element) {
            return;
        }
        const width = `${clamp(percent, 0, 100).toFixed(1)}%`;
        if (element.style.width !== width) {
            element.style.width = width;
        }
        element.classList.remove('bar-normal', 'bar-warn', 'bar-danger');
        element.classList.add(`bar-${level}`);
    }

    /** Włącza lub wyłącza lampę sygnalizacyjną z poziomem (`warn` lub `danger`). */
    setLamp(id, active, level = 'warn') {
        const element = this.elements.get(id);
        if (!element) {
            return;
        }
        element.classList.remove('lamp-normal', 'lamp-warn', 'lamp-danger', 'is-active');
        if (active) {
            element.classList.add('is-active', `lamp-${level}`);
        } else {
            element.classList.add('lamp-normal');
        }
    }

    /** Przełącza klasę stanu (bez duplikatów) na elemencie. */
    setClass(id, className, active) {
        const element = this.elements.get(id);
        if (!element) {
            return;
        }
        element.classList.remove(className);
        if (active) {
            element.classList.add(className);
        }
    }

    /**
     * Ustawia wartość suwaka, chyba że operator właśnie go przeciąga lub ma go na fokusie
     * (ochrona przed „walką” suwaka z ręką użytkownika). Parametr `force` wymusza zapis
     * (np. synchronizacja z rzeczywistym wsunięciem prętów podczas AZ-5).
     */
    setSliderValue(id, value, activeControlIds = null, force = false) {
        const element = this.elements.get(id);
        if (!element || (!force && element.disabled)) {
            return;
        }
        if (!force) {
            const isHeld = Boolean(activeControlIds && typeof activeControlIds.has === 'function' && activeControlIds.has(id));
            const isFocused = Boolean(this.doc && this.doc.activeElement === element);
            if (isHeld || isFocused) {
                return;
            }
        }
        const next = String(Math.round(clamp(value, 0, 100)));
        if (element.value !== next) {
            element.value = next;
        }
    }

    /**
     * Odświeża wszystkie wskaźniki, lampy i stany kontrolek pulpitu.
     * @param {import('../physics/reactor_core.js').ReactorCore} reactorCore
     * @param {import('../physics/cooling_loop.js').CoolingLoop} coolingLoop
     * @param {import('../physics/control_rods.js').ControlRods} controlRods
     * @param {number} elapsedSimSeconds Czas symulacji (s)
     * @param {import('../physics/emergency_system.js').EmergencySystem|null} emergencySystem Logika stanów awaryjnych
     * @param {object} uiState Stan wyboru operatora: { selectedRodGroup, selectedPumpIndex, az5FlapOpen, audioEnabled, activeControlIds }
     */
    update(reactorCore, coolingLoop, controlRods, elapsedSimSeconds, emergencySystem = null, uiState = {}) {
        if (!reactorCore || !coolingLoop || !controlRods) {
            return;
        }

        const activeControlIds = uiState.activeControlIds || null;
        const selectedRodGroup = clamp(finiteOr(uiState.selectedRodGroup, 0), 0, ROD_GROUP_COUNT - 1);
        const selectedPumpIndex = clamp(finiteOr(uiState.selectedPumpIndex, 0), 0, MCP_DISPLAY_COUNT - 1);
        const steamExploded = Boolean(emergencySystem?.steamExploded);
        const steamExplosionProgress = clamp(finiteOr(emergencySystem?.steamExplosionProgress, 0), 0, 1);
        const rupturedCount = clamp(finiteOr(emergencySystem?.rupturedChannelCount, 0), 0, 8);
        const maxChannelDamageRatio = Math.max(0, finiteOr(emergencySystem?.maxChannelDamageRatio, 0));
        const cavitatingPumpCount = clamp(finiteOr(emergencySystem?.cavitatingPumpCount, 0), 0, MCP_DISPLAY_COUNT);
        const trippedPumpCount = clamp(finiteOr(emergencySystem?.trippedPumpCount, 0), 0, MCP_DISPLAY_COUNT);
        const npshMarginC = finiteOr(emergencySystem?.npshMarginC, 18);

        const powerMW = clamp(finiteOr(reactorCore.thermalPowerMW, 0), 0, MAX_THERMAL_POWER_MW * OVERPOWER_FACTOR);
        const reactivityBeta = finiteOr(reactorCore.netReactivityBeta, 0);
        const xenon = clamp(finiteOr(reactorCore.xenonConcentration, 0), 0, 10);
        const fuelTempC = clamp(finiteOr(reactorCore.fuelTemperatureC, 0), 0, 2800);
        const voidFraction = clamp(finiteOr(coolingLoop.voidFraction, 0), 0, 1);
        const coolantTempC = clamp(finiteOr(coolingLoop.coolantTemperatureC, 0), 0, 900);
        const flowM3h = clamp(finiteOr(coolingLoop.coolantFlowM3h, 0), 0, MAX_COOLANT_FLOW_M3H);
        const pressureMPa = finiteOr(coolingLoop.steamPressureMPa, 0);
        const withdrawalPercent = clamp(finiteOr(controlRods.getAverageWithdrawalPercent(), 0), 0, 100);
        const pumpPowerPercent = clamp(finiteOr(coolingLoop.pumpPowerPercent, 0), 0, 100);
        const az5Triggered = Boolean(controlRods.az5Triggered);
        const az5FlapOpen = Boolean(uiState.az5FlapOpen) && !az5Triggered;

        const levelPercent = clamp(finiteOr(coolingLoop.separatorLevelPercent, 50), 0, 100);
        const feedwaterValvePercent = clamp(finiteOr(coolingLoop.feedwaterValvePercent, 50), 0, 100);
        const targetFeedwaterValvePercent = clamp(finiteOr(coolingLoop.targetFeedwaterValvePercent, feedwaterValvePercent), 0, 100);

        const powerLevel = powerMW > MAX_THERMAL_POWER_MW * 1.2 ? 'danger'
            : powerMW > MAX_THERMAL_POWER_MW ? 'warn' : 'normal';

        this.setText('val-power', String(Math.round(powerMW)));
        this.setBar('bar-power', (powerMW / (MAX_THERMAL_POWER_MW * OVERPOWER_FACTOR)) * 100, powerLevel);

        this.setText('val-reactivity', `${reactivityBeta >= 0 ? '+' : ''}${reactivityBeta.toFixed(2)}`);
        this.setBar(
            'bar-reactivity',
            ((reactivityBeta + 4) / 8) * 100,
            reactivityBeta >= 0.5 ? 'danger' : reactivityBeta > 0.05 ? 'warn' : 'normal'
        );

        this.setText('val-xenon', (xenon * 100).toFixed(1));
        this.setBar('bar-xenon', xenon * 100, xenon > 1 ? 'warn' : 'normal');

        this.setText('val-void', (voidFraction * 100).toFixed(1));
        this.setBar('bar-void', voidFraction * 100, voidFraction > 0.1 ? 'danger' : voidFraction > ALARM_BOILING_VOID_FRACTION ? 'warn' : 'normal');

        this.setText('val-fuel-temp', String(Math.round(fuelTempC)));
        this.setBar('bar-fuel-temp', (fuelTempC / 2200) * 100, fuelTempC > ALARM_FUEL_OVERHEAT_C ? 'danger' : fuelTempC > 1000 ? 'warn' : 'normal');

        this.setText('val-coolant-temp', String(Math.round(coolantTempC)));
        this.setBar('bar-coolant-temp', (coolantTempC / 900) * 100, coolantTempC > 560 ? 'warn' : 'normal');

        this.setText('val-flow', String(Math.round(flowM3h)));
        this.setBar('bar-flow', (flowM3h / MAX_COOLANT_FLOW_M3H) * 100, flowM3h < 5000 ? 'warn' : flowM3h < 20000 ? 'warn' : 'normal');

        this.setText('val-pressure', pressureMPa.toFixed(2));
        this.setBar(
            'bar-pressure',
            (pressureMPa / 12) * 100,
            pressureMPa > CHANNEL_RUPTURE_PRESSURE_MPA ? 'danger' : pressureMPa > 8 ? 'warn' : 'normal'
        );

        this.setText('val-withdrawal', String(Math.round(withdrawalPercent)));
        this.setBar('bar-withdrawal', withdrawalPercent, 'normal');

        // Odczyty i suwaki zbiorcze: lbl-rods oraz lbl-pumps zawsze pokazują wartość faktyczną.
        // Po AZ-5 suwak input-rods jest zsynchronizowany z faktycznym wysunięciem prętów aż do 0%.
        this.setText('lbl-rods', String(Math.round(withdrawalPercent)));
        this.setText('lbl-pumps', String(Math.round(pumpPowerPercent)));

        const inputRods = this.elements.get('input-rods');
        if (inputRods) {
            inputRods.disabled = az5Triggered;
        }
        this.setSliderValue(
            'input-rods',
            az5Triggered ? withdrawalPercent : finiteOr(controlRods.targetWithdrawalPercent, withdrawalPercent),
            activeControlIds,
            az5Triggered
        );
        this.setSliderValue(
            'input-pumps',
            finiteOr(coolingLoop.targetPumpPowerPercent, pumpPowerPercent),
            activeControlIds
        );

        const inputPumps = this.elements.get('input-pumps');
        if (inputPumps) {
            // Po zadziałaniu wyłączników części pomp suwak zbiorczy nadal działa dla sprawnych pomp.
            inputPumps.disabled = false;
        }

        // === Lampy alarmowe ===
        this.setLamp('lamp-critical', reactivityBeta >= ALARM_CRITICAL_REACTIVITY_BETA, 'danger');
        this.setLamp('lamp-boiling', voidFraction > ALARM_BOILING_VOID_FRACTION, 'warn');
        this.setLamp('lamp-overheat', fuelTempC > ALARM_FUEL_OVERHEAT_C, 'danger');
        this.setLamp('lamp-az5', az5Triggered, 'danger');
        this.setLamp(
            'lamp-cavitation',
            cavitatingPumpCount > 0 || trippedPumpCount > 0,
            trippedPumpCount >= 3 ? 'danger' : 'warn'
        );
        this.setLamp(
            'lamp-rupture',
            rupturedCount > 0 || maxChannelDamageRatio >= 0.5,
            rupturedCount > 0 ? 'danger' : 'warn'
        );
        this.setLamp('lamp-explosion', steamExploded || steamExplosionProgress > 0.05, 'danger');
        this.setLamp('lamp-feedwater', levelPercent < ALARM_FEEDWATER_LEVEL_PERCENT, 'danger');

        // === Główna lampa stanu reaktora (priorytet od zdarzeń najcięższych) ===
        let stateText = 'STAN: NOMINALNY';
        let stateClass = 'lamp-normal';
        if (steamExploded) {
            stateText = 'KATASTROFA: EKSPLOZJA PAROWA';
            stateClass = 'lamp-danger';
        } else if (steamExplosionProgress > 0.05) {
            stateText = 'STAN: ZAGROŻENIE EKSPLOZJĄ PAROWĄ';
            stateClass = 'lamp-danger';
        } else if (rupturedCount > 0) {
            stateText = 'STAN: ROZERWANIE KANAŁÓW';
            stateClass = 'lamp-danger';
        } else if (fuelTempC > ALARM_FUEL_OVERHEAT_C) {
            stateText = 'STAN: PRZEGRZANIE PALIWA';
            stateClass = 'lamp-danger';
        } else if (az5Triggered) {
            stateText = 'STAN: AZ-5 AKTYWNE';
            stateClass = 'lamp-danger';
        } else if (cavitatingPumpCount > 0 || trippedPumpCount > 0) {
            stateText = 'STAN: AWARIA POMP MCP';
            stateClass = 'lamp-warn';
        } else if (levelPercent < ALARM_FEEDWATER_LEVEL_PERCENT) {
            stateText = 'STAN: NISKI POZIOM WODY';
            stateClass = 'lamp-warn';
        } else if (powerMW > MAX_THERMAL_POWER_MW || reactivityBeta >= ALARM_CRITICAL_REACTIVITY_BETA) {
            stateText = 'STAN: WZROST MOCY';
            stateClass = 'lamp-warn';
        }
        const stateElement = this.elements.get('reactor-state');
        if (stateElement) {
            if (stateElement.textContent !== stateText) {
                stateElement.textContent = stateText;
            }
            stateElement.classList.remove('lamp-normal', 'lamp-warn', 'lamp-danger');
            stateElement.classList.add(stateClass);
        }

        const minutes = Math.floor(finiteOr(elapsedSimSeconds, 0) / 60);
        const seconds = Math.floor(finiteOr(elapsedSimSeconds, 0) % 60);
        this.setText('sim-time', `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`);
        const modeName = uiState.gameMode === 'chernobyl' ? 'Scenariusz 26.04.1986' : 'Tryb: Swobodny';
        const dispatchMessage = uiState.gameMode === 'chernobyl'
            ? ` | ${uiState.dispatchMessage || 'DYSP: Przygotowanie do testu.'}`
            : '';
        this.setText('scenario-label', `${modeName}${dispatchMessage}`);

        // === Wskaźniki wsunięcia 7 grup prętów (0% = wyciągnięty, 100% = wsunięty) ===
        for (let i = 0; i < ROD_GROUP_COUNT; i++) {
            const group = controlRods.groups?.[i];
            const insertion = clamp(finiteOr(group?.insertionPercent, 0), 0, 100);
            this.setBar(`rod-bar-${i}`, insertion, insertion > 80 ? 'warn' : 'normal');
            this.setText(`rod-val-${i}`, String(Math.round(insertion)));
            const isSelected = i === selectedRodGroup;
            this.setClass(`rod-group-btn-${i}`, 'is-selected', isSelected);
            const btn = this.elements.get(`rod-group-btn-${i}`);
            if (btn && typeof btn.setAttribute === 'function') {
                btn.setAttribute('aria-pressed', isSelected ? 'true' : 'false');
            }
        }

        // Sterowanie wybraną grupą prętów G1–G7
        const selectedGroup = controlRods.groups?.[selectedRodGroup];
        const groupTargetWithdrawal = clamp(
            finiteOr(selectedGroup?.targetWithdrawalPercent, 100 - finiteOr(selectedGroup?.insertionPercent, 50)),
            0,
            100
        );
        const groupActualWithdrawal = 100 - clamp(finiteOr(selectedGroup?.insertionPercent, 50), 0, 100);
        this.setText('lbl-group-id', `G${selectedRodGroup + 1}`);
        this.setText('lbl-group-rods', String(Math.round(groupTargetWithdrawal)));
        this.setText('lbl-group-actual', String(Math.round(groupActualWithdrawal)));
        const inputGroupRods = this.elements.get('input-group-rods');
        if (inputGroupRods) {
            inputGroupRods.disabled = az5Triggered;
        }
        this.setSliderValue('input-group-rods', groupTargetWithdrawal, activeControlIds, az5Triggered);

        // === Stan 8 pomp głównych obiegowych (MCP) ===
        for (let i = 0; i < MCP_DISPLAY_COUNT; i++) {
            const pump = coolingLoop.pumps?.[i];
            const pPower = clamp(finiteOr(pump?.powerPercent, pumpPowerPercent), 0, 100);
            const pCavitation = clamp(finiteOr(pump?.cavitation, 0), 0, 1);
            const pTripped = Boolean(pump?.tripped);
            const pCavitating = !pTripped && pCavitation >= CAVITATION_ACTIVE_THRESHOLD;

            const barLevel = pTripped ? 'danger'
                : pCavitating ? 'warn'
                    : pPower < 50 ? 'warn' : 'normal';
            this.setBar(`mcp-bar-${i}`, pPower, barLevel);

            const isSelected = i === selectedPumpIndex;
            this.setClass(`mcp-btn-${i}`, 'is-selected', isSelected);
            this.setClass(`mcp-btn-${i}`, 'is-tripped', pTripped);
            this.setClass(`mcp-btn-${i}`, 'is-cavitating', pCavitating);
            const btn = this.elements.get(`mcp-btn-${i}`);
            if (btn && typeof btn.setAttribute === 'function') {
                btn.setAttribute('aria-pressed', isSelected ? 'true' : 'false');
            }
        }

        // Sterowanie wybraną pompą MCP
        const selectedPump = coolingLoop.pumps?.[selectedPumpIndex];
        const selPower = clamp(finiteOr(selectedPump?.powerPercent, pumpPowerPercent), 0, 100);
        const selTarget = clamp(finiteOr(selectedPump?.targetPowerPercent, selPower), 0, 100);
        const selTripped = Boolean(selectedPump?.tripped);
        const selCavitation = clamp(finiteOr(selectedPump?.cavitation, 0), 0, 1);

        this.setText('lbl-pump-id', String(selectedPumpIndex + 1));
        this.setText('lbl-pump-power', String(Math.round(selTarget)));
        this.setText('lbl-npsh', npshMarginC.toFixed(1));
        this.setSliderValue('input-pump-selected', selTarget, activeControlIds);

        const inputPumpSelected = this.elements.get('input-pump-selected');
        if (inputPumpSelected) {
            inputPumpSelected.disabled = selTripped;
        }

        let pumpStatusText = `PRACA (faktyczna moc ${Math.round(selPower)}%)`;
        if (selTripped) {
            pumpStatusText = selCavitation >= CAVITATION_ACTIVE_THRESHOLD
                ? 'WYŁĄCZNIK ZADZIAŁAŁ — trwa kawitacja, odczekaj na jej ustąpienie'
                : 'WYŁĄCZNIK ZADZIAŁAŁ — naciśnij RESET ZABEZPIECZENIA';
        } else if (selCavitation >= CAVITATION_ACTIVE_THRESHOLD) {
            pumpStatusText = `KAWITACJA! Gwałtowny spadek wydatku (moc ${Math.round(selPower)}%)`;
        } else if (selPower < selTarget - 1 || selPower > selTarget + 1) {
            pumpStatusText = selPower < selTarget
                ? `ROZRUCH (moc narasta: ${Math.round(selPower)}%)`
                : `WYBIEG (moc maleje: ${Math.round(selPower)}%)`;
        } else if (selTarget < 1) {
            pumpStatusText = 'POMPA ZATRZYMANA (0% mocy)';
        }
        this.setText('lbl-pump-status', pumpStatusText);

        const btnPumpToggle = this.elements.get('btn-pump-toggle');
        if (btnPumpToggle) {
            btnPumpToggle.disabled = selTripped;
            const label = selTarget > 1 ? 'STOP POMPY MCP' : 'START POMPY MCP';
            if (btnPumpToggle.textContent !== label) {
                btnPumpToggle.textContent = label;
            }
        }
        const btnPumpReset = this.elements.get('btn-pump-reset');
        if (btnPumpReset) {
            btnPumpReset.disabled = !selTripped || selCavitation >= CAVITATION_ACTIVE_THRESHOLD;
        }

        // === Zawór wody zasilającej i poziom separatora ===
        this.setText('lbl-feedwater', String(Math.round(feedwaterValvePercent)));
        this.setText('lbl-sep-level', String(Math.round(levelPercent)));
        this.setSliderValue('input-feedwater', targetFeedwaterValvePercent, activeControlIds);

        // === Klapka zabezpieczająca i przycisk AZ-5 ===
        const az5Guard = this.elements.get('az5-guard');
        if (az5Guard) {
            az5Guard.classList.remove('is-open');
            if (az5FlapOpen) {
                az5Guard.classList.add('is-open');
            }
        }
        const btnFlap = this.elements.get('btn-az5-flap');
        if (btnFlap) {
            if (typeof btnFlap.setAttribute === 'function') {
                btnFlap.setAttribute('aria-expanded', az5FlapOpen ? 'true' : 'false');
            }
            const flapLabel = az5FlapOpen
                ? 'KLAPKA ZABEZPIECZAJĄCA: OTWARTA'
                : 'KLAPKA ZABEZPIECZAJĄCA: ZAMKNIĘTA';
            if (btnFlap.textContent !== flapLabel) {
                btnFlap.textContent = flapLabel;
            }
        }

        const btnAz5 = this.elements.get('btn-az5');
        if (btnAz5) {
            btnAz5.disabled = az5Triggered || !az5FlapOpen;
            const btnLabel = az5Triggered ? 'AZ-5 AKTYWNE!' : 'AZ-5 (AWARYJNE WYŁĄCZENIE)';
            if (btnAz5.textContent !== btnLabel) {
                btnAz5.textContent = btnLabel;
            }
        }

        if (az5Triggered) {
            this.setText('az5-hint', TEXT_AZ5_LOCKED_HINT);
        } else if (az5FlapOpen) {
            this.setText('az5-hint', TEXT_AZ5_FLAP_OPEN_HINT);
        } else {
            this.setText('az5-hint', TEXT_AZ5_FLAP_CLOSED_HINT);
        }

        // === Przycisk dźwięku ===
        if (typeof uiState.audioEnabled === 'boolean') {
            const audioLabel = uiState.audioEnabled ? 'DŹWIĘK: WŁ.' : 'DŹWIĘK: WYŁ.';
            this.setText('btn-audio', audioLabel);
            this.setClass('btn-audio', 'is-muted', !uiState.audioEnabled);
        }
    }
}
