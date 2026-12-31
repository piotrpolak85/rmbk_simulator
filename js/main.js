// Warstwa interfejsu: obsługa pulpitu BŚU-4 i główna pętla symulacji.
// Fizyka znajduje się wyłącznie w js/physics/, a widok i dźwięk w js/ui/.
import { MAX_FRAME_DT_S, ROD_GROUP_COUNT, MCP_DISPLAY_COUNT } from './config.js';
import { ReactorCore } from './physics/reactor_core.js';
import { CoolingLoop } from './physics/cooling_loop.js';
import { ControlRods } from './physics/control_rods.js';
import { EmergencySystem } from './physics/emergency_system.js';
import { CanvasRenderer } from './ui/canvas_renderer.js';
import { Telemetry } from './ui/telemetry.js';
import { AudioEngine } from './ui/audio_engine.js';
import { Chernobyl1986 } from './scenarios/chernobyl_1986.js';

const doc = typeof document !== 'undefined' ? document : null;
const byId = (id) => (doc && typeof doc.getElementById === 'function' ? doc.getElementById(id) : null);

const reactorCore = new ReactorCore();
const coolingLoop = new CoolingLoop();
const controlRods = new ControlRods();
const emergencySystem = new EmergencySystem();

const canvasRenderer = new CanvasRenderer(byId('reactor-canvas'));
const telemetry = new Telemetry(doc);
const audioEngine = new AudioEngine();
const chernobyl1986 = new Chernobyl1986();

// Stan wyboru operatora na pulpicie (wyłącznie warstwa UI – nie wpływa bezpośrednio na fizykę)
const uiState = {
    selectedRodGroup: 0,
    selectedPumpIndex: 0,
    az5FlapOpen: false,
    gameMode: 'free',
    dispatchMessage: '',
    activeControlIds: new Set() // Identyfikatory suwaków aktualnie przeciąganych przez operatora
};

let elapsedSimSeconds = 0;
const powerHistory = [];
const reactivityHistory = [];
let historySampleSeconds = 0;

/** Bezpieczne podpięcie nasłuchu zdarzeń (działa również przy częściowym stubie DOM). */
function on(element, eventName, handler) {
    if (element && typeof element.addEventListener === 'function') {
        element.addEventListener(eventName, handler);
    }
}

/** Wybiera grupę prętów G1–G7 do indywidualnego sterowania. */
export function selectRodGroup(index) {
    if (!Number.isInteger(index) || index < 0 || index >= ROD_GROUP_COUNT) {
        return false;
    }
    uiState.selectedRodGroup = index;
    const inputGroupRods = byId('input-group-rods');
    if (inputGroupRods && controlRods.groups[index]) {
        inputGroupRods.value = String(Math.round(controlRods.groups[index].targetWithdrawalPercent));
    }
    return true;
}

/** Wybiera pompę MCP 1–8 do indywidualnego sterowania. */
export function selectPump(index) {
    if (!Number.isInteger(index) || index < 0 || index >= MCP_DISPLAY_COUNT) {
        return false;
    }
    uiState.selectedPumpIndex = index;
    const inputPumpSelected = byId('input-pump-selected');
    if (inputPumpSelected && coolingLoop.pumps[index]) {
        inputPumpSelected.value = String(Math.round(coolingLoop.pumps[index].targetPowerPercent));
    }
    return true;
}

/**
 * Otwiera lub zamyka metalową klapkę zabezpieczającą przycisk AZ-5.
 * Po zadziałaniu AZ-5 klapka pozostaje zamknięta (blokada mechaniczna).
 */
export function setAz5Flap(open, withSound = true) {
    const nextOpen = Boolean(open) && !controlRods.az5Triggered;
    const changed = nextOpen !== uiState.az5FlapOpen;
    uiState.az5FlapOpen = nextOpen;
    if (changed && withSound) {
        audioEngine.playFlap(nextOpen);
    }
    return uiState.az5FlapOpen;
}

/**
 * Wyzwala AZ-5 – wymaga uprzednio otwartej klapki zabezpieczającej.
 * Natychmiast synchronizuje suwak i odczyt z faktycznym wysunięciem prętów.
 */
export function triggerAz5() {
    if (controlRods.az5Triggered || !uiState.az5FlapOpen) {
        return false;
    }
    controlRods.triggerAz5();
    uiState.az5FlapOpen = false;
    audioEngine.playRelayClick();

    const inputRods = byId('input-rods');
    const withdrawal = controlRods.getAverageWithdrawalPercent();
    if (inputRods) {
        inputRods.disabled = true;
        inputRods.value = String(Math.round(withdrawal));
    }
    const lblRods = byId('lbl-rods');
    if (lblRods) {
        lblRods.textContent = String(Math.round(withdrawal));
    }
    const btnAz5 = byId('btn-az5');
    if (btnAz5) {
        btnAz5.disabled = true;
        btnAz5.textContent = 'AZ-5 AKTYWNE!';
    }
    return true;
}

/** Przekłada zdarzenia z modelu awaryjnego na dźwięki Web Audio API (raz na klatkę). */
export function processEmergencyEvents() {
    const events = emergencySystem.drainEvents();
    for (const event of events) {
        if (event.type === 'channelRupture') {
            audioEngine.playRupture();
        } else if (event.type === 'pumpTrip') {
            audioEngine.playBreakerTrip();
        } else if (event.type === 'steamExplosion') {
            audioEngine.playExplosion();
        }
    }
    return events.length;
}

// === Podpięcie elementów pulpitu (wykonywane tylko w środowisku z DOM) ===
const inputRods = byId('input-rods');
const inputPumps = byId('input-pumps');
const inputGroupRods = byId('input-group-rods');
const inputPumpSelected = byId('input-pump-selected');
const inputFeedwater = byId('input-feedwater');
const btnAz5 = byId('btn-az5');
const btnAz5Flap = byId('btn-az5-flap');
const az5FlapCover = byId('az5-flap-cover');
const btnPumpToggle = byId('btn-pump-toggle');
const btnPumpReset = byId('btn-pump-reset');
const btnAudio = byId('btn-audio');
const reactorCanvas = byId('reactor-canvas');

if (inputRods) {
    on(inputRods, 'input', (e) => {
        controlRods.setTargetWithdrawal(Number(e.target.value));
    });
}

if (inputGroupRods) {
    on(inputGroupRods, 'input', (e) => {
        controlRods.setGroupTargetWithdrawal(uiState.selectedRodGroup, Number(e.target.value));
    });
}

if (inputPumps) {
    on(inputPumps, 'input', (e) => {
        coolingLoop.setPumpPower(Number(e.target.value));
    });
}

if (inputPumpSelected) {
    on(inputPumpSelected, 'input', (e) => {
        coolingLoop.setPumpTargetPower(uiState.selectedPumpIndex, Number(e.target.value));
    });
}

if (inputFeedwater) {
    on(inputFeedwater, 'input', (e) => {
        coolingLoop.setFeedwaterValve(Number(e.target.value));
    });
}

// Ochrona suwaków przed nadpisaniem podczas przeciągania + dźwięk przekaźnika po puszczeniu
const sliderIds = ['input-rods', 'input-group-rods', 'input-pumps', 'input-pump-selected', 'input-feedwater'];
for (const id of sliderIds) {
    const slider = byId(id);
    on(slider, 'pointerdown', () => {
        uiState.activeControlIds.add(id);
        audioEngine.unlock();
    });
    on(slider, 'change', () => {
        uiState.activeControlIds.delete(id);
        audioEngine.playRelayClick();
    });
}
on(typeof window !== 'undefined' ? window : doc, 'pointerup', () => uiState.activeControlIds.clear());
on(typeof window !== 'undefined' ? window : doc, 'pointercancel', () => uiState.activeControlIds.clear());
on(typeof window !== 'undefined' ? window : doc, 'blur', () => uiState.activeControlIds.clear());

/** Przełącza tryb swobodny i scenariusz, stosując stan początkowy scenariusza. */
export function setGameMode(mode) {
    uiState.gameMode = mode === 'chernobyl' ? 'chernobyl' : 'free';
    powerHistory.length = 0;
    reactivityHistory.length = 0;
    historySampleSeconds = 0;
    if (uiState.gameMode === 'chernobyl') {
        chernobyl1986.applyInitialState(reactorCore, coolingLoop, controlRods);
        uiState.dispatchMessage = chernobyl1986.update(0);
    } else {
        chernobyl1986.applyFreeState(reactorCore, coolingLoop, controlRods);
        uiState.dispatchMessage = '';
    }
    return uiState.gameMode;
}

const modeSelect = byId('game-mode');
on(modeSelect, 'change', (event) => {
    audioEngine.unlock();
    setGameMode(event.target.value);
});

// Przyciski wyboru grup prętów G1–G7 na szynie telemetrii
for (let i = 0; i < ROD_GROUP_COUNT; i++) {
    on(byId(`rod-group-btn-${i}`), 'click', () => {
        audioEngine.unlock();
        if (selectRodGroup(i)) {
            audioEngine.playRelayClick();
        }
    });
}

// Przyciski wyboru pomp MCP 1–8 na szynie telemetrii
for (let i = 0; i < MCP_DISPLAY_COUNT; i++) {
    on(byId(`mcp-btn-${i}`), 'click', () => {
        audioEngine.unlock();
        if (selectPump(i)) {
            audioEngine.playRelayClick();
        }
    });
}

if (btnPumpToggle) {
    on(btnPumpToggle, 'click', () => {
        audioEngine.unlock();
        const pump = coolingLoop.pumps[uiState.selectedPumpIndex];
        if (!pump || pump.tripped) {
            return;
        }
        const running = pump.targetPowerPercent < 1;
        coolingLoop.setPumpRunning(uiState.selectedPumpIndex, running);
        audioEngine.playRelayClick();
    });
}

if (btnPumpReset) {
    on(btnPumpReset, 'click', () => {
        audioEngine.unlock();
        const resetOk = coolingLoop.resetPumpTrip(uiState.selectedPumpIndex);
        audioEngine.playRelayClick();
        if (!resetOk) {
            // Dodatkowy, cichy sygnał nieskutecznej próby resetu przy trwającej kawitacji
            audioEngine.playTone({ frequency: 220, duration: 0.12, type: 'square', gain: 0.06 });
        }
    });
}

on(btnAz5Flap, 'click', () => {
    audioEngine.unlock();
    setAz5Flap(!uiState.az5FlapOpen);
});

on(az5FlapCover, 'click', () => {
    audioEngine.unlock();
    setAz5Flap(true);
});

on(btnAz5, 'click', () => {
    audioEngine.unlock();
    triggerAz5();
});

on(btnAudio, 'click', () => {
    audioEngine.toggleEnabled();
    if (audioEngine.enabled) {
        audioEngine.playRelayClick();
    }
});

// Wybór grupy prętu lub pompy kliknięciem bezpośrednio na schemacie Canvas
on(reactorCanvas, 'click', (e) => {
    audioEngine.unlock();
    if (!reactorCanvas || typeof reactorCanvas.getBoundingClientRect !== 'function') {
        return;
    }
    const rect = reactorCanvas.getBoundingClientRect();
    if (!rect || !(rect.width > 0) || !(rect.height > 0)) {
        return;
    }
    const x = ((e.clientX - rect.left) * reactorCanvas.width) / rect.width;
    const y = ((e.clientY - rect.top) * reactorCanvas.height) / rect.height;

    const pumpIndex = canvasRenderer.pickPump(x, y);
    if (pumpIndex >= 0) {
        selectPump(pumpIndex);
        audioEngine.playRelayClick();
        return;
    }
    const rodGroup = canvasRenderer.pickControlRod(x, y);
    if (rodGroup >= 0) {
        selectRodGroup(rodGroup);
        audioEngine.playRelayClick();
    }
});

// Skróty klawiszowe pulpitu (dokumentacja w README.md)
const keyTarget = typeof window !== 'undefined' && typeof window.addEventListener === 'function' ? window : doc;
on(keyTarget, 'keydown', (e) => {
    if (!e || e.ctrlKey || e.altKey || e.metaKey) {
        return;
    }
    audioEngine.unlock();
    const key = typeof e.key === 'string' ? e.key : '';

    if (key === 'm' || key === 'M') {
        audioEngine.toggleEnabled();
        return;
    }
    if (key >= '1' && key <= '7') {
        if (selectRodGroup(Number(key) - 1)) {
            audioEngine.playRelayClick();
        }
        return;
    }
    if (key === 'a' || key === 'A') {
        const opened = setAz5Flap(!uiState.az5FlapOpen);
        if (opened && btnAz5 && !btnAz5.disabled && typeof btnAz5.focus === 'function') {
            btnAz5.focus();
        }
        return;
    }
    // Spacja wyzwala AZ-5 wyłącznie przy otwartej klapce (zabezpieczenie przed przypadkowym uruchomieniem)
    if ((key === ' ' || e.code === 'Space') && uiState.az5FlapOpen && !controlRods.az5Triggered) {
        if (typeof e.preventDefault === 'function') {
            e.preventDefault();
        }
        triggerAz5();
    }
});

/**
 * Jeden krok symulacji fizycznej: pręty → obieg chłodzenia → stany awaryjne → rdzeń.
 * Kolejność gwarantuje spójność przepływu, wrzenia, przestrzeni parowej i reaktywności.
 */
export function updatePhysics(dt) {
    const step = Math.min(Math.max(Number.isFinite(dt) ? dt : 0, 0), MAX_FRAME_DT_S);

    controlRods.update(step);
    coolingLoop.update(step, reactorCore.thermalPowerMW);
    emergencySystem.update(step, reactorCore, coolingLoop);

    const externalReactivityBeta = controlRods.calculateReactivityBeta()
        + coolingLoop.getVoidReactivityBeta()
        + emergencySystem.getReactivityModifierBeta();
    reactorCore.update(step, externalReactivityBeta, coolingLoop.getMaxHeatRemovalMW());
}

/** Zwraca bieżący stan symulacji dla warstwy widoku, dźwięku i testów. */
export function getSimulationState() {
    return {
        reactorCore,
        coolingLoop,
        controlRods,
        emergencySystem,
        elapsedSimSeconds,
        powerHistory,
        reactivityHistory,
        selectedRodGroup: uiState.selectedRodGroup,
        selectedPumpIndex: uiState.selectedPumpIndex
    };
}

/** Zwraca stan wyboru interfejsu (pomocniczo dla testów i diagnostyki). */
export function getUiState() {
    return uiState;
}

/** Główna pętla z ograniczeniem kroku czasowym (odporność na skoki klatek). */
export function loop(currentTime) {
    const safeTime = Number.isFinite(currentTime) ? currentTime : lastTime;
    const dt = Math.min(Math.max((safeTime - lastTime) / 1000, 0), MAX_FRAME_DT_S);
    lastTime = safeTime;
    elapsedSimSeconds += dt;

    updatePhysics(dt);
    if (uiState.gameMode === 'chernobyl') {
        uiState.dispatchMessage = chernobyl1986.update(dt);
    }
    historySampleSeconds += dt;
    if (historySampleSeconds >= 1) {
        historySampleSeconds = 0;
        powerHistory.push(reactorCore.thermalPowerMW);
        reactivityHistory.push(reactorCore.netReactivityBeta);
        if (powerHistory.length > 120) {
            powerHistory.shift();
            reactivityHistory.shift();
        }
    }
    processEmergencyEvents();

    const state = getSimulationState();
    canvasRenderer.render(state);
    telemetry.update(reactorCore, coolingLoop, controlRods, elapsedSimSeconds, emergencySystem, {
        selectedRodGroup: uiState.selectedRodGroup,
        selectedPumpIndex: uiState.selectedPumpIndex,
        az5FlapOpen: uiState.az5FlapOpen,
        audioEnabled: audioEngine.enabled,
        activeControlIds: uiState.activeControlIds
    });
    audioEngine.update(state);

    if (typeof requestAnimationFrame === 'function') {
        requestAnimationFrame(loop);
    }
}

const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
let lastTime = now;

if (typeof requestAnimationFrame === 'function') {
    requestAnimationFrame(loop);
} else {
    // Środowisko bez requestAnimationFrame (np. testy w Node.js) – pojedyncza klatka
    loop(now + 16);
}
