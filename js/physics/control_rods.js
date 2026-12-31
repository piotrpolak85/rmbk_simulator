import {
    ROD_GROUP_COUNT,
    INITIAL_ROD_WITHDRAWAL_PERCENT,
    ROD_SPEED_PERCENT_PER_S,
    GRAPHITE_TIP_LENGTH_PERCENT,
    WATER_GAP_LENGTH_PERCENT,
    GRAPHITE_DISPLACEMENT_REACTIVITY_BETA,
    BORON_REACTIVITY_WORTH_BETA,
    MAX_FRAME_DT_S
} from '../config.js';
import { clamp, finiteOr } from './math_utils.js';

/**
 * Model grup prętów sterujących RBMK-1000 z grafitowymi wypieraczami.
 * Głębokość wsunięcia (insertionPercent): 0% = pręt całkowicie wyciągnięty,
 * 100% = całkowicie wsunięty. Wsuwanie zaczyna się od grafitowego wypieracza,
 * który wypiera wodę z kanału i lokalnie podnosi reaktywność (dodatni współczynnik
 * pary), zanim do strefy aktywnej dotrze absorber z węgliku boru.
 */
export class ControlRods {
    constructor() {
        const initialInsertion = 100 - INITIAL_ROD_WITHDRAWAL_PERCENT;
        this.groups = Array.from({ length: ROD_GROUP_COUNT }, () => ({
            insertionPercent: initialInsertion,
            targetWithdrawalPercent: INITIAL_ROD_WITHDRAWAL_PERCENT
        }));
        this.targetWithdrawalPercent = INITIAL_ROD_WITHDRAWAL_PERCENT;
        this.az5Triggered = false;
    }

    /** Ustawia zadane wysunięcie wszystkich grup prętów (%); po AZ-5 sterowanie jest zablokowane. */
    setTargetWithdrawal(percent) {
        if (this.az5Triggered) {
            return;
        }
        const value = clamp(percent, 0, 100);
        this.targetWithdrawalPercent = value;
        for (const group of this.groups) {
            group.targetWithdrawalPercent = value;
        }
    }

    /**
     * Ustawia zadane wysunięcie pojedynczej grupy prętów (%).
     * Aktualizuje średnią wartość zadaną dla całego zespołu (do suwaka głównego).
     * @param {number} groupIndex Indeks grupy (0..ROD_GROUP_COUNT-1)
     * @param {number} percent Zadane wysunięcie (%)
     * @returns {boolean} true, gdy ustawiono cel (false przy AZ-5 lub błędnym indeksie)
     */
    setGroupTargetWithdrawal(groupIndex, percent) {
        if (this.az5Triggered || !Number.isInteger(groupIndex) || groupIndex < 0 || groupIndex >= this.groups.length) {
            return false;
        }
        this.groups[groupIndex].targetWithdrawalPercent = clamp(percent, 0, 100);
        this.targetWithdrawalPercent = this.getAverageTargetWithdrawalPercent();
        return true;
    }

    /** Wyzwala AZ-5: wszystkie grupy dążą do pełnego wsunięcia (0% wysunięcia). */
    triggerAz5() {
        this.az5Triggered = true;
        this.targetWithdrawalPercent = 0;
        for (const group of this.groups) {
            group.targetWithdrawalPercent = 0;
        }
    }

    /** Średnie zadane wysunięcie grup (%) – wartość zadana dla suwaka głównego. */
    getAverageTargetWithdrawalPercent() {
        const total = this.groups.reduce(
            (sum, group) => sum + clamp(finiteOr(group.targetWithdrawalPercent, this.targetWithdrawalPercent), 0, 100),
            0
        );
        return finiteOr(total / this.groups.length, 0);
    }

    /** Przesuwa każdą grupę w kierunku jej wartości zadanej o krok dt (s); po AZ-5 wsuwa wszystkie do 100%. */
    update(dt) {
        const step = clamp(dt, 0, MAX_FRAME_DT_S);
        const maxDelta = ROD_SPEED_PERCENT_PER_S * step;

        for (const group of this.groups) {
            const groupTargetWithdrawal = this.az5Triggered
                ? 0
                : clamp(finiteOr(group.targetWithdrawalPercent, this.targetWithdrawalPercent), 0, 100);
            const targetInsertion = 100 - groupTargetWithdrawal;
            const current = clamp(finiteOr(group.insertionPercent, targetInsertion), 0, 100);
            const move = clamp(targetInsertion - current, -maxDelta, maxDelta);
            group.insertionPercent = clamp(current + move, 0, 100);
        }
    }

    /** Średnia głębokość wsunięcia wszystkich grup (%). */
    getAverageInsertionPercent() {
        const total = this.groups.reduce((sum, group) => sum + clamp(group.insertionPercent, 0, 100), 0);
        return finiteOr(total / this.groups.length, 0);
    }

    /** Średnie wysunięcie prętów (%) wyświetlane na pulpicie. */
    getAverageWithdrawalPercent() {
        return 100 - this.getAverageInsertionPercent();
    }

    /**
     * Reaktywność wnoszona przez pręty (β) jako średnia z wszystkich grup.
     * Dla pojedynczej grupy: ρ = ρ_grafit(d) + ρ_bor(d), gdzie
     * d – głębokość wsunięcia w %, ρ_grafit rośnie do GRAPHITE_TIP_LENGTH_PERCENT,
     * a ρ_bor zaczyna działać po pokonaniu szczeliny wodnej WATER_GAP_LENGTH_PERCENT.
     */
    calculateReactivityBeta() {
        const total = this.groups.reduce(
            (sum, group) => sum + this.calculateGroupReactivityBeta(group.insertionPercent),
            0
        );
        return finiteOr(total / this.groups.length, 0);
    }

    /** Reaktywność pojedynczej grupy w funkcji głębokości wsunięcia (%). */
    calculateGroupReactivityBeta(insertionPercent) {
        const insertion = clamp(insertionPercent, 0, 100);
        const graphiteFraction = clamp(insertion / GRAPHITE_TIP_LENGTH_PERCENT, 0, 1);
        const boronStart = GRAPHITE_TIP_LENGTH_PERCENT + WATER_GAP_LENGTH_PERCENT;
        const boronFraction = clamp((insertion - boronStart) / (100 - boronStart), 0, 1);

        return graphiteFraction * GRAPHITE_DISPLACEMENT_REACTIVITY_BETA
            + boronFraction * BORON_REACTIVITY_WORTH_BETA;
    }

    /** Sam wkład grafitowych wypieraczy (β) – pozwala obserwować skok przy AZ-5. */
    getGraphiteReactivityBeta() {
        const total = this.groups.reduce((sum, group) => {
            const fraction = clamp(group.insertionPercent, 0, 100) / GRAPHITE_TIP_LENGTH_PERCENT;
            return sum + clamp(fraction, 0, 1) * GRAPHITE_DISPLACEMENT_REACTIVITY_BETA;
        }, 0);
        return finiteOr(total / this.groups.length, 0);
    }

    /** Sam wkład absorbera z węgliku boru (β). */
    getBoronReactivityBeta() {
        const boronStart = GRAPHITE_TIP_LENGTH_PERCENT + WATER_GAP_LENGTH_PERCENT;
        const total = this.groups.reduce((sum, group) => {
            const fraction = (clamp(group.insertionPercent, 0, 100) - boronStart) / (100 - boronStart);
            return sum + clamp(fraction, 0, 1) * BORON_REACTIVITY_WORTH_BETA;
        }, 0);
        return finiteOr(total / this.groups.length, 0);
    }
}
