import {
    MAX_THERMAL_POWER_MW,
    OVERPOWER_FACTOR,
    MAX_VOID_FRACTION,
    MCP_DISPLAY_COUNT,
    FUEL_CHANNEL_COUNT,
    MAX_FEEDWATER_FLOW_M3H,
    CAVITATION_MIN_PUMP_POWER_PERCENT,
    CAVITATION_SUBCOOLING_BASE_C,
    CAVITATION_MAX_SUBCOOLING_C,
    CAVITATION_FLOW_RATIO_INFLUENCE_C,
    CAVITATION_REF_PRESSURE_MPA,
    CAVITATION_PRESSURE_PENALTY_C_PER_MPA,
    CAVITATION_LEVEL_REF_PERCENT,
    CAVITATION_LEVEL_PENALTY_C_PER_PERCENT,
    CAVITATION_NPSH_THRESHOLD_C,
    CAVITATION_TIME_CONSTANT_S,
    CAVITATION_ACTIVE_THRESHOLD,
    CAVITATION_TRIP_TIME_S,
    PUMP_CAVITATION_TRIP_STAGGER,
    CHANNEL_RUPTURE_TEMP_C,
    CHANNEL_RUPTURE_PRESSURE_MPA,
    CHANNEL_DAMAGE_TEMP_GAIN_PER_S,
    CHANNEL_DAMAGE_PRESSURE_GAIN_PER_S,
    CHANNEL_DAMAGE_STAGGER,
    RUPTURE_VOID_FLASH_FRACTION,
    STEAM_EXPLOSION_FUEL_TEMP_C,
    STEAM_EXPLOSION_POWER_MW,
    STEAM_EXPLOSION_VOID_FRACTION,
    STEAM_EXPLOSION_MIN_RUPTURED_CHANNELS,
    STEAM_EXPLOSION_BUILD_RATE_PER_S,
    STEAM_EXPLOSION_DECAY_RATE_PER_S,
    REACTOR_DESTROYED_REACTIVITY_BETA,
    REACTOR_DESTROYED_POWER_DECAY_TIME_S,
    REACTOR_DESTROYED_RESIDUAL_POWER_MW,
    REACTOR_DESTROYED_RESIDUAL_DECAY_TIME_S,
    MAX_FRAME_DT_S
} from '../config.js';
import { clamp, finiteOr } from './math_utils.js';

// Maksymalna długość bufora zdarzeń dla warstwy dźwięku/UI (ochrona przed wzrostem pamięci przy testach bez odczytu)
const MAX_EVENT_QUEUE_LENGTH = 64;

/**
 * Logika stanów awaryjnych RBMK-1000 (Tydzień 3):
 *  - kawitacja pomp MCP (utrata zapasu podchłodzenia NPSH przy spadku poziomu,
 *    zamknięciu wody zasilającej lub dekompresji) prowadząca do zadziałania wyłączników,
 *  - progresywne rozerwanie kanałów paliwowych przy przegrzaniu i nadciśnieniu,
 *  - eksplozja parowa przy gwałtownym uwolnieniu energii i kontakcie przegrzanego
 *    paliwa z wodą, powodująca nieodwracalne zniszczenie rdzenia.
 *
 * Moduł należy do warstwy fizyki: nie odwołuje się do DOM, window ani Canvas.
 * Zdarzenia dla warstwy widoku/dźwięku publikuje przez czystą kolejkę `drainEvents()`.
 */
export class EmergencySystem {
    constructor() {
        this.cavitationTripTimers = Array(MCP_DISPLAY_COUNT).fill(0); // Czas ciągłej kawitacji dla każdej pompy (s)
        this.cavitatingPumpCount = 0;   // Liczba pomp z aktywną kawitacją
        this.trippedPumpCount = 0;      // Liczba pomp z zadziałanym wyłącznikiem
        this.npshMarginC = 18;          // Bieżący zapas przed kawitacją na wlocie pomp (°C)

        this.channelRuptured = Array(FUEL_CHANNEL_COUNT).fill(false); // Flagi rozerwania modelowanych kanałów
        this.channelDamage = Array(FUEL_CHANNEL_COUNT).fill(0);       // Skumulowane uszkodzenie kanału (nieodwracalne)
        this.maxChannelDamageRatio = 0; // Najwyższy postęp uszkodzenia względem progu rozerwania (0–1+)
        this.rupturedChannelCount = 0;  // Liczba rozerwanych kanałów

        this.steamExplosionProgress = 0; // Postęp narastania zagrożenia eksplozją parową (0–1)
        this.steamExploded = false;      // Czy nastąpiła eksplozja parowa
        this.coreDestroyed = false;      // Czy geometria rdzenia została zniszczona
        this.explosionElapsedS = 0;      // Czas, który minął od eksplozji parowej (s)

        this.events = []; // Kolejka zdarzeń awaryjnych do odczytu przez warstwę UI/dźwięku
    }

    /** Dodaje zdarzenie do bufora (ograniczonego długościowo). */
    pushEvent(event) {
        this.events.push(event);
        if (this.events.length > MAX_EVENT_QUEUE_LENGTH) {
            this.events.splice(0, this.events.length - MAX_EVENT_QUEUE_LENGTH);
        }
    }

    /** Pobiera i czyści kolejkę zdarzeń bieżącego okresu. */
    drainEvents() {
        return this.events.splice(0, this.events.length);
    }

    /** Dodatkowy wkład reaktywności awaryjnej (β) – po zniszczeniu rdzenia silny wkład ujemny. */
    getReactivityModifierBeta() {
        return this.coreDestroyed ? REACTOR_DESTROYED_REACTIVITY_BETA : 0;
    }

    /**
     * Wykonuje jeden krok logiki awaryjnej na obiektach fizyki (bez efektów ubocznych w DOM).
     * @param {number} dt Krok czasowy (s), ograniczony do MAX_FRAME_DT_S
     * @param {import('./reactor_core.js').ReactorCore} reactorCore Rdzeń reaktora
     * @param {import('./cooling_loop.js').CoolingLoop} coolingLoop Obieg chłodzenia
     */
    update(dt, reactorCore, coolingLoop) {
        if (!reactorCore || !coolingLoop) {
            return;
        }

        const step = clamp(dt, 0, MAX_FRAME_DT_S);
        const powerMW = clamp(finiteOr(reactorCore.thermalPowerMW, 0), 0, MAX_THERMAL_POWER_MW * OVERPOWER_FACTOR);
        const fuelTempC = clamp(finiteOr(reactorCore.fuelTemperatureC, 0), 0, 4000);
        const pressureMPa = clamp(finiteOr(coolingLoop.steamPressureMPa, 0), 0, 20);
        const voidFraction = clamp(finiteOr(coolingLoop.voidFraction, 0), 0, MAX_VOID_FRACTION);

        this.updateCavitation(step, coolingLoop, pressureMPa);
        if (!this.steamExploded) {
            this.updateChannelRupture(step, coolingLoop, fuelTempC, pressureMPa);
            this.updateSteamExplosion(step, coolingLoop, fuelTempC, powerMW, voidFraction);
        } else {
            this.explosionElapsedS += step;
            this.applyDestroyedCoreDecay(step, reactorCore);
            this.rupturedChannelCount = FUEL_CHANNEL_COUNT;
            for (let i = 0; i < FUEL_CHANNEL_COUNT; i++) {
                this.channelRuptured[i] = true;
            }
            this.maxChannelDamageRatio = 1;
        }

        coolingLoop.setRuptureState(this.rupturedChannelCount / FUEL_CHANNEL_COUNT, this.steamExploded);
    }

    /**
     * Po eksplozji parowej geometria rdzenia ulega trwałemu rozerwaniu, co przerywa
     * reakcję łańcuchową niezależnie od chwilowego udziału pary. Zanik mocy szczątkowej
     * nie podlega już ograniczeniu kinetyki neutronów opóźnionych sprawnego rdzenia:
     * moc spada wykładniczo do poziomu ciepła rozpadu resztek paliwa (kilka MW).
     * @param {number} step Krok czasowy (s)
     * @param {import('./reactor_core.js').ReactorCore} reactorCore Rdzeń reaktora
     */
    applyDestroyedCoreDecay(step, reactorCore) {
        const currentPower = Math.max(0, finiteOr(reactorCore.thermalPowerMW, 0));
        const decayFactor = Math.exp(-step / REACTOR_DESTROYED_POWER_DECAY_TIME_S);
        const residualPower = REACTOR_DESTROYED_RESIDUAL_POWER_MW
            * Math.exp(-this.explosionElapsedS / REACTOR_DESTROYED_RESIDUAL_DECAY_TIME_S);
        reactorCore.thermalPowerMW = Math.max(residualPower, currentPower * decayFactor);
    }

    /**
     * Kawitacja pomp: zapas przed wrzeniem na wlocie (podchłodzenie wody w opadzie)
     * pomniejszany o kary za niski poziom wody w separatorze i spadek ciśnienia.
     * Kawitacja zmniejsza wydatek pompy, a utrzymywanie się jej powyżej CAVITATION_TRIP_TIME_S
     * wyzwala wyłącznik pompy.
     */
    updateCavitation(step, coolingLoop, pressureMPa) {
        const feedwaterFlow = Math.max(0, finiteOr(coolingLoop.feedwaterFlowM3h, 0));
        const steamFlow = Math.max(finiteOr(coolingLoop.steamFlowM3h, 0), MAX_FEEDWATER_FLOW_M3H * 0.05);
        const levelPercent = clamp(finiteOr(coolingLoop.separatorLevelPercent, 0), 0, 100);

        // Zapas podchłodzenia (NPSH) na wlocie pomp zależy przede wszystkim od słupa wody w separatorze
        // (poziom) i ciśnienia nasycenia; chwilowe niedopasowanie dopływu wody zasilającej do strumienia
        // pary ma wpływ drugorzędny i ograniczony, bo zapas wody w bębnach separacyjnych buforuje chwilowe zmiany.
        const flowRatioOffset = (feedwaterFlow / steamFlow - 1) * CAVITATION_FLOW_RATIO_INFLUENCE_C;
        const subcoolingC = clamp(
            CAVITATION_SUBCOOLING_BASE_C + flowRatioOffset,
            0,
            CAVITATION_MAX_SUBCOOLING_C
        );
        const pressurePenaltyC = Math.max(0, CAVITATION_REF_PRESSURE_MPA - pressureMPa)
            * CAVITATION_PRESSURE_PENALTY_C_PER_MPA;
        const levelPenaltyC = Math.max(0, CAVITATION_LEVEL_REF_PERCENT - levelPercent)
            * CAVITATION_LEVEL_PENALTY_C_PER_PERCENT;
        this.npshMarginC = subcoolingC - pressurePenaltyC - levelPenaltyC;

        const blend = clamp(step / CAVITATION_TIME_CONSTANT_S, 0, 1);
        let cavitatingCount = 0;
        let trippedCount = 0;

        for (let i = 0; i < coolingLoop.pumps.length; i++) {
            const pump = coolingLoop.pumps[i];
            const pumpPower = clamp(finiteOr(pump.powerPercent, 0), 0, 100);
            const canCavitate = !this.steamExploded
                && !pump.tripped
                && pumpPower >= CAVITATION_MIN_PUMP_POWER_PERCENT
                && this.npshMarginC < CAVITATION_NPSH_THRESHOLD_C;

            pump.cavitation = clamp(
                clamp(finiteOr(pump.cavitation, 0), 0, 1) + ((canCavitate ? 1 : 0) - pump.cavitation) * blend,
                0,
                1
            );

            if (canCavitate) {
                this.cavitationTripTimers[i] = finiteOr(this.cavitationTripTimers[i], 0) + step;
            } else {
                this.cavitationTripTimers[i] = Math.max(0, finiteOr(this.cavitationTripTimers[i], 0) - step * 0.5);
            }

            const tripDelayS = CAVITATION_TRIP_TIME_S
                * PUMP_CAVITATION_TRIP_STAGGER[i % PUMP_CAVITATION_TRIP_STAGGER.length];
            if (!pump.tripped && this.cavitationTripTimers[i] >= tripDelayS) {
                coolingLoop.tripPump(i);
                this.cavitationTripTimers[i] = 0;
                this.pushEvent({ type: 'pumpTrip', index: i });
            }

            if (pump.cavitation >= CAVITATION_ACTIVE_THRESHOLD) {
                cavitatingCount++;
            }
            if (pump.tripped) {
                trippedCount++;
            }
        }

        this.cavitatingPumpCount = cavitatingCount;
        this.trippedPumpCount = trippedCount;
    }

    /**
     * Rozerwanie kanałów paliwowych: uszkodzenie rur ciśnieniowych kumuluje się
     * przy temperaturze paliwa powyżej CHANNEL_RUPTURE_TEMP_C oraz ciśnieniu pary
     * powyżej CHANNEL_RUPTURE_PRESSURE_MPA. Kanały mają zróżnicowaną wytrzymałość
     * (CHANNEL_DAMAGE_STAGGER), więc pękają kolejno. Każde rozerwanie powoduje
     * wybłysk parowy i upust ciśnienia do otoczenia (chłodziwo ucieka do komory).
     */
    updateChannelRupture(step, coolingLoop, fuelTempC, pressureMPa) {
        const tempExcessC = Math.max(0, fuelTempC - CHANNEL_RUPTURE_TEMP_C);
        const pressureExcessMPa = Math.max(0, pressureMPa - CHANNEL_RUPTURE_PRESSURE_MPA);
        const damageRate = (tempExcessC / 100) * CHANNEL_DAMAGE_TEMP_GAIN_PER_S
            + pressureExcessMPa * CHANNEL_DAMAGE_PRESSURE_GAIN_PER_S;

        let rupturedCount = 0;
        let maxRatio = 0;
        let newRuptures = 0;
        const rupturedIndicesNow = [];

        for (let i = 0; i < FUEL_CHANNEL_COUNT; i++) {
            const threshold = CHANNEL_DAMAGE_STAGGER[i % CHANNEL_DAMAGE_STAGGER.length];
            if (!this.channelRuptured[i]) {
                this.channelDamage[i] = clamp(finiteOr(this.channelDamage[i], 0) + damageRate * step, 0, 10);
                if (this.channelDamage[i] >= threshold) {
                    this.channelRuptured[i] = true;
                    newRuptures++;
                    rupturedIndicesNow.push(i);
                } else {
                    maxRatio = Math.max(maxRatio, this.channelDamage[i] / threshold);
                }
            }
            if (this.channelRuptured[i]) {
                rupturedCount++;
            }
        }

        for (const index of rupturedIndicesNow) {
            this.pushEvent({ type: 'channelRupture', index, count: rupturedCount });
        }

        if (newRuptures > 0) {
            coolingLoop.addVoidFlash(newRuptures * RUPTURE_VOID_FLASH_FRACTION);
        }

        this.rupturedChannelCount = rupturedCount;
        this.maxChannelDamageRatio = rupturedCount > 0 ? Math.max(1, maxRatio) : maxRatio;
    }

    /**
     * Eksplozja parowa: wymaga jednoczesnej wysokiej temperatury paliwa, dużej mocy
     * cieplnej oraz kontaktu gorącego paliwa z wodą (rozerwane kanały lub bardzo
     * wysoki udział pary). Zagrożenie narasta w czasie i może zaniknąć po skutecznym
     * zduszeniu mocy (np. AZ-5). Po osiągnięciu 1 następuje nieodwracalna destrukcja rdzenia.
     */
    updateSteamExplosion(step, coolingLoop, fuelTempC, powerMW, voidFraction) {
        const hotFuel = fuelTempC >= STEAM_EXPLOSION_FUEL_TEMP_C;
        const highPower = powerMW >= STEAM_EXPLOSION_POWER_MW;
        const fuelWaterContact = this.rupturedChannelCount >= STEAM_EXPLOSION_MIN_RUPTURED_CHANNELS
            || voidFraction >= STEAM_EXPLOSION_VOID_FRACTION;

        if (hotFuel && highPower && fuelWaterContact) {
            this.steamExplosionProgress = clamp(
                this.steamExplosionProgress + STEAM_EXPLOSION_BUILD_RATE_PER_S * step,
                0,
                1
            );
        } else {
            this.steamExplosionProgress = clamp(
                this.steamExplosionProgress - STEAM_EXPLOSION_DECAY_RATE_PER_S * step,
                0,
                1
            );
        }

        if (this.steamExplosionProgress >= 1) {
            this.triggerSteamExplosion(coolingLoop);
        }
    }

    /** Wymusza eksplozję parową (nieodwracalną destrukcję rdzenia i wszystkich kanałów). */
    triggerSteamExplosion(coolingLoop) {
        if (this.steamExploded) {
            return;
        }
        this.steamExploded = true;
        this.coreDestroyed = true;
        this.steamExplosionProgress = 1;
        this.explosionElapsedS = 0;
        this.rupturedChannelCount = FUEL_CHANNEL_COUNT;
        this.maxChannelDamageRatio = 1;
        for (let i = 0; i < FUEL_CHANNEL_COUNT; i++) {
            this.channelRuptured[i] = true;
            this.channelDamage[i] = Math.max(this.channelDamage[i], CHANNEL_DAMAGE_STAGGER[i % CHANNEL_DAMAGE_STAGGER.length]);
        }
        if (coolingLoop) {
            coolingLoop.setRuptureState(1, true);
        }
        this.pushEvent({ type: 'steamExplosion' });
    }
}
