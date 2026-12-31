import {
    MAX_THERMAL_POWER_MW,
    INITIAL_THERMAL_POWER_MW,
    OVERPOWER_FACTOR,
    CORE_EXCESS_REACTIVITY_BETA,
    DELAYED_NEUTRON_DECAY_S,
    MAX_POWER_GROWTH_RATE_PER_S,
    MAX_POWER_DECAY_RATE_PER_S,
    REACTIVITY_SINGULARITY_EPSILON,
    LAMBDA_IODINE_135_S,
    LAMBDA_XENON_135_S,
    XENON_DIRECT_YIELD,
    XENON_BURNUP_RATE_S,
    INITIAL_IODINE_CONCENTRATION,
    INITIAL_XENON_CONCENTRATION,
    XENON_REACTIVITY_WORTH_BETA,
    MAX_POISON_CONCENTRATION,
    REFERENCE_FUEL_TEMP_C,
    BASE_FUEL_TEMP_C,
    FUEL_HEATUP_AT_NOMINAL_POWER_C,
    FUEL_OVERHEAT_C_PER_MW,
    FUEL_TIME_CONSTANT_S,
    MAX_FUEL_TEMP_C,
    DOPPLER_COEFFICIENT_BETA_PER_C,
    MAX_HEAT_REMOVAL_MW,
    MAX_FRAME_DT_S
} from '../config.js';
import { clamp, finiteOr } from './math_utils.js';

/**
 * Rdzeń reaktora: bilans mocy cieplnej, kinetyka neutronowa, zatrucie Xe-135/I-135
 * oraz ujemne sprzężenie temperaturowe (efekt Dopplera). Klasa nie odwołuje się
 * do DOM ani Canvas – wykonuje wyłącznie obliczenia w kroku czasowym dt (s).
 */
export class ReactorCore {
    constructor() {
        this.thermalPowerMW = INITIAL_THERMAL_POWER_MW;
        this.iodineConcentration = INITIAL_IODINE_CONCENTRATION;
        this.xenonConcentration = INITIAL_XENON_CONCENTRATION;
        this.fuelTemperatureC = this.calculateTargetFuelTemp(INITIAL_THERMAL_POWER_MW, MAX_HEAT_REMOVAL_MW);
        this.reactivityBeta = 0;
        this.netReactivityBeta = 0;
    }

    /**
     * Wykonuje jeden krok symulacji fizycznej.
     * @param {number} dt Krok czasowy (s), ograniczony do MAX_FRAME_DT_S
     * @param {number} externalReactivityBeta Suma wkładów prętów i przestrzeni parowej (β)
     * @param {number} maxHeatRemovalMW Zdolność odbioru ciepła przez chłodziwo (MW)
     */
    update(dt, externalReactivityBeta, maxHeatRemovalMW) {
        const step = clamp(dt, 0, MAX_FRAME_DT_S);
        const powerRatio = this.thermalPowerMW / MAX_THERMAL_POWER_MW;

        // Równania różniczkowe zatrucia ksenonowego (stężenia znormalizowane do p = 1):
        // dI/dt  = λ_I * p − λ_I * I
        // dXe/dt = γ_Xe * p + λ_I * I − (λ_Xe + σ_Xe * φ(p)) * Xe
        const iodineDelta = LAMBDA_IODINE_135_S * (powerRatio - this.iodineConcentration);
        const xenonDelta = (XENON_DIRECT_YIELD * powerRatio)
            + (LAMBDA_IODINE_135_S * this.iodineConcentration)
            - ((LAMBDA_XENON_135_S + XENON_BURNUP_RATE_S * powerRatio) * this.xenonConcentration);
        this.iodineConcentration = clamp(this.iodineConcentration + iodineDelta * step, 0, MAX_POISON_CONCENTRATION);
        this.xenonConcentration = clamp(this.xenonConcentration + xenonDelta * step, 0, MAX_POISON_CONCENTRATION);

        // Bezwładność cieplna paliwa i ujemny współczynnik Dopplera
        const targetFuelTemp = this.calculateTargetFuelTemp(this.thermalPowerMW, maxHeatRemovalMW);
        const fuelBlend = clamp(step / FUEL_TIME_CONSTANT_S, 0, 1);
        this.fuelTemperatureC = clamp(
            this.fuelTemperatureC + (targetFuelTemp - this.fuelTemperatureC) * fuelBlend,
            0,
            MAX_FUEL_TEMP_C
        );

        const external = finiteOr(externalReactivityBeta, 0);
        this.reactivityBeta = CORE_EXCESS_REACTIVITY_BETA
            + external
            + this.getXenonReactivityBeta()
            + this.getDopplerReactivityBeta();
        this.netReactivityBeta = finiteOr(this.reactivityBeta, 0);

        // Uproszczona kinetyka punktowa z jedną grupą neutronów opóźnionych (ρ wyrażone w β):
        // dla ρ_β < 1 okres T = (1 − ρ_β) / (λ * ρ_β), stąd dP/dt = P * λ * ρ_β / (1 − ρ_β);
        // przy ρ_β ≥ 1 (krytyczność natychmiastowa) tempo wzrostu ogranicza MAX_POWER_GROWTH_RATE_PER_S.
        let growthRate;
        if (this.netReactivityBeta >= 1 - REACTIVITY_SINGULARITY_EPSILON) {
            growthRate = MAX_POWER_GROWTH_RATE_PER_S;
        } else {
            growthRate = DELAYED_NEUTRON_DECAY_S * this.netReactivityBeta / (1 - this.netReactivityBeta);
        }
        growthRate = clamp(growthRate, -MAX_POWER_DECAY_RATE_PER_S, MAX_POWER_GROWTH_RATE_PER_S);

        const nextPower = this.thermalPowerMW * Math.exp(growthRate * step);
        this.thermalPowerMW = clamp(
            finiteOr(nextPower, INITIAL_THERMAL_POWER_MW),
            0,
            MAX_THERMAL_POWER_MW * OVERPOWER_FACTOR
        );
    }

    /** Wkład zatrucia Xe-135 do reaktywności (β). */
    getXenonReactivityBeta() {
        return clamp(this.xenonConcentration, 0, MAX_POISON_CONCENTRATION) * XENON_REACTIVITY_WORTH_BETA;
    }

    /** Wkład efektu Dopplera do reaktywności (β). */
    getDopplerReactivityBeta() {
        return (clamp(this.fuelTemperatureC, 0, MAX_FUEL_TEMP_C) - REFERENCE_FUEL_TEMP_C) * DOPPLER_COEFFICIENT_BETA_PER_C;
    }

    /** Docelowa temperatura paliwa na podstawie mocy i zdolności odbioru ciepła (°C). */
    calculateTargetFuelTemp(thermalPowerMW, maxHeatRemovalMW) {
        const power = clamp(finiteOr(thermalPowerMW, 0), 0, MAX_THERMAL_POWER_MW * OVERPOWER_FACTOR);
        const cooling = finiteOr(maxHeatRemovalMW, MAX_HEAT_REMOVAL_MW);
        const heatDeficit = Math.max(0, power - cooling);
        return clamp(
            BASE_FUEL_TEMP_C
            + (power / MAX_THERMAL_POWER_MW) * FUEL_HEATUP_AT_NOMINAL_POWER_C
            + heatDeficit * FUEL_OVERHEAT_C_PER_MW,
            0,
            MAX_FUEL_TEMP_C
        );
    }
}
