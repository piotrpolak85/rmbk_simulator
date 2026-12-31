import {
    MAX_THERMAL_POWER_MW,
    OVERPOWER_FACTOR,
    MCP_DISPLAY_COUNT,
    FUEL_CHANNEL_COUNT,
    ALARM_FUEL_OVERHEAT_C,
    ALARM_CRITICAL_REACTIVITY_BETA,
    ALARM_BOILING_VOID_FRACTION,
    ALARM_FEEDWATER_LEVEL_PERCENT,
    CAVITATION_ACTIVE_THRESHOLD
} from '../config.js';
import { clamp, finiteOr } from '../physics/math_utils.js';

// Parametry syntezy dźwięku Web Audio API (warstwa widoku – brak plików zewnętrznych)
const MASTER_VOLUME = 0.32;                 // Główna głośność wyjściowa
const NOISE_BUFFER_SECONDS = 2;             // Długość zapętlonego bufora szumu (s)
const PUMP_NOISE_MAX_GAIN = 0.28;           // Maksymalna głośność szumu wirników przy 100% mocy pomp
const PUMP_HUM_MAX_GAIN = 0.08;             // Głośność szumu elektromagnetycznego silników MCP
const PUMP_HUM_BASE_HZ = 42;                // Częstotliwość bazowa przydźwięku silnika (Hz)
const CAVITATION_MAX_GAIN = 0.26;           // Głośność trzasków kawitacji przy pełnej kawitacji
const STEAM_HISS_MAX_GAIN = 0.16;           // Głośność syku pary z rozerwanych kanałów
const WARNING_BEEP_INTERVAL_S = 0.62;       // Odstęp sygnałów ostrzegawczych (s)
const CRITICAL_BEEP_INTERVAL_S = 0.3;       // Odstęp sygnałów krytycznych (s)
const ALARM_BEEP_DURATION_S = 0.16;         // Długość pojedynczego sygnału alarmowego (s)
const WARNING_BEEP_HZ = 660;                // Częstotliwość alarmu ostrzegawczego (Hz)
const CRITICAL_BEEP_HIGH_HZ = 880;          // Górny ton dwudźwięku krytycznego (Hz)
const CRITICAL_BEEP_LOW_HZ = 620;           // Dolny ton dwudźwięku krytycznego (Hz)

/**
 * Proceduralny silnik dźwięku w Web Audio API (bez zewnętrznych plików audio).
 * Generuje szum pomp MCP, trzaski kawitacji, syk uciekającej pary, alarmy dźwiękowe,
 * kliknięcia przekaźników / wyłączników, dźwięk klapki AZ-5 oraz eksplozję parową.
 *
 * Kontekst AudioContext jest tworzony i wznawiany leniwie po geście użytkownika
 * (`unlock()`), zgodnie z polityką autoplay przeglądarek. W środowisku bez Web Audio
 * API (np. Node.js) wszystkie metody są bezpiecznymi operacjami pustymi.
 */
export class AudioEngine {
    constructor() {
        this.ctx = null;
        this.enabled = true;          // Flaga wyciszenia (przycisk DŹWIĘK / klawisz M)
        this.initialized = false;     // Czy graf węzłów audio został zbudowany
        this.masterGain = null;       // Węzeł głośności głównej
        this.compressor = null;       // Kompresor dynamiki chroniący przed przesterowaniem

        this.whiteNoiseBuffer = null;
        this.brownNoiseBuffer = null;

        // Stałe źródła i filtry pracy ciągłej (tworzone raz, modulowane parametrami)
        this.pumpNoiseFilter = null;
        this.pumpNoiseGain = null;
        this.pumpHumOsc = null;
        this.pumpHumGain = null;
        this.cavitationFilter = null;
        this.cavitationGain = null;
        this.hissGain = null;

        this.nextAlarmTime = 0;       // Czas (ctx.currentTime) kolejnego sygnału alarmu
        this.alarmToggle = false;     // Przełącznik tonu wysokiego/niskiego w alarmie krytycznym
    }

    /** Pobiera konstruktor AudioContext dostępny w przeglądarce (lub null w Node.js). */
    getAudioContextClass() {
        if (typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext)) {
            return window.AudioContext || window.webkitAudioContext;
        }
        if (typeof globalThis !== 'undefined' && globalThis.AudioContext) {
            return globalThis.AudioContext;
        }
        return null;
    }

    /**
     * Inicjalizuje graf Web Audio API (wywoływane leniwie przy pierwszym geście).
     * @returns {boolean} true, gdy kontekst audio jest dostępny
     */
    init() {
        if (this.initialized && this.ctx) {
            return true;
        }
        const AudioContextClass = this.getAudioContextClass();
        if (!AudioContextClass) {
            return false;
        }

        try {
            this.ctx = new AudioContextClass();
            const ctx = this.ctx;

            // Wyjście: masterGain -> kompresor dynamiki -> wyjście głośnikowe
            this.masterGain = ctx.createGain();
            this.masterGain.gain.value = this.enabled ? MASTER_VOLUME : 0;
            this.compressor = typeof ctx.createDynamicsCompressor === 'function'
                ? ctx.createDynamicsCompressor()
                : null;
            if (this.compressor) {
                this.compressor.threshold.value = -14;
                this.compressor.knee.value = 12;
                this.compressor.ratio.value = 4;
                this.compressor.attack.value = 0.005;
                this.compressor.release.value = 0.2;
                this.masterGain.connect(this.compressor);
                this.compressor.connect(ctx.destination);
            } else {
                this.masterGain.connect(ctx.destination);
            }

            // Bufory szumu białego i brązowego generowane proceduralnie
            this.whiteNoiseBuffer = this.createNoiseBuffer('white');
            this.brownNoiseBuffer = this.createNoiseBuffer('brown');

            // 1. Szum obrotów pomp MCP (szum brązowy przez filtr dolnoprzepustowy)
            const pumpNoise = ctx.createBufferSource();
            pumpNoise.buffer = this.brownNoiseBuffer;
            pumpNoise.loop = true;
            this.pumpNoiseFilter = ctx.createBiquadFilter();
            this.pumpNoiseFilter.type = 'lowpass';
            this.pumpNoiseFilter.frequency.value = 180;
            this.pumpNoiseGain = ctx.createGain();
            this.pumpNoiseGain.gain.value = 0;
            pumpNoise.connect(this.pumpNoiseFilter);
            this.pumpNoiseFilter.connect(this.pumpNoiseGain);
            this.pumpNoiseGain.connect(this.masterGain);
            pumpNoise.start();

            // 2. Przydźwięk elektromagnetyczny silników (fala trójkątna)
            this.pumpHumOsc = ctx.createOscillator();
            this.pumpHumOsc.type = 'triangle';
            this.pumpHumOsc.frequency.value = PUMP_HUM_BASE_HZ;
            this.pumpHumGain = ctx.createGain();
            this.pumpHumGain.gain.value = 0;
            this.pumpHumOsc.connect(this.pumpHumGain);
            this.pumpHumGain.connect(this.masterGain);
            this.pumpHumOsc.start();

            // 3. Trzaski i bulgot kawitacji (szum biały przez filtr pasmowy)
            const cavitationSource = ctx.createBufferSource();
            cavitationSource.buffer = this.whiteNoiseBuffer;
            cavitationSource.loop = true;
            this.cavitationFilter = ctx.createBiquadFilter();
            this.cavitationFilter.type = 'bandpass';
            this.cavitationFilter.frequency.value = 950;
            this.cavitationFilter.Q.value = 1.6;
            this.cavitationGain = ctx.createGain();
            this.cavitationGain.gain.value = 0;
            cavitationSource.connect(this.cavitationFilter);
            this.cavitationFilter.connect(this.cavitationGain);
            this.cavitationGain.connect(this.masterGain);
            cavitationSource.start();

            // 4. Syk pary wydobywającej się z rozerwanych kanałów (szum biały, górnoprzepustowy)
            const hissSource = ctx.createBufferSource();
            hissSource.buffer = this.whiteNoiseBuffer;
            hissSource.loop = true;
            const hissFilter = ctx.createBiquadFilter();
            hissFilter.type = 'highpass';
            hissFilter.frequency.value = 2400;
            this.hissGain = ctx.createGain();
            this.hissGain.gain.value = 0;
            hissSource.connect(hissFilter);
            hissFilter.connect(this.hissGain);
            this.hissGain.connect(this.masterGain);
            hissSource.start();

            this.initialized = true;
            return true;
        } catch (error) {
            this.ctx = null;
            this.initialized = false;
            return false;
        }
    }

    /** Tworzy zapętlony bufor szumu białego lub brązowego. */
    createNoiseBuffer(kind) {
        const ctx = this.ctx;
        const length = Math.max(1, Math.floor(ctx.sampleRate * NOISE_BUFFER_SECONDS));
        const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
        const data = buffer.getChannelData(0);
        let last = 0;
        for (let i = 0; i < length; i++) {
            const white = Math.random() * 2 - 1;
            if (kind === 'brown') {
                last = (last + 0.02 * white) / 1.02;
                data[i] = clamp(last * 3.5, -1, 1);
            } else {
                data[i] = white;
            }
        }
        return buffer;
    }

    /**
     * Odblokowuje dźwięk po geście użytkownika (kliknięcie, klawisz).
     * Zgodne z polityką autoplay Chrome/Firefox/Safari.
     */
    unlock() {
        if (!this.enabled) {
            return;
        }
        if (!this.init() || !this.ctx) {
            return;
        }
        if (this.ctx.state === 'suspended' && typeof this.ctx.resume === 'function') {
            try {
                const promise = this.ctx.resume();
                if (promise && typeof promise.catch === 'function') {
                    promise.catch(() => {});
                }
            } catch (error) {
                // Ignorujemy błędy wznawiania kontekstu (np. brak urządzenia audio)
            }
        }
    }

    /** Włącza lub wycisza dźwięk pulpitu. */
    setEnabled(flag) {
        this.enabled = Boolean(flag);
        if (this.enabled) {
            this.unlock();
        }
        if (this.ctx && this.masterGain) {
            this.setParamTarget(this.masterGain.gain, this.enabled ? MASTER_VOLUME : 0, 0.04);
        }
        return this.enabled;
    }

    /** Przełącza wyciszenie dźwięku; zwraca nowy stan `enabled`. */
    toggleEnabled() {
        return this.setEnabled(!this.enabled);
    }

    /** Bezpieczna zmiana wartości parametru AudioParam (z wygładzeniem). */
    setParamTarget(param, value, timeConstant = 0.08) {
        if (!param || !this.ctx) {
            return;
        }
        try {
            param.setTargetAtTime(value, this.ctx.currentTime, timeConstant);
        } catch (error) {
            param.value = value;
        }
    }

    /** Sprawdza, czy można teraz odtworzyć jednorazowy dźwięk (po odblokowaniu kontekstu). */
    canPlayEffect() {
        return Boolean(this.enabled && this.ctx && this.masterGain && this.initialized);
    }

    /**
     * Odtwarza pojedynczy impuls tonu (np. przekaźnik, alarm, dźwięk eksplozji).
     */
    playTone({ frequency, frequencyEnd = null, duration = 0.1, type = 'sine', gain = 0.1, delay = 0 }) {
        if (!this.canPlayEffect()) {
            return;
        }
        try {
            const ctx = this.ctx;
            const t0 = ctx.currentTime + Math.max(0, delay);
            const osc = ctx.createOscillator();
            const envelope = ctx.createGain();
            osc.type = type;
            osc.frequency.setValueAtTime(Math.max(1, frequency), t0);
            if (frequencyEnd !== null && frequencyEnd > 0) {
                osc.frequency.exponentialRampToValueAtTime(frequencyEnd, t0 + duration);
            }
            envelope.gain.setValueAtTime(0.0001, t0);
            envelope.gain.linearRampToValueAtTime(gain, t0 + Math.min(0.008, duration * 0.2));
            envelope.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
            osc.connect(envelope);
            envelope.connect(this.masterGain);
            osc.onended = () => {
                try {
                    osc.disconnect();
                    envelope.disconnect();
                } catch (error) { /* węzeł już rozłączony */ }
            };
            osc.start(t0);
            osc.stop(t0 + duration + 0.02);
        } catch (error) {
            // Brak obsługi błędów audio nie może przerwać symulacji
        }
    }

    /**
     * Odtwarza impuls szumu filtrowanego (kliknięcie przekaźnika, syk pary, huk eksplozji).
     */
    playNoiseBurst({
        duration = 0.1,
        filterType = 'bandpass',
        frequency = 1000,
        frequencyEnd = null,
        q = 1,
        gain = 0.2,
        delay = 0,
        brown = false
    }) {
        if (!this.canPlayEffect()) {
            return;
        }
        const buffer = brown ? this.brownNoiseBuffer : this.whiteNoiseBuffer;
        if (!buffer) {
            return;
        }
        try {
            const ctx = this.ctx;
            const t0 = ctx.currentTime + Math.max(0, delay);
            const source = ctx.createBufferSource();
            source.buffer = buffer;
            const filter = ctx.createBiquadFilter();
            filter.type = filterType;
            filter.Q.value = q;
            filter.frequency.setValueAtTime(frequency, t0);
            if (frequencyEnd !== null && frequencyEnd > 0) {
                filter.frequency.exponentialRampToValueAtTime(frequencyEnd, t0 + duration);
            }
            const envelope = ctx.createGain();
            envelope.gain.setValueAtTime(0.0001, t0);
            envelope.gain.linearRampToValueAtTime(gain, t0 + Math.min(0.012, duration * 0.15));
            envelope.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);

            source.connect(filter);
            filter.connect(envelope);
            envelope.connect(this.masterGain);
            source.onended = () => {
                try {
                    source.disconnect();
                    filter.disconnect();
                    envelope.disconnect();
                } catch (error) { /* węzeł już rozłączony */ }
            };
            source.start(t0);
            source.stop(t0 + duration + 0.03);
        } catch (error) {
            // Ignorujemy błędy syntezy – symulacja fizyki ma priorytet
        }
    }

    /** Dźwięk kliknięcia przekaźnika / przycisku pulpitu (krótki impuls + metaliczny dzwon). */
    playRelayClick() {
        this.playNoiseBurst({ duration: 0.025, filterType: 'bandpass', frequency: 2100, q: 2.5, gain: 0.28 });
        this.playTone({ frequency: 180, frequencyEnd: 95, duration: 0.04, type: 'triangle', gain: 0.14 });
    }

    /** Dźwięk ciężkiego wyłącznika / zadziałania zabezpieczenia pompy MCP. */
    playBreakerTrip() {
        this.playNoiseBurst({ duration: 0.06, filterType: 'lowpass', frequency: 900, gain: 0.42, brown: true });
        this.playNoiseBurst({ duration: 0.03, filterType: 'bandpass', frequency: 1500, q: 2, gain: 0.3, delay: 0.05 });
        this.playTone({ frequency: 120, frequencyEnd: 55, duration: 0.16, type: 'sine', gain: 0.25 });
    }

    /** Dźwięk otwarcia lub zamknięcia metalowej klapki zabezpieczającej AZ-5. */
    playFlap(isOpen) {
        this.playRelayClick();
        if (isOpen) {
            this.playNoiseBurst({ duration: 0.08, filterType: 'bandpass', frequency: 1300, frequencyEnd: 700, q: 1.5, gain: 0.2, delay: 0.05 });
            this.playTone({ frequency: 310, duration: 0.07, type: 'triangle', gain: 0.12, delay: 0.11 });
        } else {
            this.playTone({ frequency: 210, frequencyEnd: 85, duration: 0.13, type: 'sine', gain: 0.26, delay: 0.08 });
            this.playNoiseBurst({ duration: 0.05, filterType: 'lowpass', frequency: 700, gain: 0.25, delay: 0.08, brown: true });
        }
    }

    /** Gwałtowny upust pary przy rozerwaniu kanału paliwowego. */
    playRupture() {
        this.playNoiseBurst({ duration: 1.6, filterType: 'highpass', frequency: 1400, frequencyEnd: 3600, gain: 0.42 });
        this.playNoiseBurst({ duration: 0.5, filterType: 'lowpass', frequency: 320, gain: 0.35, brown: true });
        this.playTone({ frequency: 90, frequencyEnd: 40, duration: 0.45, type: 'sine', gain: 0.28 });
    }

    /** Huk eksplozji parowej: niskie uderzenie, szerokopasmowy rozbłysk i długie odbicie. */
    playExplosion() {
        this.playNoiseBurst({ duration: 4.5, filterType: 'lowpass', frequency: 1600, frequencyEnd: 65, q: 0.8, gain: 0.85, brown: true });
        this.playNoiseBurst({ duration: 1.4, filterType: 'bandpass', frequency: 900, frequencyEnd: 240, q: 0.7, gain: 0.45 });
        this.playTone({ frequency: 96, frequencyEnd: 24, duration: 3.2, type: 'sine', gain: 0.5 });
        for (let i = 0; i < 5; i++) {
            this.playNoiseBurst({
                duration: 0.12,
                filterType: 'bandpass',
                frequency: 500 + i * 180,
                q: 1.2,
                gain: 0.18,
                delay: 0.35 + i * 0.28
            });
        }
    }

    /**
     * Aktualizuje dźwięki ciągłe (pompy, kawitacja, syk pary) i harmonogram alarmów
     * na podstawie stanu symulacji. Wywoływane raz na klatkę z głównej pętli.
     * @param {object|null} soundState Obiekty { reactorCore, coolingLoop, controlRods, emergencySystem }
     */
    update(soundState) {
        if (!this.ctx || !this.initialized || !soundState) {
            return;
        }

        const { reactorCore, coolingLoop, controlRods, emergencySystem } = soundState;
        const pumps = Array.isArray(coolingLoop?.pumps) ? coolingLoop.pumps : [];
        let pumpPowerSum = 0;
        let maxCavitation = 0;
        let trippedCount = 0;

        for (let i = 0; i < Math.max(pumps.length, MCP_DISPLAY_COUNT); i++) {
            const pump = pumps[i];
            if (pump) {
                pumpPowerSum += clamp(finiteOr(pump.powerPercent, 0), 0, 100);
                maxCavitation = Math.max(maxCavitation, clamp(finiteOr(pump.cavitation, 0), 0, 1));
                if (pump.tripped) {
                    trippedCount++;
                }
            } else {
                pumpPowerSum += clamp(finiteOr(coolingLoop?.pumpPowerPercent, 0), 0, 100);
            }
        }
        const pumpRatio = clamp(pumpPowerSum / (100 * Math.max(pumps.length || MCP_DISPLAY_COUNT, 1)), 0, 1);

        // Szum pomp i przydźwięk silnika zależne od obrotów
        this.setParamTarget(this.pumpNoiseGain?.gain, PUMP_NOISE_MAX_GAIN * pumpRatio, 0.12);
        this.setParamTarget(this.pumpNoiseFilter?.frequency, 120 + pumpRatio * 340, 0.12);
        this.setParamTarget(this.pumpHumOsc?.frequency, PUMP_HUM_BASE_HZ + pumpRatio * 16, 0.12);
        this.setParamTarget(this.pumpHumGain?.gain, PUMP_HUM_MAX_GAIN * pumpRatio, 0.12);

        // Kawitacja – szum przypominający tłuczenie kamieni w wirniku (modulowana częstotliwość filtra)
        const cavitationActive = maxCavitation >= CAVITATION_ACTIVE_THRESHOLD;
        const cavitationLevel = cavitationActive ? maxCavitation : 0;
        this.setParamTarget(this.cavitationGain?.gain, CAVITATION_MAX_GAIN * cavitationLevel, 0.08);
        if (cavitationLevel > 0) {
            this.setParamTarget(this.cavitationFilter?.frequency, 800 + Math.random() * 550, 0.04);
        }

        // Syk pary z rozerwanych kanałów: słabnie wraz ze spadkiem ciśnienia do atmosferycznego
        const rupturedCount = clamp(finiteOr(emergencySystem?.rupturedChannelCount, 0), 0, FUEL_CHANNEL_COUNT);
        const pressureMPa = Math.max(0, finiteOr(coolingLoop?.steamPressureMPa, 0));
        const pressureFactor = clamp((pressureMPa - 0.15) / 7, 0.05, 1);
        const hissLevel = (rupturedCount / FUEL_CHANNEL_COUNT) * pressureFactor;
        this.setParamTarget(this.hissGain?.gain, STEAM_HISS_MAX_GAIN * hissLevel, 0.15);

        // Alarmy dźwiękowe: poziom krytyczny (dwudźwięk) i ostrzegawczy (pojedyncze pikanie)
        const fuelTempC = finiteOr(reactorCore?.fuelTemperatureC, 0);
        const reactivityBeta = finiteOr(reactorCore?.netReactivityBeta, 0);
        const voidFraction = clamp(finiteOr(coolingLoop?.voidFraction, 0), 0, 1);
        const levelPercent = finiteOr(coolingLoop?.separatorLevelPercent, 100);
        const az5Triggered = Boolean(controlRods?.az5Triggered);
        const steamExplosionProgress = clamp(finiteOr(emergencySystem?.steamExplosionProgress, 0), 0, 1);
        const powerMW = finiteOr(reactorCore?.thermalPowerMW, 0);

        const criticalAlarm = Boolean(emergencySystem?.steamExploded)
            || rupturedCount > 0
            || fuelTempC >= ALARM_FUEL_OVERHEAT_C
            || reactivityBeta >= ALARM_CRITICAL_REACTIVITY_BETA
            || steamExplosionProgress > 0.05
            || az5Triggered;

        const warningAlarm = !criticalAlarm && (
            cavitationActive
            || trippedCount > 0
            || voidFraction > ALARM_BOILING_VOID_FRACTION
            || levelPercent < ALARM_FEEDWATER_LEVEL_PERCENT
            || powerMW > MAX_THERMAL_POWER_MW
        );

        if (!this.enabled || this.ctx.state !== 'running') {
            return;
        }

        const now = this.ctx.currentTime;
        if (criticalAlarm || warningAlarm) {
            if (now >= this.nextAlarmTime) {
                if (criticalAlarm) {
                    const freq = this.alarmToggle ? CRITICAL_BEEP_HIGH_HZ : CRITICAL_BEEP_LOW_HZ;
                    this.alarmToggle = !this.alarmToggle;
                    this.playTone({ frequency: freq, duration: ALARM_BEEP_DURATION_S, type: 'square', gain: 0.09 });
                    this.nextAlarmTime = now + CRITICAL_BEEP_INTERVAL_S;
                } else {
                    this.playTone({ frequency: WARNING_BEEP_HZ, duration: ALARM_BEEP_DURATION_S, type: 'triangle', gain: 0.12 });
                    this.nextAlarmTime = now + WARNING_BEEP_INTERVAL_S;
                }
            }
        } else {
            this.nextAlarmTime = 0;
        }
    }
}
