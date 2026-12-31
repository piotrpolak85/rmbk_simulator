import {
    INITIAL_THERMAL_POWER_MW,
    INITIAL_PUMP_POWER_PERCENT,
    INITIAL_IODINE_CONCENTRATION,
    INITIAL_XENON_CONCENTRATION,
    INITIAL_FEEDWATER_VALVE_PERCENT,
    SEPARATOR_LEVEL_INITIAL_PERCENT,
    INITIAL_ROD_WITHDRAWAL_PERCENT,
    CHERNOBYL_INITIAL_THERMAL_POWER_MW,
    CHERNOBYL_INITIAL_ROD_WITHDRAWAL_PERCENT,
    CHERNOBYL_INITIAL_RUNNING_PUMP_COUNT,
    CHERNOBYL_INITIAL_FEEDWATER_VALVE_PERCENT
} from '../config.js';
import { clamp, finiteOr } from '../physics/math_utils.js';

/**
 * Stan i komunikaty scenariusza 26 kwietnia 1986 r.
 * Moduł przygotowuje reaktor przed testem wybiegu turbogeneratora i nie steruje DOM-em.
 */
export class Chernobyl1986 {
    constructor() {
        this.elapsedSimSeconds = 0;
        this.phaseIndex = 0;
        this.dispatchMessages = [
            'DYSP: Gotowość do testu wybiegu turbogeneratora 8.',
            'DYSP: Potwierdzono stan pracy reaktora i blokady zabezpieczeń.',
            'DYSP: Nie uruchamiaj dodatkowych blokad do zakończenia testu.'
        ];
    }

    /** Ustawia stan początkowy przed testem wybiegu turbogeneratora. */
    applyInitialState(reactorCore, coolingLoop, controlRods) {
        if (!reactorCore || !coolingLoop || !controlRods) {
            return false;
        }

        reactorCore.thermalPowerMW = CHERNOBYL_INITIAL_THERMAL_POWER_MW;
        reactorCore.iodineConcentration = 0.72;
        reactorCore.xenonConcentration = 0.71;
        reactorCore.fuelTemperatureC = 620;

        controlRods.az5Triggered = false;
        controlRods.setTargetWithdrawal(CHERNOBYL_INITIAL_ROD_WITHDRAWAL_PERCENT);
        for (const group of controlRods.groups) {
            group.insertionPercent = 100 - CHERNOBYL_INITIAL_ROD_WITHDRAWAL_PERCENT;
        }

        for (let i = 0; i < coolingLoop.pumps.length; i++) {
            coolingLoop.pumps[i].tripped = false;
            coolingLoop.pumps[i].cavitation = 0;
            coolingLoop.pumps[i].powerPercent = i < CHERNOBYL_INITIAL_RUNNING_PUMP_COUNT ? INITIAL_PUMP_POWER_PERCENT : 65;
            coolingLoop.pumps[i].targetPowerPercent = i < CHERNOBYL_INITIAL_RUNNING_PUMP_COUNT ? INITIAL_PUMP_POWER_PERCENT : 65;
        }
        coolingLoop.targetPumpPowerPercent = 97.5;
        coolingLoop.pumpPowerPercent = coolingLoop.targetPumpPowerPercent;
        coolingLoop.feedwaterValvePercent = CHERNOBYL_INITIAL_FEEDWATER_VALVE_PERCENT;
        coolingLoop.targetFeedwaterValvePercent = CHERNOBYL_INITIAL_FEEDWATER_VALVE_PERCENT;
        coolingLoop.separatorLevelPercent = 46;
        coolingLoop.voidFraction = 0.035;

        this.elapsedSimSeconds = 0;
        this.phaseIndex = 0;
        return true;
    }

    /** Przywraca stan początkowy Trybu Swobodnego po wyjściu ze scenariusza. */
    applyFreeState(reactorCore, coolingLoop, controlRods) {
        if (!reactorCore || !coolingLoop || !controlRods) {
            return false;
        }
        reactorCore.thermalPowerMW = INITIAL_THERMAL_POWER_MW;
        reactorCore.iodineConcentration = INITIAL_IODINE_CONCENTRATION;
        reactorCore.xenonConcentration = INITIAL_XENON_CONCENTRATION;
        reactorCore.fuelTemperatureC = 725;
        reactorCore.reactivityBeta = 0;
        reactorCore.netReactivityBeta = 0;

        controlRods.az5Triggered = false;
        controlRods.setTargetWithdrawal(INITIAL_ROD_WITHDRAWAL_PERCENT);
        for (const group of controlRods.groups) {
            group.insertionPercent = 100 - INITIAL_ROD_WITHDRAWAL_PERCENT;
        }

        for (const pump of coolingLoop.pumps) {
            pump.tripped = false;
            pump.cavitation = 0;
            pump.powerPercent = INITIAL_PUMP_POWER_PERCENT;
            pump.targetPowerPercent = INITIAL_PUMP_POWER_PERCENT;
        }
        coolingLoop.targetPumpPowerPercent = INITIAL_PUMP_POWER_PERCENT;
        coolingLoop.pumpPowerPercent = INITIAL_PUMP_POWER_PERCENT;
        coolingLoop.feedwaterValvePercent = INITIAL_FEEDWATER_VALVE_PERCENT;
        coolingLoop.targetFeedwaterValvePercent = INITIAL_FEEDWATER_VALVE_PERCENT;
        coolingLoop.separatorLevelPercent = SEPARATOR_LEVEL_INITIAL_PERCENT;
        coolingLoop.voidFraction = 0;
        coolingLoop.rupturedChannelFraction = 0;
        coolingLoop.steamExploded = false;

        this.elapsedSimSeconds = 0;
        this.phaseIndex = 0;
        return true;
    }

    /** Aktualizuje zegar scenariusza i zwraca bieżący komunikat dyspozytora. */
    update(dt) {
        this.elapsedSimSeconds += clamp(finiteOr(dt, 0), 0, 0.1);
        if (this.elapsedSimSeconds > 30) {
            this.phaseIndex = 1;
        }
        if (this.elapsedSimSeconds > 75) {
            this.phaseIndex = 2;
        }
        return this.dispatchMessages[this.phaseIndex];
    }

    getName() {
        return 'Scenariusz 26.04.1986';
    }
}
