import {
    INITIAL_THERMAL_POWER_MW,
    INITIAL_PUMP_POWER_PERCENT,
    MCP_DISPLAY_COUNT,
    MAX_COOLANT_FLOW_M3H,
    MIN_NATURAL_CIRCULATION_FLOW_M3H,
    MAX_HEAT_REMOVAL_MW,
    MAX_THERMAL_POWER_MW,
    OVERPOWER_FACTOR,
    VOID_ONSET_RATIO,
    VOID_FEEDBACK_GAIN,
    MAX_VOID_FRACTION,
    VOID_TIME_CONSTANT_S,
    POSITIVE_VOID_COEFFICIENT_BETA,
    COOLANT_INLET_TEMP_C,
    COOLANT_HEATUP_AT_NOMINAL_C,
    MAX_COOLANT_TEMP_C,
    STEAM_PRESSURE_BASE_MPA,
    STEAM_PRESSURE_POWER_GAIN_MPA,
    STEAM_PRESSURE_VOID_GAIN_MPA,
    STEAM_PRESSURE_OVERPOWER_GAIN_MPA_PER_MW,
    MIN_STEAM_PRESSURE_MPA,
    MAX_STEAM_PRESSURE_MPA,
    FUEL_CHANNEL_COUNT,
    PUMP_POWER_RAMP_PERCENT_PER_S,
    CAVITATION_FLOW_LOSS_FACTOR,
    CAVITATION_ACTIVE_THRESHOLD,
    INITIAL_FEEDWATER_VALVE_PERCENT,
    FEEDWATER_VALVE_SPEED_PERCENT_PER_S,
    MAX_FEEDWATER_FLOW_M3H,
    SEPARATOR_LEVEL_INITIAL_PERCENT,
    SEPARATOR_LEVEL_RATE_PERCENT_PER_S,
    FEEDWATER_LEVEL_REGAIN_M3H_PER_PERCENT,
    FEEDWATER_NORMAL_LEVEL_PERCENT,
    FEEDWATER_MIN_LEVEL_HEAT_FACTOR,
    FEEDWATER_SUBCOOLING_GAIN_C_PER_PERCENT,
    RUPTURE_PRESSURE_LOSS_PER_CHANNEL_MPA,
    RUPTURE_MAX_HEAT_REMOVAL_LOSS,
    EXPLOSION_PRESSURE_VENT_TIME_S,
    MAX_FRAME_DT_S
} from '../config.js';
import { clamp, finiteOr } from './math_utils.js';

/**
 * Model głównego obiegu chłodzenia RBMK-1000: 8 indywidualnych pomp MCP, zawór
 * wody zasilającej, poziom wody w separatorach, przepływ, wrzenie i para.
 * Uwzględnia dodatni współczynnik przestrzeni parowej: spadek przepływu lub wzrost
 * mocy zwiększa udział pary, co podnosi reaktywność rdzenia. Klasa wykonuje
 * wyłącznie obliczenia matematyczne (bez DOM i Canvas).
 */
export class CoolingLoop {
    constructor() {
        this.pumps = Array.from({ length: MCP_DISPLAY_COUNT }, () => ({
            powerPercent: INITIAL_PUMP_POWER_PERCENT,       // Faktyczna moc pompy (z bezwładnością)
            targetPowerPercent: INITIAL_PUMP_POWER_PERCENT, // Zadana moc pompy
            cavitation: 0,                                  // Natężenie kawitacji (0–1), sterowane przez EmergencySystem
            tripped: false                                  // Zadziałanie wyłącznika po długotrwałej kawitacji
        }));
        this.pumpPowerPercent = INITIAL_PUMP_POWER_PERCENT; // Średnia faktyczna moc pomp (zgodność z Tygodniem 1–2)
        this.targetPumpPowerPercent = INITIAL_PUMP_POWER_PERCENT; // Średnia zadana moc pomp
        this.voidFraction = 0;
        this.coolantFlowM3h = this.calculateFlow(this.pumpPowerPercent);

        this.feedwaterValvePercent = INITIAL_FEEDWATER_VALVE_PERCENT;
        this.targetFeedwaterValvePercent = INITIAL_FEEDWATER_VALVE_PERCENT;
        this.feedwaterFlowM3h = (this.feedwaterValvePercent / 100) * MAX_FEEDWATER_FLOW_M3H;
        this.steamFlowM3h = (INITIAL_THERMAL_POWER_MW / MAX_THERMAL_POWER_MW) * MAX_FEEDWATER_FLOW_M3H;
        this.separatorLevelPercent = SEPARATOR_LEVEL_INITIAL_PERCENT;

        this.rupturedChannelFraction = 0; // Ułamek rozerwanych kanałów (0–1), sterowany przez EmergencySystem
        this.steamExploded = false;       // Flaga wentylowania ciśnienia po eksplozji parowej

        this.coolantTemperatureC = COOLANT_INLET_TEMP_C;
        this.steamPressureMPa = STEAM_PRESSURE_BASE_MPA;
    }

    /** Ustawia zadaną moc wszystkich sprawnych pomp obiegowych (%); pompy po zadziałaniu wyłącznika pozostają zablokowane. */
    setPumpPower(percent) {
        const value = clamp(percent, 0, 100);
        this.targetPumpPowerPercent = value;
        for (const pump of this.pumps) {
            if (!pump.tripped) {
                pump.targetPowerPercent = value;
            }
        }
        this.targetPumpPowerPercent = this.getAverageTargetPumpPowerPercent();
    }

    /**
     * Ustawia zadaną moc pojedynczej pompy MCP (%). Pompa z zadziałanym wyłącznikiem
     * nie przyjmie polecenia do czasu zresetowania zabezpieczenia.
     * @param {number} pumpIndex Indeks pompy (0..MCP_DISPLAY_COUNT-1)
     * @param {number} percent Zadana moc (%)
     * @returns {boolean} true, gdy polecenie przyjęto
     */
    setPumpTargetPower(pumpIndex, percent) {
        const pump = this.pumps[pumpIndex];
        if (!pump || pump.tripped) {
            return false;
        }
        pump.targetPowerPercent = clamp(percent, 0, 100);
        this.targetPumpPowerPercent = this.getAverageTargetPumpPowerPercent();
        return true;
    }

    /**
     * Włącza (100% zadanej mocy) lub zatrzymuje (0%) wybraną pompę MCP.
     * @param {number} pumpIndex Indeks pompy
     * @param {boolean} running true = praca, false = stop
     * @returns {boolean} true, gdy zmieniono stan zadany
     */
    setPumpRunning(pumpIndex, running) {
        const pump = this.pumps[pumpIndex];
        if (!pump || pump.tripped) {
            return false;
        }
        pump.targetPowerPercent = running ? 100 : 0;
        this.targetPumpPowerPercent = this.getAverageTargetPumpPowerPercent();
        return true;
    }

    /** Wyzwala wyłącznik pompy (zadziałanie zabezpieczenia przeciwkawitacyjnego). */
    tripPump(pumpIndex) {
        const pump = this.pumps[pumpIndex];
        if (!pump) {
            return;
        }
        pump.tripped = true;
        pump.targetPowerPercent = 0;
        this.targetPumpPowerPercent = this.getAverageTargetPumpPowerPercent();
    }

    /**
     * Próba resetu wyłącznika pompy. Reset jest możliwy tylko wtedy, gdy kawitacja
     * na pompie ustała (pump.cavitation poniżej progu aktywności).
     * @param {number} pumpIndex Indeks pompy
     * @returns {boolean} true, gdy wyłącznik został zresetowany
     */
    resetPumpTrip(pumpIndex) {
        const pump = this.pumps[pumpIndex];
        if (!pump || !pump.tripped) {
            return false;
        }
        if (clamp(finiteOr(pump.cavitation, 0), 0, 1) >= CAVITATION_ACTIVE_THRESHOLD) {
            return false;
        }
        pump.tripped = false;
        return true;
    }

    /** Średnia zadana moc wszystkich pomp MCP (%) – do synchronizacji suwaka głównego. */
    getAverageTargetPumpPowerPercent() {
        const total = this.pumps.reduce((sum, pump) => sum + clamp(finiteOr(pump.targetPowerPercent, 0), 0, 100), 0);
        return finiteOr(total / Math.max(this.pumps.length, 1), 0);
    }

    /** Ustawia zadane otwarcie zaworu wody zasilającej (%). */
    setFeedwaterValve(percent) {
        this.targetFeedwaterValvePercent = clamp(percent, 0, 100);
    }

    /** Dodaje chwilowy przyrost udziału pary (wybłysk parowy przy rozerwaniu kanału), z ograniczeniem maksimum. */
    addVoidFlash(deltaVoidFraction) {
        const delta = Math.max(0, finiteOr(deltaVoidFraction, 0));
        this.voidFraction = clamp(this.voidFraction + delta, 0, MAX_VOID_FRACTION);
    }

    /** Przekazuje do obiegu udział rozerwanych kanałów oraz flagę destrukcji po eksplozji parowej. */
    setRuptureState(rupturedFraction, steamExploded = false) {
        this.rupturedChannelFraction = clamp(finiteOr(rupturedFraction, 0), 0, 1);
        this.steamExploded = Boolean(steamExploded);
    }

    /**
     * Maksymalna moc cieplna odebrana przez chłodziwo (MW) przy aktualnym przepływie,
     * poziomie wody w separatorach i liczbie rozerwanych kanałów. Powyżej progu
     * FEEDWATER_NORMAL_LEVEL_PERCENT i bez rozerwań wynik jest identyczny jak w Tygodniu 1.
     */
    getMaxHeatRemovalMW() {
        const flowCapacity = (this.coolantFlowM3h / MAX_COOLANT_FLOW_M3H) * MAX_HEAT_REMOVAL_MW;
        const level = clamp(finiteOr(this.separatorLevelPercent, 100), 0, 100);
        const levelFactor = level < FEEDWATER_NORMAL_LEVEL_PERCENT
            ? FEEDWATER_MIN_LEVEL_HEAT_FACTOR
                + (1 - FEEDWATER_MIN_LEVEL_HEAT_FACTOR) * (level / FEEDWATER_NORMAL_LEVEL_PERCENT)
            : 1;
        const ruptureFactor = 1 - RUPTURE_MAX_HEAT_REMOVAL_LOSS * clamp(this.rupturedChannelFraction, 0, 1);
        return clamp(flowCapacity * levelFactor * ruptureFactor, 0, MAX_HEAT_REMOVAL_MW);
    }

    /** Dodatni wkład reaktywności od przestrzeni parowej (β). */
    getVoidReactivityBeta() {
        return clamp(this.voidFraction, 0, MAX_VOID_FRACTION) * POSITIVE_VOID_COEFFICIENT_BETA;
    }

    /**
     * Aktualizuje stany pomp, zawór wody zasilającej, poziom separatorów, przepływ,
     * udział pary, temperaturę i ciśnienie w kroku dt (s).
     * @param {number} dt Krok czasowy (s)
     * @param {number} thermalPowerMW Aktualna moc cieplna rdzenia (MW)
     */
    update(dt, thermalPowerMW) {
        const step = clamp(dt, 0, MAX_FRAME_DT_S);
        const power = clamp(finiteOr(thermalPowerMW, 0), 0, MAX_THERMAL_POWER_MW * OVERPOWER_FACTOR);

        // 1. Zawór wody zasilającej z ograniczoną prędkością przestawiania
        const valveMove = clamp(
            this.targetFeedwaterValvePercent - this.feedwaterValvePercent,
            -FEEDWATER_VALVE_SPEED_PERCENT_PER_S * step,
            FEEDWATER_VALVE_SPEED_PERCENT_PER_S * step
        );
        this.feedwaterValvePercent = clamp(this.feedwaterValvePercent + valveMove, 0, 100);
        this.feedwaterFlowM3h = (this.feedwaterValvePercent / 100) * MAX_FEEDWATER_FLOW_M3H;
        this.steamFlowM3h = (power / MAX_THERMAL_POWER_MW) * MAX_FEEDWATER_FLOW_M3H;

        // Bilans masy w separatorach z proporcjonalnym korektorem regulatora poziomu (ARP):
        // zapobiega dryfowi integratora przy drobnych zmianach mocy, a jednocześnie pozwala
        // operatorowi obniżyć lub podnieść poziom przez przestawienie zaworu wody zasilającej.
        const levelRegainFlowM3h = FEEDWATER_LEVEL_REGAIN_M3H_PER_PERCENT
            * (SEPARATOR_LEVEL_INITIAL_PERCENT - this.separatorLevelPercent);
        const effectiveFeedwaterFlowM3h = clamp(
            this.feedwaterFlowM3h + levelRegainFlowM3h,
            0,
            MAX_FEEDWATER_FLOW_M3H
        );
        const flowImbalanceRatio = (effectiveFeedwaterFlowM3h - this.steamFlowM3h) / MAX_FEEDWATER_FLOW_M3H;
        this.separatorLevelPercent = clamp(
            this.separatorLevelPercent + flowImbalanceRatio * SEPARATOR_LEVEL_RATE_PERCENT_PER_S * step,
            0,
            100
        );

        // 2. Pompy MCP – rozruch/wybieg z bezwładnością i spadek wydatku przy kawitacji
        let powerSum = 0;
        let forcedFlow = 0;
        const singlePumpFlowAtFull = MAX_COOLANT_FLOW_M3H / Math.max(MCP_DISPLAY_COUNT, 1);

        for (const pump of this.pumps) {
            const pumpTarget = pump.tripped ? 0 : clamp(finiteOr(pump.targetPowerPercent, 0), 0, 100);
            const pumpMove = clamp(
                pumpTarget - pump.powerPercent,
                -PUMP_POWER_RAMP_PERCENT_PER_S * step,
                PUMP_POWER_RAMP_PERCENT_PER_S * step
            );
            pump.powerPercent = clamp(pump.powerPercent + pumpMove, 0, 100);
            const cavitation = clamp(finiteOr(pump.cavitation, 0), 0, 1);
            forcedFlow += (pump.powerPercent / 100) * (1 - CAVITATION_FLOW_LOSS_FACTOR * cavitation) * singlePumpFlowAtFull;
            powerSum += pump.powerPercent;
        }

        this.pumpPowerPercent = clamp(powerSum / Math.max(this.pumps.length, 1), 0, 100);
        this.coolantFlowM3h = clamp(Math.max(forcedFlow, MIN_NATURAL_CIRCULATION_FLOW_M3H), 0, MAX_COOLANT_FLOW_M3H);

        // 3. Wrzenie i dodatni współczynnik przestrzeni parowej
        const heatCapacity = Math.max(this.getMaxHeatRemovalMW(), 1);
        const boilingRatio = power / heatCapacity;
        const targetVoid = clamp(
            (boilingRatio - VOID_ONSET_RATIO) * VOID_FEEDBACK_GAIN,
            0,
            MAX_VOID_FRACTION
        );
        const blend = clamp(step / VOID_TIME_CONSTANT_S, 0, 1);
        this.voidFraction = clamp(
            this.voidFraction + (targetVoid - this.voidFraction) * blend,
            0,
            MAX_VOID_FRACTION
        );

        // 4. Temperatura chłodziwa: bazowe nagrzewanie ± efekt podchłodzenia od wody zasilającej
        const feedwaterOffsetC = (INITIAL_FEEDWATER_VALVE_PERCENT - this.feedwaterValvePercent)
            * FEEDWATER_SUBCOOLING_GAIN_C_PER_PERCENT;
        this.coolantTemperatureC = clamp(
            COOLANT_INLET_TEMP_C + Math.min(boilingRatio, 2) * COOLANT_HEATUP_AT_NOMINAL_C + feedwaterOffsetC,
            0,
            MAX_COOLANT_TEMP_C
        );

        // 5. Ciśnienie pary: wzrost od mocy/void/przeciążenia cieplnego, spadek od upustu przez rozerwane kanały;
        //    po eksplozji parowej układ wentyluje się do ciśnienia atmosferycznego.
        if (this.steamExploded) {
            const ventBlend = clamp(step / EXPLOSION_PRESSURE_VENT_TIME_S, 0, 1);
            this.steamPressureMPa = clamp(
                this.steamPressureMPa + (MIN_STEAM_PRESSURE_MPA - this.steamPressureMPa) * ventBlend,
                MIN_STEAM_PRESSURE_MPA,
                MAX_STEAM_PRESSURE_MPA
            );
        } else {
            const rupturedCount = Math.round(this.rupturedChannelFraction * FUEL_CHANNEL_COUNT);
            this.steamPressureMPa = clamp(
                STEAM_PRESSURE_BASE_MPA
                + (power / MAX_THERMAL_POWER_MW) * STEAM_PRESSURE_POWER_GAIN_MPA
                + this.voidFraction * STEAM_PRESSURE_VOID_GAIN_MPA
                + Math.max(0, power - MAX_HEAT_REMOVAL_MW) * STEAM_PRESSURE_OVERPOWER_GAIN_MPA_PER_MW
                - rupturedCount * RUPTURE_PRESSURE_LOSS_PER_CHANNEL_MPA,
                MIN_STEAM_PRESSURE_MPA,
                MAX_STEAM_PRESSURE_MPA
            );
        }
    }

    /** Przepływ wymuszony przez pompy przy jednolitej mocy z dołożeniem cyrkulacji naturalnej (m³/h). */
    calculateFlow(percent) {
        const forcedFlow = (clamp(percent, 0, 100) / 100) * MAX_COOLANT_FLOW_M3H;
        return clamp(Math.max(forcedFlow, MIN_NATURAL_CIRCULATION_FLOW_M3H), 0, MAX_COOLANT_FLOW_M3H);
    }
}
