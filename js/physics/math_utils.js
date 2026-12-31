// Czysto matematyczne funkcje pomocnicze warstwy fizycznej (bez odwołań do DOM/Canvas).

/**
 * Ogranicza wartość do przedziału [min, max]; dla NaN/Infinity zwraca min.
 * @param {number} value Wartość wejściowa
 * @param {number} min Dolne ograniczenie
 * @param {number} max Górne ograniczenie
 * @returns {number}
 */
export function clamp(value, min, max) {
    const safe = Number.isFinite(value) ? value : min;
    return Math.min(max, Math.max(min, safe));
}

/**
 * Zwraca wartość liczbową lub bezpieczny zamiennik, gdy wejście jest nieprawidłowe.
 * @param {number} value Wartość wejściowa
 * @param {number} fallback Wartość zapasowa
 * @returns {number}
 */
export function finiteOr(value, fallback) {
    return Number.isFinite(value) ? value : fallback;
}
