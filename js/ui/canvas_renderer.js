import {
    MAX_THERMAL_POWER_MW,
    OVERPOWER_FACTOR,
    GRAPHITE_TIP_LENGTH_PERCENT,
    WATER_GAP_LENGTH_PERCENT,
    MAX_COOLANT_FLOW_M3H,
    ROD_GROUP_COUNT,
    MCP_DISPLAY_COUNT,
    FUEL_CHANNEL_COUNT,
    CAVITATION_ACTIVE_THRESHOLD,
    FEEDWATER_NORMAL_LEVEL_PERCENT,
    ALARM_FUEL_OVERHEAT_C,
    ALARM_BOILING_VOID_FRACTION
} from '../config.js';
import { clamp, finiteOr } from '../physics/math_utils.js';

// Przedziały kolorów temperatury paliwa (°C) dla gradientu kanałów paliwowych.
const FUEL_COLOR_STOPS = [
    [300, [38, 86, 155]],
    [700, [46, 168, 132]],
    [1000, [226, 165, 42]],
    [1400, [238, 82, 34]],
    [2200, [255, 226, 186]]
];

const CORE_CHANNEL_TOP = 118;
const CORE_CHANNEL_HEIGHT = 268;
const CHANNEL_X0 = 92;
const CHANNEL_STEP = 34;
const PUMP_Y = 442;
const PUMP_X0 = 478;
const PUMP_STEP = 34;

/**
 * Renderer widoku BŚU-4: przekrój rdzenia RBMK-1000 (kanały paliwowe, pręty
 * z grafitowymi wypieraczami, efekty rozerwań) oraz schemat obiegu chłodzenia
 * (indywidualne pompy MCP z kawitacją i wyłącznikami, zawór wody zasilającej,
 * poziom separatorów, separator pary z animacją bąbelków).
 * Klasa należy do warstwy widoku i korzysta z kontekstu Canvas 2D.
 */
export class CanvasRenderer {
    /** @param {HTMLCanvasElement|null} canvas Element <canvas> z pulpitu */
    constructor(canvas) {
        this.canvas = canvas;
        this.ctx = canvas && typeof canvas.getContext === 'function' ? canvas.getContext('2d') : null;
        this.historyCanvas = typeof document !== 'undefined'
            ? document.getElementById('history-canvas')
            : null;
        this.historyCtx = this.historyCanvas && typeof this.historyCanvas.getContext === 'function'
            ? this.historyCanvas.getContext('2d')
            : null;

        // Akumulatory animacji krokowej (brak skoków fazy przy zmianie prędkości przepływu lub pomp)
        this.lastRenderSimTime = null;
        this.flowPhase = 0;
        this.pumpAngles = Array(MCP_DISPLAY_COUNT).fill(0);
    }

    /**
     * Rysuje jedną klatkę symulacji.
     * @param {object} state Stan symulacji: { reactorCore, coolingLoop, controlRods, emergencySystem, elapsedSimSeconds, selectedRodGroup, selectedPumpIndex }
     */
    render(state) {
        if (!this.ctx || !state) {
            return;
        }

        const {
            reactorCore,
            coolingLoop,
            controlRods,
            emergencySystem,
            elapsedSimSeconds,
            powerHistory = [],
            reactivityHistory = [],
            selectedRodGroup = null,
            selectedPumpIndex = null
        } = state;
        const ctx = this.ctx;
        const width = this.canvas.width;
        const height = this.canvas.height;
        const time = finiteOr(elapsedSimSeconds, 0);
        const dtRender = this.lastRenderSimTime === null ? 0 : clamp(time - this.lastRenderSimTime, 0, 0.25);
        this.lastRenderSimTime = time;

        const powerMW = clamp(finiteOr(reactorCore?.thermalPowerMW, 0), 0, MAX_THERMAL_POWER_MW * OVERPOWER_FACTOR);
        const fuelTempC = clamp(finiteOr(reactorCore?.fuelTemperatureC, 300), 0, 2800);
        const voidFraction = clamp(finiteOr(coolingLoop?.voidFraction, 0), 0, 1);
        const pumpPowerPercent = clamp(finiteOr(coolingLoop?.pumpPowerPercent, 0), 0, 100);
        const flowM3h = clamp(finiteOr(coolingLoop?.coolantFlowM3h, 0), 0, MAX_COOLANT_FLOW_M3H);
        const flowRatio = flowM3h / MAX_COOLANT_FLOW_M3H;
        const groups = Array.isArray(controlRods?.groups) ? controlRods.groups : [];
        const az5Triggered = Boolean(controlRods?.az5Triggered);
        const rupturedFlags = Array.isArray(emergencySystem?.channelRuptured) ? emergencySystem.channelRuptured : [];
        const rupturedCount = clamp(finiteOr(emergencySystem?.rupturedChannelCount, 0), 0, FUEL_CHANNEL_COUNT);
        const steamExploded = Boolean(emergencySystem?.steamExploded);
        const steamExplosionProgress = clamp(finiteOr(emergencySystem?.steamExplosionProgress, 0), 0, 1);
        const cavitatingCount = clamp(finiteOr(emergencySystem?.cavitatingPumpCount, 0), 0, MCP_DISPLAY_COUNT);

        this.flowPhase += dtRender * (12 + flowRatio * 90);

        ctx.clearRect(0, 0, width, height);
        ctx.textBaseline = 'alphabetic';
        this.drawBackground(width, height);
        this.drawHeader(width, powerMW, voidFraction, az5Triggered || steamExploded);
        this.drawTemperatureScale(fuelTempC);
        this.drawCore(fuelTempC, voidFraction, time, flowRatio, rupturedFlags, steamExploded);
        this.drawControlRods(groups, time, az5Triggered, selectedRodGroup);
        this.drawCoolingLoop(coolingLoop, voidFraction, pumpPowerPercent, flowRatio, time, dtRender, selectedPumpIndex);
        this.drawEmergencyOverlay(width, height, time, rupturedCount, steamExploded, steamExplosionProgress);
        this.drawHistoryChart(powerHistory, reactivityHistory);
        this.drawFooter(
            width,
            height,
            powerMW,
            fuelTempC,
            flowM3h,
            voidFraction,
            az5Triggered,
            rupturedCount,
            cavitatingCount,
            steamExploded,
            steamExplosionProgress
        );
        ctx.textBaseline = 'alphabetic';
    }

    /** Tło schematu z delikatną siatką techniczną. */
    drawBackground(width, height) {
        const ctx = this.ctx;
        ctx.fillStyle = '#0c1014';
        ctx.fillRect(0, 0, width, height);

        ctx.strokeStyle = 'rgba(90, 110, 125, 0.12)';
        ctx.lineWidth = 1;
        for (let x = 0; x <= width; x += 25) {
            ctx.beginPath();
            ctx.moveTo(x, 0);
            ctx.lineTo(x, height);
            ctx.stroke();
        }
        for (let y = 0; y <= height; y += 25) {
            ctx.beginPath();
            ctx.moveTo(0, y);
            ctx.lineTo(width, y);
            ctx.stroke();
        }
    }

    /** Górny pasek tytułowy z odczytem mocy i udziału pary. */
    drawHeader(width, powerMW, voidFraction, alarmHeader) {
        const ctx = this.ctx;
        ctx.fillStyle = '#161d24';
        ctx.fillRect(0, 0, width, 34);
        ctx.strokeStyle = '#394650';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(0, 34);
        ctx.lineTo(width, 34);
        ctx.stroke();

        ctx.font = 'bold 13px "Courier New", monospace';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#d8a93a';
        ctx.textAlign = 'left';
        ctx.fillText('BŚU-4 // SCHEMAT BLOKOWY RDZENIA I OBIEGU', 14, 17);

        ctx.font = '12px "Courier New", monospace';
        ctx.fillStyle = alarmHeader ? '#ff6b66' : '#9fb3c4';
        ctx.textAlign = 'right';
        ctx.fillText(
            `MOC: ${Math.round(powerMW)} MW   |   PARA: ${(voidFraction * 100).toFixed(1)} %`,
            width - 14,
            17
        );
        ctx.textBaseline = 'alphabetic';
    }

    /** Pionowa skala temperatury paliwa po lewej stronie rdzenia. */
    drawTemperatureScale(fuelTempC) {
        const ctx = this.ctx;
        const x = 52;
        const y = CORE_CHANNEL_TOP;
        const barHeight = CORE_CHANNEL_HEIGHT;

        for (let i = 0; i < barHeight; i++) {
            const tempC = 2200 - (i / barHeight) * 1900;
            const [r, g, b] = this.fuelColor(tempC);
            ctx.fillStyle = `rgb(${r}, ${g}, ${b})`;
            ctx.fillRect(x, y + i, 8, 1);
        }
        ctx.strokeStyle = '#5a6470';
        ctx.lineWidth = 1;
        ctx.strokeRect(x, y, 8, barHeight);

        // Wskaźnik aktualnej temperatury paliwa (między podpisami a paskiem skali)
        const markerY = y + clamp((2200 - fuelTempC) / 1900, 0, 1) * barHeight;
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.moveTo(x - 2, markerY);
        ctx.lineTo(x - 7, markerY - 4);
        ctx.lineTo(x - 7, markerY + 4);
        ctx.closePath();
        ctx.fill();

        ctx.font = '10px "Courier New", monospace';
        ctx.fillStyle = '#9fb3c4';
        ctx.textAlign = 'right';
        ctx.fillText('2200°C', 40, y + 6);
        ctx.fillText('1200°C', 40, y + barHeight * 0.53);
        ctx.fillText('300°C', 40, y + barHeight - 4);
        ctx.textAlign = 'left';
    }

    /** Blok grafitowy, kanały paliwowe (w tym rozerwane) i kolektory wody/pary. */
    drawCore(fuelTempC, voidFraction, time, flowRatio, rupturedFlags, steamExploded) {
        const ctx = this.ctx;
        const blockX = 66;
        const blockY = 66;
        const blockW = 298;
        const blockH = 370;

        // Grafitowy moderator
        ctx.fillStyle = steamExploded ? '#3a221d' : '#262725';
        ctx.fillRect(blockX, blockY, blockW, blockH);
        ctx.strokeStyle = steamExploded ? '#b04a3a' : '#6a6f68';
        ctx.lineWidth = 3;
        ctx.strokeRect(blockX, blockY, blockW, blockH);

        // Kolektor parowo-wodny (góra) i kolektor wody zasilającej (dół)
        ctx.fillStyle = '#1b3b57';
        ctx.fillRect(78, 92, 274, 20);
        ctx.fillRect(78, 396, 274, 20);
        ctx.strokeStyle = '#3d6b8f';
        ctx.lineWidth = 1;
        ctx.strokeRect(78, 92, 274, 20);
        ctx.strokeRect(78, 396, 274, 20);

        // Kanały paliwowe: kolor zależy od temperatury paliwa; rozerwane kanały ciemnieją i wypuszczają parę
        for (let i = 0; i < FUEL_CHANNEL_COUNT; i++) {
            const channelX = CHANNEL_X0 + i * CHANNEL_STEP;
            const ruptured = Boolean(rupturedFlags[i]);

            if (ruptured) {
                ctx.fillStyle = '#1c1716';
                ctx.fillRect(channelX, CORE_CHANNEL_TOP, 17, CORE_CHANNEL_HEIGHT);
                ctx.strokeStyle = '#ff5b52';
                ctx.lineWidth = 1.5;
                ctx.strokeRect(channelX, CORE_CHANNEL_TOP, 17, CORE_CHANNEL_HEIGHT);

                // Pęknięcia i rozżarzone szczeliny rury ciśnieniowej
                ctx.strokeStyle = '#ff8a4c';
                ctx.lineWidth = 2;
                ctx.beginPath();
                for (let seg = 0; seg < 6; seg++) {
                    const y0 = CORE_CHANNEL_TOP + seg * 44 + 8;
                    ctx.moveTo(channelX + 2, y0);
                    ctx.lineTo(channelX + 12, y0 + 12);
                    ctx.lineTo(channelX + 5, y0 + 24);
                }
                ctx.stroke();

                // Wyrzut pary z pękniętego kanału w górę (nad kolektorem)
                for (let p = 0; p < 4; p++) {
                    const phase = (time * (0.9 + flowRatio * 0.4) + p * 0.25 + i * 0.11) % 1;
                    const jetY = CORE_CHANNEL_TOP - 6 - phase * 54;
                    const jetX = channelX + 8.5 + Math.sin(phase * 9 + i) * 5;
                    const alpha = (1 - phase) * 0.65;
                    ctx.fillStyle = `rgba(220, 236, 248, ${alpha.toFixed(3)})`;
                    ctx.beginPath();
                    ctx.arc(jetX, jetY, 3 + phase * 6, 0, Math.PI * 2);
                    ctx.fill();
                }
                continue;
            }

            const localTemp = fuelTempC + Math.sin(i * 1.65 + time * 0.6) * 35;
            const [r, g, b] = this.fuelColor(localTemp);

            ctx.fillStyle = `rgb(${r}, ${g}, ${b})`;
            ctx.fillRect(channelX, CORE_CHANNEL_TOP, 17, CORE_CHANNEL_HEIGHT);
            ctx.strokeStyle = '#141414';
            ctx.lineWidth = 1;
            ctx.strokeRect(channelX, CORE_CHANNEL_TOP, 17, CORE_CHANNEL_HEIGHT);

            // Pionowy podział na segmenty paliwa
            ctx.strokeStyle = 'rgba(0, 0, 0, 0.35)';
            for (let seg = 1; seg < 6; seg++) {
                const segY = CORE_CHANNEL_TOP + (seg / 6) * CORE_CHANNEL_HEIGHT;
                ctx.beginPath();
                ctx.moveTo(channelX, segY);
                ctx.lineTo(channelX + 17, segY);
                ctx.stroke();
            }

            // Bąbelki pary w kanale przy wrzeniu (prędkość zależy od przepływu)
            if (voidFraction > 0.005) {
                const bubbleCount = Math.ceil(voidFraction * 10);
                ctx.fillStyle = 'rgba(225, 240, 250, 0.75)';
                for (let k = 0; k < bubbleCount; k++) {
                    const phase = (time * (0.25 + flowRatio * 0.8) + k * 0.37 + i * 0.19) % 1;
                    const bubbleY = CORE_CHANNEL_TOP + CORE_CHANNEL_HEIGHT * (1 - phase);
                    const bubbleX = channelX + 3 + ((k * 7 + i * 3) % 11);
                    ctx.beginPath();
                    ctx.arc(bubbleX, bubbleY, 1.5 + (k % 2) * 0.8, 0, Math.PI * 2);
                    ctx.fill();
                }
            }
        }

        // Pęknięcia grafitu po eksplozji parowej
        if (steamExploded) {
            ctx.strokeStyle = 'rgba(255, 110, 60, 0.75)';
            ctx.lineWidth = 2;
            for (let i = 0; i < 7; i++) {
                const cx = blockX + 20 + i * 40;
                ctx.beginPath();
                ctx.moveTo(cx, blockY + 10);
                ctx.lineTo(cx + 14, blockY + 60);
                ctx.lineTo(cx - 8, blockY + 130);
                ctx.lineTo(cx + 18, blockY + 230);
                ctx.lineTo(cx + 4, blockY + blockH - 15);
                ctx.stroke();
            }
        }

        ctx.font = 'bold 11px "Courier New", monospace';
        ctx.fillStyle = '#c7b98c';
        ctx.textAlign = 'center';
        ctx.fillText('BLOK GRAFITOWY / MODERATOR', blockX + blockW / 2, 60);
        ctx.fillStyle = '#8fa9bd';
        ctx.fillText('KOLEKTOR PAROWO-WODNY', blockX + blockW / 2, 104);
        ctx.fillText('KOLEKTOR WODY ZASILAJĄCEJ', blockX + blockW / 2, 408);
        ctx.fillStyle = '#9fb3c4';
        ctx.fillText(`KANAŁY PALIWOWE (${FUEL_CHANNEL_COUNT}) I PRĘTY (${ROD_GROUP_COUNT} GRUP)`, blockX + blockW / 2, 452);
    }

    /** Pręty sterujące wsuwane z góry: korpus, węglik boru, szczelina wodna, wypieracz grafitowy. */
    drawControlRods(groups, time, az5Triggered, selectedRodGroup) {
        const ctx = this.ctx;
        const rodTop = CORE_CHANNEL_TOP - 8;
        const rodTravel = CORE_CHANNEL_HEIGHT + 16;
        const graphitePixels = (GRAPHITE_TIP_LENGTH_PERCENT / 100) * rodTravel;
        const waterGapPixels = (WATER_GAP_LENGTH_PERCENT / 100) * rodTravel;

        for (let i = 0; i < ROD_GROUP_COUNT; i++) {
            const rodX = CHANNEL_X0 + i * CHANNEL_STEP + 21;
            const insertion = clamp(finiteOr(groups[i]?.insertionPercent, 50), 0, 100);
            const depth = (insertion / 100) * rodTravel;
            const isSelected = i === selectedRodGroup;

            // Podświetlenie wybranej grupy (widoczne również przy całkowicie wyciągniętym pręcie)
            if (isSelected) {
                ctx.fillStyle = 'rgba(216, 169, 58, 0.10)';
                ctx.fillRect(rodX - 4, 72, 16, CORE_CHANNEL_TOP + CORE_CHANNEL_HEIGHT - 66);
                ctx.strokeStyle = 'rgba(216, 169, 58, 0.55)';
                ctx.setLineDash([3, 3]);
                ctx.lineWidth = 1;
                ctx.strokeRect(rodX - 4, 72, 16, CORE_CHANNEL_TOP + CORE_CHANNEL_HEIGHT - 66);
                ctx.setLineDash([]);
            }

            if (depth > 0) {
                // Korpus pręta (stal)
                ctx.fillStyle = '#9aa7b2';
                ctx.fillRect(rodX, rodTop, 8, depth);

                // Absorber z węgliku boru powyżej szczeliny wodnej
                const boronBottom = rodTop + Math.max(0, depth - graphitePixels - waterGapPixels);
                const boronTop = rodTop + Math.max(0, depth - graphitePixels - waterGapPixels - 70);
                if (boronBottom > boronTop) {
                    ctx.fillStyle = az5Triggered ? '#7b2020' : '#30343a';
                    ctx.fillRect(rodX, boronTop, 8, boronBottom - boronTop);
                }

                // Szczelina wodna między boriem a grafitem
                const gapTop = rodTop + Math.max(0, depth - graphitePixels - waterGapPixels);
                const gapHeight = Math.min(waterGapPixels, depth - graphitePixels);
                if (gapHeight > 0) {
                    ctx.fillStyle = '#4ea3dc';
                    ctx.fillRect(rodX, gapTop, 8, gapHeight);
                }

                // Grafitowy wypieracz na dolnym końcu pręta
                const graphiteHeight = Math.min(graphitePixels, depth);
                ctx.fillStyle = '#4a4a46';
                ctx.fillRect(rodX, rodTop + depth - graphiteHeight, 8, graphiteHeight);
            }

            // Numer grupy nad kanałem – rysowany zawsze, wyróżniony dla wybranej grupy
            ctx.font = isSelected ? 'bold 10px "Courier New", monospace' : '9px "Courier New", monospace';
            ctx.fillStyle = isSelected ? '#ffd47a' : '#d8a93a';
            ctx.textAlign = 'center';
            ctx.fillText(String(i + 1), rodX + 4, 82);
        }

        // Legenda elementów pręta (próbka koloru + jasny podpis dla czytelności)
        const legendItems = [
            { label: 'STAL', color: '#9aa7b2', x: 66 },
            { label: 'BOR', color: '#30343a', x: 116 },
            { label: 'WODA', color: '#4ea3dc', x: 160 },
            { label: 'GRAFIT', color: '#5d5d58', x: 214 }
        ];
        ctx.font = '9px "Courier New", monospace';
        ctx.textAlign = 'left';
        for (const item of legendItems) {
            ctx.fillStyle = item.color;
            ctx.fillRect(item.x, 462, 8, 8);
            ctx.strokeStyle = '#7d8892';
            ctx.lineWidth = 1;
            ctx.strokeRect(item.x, 462, 8, 8);
            ctx.fillStyle = '#d3dce4';
            ctx.fillText(item.label, item.x + 11, 470);
        }
    }

    /** Schemat obiegu chłodzenia: rury, zawór WW, poziom separatora, indywidualne pompy MCP i ich stany. */
    drawCoolingLoop(coolingLoop, voidFraction, pumpPowerPercent, flowRatio, time, dtRender, selectedPumpIndex) {
        const ctx = this.ctx;
        const phase = this.flowPhase;

        ctx.font = 'bold 11px "Courier New", monospace';
        ctx.fillStyle = '#d8a93a';
        ctx.textAlign = 'left';
        ctx.fillText('OBIEG CHŁODZENIA (POMPY MCP / SEPARATORY)', 436, 60);

        // Rury wody zasilającej (niebieskie, animacja przepływu)
        const feedPipe = [[352, 406], [398, 406], [398, 442], [460, 442]];
        this.drawPipe(feedPipe, '#2d6f9e', '#5cb8f2', phase, 5);
        const returnPipe = [[600, 186], [600, 442], [460, 442]];
        this.drawPipe(returnPipe, '#2d6f9e', '#5cb8f2', phase, 5);

        // Rury parowo-wodne z rdzenia do separatora (animacja przyspiesza z przepływem)
        const riserA = [[352, 98], [410, 98], [410, 132], [466, 132]];
        const riserB = [[352, 106], [432, 106], [432, 162], [466, 162]];
        this.drawPipe(riserA, '#3f7a99', '#a8e0ff', phase * 1.2, 6);
        this.drawPipe(riserB, '#3f7a99', '#a8e0ff', phase * 1.2, 6);

        // Odprowadzenie pary do turbogeneratora
        const steamPipe = [[600, 94], [600, 74], [758, 74]];
        this.drawPipe(steamPipe, '#6c7580', '#e8f1f8', phase * (1 + voidFraction * 2), 4);

        // Separator pary (dwie komory)
        const sepX = 466;
        const sepY = 94;
        const sepW = 268;
        const sepH = 92;
        const levelPercent = clamp(finiteOr(coolingLoop?.separatorLevelPercent, 50), 0, 100);
        const feedwaterValvePercent = clamp(finiteOr(coolingLoop?.feedwaterValvePercent, 50), 0, 100);

        ctx.fillStyle = '#1a222a';
        ctx.fillRect(sepX, sepY, sepW, sepH);
        ctx.strokeStyle = levelPercent < FEEDWATER_NORMAL_LEVEL_PERCENT ? '#e8a838' : '#6d7c8a';
        ctx.lineWidth = 2;
        ctx.strokeRect(sepX, sepY, sepW, sepH);

        // Poziom wody w separatorze zależny od bilansu zaworu wody zasilającej
        const waterHeight = (sepH - 6) * (levelPercent / 100);
        const waterLevel = sepY + sepH - 2 - waterHeight;
        ctx.fillStyle = levelPercent < FEEDWATER_NORMAL_LEVEL_PERCENT ? '#5c4a1c' : '#1c4c74';
        if (waterHeight > 0.5) {
            ctx.fillRect(sepX + 2, waterLevel, sepW - 4, waterHeight);
        }

        // Przegroda między komorami
        ctx.strokeStyle = '#52616e';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(sepX + sepW / 2, sepY);
        ctx.lineTo(sepX + sepW / 2, sepY + sepH);
        ctx.stroke();

        // Bąbelki pary w przestrzeni nad wodą – liczba zależy od udziału pary
        const bubbleCount = Math.round(voidFraction * 64);
        ctx.fillStyle = 'rgba(220, 240, 255, 0.72)';
        for (let i = 0; i < bubbleCount; i++) {
            const column = i % 2 === 0 ? sepX + 8 : sepX + sepW / 2 + 8;
            const span = sepW / 2 - 16;
            const bX = column + ((i * 37 + 11) % span);
            const rise = (time * (0.45 + (i % 5) * 0.09) + i * 0.17) % 1;
            const bY = Math.max(sepY + 34, waterLevel - 3 - rise * Math.max(4, waterLevel - sepY - 38));
            const radius = 1.2 + (i % 3) * 0.6;
            ctx.beginPath();
            ctx.arc(bX, bY, radius, 0, Math.PI * 2);
            ctx.fill();
        }

        // Linia poziomu wody
        ctx.strokeStyle = '#5cb8f2';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(sepX + 2, waterLevel);
        ctx.lineTo(sepX + sepW - 2, waterLevel);
        ctx.stroke();

        ctx.font = '10px "Courier New", monospace';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#d9e6f0';
        ctx.fillText('SEPARATOR PARY 1', sepX + sepW / 4, sepY + 14);
        ctx.fillText('SEPARATOR PARY 2', sepX + (3 * sepW) / 4, sepY + 14);
        ctx.fillStyle = levelPercent < FEEDWATER_NORMAL_LEVEL_PERCENT ? '#ffd47a' : '#8fb4d0';
        ctx.fillText(`POZIOM: ${Math.round(levelPercent)} %`, sepX + sepW / 2, sepY + 29);
        ctx.textAlign = 'right';
        ctx.fillStyle = '#c7d7e5';
        ctx.fillText('PARA → TURBOGEN.', 756, 66);
        ctx.textAlign = 'left';
        ctx.fillText('POWRÓT WODY', 612, 320);

        // Symbol zaworu wody zasilającej na rurze dopływowej (położenie żółwia zależy od otwarcia)
        const valveX = 432;
        const valveY = 442;
        ctx.fillStyle = '#162634';
        ctx.beginPath();
        ctx.moveTo(valveX - 9, valveY - 8);
        ctx.lineTo(valveX + 9, valveY + 8);
        ctx.lineTo(valveX + 9, valveY - 8);
        ctx.lineTo(valveX - 9, valveY + 8);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = feedwaterValvePercent > 5 ? '#5cb8f2' : '#ff6b66';
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(valveX, valveY - 8);
        ctx.lineTo(valveX, valveY - 16);
        ctx.stroke();
        // Kierunek kreski pokrętła: pozioma przy 100% (otwarty), pionowa przy 0% (zamknięty)
        const handleAngle = (feedwaterValvePercent / 100) * (Math.PI / 2);
        ctx.strokeStyle = '#ffd47a';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(valveX - Math.cos(handleAngle) * 9, valveY - 16 - Math.sin(handleAngle) * 6);
        ctx.lineTo(valveX + Math.cos(handleAngle) * 9, valveY - 16 + Math.sin(handleAngle) * 6);
        ctx.stroke();

        // Pompy główne obiegowe (MCP) – każda z własną prędkością obrotu i stanem
        for (let i = 0; i < MCP_DISPLAY_COUNT; i++) {
            const pump = coolingLoop?.pumps?.[i];
            const pPower = clamp(finiteOr(pump?.powerPercent, pumpPowerPercent), 0, 100);
            const cavitation = clamp(finiteOr(pump?.cavitation, 0), 0, 1);
            const tripped = Boolean(pump?.tripped);
            const cavitating = cavitation >= CAVITATION_ACTIVE_THRESHOLD;
            const active = !tripped && pPower > 1;
            const px = PUMP_X0 + i * PUMP_STEP;

            this.pumpAngles[i] = (this.pumpAngles[i] + dtRender * (pPower / 100) * 6) % (Math.PI * 2);

            // Pierścień wybranej pompy
            if (i === selectedPumpIndex) {
                ctx.strokeStyle = '#d8a93a';
                ctx.lineWidth = 2;
                ctx.beginPath();
                ctx.arc(px, PUMP_Y, 16, 0, Math.PI * 2);
                ctx.stroke();
            }

            // Wibracje obudowy przy kawitacji
            if (cavitating && !tripped) {
                ctx.strokeStyle = 'rgba(232, 168, 56, 0.55)';
                ctx.lineWidth = 1.5;
                ctx.beginPath();
                ctx.arc(px, PUMP_Y, 14 + Math.sin(time * 38 + i) * 2, 0, Math.PI * 2);
                ctx.stroke();
            }

            ctx.fillStyle = tripped ? '#3d1818' : cavitating ? '#4a3814' : active ? '#24485f' : '#3a2424';
            ctx.beginPath();
            ctx.arc(px, PUMP_Y, 12, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = tripped ? '#ff5b52' : cavitating ? '#e8a838' : active ? '#5cb8f2' : '#9b4b4b';
            ctx.lineWidth = 2;
            ctx.stroke();

            if (tripped) {
                // Zadziałany wyłącznik – czerwony krzyżyk na wirniku
                ctx.strokeStyle = '#ff7b72';
                ctx.lineWidth = 2.5;
                ctx.beginPath();
                ctx.moveTo(px - 6, PUMP_Y - 6);
                ctx.lineTo(px + 6, PUMP_Y + 6);
                ctx.moveTo(px + 6, PUMP_Y - 6);
                ctx.lineTo(px - 6, PUMP_Y + 6);
                ctx.stroke();
            } else {
                // Wirnik obraca się z prędkością wynikającą z faktycznej mocy tej pompy
                ctx.strokeStyle = cavitating ? '#ffe09a' : active ? '#bfe8ff' : '#d88a8a';
                ctx.lineWidth = 1.5;
                const spin = this.pumpAngles[i];
                for (let blade = 0; blade < 3; blade++) {
                    const angle = spin + (blade * Math.PI * 2) / 3;
                    ctx.beginPath();
                    ctx.moveTo(px, PUMP_Y);
                    ctx.lineTo(px + Math.cos(angle) * 8, PUMP_Y + Math.sin(angle) * 8);
                    ctx.stroke();
                }
            }

            ctx.font = i === selectedPumpIndex ? 'bold 9px "Courier New", monospace' : '9px "Courier New", monospace';
            ctx.fillStyle = tripped ? '#ff7b72' : i === selectedPumpIndex ? '#ffd47a' : '#9fb3c4';
            ctx.textAlign = 'center';
            ctx.fillText(`MCP${i + 1}`, px, PUMP_Y + 25);
        }

        // Dopływ wody zasilającej do szyny pomp i czytelne odczyty parametrowe
        const inletPipe = [[460, 476], [460, 442]];
        this.drawPipe(inletPipe, '#2d6f9e', '#5cb8f2', phase, 5);

        ctx.font = '10px "Courier New", monospace';
        ctx.textAlign = 'left';
        ctx.fillStyle = feedwaterValvePercent > 5 ? '#a8bac8' : '#ff8b85';
        ctx.fillText(`ZAWÓR WW: ${Math.round(feedwaterValvePercent)}%`, 380, 476);
        ctx.fillStyle = levelPercent < FEEDWATER_NORMAL_LEVEL_PERCENT ? '#ffd47a' : '#a8bac8';
        ctx.fillText(`POZIOM: ${Math.round(levelPercent)}%`, 520, 476);
        ctx.fillStyle = pumpPowerPercent > 0 ? '#9fb3c4' : '#ff7b72';
        ctx.fillText(`MCP ŚR: ${Math.round(pumpPowerPercent)}%`, 640, 476);

        const coolantTempC = finiteOr(coolingLoop?.coolantTemperatureC, 280);
        const pressureMPa = finiteOr(coolingLoop?.steamPressureMPa, 6.8);
        ctx.fillStyle = '#a8bac8';
        ctx.fillText(`T CHŁODZIWA: ${Math.round(coolantTempC)} °C`, 380, 494);
        ctx.fillStyle = pressureMPa > 8.6 ? '#ff7b72' : '#a8bac8';
        ctx.fillText(`CIŚN. SEP: ${pressureMPa.toFixed(2)} MPa`, 580, 494);
    }

    /** Dodatkowe wizualne efekty stanów katastroficznych (migająca rama, ostrzeżenie o eksplozji parowej). */
    drawHistoryChart(powerHistory, reactivityHistory) {
        if (!this.historyCtx || !this.historyCanvas) {
            return;
        }
        const ctx = this.historyCtx;
        const width = this.historyCanvas.width;
        const height = this.historyCanvas.height;
        const left = 52;
        const right = 12;
        const top = 28;
        const bottom = 18;
        const chartWidth = width - left - right;
        const chartHeight = height - top - bottom;

        ctx.clearRect(0, 0, width, height);
        ctx.fillStyle = '#0c1014';
        ctx.fillRect(0, 0, width, height);
        ctx.strokeStyle = '#394650';
        ctx.lineWidth = 1;
        ctx.font = '10px "Courier New", monospace';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'alphabetic';

        ctx.fillStyle = '#d8a93a';
        ctx.fillText('WYKRES HISTORYCZNY', 12, 17);
        ctx.fillStyle = '#4ea3dc';
        ctx.fillText('— MOC MW', 170, 17);
        ctx.fillStyle = '#d8a93a';
        ctx.fillText('— REAKTYWNOŚĆ β', 258, 17);

        ctx.strokeRect(left, top, chartWidth, chartHeight);
        ctx.fillStyle = '#8b9aa8';
        ctx.textAlign = 'right';
        ctx.fillText('4800', left - 6, top + 8);
        ctx.fillText('2400', left - 6, top + chartHeight / 2 + 4);
        ctx.fillText('0', left - 6, top + chartHeight);

        ctx.beginPath();
        ctx.strokeStyle = '#26313a';
        for (let i = 1; i < 5; i++) {
            const gridY = top + (chartHeight / 5) * i;
            ctx.moveTo(left, gridY);
            ctx.lineTo(left + chartWidth, gridY);
        }
        ctx.stroke();

        const drawSeries = (values, color, maxValue, minValue = 0) => {
            if (!Array.isArray(values) || values.length < 2) {
                return;
            }
            ctx.beginPath();
            ctx.strokeStyle = color;
            ctx.lineWidth = 2;
            for (let i = 0; i < values.length; i++) {
                const value = clamp(finiteOr(values[i], minValue), minValue, maxValue);
                const px = left + (i / Math.max(values.length - 1, 1)) * chartWidth;
                const py = top + chartHeight
                    - ((value - minValue) / Math.max(maxValue - minValue, 1)) * chartHeight;
                if (i === 0) ctx.moveTo(px, py);
                else ctx.lineTo(px, py);
            }
            ctx.stroke();
        };
        drawSeries(powerHistory, '#4ea3dc', 4800);
        drawSeries(reactivityHistory, '#d8a93a', 2, -4);

        ctx.fillStyle = '#8b9aa8';
        ctx.textAlign = 'left';
        ctx.fillText('120 s temu', left, height - 5);
        ctx.textAlign = 'right';
        ctx.fillText('teraz', left + chartWidth, height - 5);
    }

    drawEmergencyOverlay(width, height, time, rupturedCount, steamExploded, steamExplosionProgress) {
        const ctx = this.ctx;
        const blink = Math.sin(time * 9) > 0;

        if (steamExploded) {
            // Gęsty kłąb pary i dymu unoszący się z zniszczonego rdzenia
            for (let i = 0; i < 26; i++) {
                const phase = (time * 0.28 + i * 0.077) % 1;
                const px = 90 + ((i * 47) % 240) + Math.sin(phase * 6 + i) * 16 + phase * 70;
                const py = 95 - phase * 65;
                const radius = 10 + phase * 22;
                ctx.fillStyle = `rgba(205, 210, 214, ${(0.28 * (1 - phase)).toFixed(3)})`;
                ctx.beginPath();
                ctx.arc(px, py, radius, 0, Math.PI * 2);
                ctx.fill();
            }
            ctx.strokeStyle = blink ? '#ff5b52' : '#8c2420';
            ctx.lineWidth = 5;
            ctx.strokeRect(2.5, 2.5, width - 5, height - 5);
            return;
        }

        if (steamExplosionProgress > 0.05 || rupturedCount > 0) {
            ctx.strokeStyle = steamExplosionProgress > 0.05 ? (blink ? '#ff5b52' : '#e8a838') : '#c9534b';
            ctx.lineWidth = 3;
            ctx.setLineDash([10, 6]);
            ctx.strokeRect(3, 3, width - 6, height - 6);
            ctx.setLineDash([]);
        }

        if (steamExplosionProgress > 0.05) {
            ctx.fillStyle = 'rgba(50, 14, 14, 0.94)';
            ctx.fillRect(14, 478, 340, 24);
            ctx.strokeStyle = '#ff6b66';
            ctx.lineWidth = 1.5;
            ctx.strokeRect(14, 478, 340, 24);
            ctx.font = 'bold 10px "Courier New", monospace';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillStyle = blink ? '#ffb3ad' : '#ff6b66';
            ctx.fillText(`[!] ZAGROŻENIE EKSPLOZJĄ PAROWĄ (${Math.round(steamExplosionProgress * 100)}%)`, 184, 490);
            ctx.textBaseline = 'alphabetic';
        }
    }

    /** Rysuje trasę rury z przerywaną animacją przepływu wzdłuż odcinków. */
    drawPipe(points, baseColor, dashColor, phase, lineWidth) {
        const ctx = this.ctx;
        if (!Array.isArray(points) || points.length < 2) {
            return;
        }

        const trace = () => {
            ctx.beginPath();
            ctx.moveTo(points[0][0], points[0][1]);
            for (let i = 1; i < points.length; i++) {
                ctx.lineTo(points[i][0], points[i][1]);
            }
        };

        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.setLineDash([]);
        ctx.strokeStyle = baseColor;
        ctx.lineWidth = lineWidth + 3;
        trace();
        ctx.stroke();

        ctx.setLineDash([7, 9]);
        ctx.lineDashOffset = -phase;
        ctx.strokeStyle = dashColor;
        ctx.lineWidth = Math.max(2, lineWidth - 2);
        trace();
        ctx.stroke();
        ctx.setLineDash([]);
    }

    /** Dolny pasek stanu rdzenia (priorytet komunikatów awaryjnych). */
    drawFooter(
        width,
        height,
        powerMW,
        fuelTempC,
        flowM3h,
        voidFraction,
        az5Triggered,
        rupturedCount,
        cavitatingCount,
        steamExploded,
        steamExplosionProgress
    ) {
        const ctx = this.ctx;
        const footerY = height - 34;
        ctx.fillStyle = '#161d24';
        ctx.fillRect(0, footerY, width, 34);
        ctx.strokeStyle = '#394650';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(0, footerY);
        ctx.lineTo(width, footerY);
        ctx.stroke();

        let message = 'STAN: NOMINALNY';
        let color = '#3fd16b';
        if (steamExploded) {
            message = 'KATASTROFA: EKSPLOZJA PAROWA — RDZEŃ ZNISZCZONY';
            color = '#ff5b52';
        } else if (rupturedCount > 0) {
            message = `AWARIA: ROZERWANIE KANAŁÓW (${rupturedCount}) — UTRATA CHŁODZIWA`;
            color = '#ff5b52';
        } else if (steamExplosionProgress > 0.05) {
            message = 'ZAGROŻENIE EKSPLOZJĄ PAROWĄ — WYMAGANE ZDUSZENIE MOCY';
            color = '#ff6b66';
        } else if (az5Triggered) {
            message = 'STAN: AZ-5 AKTYWNE — WSUWANIE PRĘTÓW';
            color = '#ff6b66';
        } else if (fuelTempC > ALARM_FUEL_OVERHEAT_C) {
            message = 'OSTRZEŻENIE: PRZEGRZANIE PALIWA';
            color = '#ff6b66';
        } else if (cavitatingCount > 0) {
            message = `OSTRZEŻENIE: KAWITACJA POMP MCP (${cavitatingCount})`;
            color = '#e8a838';
        } else if (voidFraction > ALARM_BOILING_VOID_FRACTION || powerMW > MAX_THERMAL_POWER_MW) {
            message = 'OSTRZEŻENIE: WRZENIE / WZROST MOCY';
            color = '#e8a838';
        }

        ctx.font = 'bold 12px "Courier New", monospace';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = color;
        ctx.fillText(message, 14, footerY + 17);

        ctx.font = '11px "Courier New", monospace';
        ctx.textAlign = 'right';
        ctx.fillStyle = '#9fb3c4';
        ctx.fillText(
            `PALIWO: ${Math.round(fuelTempC)} °C   |   PRZEPŁYW: ${Math.round(flowM3h)} m³/h`,
            width - 14,
            footerY + 17
        );
        ctx.textBaseline = 'alphabetic';
    }

    /** Interpoluje kolor kanału paliwowego na podstawie temperatury (°C). */
    fuelColor(tempC) {
        const temperature = clamp(finiteOr(tempC, 300), FUEL_COLOR_STOPS[0][0], FUEL_COLOR_STOPS[FUEL_COLOR_STOPS.length - 1][0]);
        for (let i = 1; i < FUEL_COLOR_STOPS.length; i++) {
            const [lowTemp, lowRgb] = FUEL_COLOR_STOPS[i - 1];
            const [highTemp, highRgb] = FUEL_COLOR_STOPS[i];
            if (temperature <= highTemp) {
                const ratio = (temperature - lowTemp) / (highTemp - lowTemp);
                return lowRgb.map((channel, index) => Math.round(channel + (highRgb[index] - channel) * ratio));
            }
        }
        return FUEL_COLOR_STOPS[FUEL_COLOR_STOPS.length - 1][1];
    }

    /**
     * Sprawdza, czy kliknięcie na Canvas (współrzędne wewnętrzne 800×540) trafiło
     * w pręt sterujący jednej z grup G1–G7.
     * @param {number} x Współrzędna X
     * @param {number} y Współrzędna Y
     * @returns {number} Indeks grupy (0..6) lub -1
     */
    pickControlRod(x, y) {
        if (!Number.isFinite(x) || !Number.isFinite(y) || y < 65 || y > 400) {
            return -1;
        }
        for (let i = 0; i < ROD_GROUP_COUNT; i++) {
            const rodCenterX = CHANNEL_X0 + i * CHANNEL_STEP + 25;
            if (Math.abs(x - rodCenterX) <= 10) {
                return i;
            }
        }
        return -1;
    }

    /**
     * Sprawdza, czy kliknięcie na Canvas trafiło w wirnik pompy MCP.
     * @param {number} x Współrzędna X
     * @param {number} y Współrzędna Y
     * @returns {number} Indeks pompy (0..7) lub -1
     */
    pickPump(x, y) {
        if (!Number.isFinite(x) || !Number.isFinite(y) || Math.abs(y - PUMP_Y) > 20) {
            return -1;
        }
        for (let i = 0; i < MCP_DISPLAY_COUNT; i++) {
            if (Math.abs(x - (PUMP_X0 + i * PUMP_STEP)) <= 15) {
                return i;
            }
        }
        return -1;
    }
}
