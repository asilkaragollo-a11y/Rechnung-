<!DOCTYPE html>
<html lang="de">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>VICE 6 NEON 3D - Realistic City & Damage Edition</title>
    <style>
        * { box-sizing: border-box; margin: 0; padding: 0; user-select: none; }
        body {
            background: #070b1a;
            color: #f4f7fb;
            font-family: 'Segoe UI', Roboto, Arial, sans-serif;
            overflow: hidden;
        }
        canvas#game {
            display: block;
            width: 100vw;
            height: 100vh;
            background: #0b1126;
        }
        #hud {
            position: fixed;
            top: 14px;
            left: 14px;
            right: 14px;
            display: flex;
            justify-content: space-between;
            align-items: flex-start;
            gap: 14px;
            pointer-events: none;
            z-index: 10;
        }
        .hud-left {
            display: flex;
            gap: 12px;
            align-items: flex-start;
        }
        #radar {
            width: 152px;
            height: 152px;
            border-radius: 50%;
            background: rgba(8, 13, 28, 0.94);
            border: 2px solid #00f0ff;
            box-shadow: 0 0 22px rgba(0, 240, 255, 0.35);
        }
        .hud-panel {
            background: rgba(10, 15, 34, 0.92);
            border: 1px solid rgba(255, 42, 133, 0.65);
            border-radius: 12px;
            padding: 12px 16px;
            min-width: 278px;
            box-shadow: 0 10px 28px rgba(0, 0, 0, 0.5);
        }
        .stars {
            font-size: 22px;
            letter-spacing: 4px;
            color: #ffd000;
        }
        .stars .dim { color: rgba(255, 255, 255, 0.2); }
        .hud-row {
            margin-top: 6px;
            font-size: 13px;
            color: #dce6f7;
        }
        .hud-row strong { color: #00f0ff; }
        .speedo { text-align: right; min-width: 245px; }
        .speedo-val {
            font-size: 38px;
            font-weight: 900;
            color: #ff2a85;
            line-height: 1;
        }
        .speedo-unit {
            font-size: 11px;
            letter-spacing: 2px;
            color: #9fb0cc;
            margin-top: 4px;
        }
        .bar-label {
            margin-top: 8px;
            font-size: 11px;
            letter-spacing: 1px;
            color: #8be9fd;
            display: flex;
            justify-content: space-between;
        }
        .bar-wrap {
            margin-top: 3px;
            width: 100%;
            height: 7px;
            background: rgba(255, 255, 255, 0.16);
            border-radius: 4px;
            overflow: hidden;
        }
        #hp-bar {
            width: 100%;
            height: 100%;
            background: linear-gradient(90deg, #ff1e42, #22c55e);
        }
        #turbo-bar {
            width: 100%;
            height: 100%;
            background: linear-gradient(90deg, #0088ff, #00f0ff);
        }
        #flight-bar {
            width: 100%;
            height: 100%;
            background: linear-gradient(90deg, #f8fafc, #ffd166);
        }
        #bust-bar-wrap {
            margin-top: 8px;
            width: 100%;
            height: 7px;
            background: rgba(255, 255, 255, 0.16);
            border-radius: 4px;
            overflow: hidden;
            display: none;
        }
        #bust-bar {
            width: 0%;
            height: 100%;
            background: linear-gradient(90deg, #ff9f1c, #ff1e42);
        }
        #toast {
            position: fixed;
            top: 185px;
            left: 50%;
            transform: translateX(-50%);
            background: rgba(10, 15, 34, 0.96);
            border: 1px solid #00f0ff;
            color: #00f0ff;
            padding: 8px 20px;
            border-radius: 999px;
            font-size: 13px;
            font-weight: 700;
            opacity: 0;
            transition: opacity 0.25s ease;
            pointer-events: none;
            z-index: 15;
        }
        #controls-hint {
            position: fixed;
            bottom: 14px;
            left: 50%;
            transform: translateX(-50%);
            background: rgba(10, 15, 34, 0.92);
            border: 1px solid rgba(0, 240, 255, 0.45);
            padding: 9px 18px;
            border-radius: 999px;
            font-size: 12px;
            color: #e2e8f0;
            z-index: 10;
            white-space: nowrap;
        }
        #controls-hint span { color: #00f0ff; font-weight: 700; }
        #overlay {
            display: none;
            position: fixed;
            inset: 0;
            background: rgba(8, 12, 26, 0.92);
            z-index: 30;
            flex-direction: column;
            align-items: center;
            justify-content: center;
            text-align: center;
            padding: 24px;
        }
        #overlay h1 {
            font-size: 58px;
            color: #ff2a85;
            letter-spacing: 5px;
            margin-bottom: 12px;
        }
        #overlay p {
            color: #d6e0f0;
            font-size: 16px;
            margin-bottom: 24px;
            max-width: 520px;
            line-height: 1.55;
        }
        #restart-btn {
            background: #00f0ff;
            color: #060710;
            border: none;
            padding: 14px 34px;
            font-size: 16px;
            font-weight: 800;
            border-radius: 6px;
            cursor: pointer;
        }
    </style>
</head>
<body>

<canvas id="game"></canvas>

<div id="hud">
    <div class="hud-left">
        <canvas id="radar" width="152" height="152"></canvas>
        <div class="hud-panel">
            <div class="stars" id="hud-stars"><span class="dim">★★★★★</span></div>
            <div class="hud-row">WAGEN: <strong id="hud-car-name">VULCAN GT-R</strong></div>
            <div class="hud-row">HÖHE: <strong id="hud-alt">0.0 m</strong> &nbsp;|&nbsp; DACH: <strong id="hud-roof">NEIN</strong></div>
            <div class="hud-row">PUNKTE: <strong id="hud-score">0</strong> &nbsp;|&nbsp; WRECKS: <strong id="hud-wrecks">0</strong></div>
            <div class="hud-row">GLAS: <strong id="hud-glass">0</strong> &nbsp;|&nbsp; SOUND: <strong id="hud-sound">AN</strong></div>
            <div id="bust-bar-wrap"><div id="bust-bar"></div></div>
        </div>
    </div>
    <div class="hud-panel speedo">
        <div class="speedo-val" id="hud-speed">0</div>
        <div class="speedo-unit">KM/H</div>
        <div class="hud-row" id="hud-status">STATUS: <strong>CRUISING</strong></div>
        <div class="bar-label"><span>WAGEN-ZUSTAND</span><span id="hud-hp-pct">100%</span></div>
        <div class="bar-wrap"><div id="hp-bar"></div></div>
        <div class="bar-label"><span>NITRO TURBO (SHIFT)</span><span id="hud-turbo-pct">100%</span></div>
        <div class="bar-wrap"><div id="turbo-bar"></div></div>
        <div class="bar-label"><span>RAKETENFLUG (F)</span><span id="hud-flight-pct">100%</span></div>
        <div class="bar-wrap"><div id="flight-bar"></div></div>
    </div>
</div>

<div id="toast">AUF DACH GELANDET!</div>

<div id="controls-hint">
    <span>WASD</span> Fahren &nbsp;|&nbsp;
    <span>F</span> Raketenflug &nbsp;|&nbsp;
    <span>E</span> Wand hochfahren &nbsp;|&nbsp;
    <span>SHIFT</span> Nitro &nbsp;|&nbsp;
    <span>LEERTASTE</span> Drift &nbsp;|&nbsp;
    <span>C / 1-4</span> Wagen &nbsp;|&nbsp;
    <span>M</span> Ton &nbsp;|&nbsp;
    <span>R</span> Reset
</div>

<div id="overlay">
    <h1>BUSTED</h1>
    <p id="overlay-text">Die Polizei hat dich festgesetzt.</p>
    <button id="restart-btn">NEU STARTEN</button>
</div>

<script>
(function() {
    const canvas = document.getElementById('game');
    const ctx = canvas.getContext('2d');
    const radarCanvas = document.getElementById('radar');
    const radarCtx = radarCanvas.getContext('2d');

    function resize() {
        canvas.width = window.innerWidth;
        canvas.height = window.innerHeight;
    }
    window.addEventListener('resize', resize);
    resize();

    class SoundEngine {
        constructor() {
            this.ctx = null;
            this.muted = false;
            this.initialized = false;
            this.engineOsc = null;
            this.engineGain = null;
            this.driftGain = null;
            this.turboGain = null;
            this.flightGain = null;
        }
        init() {
            if (this.initialized) {
                if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
                return;
            }
            const AudioCtx = window.AudioContext || window.webkitAudioContext;
            if (!AudioCtx) return;
            this.ctx = new AudioCtx();
            this.initialized = true;

            const bufferSize = this.ctx.sampleRate * 2;
            const noiseBuffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
            const data = noiseBuffer.getChannelData(0);
            for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;

            this.engineOsc = this.ctx.createOscillator();
            this.engineOsc.type = 'sawtooth';
            this.engineOsc.frequency.value = 55;
            const filter = this.ctx.createBiquadFilter();
            filter.type = 'lowpass';
            filter.frequency.value = 280;
            this.engineGain = this.ctx.createGain();
            this.engineGain.gain.value = 0;
            this.engineOsc.connect(filter);
            filter.connect(this.engineGain);
            this.engineGain.connect(this.ctx.destination);
            this.engineOsc.start();

            const driftSrc = this.ctx.createBufferSource();
            driftSrc.buffer = noiseBuffer;
            driftSrc.loop = true;
            const driftFilter = this.ctx.createBiquadFilter();
            driftFilter.type = 'bandpass';
            driftFilter.frequency.value = 1350;
            driftFilter.Q.value = 6.0;
            this.driftGain = this.ctx.createGain();
            this.driftGain.gain.value = 0;
            driftSrc.connect(driftFilter);
            driftFilter.connect(this.driftGain);
            this.driftGain.connect(this.ctx.destination);
            driftSrc.start();

            const turboSrc = this.ctx.createBufferSource();
            turboSrc.buffer = noiseBuffer;
            turboSrc.loop = true;
            const turboFilter = this.ctx.createBiquadFilter();
            turboFilter.type = 'bandpass';
            turboFilter.frequency.value = 650;
            turboFilter.Q.value = 1.4;
            this.turboGain = this.ctx.createGain();
            this.turboGain.gain.value = 0;
            turboSrc.connect(turboFilter);
            turboFilter.connect(this.turboGain);
            this.turboGain.connect(this.ctx.destination);
            turboSrc.start();

            const rocketSrc = this.ctx.createBufferSource();
            rocketSrc.buffer = noiseBuffer;
            rocketSrc.loop = true;
            const rocketFilter = this.ctx.createBiquadFilter();
            rocketFilter.type = 'lowpass';
            rocketFilter.frequency.value = 520;
            this.flightGain = this.ctx.createGain();
            this.flightGain.gain.value = 0;
            rocketSrc.connect(rocketFilter);
            rocketFilter.connect(this.flightGain);
            this.flightGain.connect(this.ctx.destination);
            rocketSrc.start();
        }
        updateContinuous(speedKmh, isDrifting, isTurbo, isFlying, isPaused) {
            if (!this.initialized || !this.ctx) return;
            const now = this.ctx.currentTime;
            if (this.muted || isPaused) {
                this.engineGain.gain.setTargetAtTime(0, now, 0.05);
                this.driftGain.gain.setTargetAtTime(0, now, 0.05);
                this.turboGain.gain.setTargetAtTime(0, now, 0.05);
                this.flightGain.gain.setTargetAtTime(0, now, 0.05);
                return;
            }
            const norm = Math.min(1, speedKmh / 240);
            this.engineOsc.frequency.setTargetAtTime(56 + norm * 165 + (isTurbo ? 40 : 0), now, 0.06);
            this.engineGain.gain.setTargetAtTime(0.035 + norm * 0.045, now, 0.08);
            this.driftGain.gain.setTargetAtTime(isDrifting ? 0.065 : 0, now, 0.05);
            this.turboGain.gain.setTargetAtTime(isTurbo ? 0.085 : 0, now, 0.05);
            this.flightGain.gain.setTargetAtTime(isFlying ? 0.13 : 0, now, 0.05);
        }
        playCrash(heavy) {
            if (!this.initialized || !this.ctx || this.muted) return;
            const now = this.ctx.currentTime;
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();
            osc.type = 'sawtooth';
            osc.frequency.setValueAtTime(heavy ? 140 : 190, now);
            osc.frequency.exponentialRampToValueAtTime(34, now + (heavy ? 0.28 : 0.16));
            gain.gain.setValueAtTime(heavy ? 0.16 : 0.1, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + (heavy ? 0.3 : 0.18));
            osc.connect(gain);
            gain.connect(this.ctx.destination);
            osc.start(now);
            osc.stop(now + (heavy ? 0.31 : 0.19));
        }
        playGlassShatter() {
            if (!this.initialized || !this.ctx || this.muted) return;
            const now = this.ctx.currentTime;
            [2400, 3250, 4100, 5200, 1850].forEach((f, idx) => {
                const osc = this.ctx.createOscillator();
                const gain = this.ctx.createGain();
                osc.type = 'triangle';
                const start = now + idx * 0.02;
                osc.frequency.setValueAtTime(f + Math.random() * 400, start);
                osc.frequency.exponentialRampToValueAtTime(600, start + 0.16);
                gain.gain.setValueAtTime(0.09, start);
                gain.gain.exponentialRampToValueAtTime(0.001, start + 0.18);
                osc.connect(gain);
                gain.connect(this.ctx.destination);
                osc.start(start);
                osc.stop(start + 0.19);
            });
        }
        playCarSwitch() {
            if (!this.initialized || !this.ctx || this.muted) return;
            const now = this.ctx.currentTime;
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(320, now);
            osc.frequency.exponentialRampToValueAtTime(680, now + 0.14);
            gain.gain.setValueAtTime(0.08, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
            osc.connect(gain);
            gain.connect(this.ctx.destination);
            osc.start(now);
            osc.stop(now + 0.17);
        }
        toggleMute() {
            this.muted = !this.muted;
            return !this.muted;
        }
    }

    const sound = new SoundEngine();

    const WORLD_HALF = 720;
    const roadCoords = [];
    const blockCoords = [];
    for (let c = -720; c <= 720; c += 80) roadCoords.push(c);
    for (let c = -680; c <= 680; c += 80) blockCoords.push(c);

    const houseStyles = [
        { wall: '#c8b8a6', side: '#9e8d7b', roof: '#475569', trim: '#e2e8f0', winLit: '#fde68a', winDark: '#1e293b', accent: '#0ea5e9' },
        { wall: '#94a3b8', side: '#64748b', roof: '#334155', trim: '#cbd5e1', winLit: '#bae6fd', winDark: '#0f172a', accent: '#f97316' },
        { wall: '#b4533c', side: '#833827', roof: '#3f3f46', trim: '#f5d0c5', winLit: '#fef08a', winDark: '#27272a', accent: '#38bdf8' },
        { wall: '#6b7280', side: '#4b5563', roof: '#1f2937', trim: '#d1d5db', winLit: '#93c5fd', winDark: '#111827', accent: '#ec4899' }
    ];

    const SPORTS_CARS = [
        { name: 'VULCAN GT-R', color: '#dc2626', accent: '#f8fafc', roofGlass: '#0f172a', accel: 66, turnRate: 2.95, driftTurnRate: 3.85, isRoadster: false },
        { name: 'PHANTOM V12', color: '#0284c7', accent: '#38bdf8', roofGlass: '#090d1a', accel: 70, turnRate: 2.8, driftTurnRate: 3.7, isRoadster: true },
        { name: 'SOLAR HYPER', color: '#ea580c', accent: '#fde047', roofGlass: '#1e293b', accel: 74, turnRate: 3.0, driftTurnRate: 3.9, isRoadster: false },
        { name: 'SHADOW EVO', color: '#7c3aed', accent: '#22d3ee', roofGlass: '#111827', accel: 68, turnRate: 3.15, driftTurnRate: 4.05, isRoadster: false }
    ];

    const buildings = [];
    const colliders = [];
    const glassPanels = [];
    const glassZones = [];

    for (let ix = 0; ix < blockCoords.length; ix++) {
        for (let iz = 0; iz < blockCoords.length; iz++) {
            const bx = blockCoords[ix];
            const bz = blockCoords[iz];
            const seed = Math.abs(Math.sin(bx * 12.9898 + bz * 78.233));
            const h = 14 + seed * 14;
            const w = 44;
            const d = 44;
            const style = houseStyles[(ix * 5 + iz * 3) % houseStyles.length];
            const isGlass = (ix + iz) % 4 === 0;
            const floors = Math.max(3, Math.floor(h / 4.2));

            const boxEntry = {
                x: bx, z: bz, w, d, h, style, isGlass, floors, seed,
                minX: bx - w / 2, maxX: bx + w / 2, minZ: bz - d / 2, maxZ: bz + d / 2
            };
            buildings.push(boxEntry);

            if (isGlass) {
                glassZones.push({ x: bx, z: bz, w, d });
                const pSize = 2.8;
                [
                    [-w / 2 + pSize / 2, -d / 2 + pSize / 2],
                    [w / 2 - pSize / 2, -d / 2 + pSize / 2],
                    [-w / 2 + pSize / 2, d / 2 - pSize / 2],
                    [w / 2 - pSize / 2, d / 2 - pSize / 2]
                ].forEach(([ox, oz]) => {
                    colliders.push({
                        minX: bx + ox - pSize / 2,
                        maxX: bx + ox + pSize / 2,
                        minZ: bz + oz - pSize / 2,
                        maxZ: bz + oz + pSize / 2,
                        topY: h
                    });
                });

                glassPanels.push(
                    { x: bx, z: bz - d / 2, w: w - pSize * 2, d: 0.7, minX: bx - w / 2 + pSize, maxX: bx + w / 2 - pSize, minZ: bz - d / 2 - 2.0, maxZ: bz - d / 2 + 2.0, broken: false },
                    { x: bx, z: bz + d / 2, w: w - pSize * 2, d: 0.7, minX: bx - w / 2 + pSize, maxX: bx + w / 2 - pSize, minZ: bz + d / 2 - 2.0, maxZ: bz + d / 2 + 2.0, broken: false },
                    { x: bx - w / 2, z: bz, w: 0.7, d: d - pSize * 2, minX: bx - w / 2 - 2.0, maxX: bx - w / 2 + 2.0, minZ: bz - d / 2 + pSize, maxZ: bz + d / 2 - pSize, broken: false },
                    { x: bx + w / 2, z: bz, w: 0.7, d: d - pSize * 2, minX: bx + w / 2 - 2.0, maxX: bx + w / 2 + 2.0, minZ: bz - d / 2 + pSize, maxZ: bz + d / 2 - pSize, broken: false }
                );
            } else {
                colliders.push({
                    minX: bx - w / 2,
                    maxX: bx + w / 2,
                    minZ: bz - d / 2,
                    maxZ: bz + d / 2,
                    topY: h
                });
            }
        }
    }

    // Dach-Höhe prüfen: nur wenn das Auto auf dem Dach steht oder von oben auf das Dach sinkt
    function getFloorHeightAt(x, z, currentY, prevY) {
        let floorY = 0;
        for (let i = 0; i < buildings.length; i++) {
            const b = buildings[i];
            if (x >= b.minX - 1.2 && x <= b.maxX + 1.2 && z >= b.minZ - 1.2 && z <= b.maxZ + 1.2) {
                const wasAboveOrOnRoof = (prevY !== undefined ? prevY : currentY) >= b.h - 0.8;
                if (wasAboveOrOnRoof && currentY >= b.h - 2.5) {
                    if (b.h > floorY) floorY = b.h;
                }
            }
        }
        return floorY;
    }

    let currentCarIndex = 0;
    const player = {
        x: 0,
        y: 0,
        prevY: 0,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        yaw: 0,
        radius: 1.85,
        hp: 100,
        turboEnergy: 100,
        flightEnergy: 100,
        isClimbing: false,
        wasOnRoof: false
    };

    const trafficCars = [];
    const pedestrians = [];
    const smokeParticles = [];
    const glassShards = [];

    const sportsColors = ['#0ea5e9', '#a855f7', '#eab308', '#10b981', '#f43f5e', '#f97316', '#6366f1', '#14b8a6'];
    const skinTones = ['#f5cba7', '#e0ac69', '#c68642', '#8d5524', '#6b3e26', '#f1c27d'];
    const outfitColors = ['#334155', '#1e3a8a', '#7f1d1d', '#065f46', '#4c1d95', '#9a3412', '#374151', '#0f766e'];
    const pantsColors = ['#1e293b', '#172554', '#27272a', '#1f2937'];

    function spawnTraffic() {
        trafficCars.length = 0;
        for (let i = 0; i < 64; i++) {
            const isCop = i < 10;
            const axis = i % 2 === 0 ? 'x' : 'z';
            const roadLine = roadCoords[i % roadCoords.length];
            const laneOffset = i % 4 < 2 ? -2.8 : 2.8;
            const along = -660 + ((i * 97) % 1320);
            let x = axis === 'x' ? along : roadLine + laneOffset;
            let z = axis === 'z' ? along : roadLine + laneOffset;
            if (Math.hypot(x - player.x, z - player.z) < 34) x += 120;

            trafficCars.push({
                x, z, vx: 0, vz: 0,
                yaw: axis === 'x' ? (laneOffset >= 0 ? Math.PI / 2 : -Math.PI / 2) : (laneOffset >= 0 ? 0 : Math.PI),
                speed: isCop ? 25 : 14 + (i % 5) * 2.5,
                isCop,
                color: isCop ? '#1d4ed8' : sportsColors[i % sportsColors.length],
                axis,
                dir: laneOffset >= 0 ? 1 : -1,
                radius: 1.85,
                hp: 100,
                wrecked: false,
                hitCooldown: 0
            });
        }
    }

    function spawnPedestrians() {
        pedestrians.length = 0;
        for (let i = 0; i < 110; i++) {
            const bx = blockCoords[i % blockCoords.length];
            const bz = blockCoords[Math.floor(i / blockCoords.length) % blockCoords.length];
            const x = bx + (i % 2 === 0 ? 1 : -1) * 25;
            const z = bz + (((i >> 1) % 2 === 0 ? 1 : -1) * 25);
            pedestrians.push({
                x, y: 0, z, vx: 0, vy: 0, vz: 0,
                yaw: Math.random() * Math.PI * 2,
                walkSpeed: 3.2 + (i % 3) * 0.5,
                skin: skinTones[i % skinTones.length],
                shirt: outfitColors[i % outfitColors.length],
                pants: pantsColors[i % pantsColors.length],
                hair: i % 3 === 0 ? '#1f1610' : (i % 3 === 1 ? '#5c3a21' : '#d4a359'),
                stepPhase: Math.random() * Math.PI * 2,
                aiState: 'WANDER',
                stateTimer: 1 + Math.random() * 2,
                radius: 0.95
            });
        }
    }

    let toastTimeout = null;
    function showToast(text) {
        const toast = document.getElementById('toast');
        toast.textContent = text;
        toast.style.opacity = '1';
        if (toastTimeout) clearTimeout(toastTimeout);
        toastTimeout = setTimeout(() => { toast.style.opacity = '0'; }, 1500);
    }

    function equipPlayerCar(idx, healFull = true) {
        currentCarIndex = ((idx % SPORTS_CARS.length) + SPORTS_CARS.length) % SPORTS_CARS.length;
        const spec = SPORTS_CARS[currentCarIndex];
        if (healFull) player.hp = 100;
        document.getElementById('hud-car-name').textContent = spec.name;
        sound.playCarSwitch();
        showToast('WAGEN: ' + spec.name);
    }

    function normalizeAngle(a) {
        while (a > Math.PI) a -= Math.PI * 2;
        while (a < -Math.PI) a += Math.PI * 2;
        return a;
    }

    function isPointInsideCollider(px, pz, margin = 1.8) {
        if (Math.abs(px) > WORLD_HALF || Math.abs(pz) > WORLD_HALF) return true;
        for (let i = 0; i < colliders.length; i++) {
            const c = colliders[i];
            if (px > c.minX - margin && px < c.maxX + margin && pz > c.minZ - margin && pz < c.maxZ + margin) return true;
        }
        return false;
    }

    let isBusted = false;
    let wantedStars = 0;
    let score = 0;
    let wrecksCount = 0;
    let glassBrokenCount = 0;
    let playerHitCooldown = 0;
    let escapeTimer = 0;
    let bustProgress = 0;
    let smokeTimer = 0;
    let rocketSmokeTimer = 0;
    let simTime = 0;

    function spawnSmoke(x, y, z, color, vxExtra, vyExtra, vzExtra, startSize, growRate, maxAge) {
        smokeParticles.push({
            x: x + (Math.random() - 0.5) * 0.55,
            y: y + 0.25,
            z: z + (Math.random() - 0.5) * 0.55,
            vx: (Math.random() - 0.5) * 2.2 + (vxExtra || 0),
            vy: (vyExtra !== undefined ? vyExtra : 1.8) + Math.random() * 1.6,
            vz: (Math.random() - 0.5) * 2.2 + (vzExtra || 0),
            size: startSize || 0.55,
            growRate: growRate || 1.3,
            color: color || '#e2e8f0',
            age: 0,
            maxAge: maxAge || 0.8
        });
    }

    function spawnRocketExhaust(px, py, pz, yaw, forwardX, forwardZ, rightX) {
        const rearOff = -2.35;
        for (let side = -1; side <= 1; side += 2) {
            const ex = px + rightX * side * 0.78 + forwardX * rearOff;
            const ez = pz - Math.sin(yaw) * side * 0.78 + forwardZ * rearOff;
            spawnSmoke(
                ex, py + 0.15, ez, '#ffffff',
                -forwardX * (6.5 + Math.random() * 4),
                -4.8 - Math.random() * 3.5,
                -forwardZ * (6.5 + Math.random() * 4),
                0.9 + Math.random() * 0.45, 2.9, 1.0
            );
            spawnSmoke(
                ex, py + 0.1, ez, '#f1f5f9',
                -forwardX * (4.5 + Math.random() * 3),
                -3.2 - Math.random() * 2.5,
                -forwardZ * (4.5 + Math.random() * 3),
                1.1 + Math.random() * 0.5, 3.3, 1.15
            );
        }
    }

    function spawnGlassShards(x, z, vx, vz) {
        for (let i = 0; i < 20; i++) {
            glassShards.push({
                x, y: 1.5 + Math.random() * 2.5, z,
                vx: vx * 0.45 + (Math.random() - 0.5) * 14,
                vy: 4 + Math.random() * 6,
                vz: vz * 0.45 + (Math.random() - 0.5) * 14,
                color: i % 2 === 0 ? '#67f5ff' : '#ffffff',
                age: 0, maxAge: 1.0
            });
        }
    }

    function damagePlayerCar(amount) {
        if (amount <= 0) return;
        player.hp = Math.max(0, player.hp - amount);
        if (player.hp <= 0) {
            wrecksCount++;
            spawnSmoke(player.x, player.y + 0.5, player.z, '#334155', 0, 3.5, 0, 1.4, 3.2, 1.3);
            sound.playCrash(true);
            equipPlayerCar(currentCarIndex + 1, true);
            showToast('WAGEN SCHROTT! WECHSEL AUF ' + SPORTS_CARS[currentCarIndex].name);
        }
    }

    // Strenge Wand- und Dach-Physik: kein Durchfliegen in Gebäude hinein, sauberes Landen auf Dächern
    function handlePlayerBuildingsAndWalls(dt, wantsClimb, isFlying) {
        player.x = Math.max(-WORLD_HALF, Math.min(WORLD_HALF, player.x));
        player.z = Math.max(-WORLD_HALF, Math.min(WORLD_HALF, player.z));
        player.isClimbing = false;

        for (let i = 0; i < buildings.length; i++) {
            const b = buildings[i];
            const closestX = Math.max(b.minX, Math.min(player.x, b.maxX));
            const closestZ = Math.max(b.minZ, Math.min(player.z, b.maxZ));
            const dx = player.x - closestX;
            const dz = player.z - closestZ;
            const distSq = dx * dx + dz * dz;

            if (distSq < player.radius * player.radius) {
                // Wenn das Auto bereits auf dem Dach ist (oder von oben auf das Dach sinkt)
                if (player.prevY >= b.h - 1.2 || player.y >= b.h - 0.6) {
                    player.y = Math.max(player.y, b.h);
                    if (player.vy < 0) player.vy = 0;
                    continue;
                }

                // Wand hochfahren mit E
                if (wantsClimb && player.y < b.h + 1.0) {
                    player.isClimbing = true;
                    player.y = Math.min(b.h + 0.4, player.y + 14.5 * dt);
                    player.vy = Math.max(player.vy, 3.0);
                    const toCenterX = b.x - player.x;
                    const toCenterZ = b.z - player.z;
                    const len = Math.hypot(toCenterX, toCenterZ) || 1;
                    player.x += (toCenterX / len) * 4.5 * dt;
                    player.z += (toCenterZ / len) * 4.5 * dt;
                } else {
                    // Wand blockiert zuverlässig – kein Hindurchfliegen in das Haus!
                    const impactSpeed = Math.hypot(player.vx, player.vz);
                    const dist = Math.sqrt(distSq) || 0.001;
                    const nx = dx / dist;
                    const nz = dz / dist;
                    const overlap = player.radius - dist;

                    player.x += nx * (overlap + 0.12);
                    player.z += nz * (overlap + 0.12);

                    // Geschwindigkeitskomponente in die Wand hinein stoppen/abprallen
                    const vn = player.vx * nx + player.vz * nz;
                    if (vn < 0) {
                        player.vx -= vn * nx * 1.25;
                        player.vz -= vn * nz * 1.25;
                    }
                    player.vx *= 0.72;
                    player.vz *= 0.72;

                    if (impactSpeed > 8 && playerHitCooldown <= 0) {
                        playerHitCooldown = 0.35;
                        sound.playCrash(impactSpeed > 22);
                        damagePlayerCar(Math.min(25, impactSpeed * 0.7));
                    }
                }
            }
        }
    }

    function resolveNpcCircleColliders(entity, dampen = 0.58) {
        entity.x = Math.max(-WORLD_HALF, Math.min(WORLD_HALF, entity.x));
        entity.z = Math.max(-WORLD_HALF, Math.min(WORLD_HALF, entity.z));
        for (let i = 0; i < colliders.length; i++) {
            const c = colliders[i];
            const closestX = Math.max(c.minX, Math.min(entity.x, c.maxX));
            const closestZ = Math.max(c.minZ, Math.min(entity.z, c.maxZ));
            const dx = entity.x - closestX;
            const dz = entity.z - closestZ;
            const distSq = dx * dx + dz * dz;
            if (distSq < entity.radius * entity.radius) {
                const dist = Math.sqrt(distSq) || 0.001;
                const overlap = entity.radius - dist;
                entity.x += (dx / dist) * overlap;
                entity.z += (dz / dist) * overlap;
                if (entity.vx !== undefined) {
                    entity.vx *= dampen;
                    entity.vz *= dampen;
                }
            }
        }
    }

    function checkGlassBreak(entity) {
        if ((entity.y || 0) > 6.5) return;
        const speed = Math.hypot(entity.vx || 0, entity.vz || 0);
        if (speed < 2.2) return;
        for (let i = 0; i < glassPanels.length; i++) {
            const g = glassPanels[i];
            if (g.broken) continue;
            if (
                entity.x + entity.radius > g.minX &&
                entity.x - entity.radius < g.maxX &&
                entity.z + entity.radius > g.minZ &&
                entity.z - entity.radius < g.maxZ
            ) {
                g.broken = true;
                spawnGlassShards((g.minX + g.maxX) / 2, (g.minZ + g.maxZ) / 2, entity.vx || 0, entity.vz || 0);
                if (entity === player) {
                    glassBrokenCount++;
                    score += 200;
                    sound.playGlassShatter();
                    showToast('GLAS ZERBROCHEN! +200');
                }
            }
        }
    }

    function resetGame() {
        player.x = 0;
        player.y = 0;
        player.prevY = 0;
        player.z = 0;
        player.vx = 0;
        player.vy = 0;
        player.vz = 0;
        player.yaw = 0;
        player.hp = 100;
        player.turboEnergy = 100;
        player.flightEnergy = 100;
        player.isClimbing = false;
        player.wasOnRoof = false;

        wantedStars = 0;
        score = 0;
        wrecksCount = 0;
        glassBrokenCount = 0;
        playerHitCooldown = 0;
        escapeTimer = 0;
        bustProgress = 0;
        isBusted = false;
        smokeParticles.length = 0;
        glassShards.length = 0;

        for (let i = 0; i < glassPanels.length; i++) glassPanels[i].broken = false;

        document.getElementById('bust-bar-wrap').style.display = 'none';
        document.getElementById('bust-bar').style.width = '0%';
        document.getElementById('overlay').style.display = 'none';

        spawnTraffic();
        spawnPedestrians();
    }

    const keys = {};
    window.addEventListener('keydown', (e) => {
        sound.init();
        keys[e.code] = true;
        if (e.code === 'KeyR') resetGame();
        if (e.code === 'KeyC') equipPlayerCar(currentCarIndex + 1, true);
        if (e.code === 'Digit1') equipPlayerCar(0, true);
        if (e.code === 'Digit2') equipPlayerCar(1, true);
        if (e.code === 'Digit3') equipPlayerCar(2, true);
        if (e.code === 'Digit4') equipPlayerCar(3, true);
        if (e.code === 'KeyM') {
            const active = sound.toggleMute();
            document.getElementById('hud-sound').textContent = active ? 'AN' : 'AUS';
            showToast(active ? 'SOUND AKTIVIERT' : 'SOUND STUMM');
        }
    });
    window.addEventListener('keyup', (e) => { keys[e.code] = false; });
    document.getElementById('restart-btn').addEventListener('click', () => { sound.init(); resetGame(); });

    resetGame();

    // Ruhige, stabile Kamera: folgt deinem Wagen ohne hektisches Mitzucken beim Lenken
    const cam = {
        x: 0,
        y: 12,
        z: -18,
        targetX: 0,
        targetY: 1,
        targetZ: 0
    };

    function project3D(wx, wy, wz) {
        const fx = cam.targetX - cam.x;
        const fy = cam.targetY - cam.y;
        const fz = cam.targetZ - cam.z;
        const fLen = Math.hypot(fx, fy, fz) || 1;
        const fwdX = fx / fLen;
        const fwdY = fy / fLen;
        const fwdZ = fz / fLen;

        let rightX = 0 * fwdZ - 1 * fwdY;
        let rightY = 1 * fwdX - 0 * fwdZ;
        let rightZ = 0 * fwdY - 0 * fwdX;
        const rLen = Math.hypot(rightX, rightY, rightZ) || 1;
        rightX /= rLen;
        rightY /= rLen;
        rightZ /= rLen;

        const upX = rightY * fwdZ - rightZ * fwdY;
        const upY = rightZ * fwdX - rightX * fwdZ;
        const upZ = rightX * fwdY - rightY * fwdX;

        const dx = wx - cam.x;
        const dy = wy - cam.y;
        const dz = wz - cam.z;

        const camX = dx * rightX + dy * rightY + dz * rightZ;
        const camY = dx * upX + dy * upY + dz * upZ;
        const camZ = dx * fwdX + dy * fwdY + dz * fwdZ;

        if (camZ <= 1.2) return null;
        const fov = Math.min(canvas.width, canvas.height) * 0.9;
        return {
            sx: canvas.width / 2 + (camX / camZ) * fov,
            sy: canvas.height / 2 - (camY / camZ) * fov,
            depth: camZ,
            scale: fov / camZ
        };
    }

    function draw3DBox(cx, cy, cz, w, h, d, yaw, topColor, leftColor, rightColor, strokeColor) {
        const hw = w / 2, hd = d / 2;
        const cos = Math.cos(yaw), sin = Math.sin(yaw);
        const local = [
            [-hw, 0, -hd], [hw, 0, -hd], [hw, 0, hd], [-hw, 0, hd],
            [-hw, h, -hd], [hw, h, -hd], [hw, h, hd], [-hw, h, hd]
        ];
        const pts = [];
        for (let i = 0; i < 8; i++) {
            const lx = local[i][0], ly = local[i][1], lz = local[i][2];
            const wx = cx + lx * cos + lz * sin;
            const wz = cz - lx * sin + lz * cos;
            const p = project3D(wx, cy + ly, wz);
            if (!p) return;
            pts.push(p);
        }

        const faces = [
            { idx: [0, 1, 5, 4], col: leftColor },
            { idx: [1, 2, 6, 5], col: rightColor },
            { idx: [2, 3, 7, 6], col: leftColor },
            { idx: [3, 0, 4, 7], col: rightColor },
            { idx: [4, 5, 6, 7], col: topColor }
        ];

        for (let f = 0; f < faces.length; f++) {
            const idxs = faces[f].idx;
            ctx.beginPath();
            ctx.moveTo(pts[idxs[0]].sx, pts[idxs[0]].sy);
            ctx.lineTo(pts[idxs[1]].sx, pts[idxs[1]].sy);
            ctx.lineTo(pts[idxs[2]].sx, pts[idxs[2]].sy);
            ctx.lineTo(pts[idxs[3]].sx, pts[idxs[3]].sy);
            ctx.closePath();
            ctx.fillStyle = faces[f].col;
            ctx.fill();
            if (strokeColor) {
                ctx.strokeStyle = strokeColor;
                ctx.lineWidth = 1.15;
                ctx.stroke();
            }
        }
    }

    function drawDetailedHouse(b) {
        const s = b.style;
        if (b.isGlass) {
            draw3DBox(b.x, 0.04, b.z, b.w + 4, 0.02, b.d + 4, 0, '#0f766e', '#0f766e', '#0f766e', '#00ffaa');
            const ps = 2.8;
            [
                [-b.w / 2 + ps / 2, -b.d / 2 + ps / 2],
                [b.w / 2 - ps / 2, -b.d / 2 + ps / 2],
                [-b.w / 2 + ps / 2, b.d / 2 - ps / 2],
                [b.w / 2 - ps / 2, b.d / 2 - ps / 2]
            ].forEach(([ox, oz]) => {
                draw3DBox(b.x + ox, 0, b.z + oz, ps, 6.5, ps, 0, '#64748b', '#475569', '#334155', '#94a3b8');
            });
            draw3DBox(b.x, 6.5, b.z, b.w, b.h - 6.5, b.d, 0, s.roof, s.wall, s.side, s.accent);
            draw3DBox(b.x, b.h - 0.5, b.z, b.w + 1.2, 0.6, b.d + 1.2, 0, s.roof, s.trim, s.trim, s.accent);
            return;
        }

        draw3DBox(b.x, 0, b.z, b.w + 0.6, 3.6, b.d + 0.6, 0, s.side, s.side, '#1e293b', s.trim);
        draw3DBox(b.x, 3.6, b.z, b.w, b.h - 3.6, b.d, 0, s.roof, s.wall, s.side, s.trim);

        for (let fl = 1; fl < b.floors; fl++) {
            const fy = 3.2 + fl * ((b.h - 5.0) / b.floors);
            for (let col = -1; col <= 1; col++) {
                const lit = ((fl + col + Math.floor(b.seed * 10)) % 3) === 0;
                const wCol = lit ? s.winLit : s.winDark;
                draw3DBox(b.x + col * 11, fy, b.z + b.d / 2 + 0.12, 5.2, 1.8, 0.25, 0, wCol, wCol, wCol, s.trim);
                draw3DBox(b.x + col * 11, fy, b.z - b.d / 2 - 0.12, 5.2, 1.8, 0.25, 0, wCol, wCol, wCol, s.trim);
                draw3DBox(b.x + b.w / 2 + 0.12, fy, b.z + col * 11, 0.25, 1.8, 5.2, 0, wCol, wCol, wCol, s.trim);
                draw3DBox(b.x - b.w / 2 - 0.12, fy, b.z + col * 11, 0.25, 1.8, 5.2, 0, wCol, wCol, wCol, s.trim);
            }
        }

        draw3DBox(b.x, b.h - 0.5, b.z, b.w + 1.2, 0.7, b.d + 1.2, 0, s.roof, s.trim, s.trim, s.accent);
        draw3DBox(b.x - 7, b.h, b.z - 6, 8.0, 2.4, 7.0, 0, '#64748b', '#475569', '#334155', '#94a3b8');
        draw3DBox(b.x + 8, b.h, b.z + 7, 5.0, 1.5, 5.0, 0, '#475569', '#334155', '#1e293b', null);
    }

    function drawRealisticHuman3D(ped) {
        const groundY = getFloorHeightAt(ped.x, ped.z, ped.y, ped.y);
        draw3DBox(ped.x, groundY + 0.02, ped.z, 0.9, 0.02, 0.7, ped.yaw, '#0c1120', '#0c1120', '#0c1120', null);

        const swing = ped.aiState === 'HIT' ? 0.6 : Math.sin(ped.stepPhase) * 0.28;
        const cos = Math.cos(ped.yaw), sin = Math.sin(ped.yaw);

        function offsetWorld(ox, oy, oz) {
            return {
                x: ped.x + ox * cos + oz * sin,
                y: ped.y + oy,
                z: ped.z - ox * sin + oz * cos
            };
        }

        const legL = offsetWorld(-0.18, 0, swing * 0.7);
        const legR = offsetWorld(0.18, 0, -swing * 0.7);
        draw3DBox(legL.x, legL.y, legL.z, 0.24, 0.68, 0.26, ped.yaw, ped.pants, ped.pants, '#0f172a', null);
        draw3DBox(legR.x, legR.y, legR.z, 0.24, 0.68, 0.26, ped.yaw, ped.pants, ped.pants, '#0f172a', null);

        const torso = offsetWorld(0, 0.68, 0);
        draw3DBox(torso.x, torso.y, torso.z, 0.58, 0.66, 0.34, ped.yaw, ped.shirt, ped.shirt, '#1e293b', '#94a3b8');

        const armL = offsetWorld(-0.38, 0.72, -swing * 0.6);
        const armR = offsetWorld(0.38, 0.72, swing * 0.6);
        draw3DBox(armL.x, armL.y, armL.z, 0.18, 0.56, 0.2, ped.yaw, ped.shirt, ped.skin, '#1e293b', null);
        draw3DBox(armR.x, armR.y, armR.z, 0.18, 0.56, 0.2, ped.yaw, ped.shirt, ped.skin, '#1e293b', null);

        const head = offsetWorld(0, 1.36, 0.03);
        draw3DBox(head.x, head.y, head.z, 0.36, 0.38, 0.36, ped.yaw, ped.skin, ped.skin, '#9a6b43', null);

        const hair = offsetWorld(0, 1.66, -0.02);
        draw3DBox(hair.x, hair.y, hair.z, 0.38, 0.12, 0.38, ped.yaw, ped.hair, ped.hair, ped.hair, null);
    }

    function drawSportsCar3D(carX, carY, carZ, carYaw, specOrColor, accentCol, roofGlass, isPolice, isTurbo, isFlying, isRoadster, isWrecked, groundYOverride) {
        const bodyCol = isWrecked ? '#3f3f46' : (typeof specOrColor === 'string' ? specOrColor : specOrColor.color);
        const groundY = groundYOverride !== undefined ? groundYOverride : getFloorHeightAt(carX, carZ, carY, carY);

        draw3DBox(carX, groundY + 0.02, carZ, 2.75, 0.04, 5.4, carYaw, '#090d1a', '#090d1a', '#090d1a', null);
        draw3DBox(carX, carY + 0.12, carZ, 2.54, 0.14, 5.15, carYaw, '#18181b', '#18181b', '#09090b', accentCol);
        draw3DBox(carX, carY + 0.36, carZ, 2.42, 0.52, 4.95, carYaw, bodyCol, bodyCol, '#0f172a', accentCol);

        const cos = Math.cos(carYaw), sin = Math.sin(carYaw);
        [[-1.22, 1.55], [1.22, 1.55], [-1.22, -1.55], [1.22, -1.55]].forEach(([wxOff, wzOff]) => {
            const wx = carX + wxOff * cos + wzOff * sin;
            const wz = carZ - wxOff * sin + wzOff * cos;
            draw3DBox(wx, carY + 0.12, wz, 0.34, 0.68, 0.88, carYaw, '#111827', '#1f2937', '#090d1a', '#64748b');
        });

        const cabX = carX - Math.sin(carYaw) * 0.12;
        const cabZ = carZ - Math.cos(carYaw) * 0.12;
        draw3DBox(cabX, carY + 0.86, cabZ, 1.82, isRoadster ? 0.38 : 0.5, 2.35, carYaw, roofGlass, '#0f172a', '#1e293b', '#bae6fd');

        const frontX = carX + Math.sin(carYaw) * 2.52;
        const frontZ = carZ + Math.cos(carYaw) * 2.52;
        draw3DBox(frontX, carY + 0.56, frontZ, 2.15, 0.13, 0.14, carYaw, '#ffffff', '#e0f2fe', '#e0f2fe', null);

        const rearX = carX - Math.sin(carYaw) * 2.52;
        const rearZ = carZ - Math.cos(carYaw) * 2.52;
        draw3DBox(rearX, carY + 0.6, rearZ, 2.22, 0.15, 0.14, carYaw, '#ff1744', '#ff1744', '#ff1744', null);

        const wingX = carX - Math.sin(carYaw) * 2.18;
        const wingZ = carZ - Math.cos(carYaw) * 2.18;
        draw3DBox(wingX, carY + 1.06, wingZ, 2.56, 0.12, 0.54, carYaw, accentCol, bodyCol, bodyCol, null);

        if (isPolice) {
            const flash = Math.floor(simTime * 12) % 2 === 0;
            draw3DBox(cabX, carY + 1.38, cabZ, 1.35, 0.22, 0.38, carYaw, flash ? '#0088ff' : '#ff1e42', flash ? '#0088ff' : '#ff1e42', '#ffffff', null);
        }

        if (isTurbo && !isWrecked) {
            const flameX = carX - Math.sin(carYaw) * 3.15;
            const flameZ = carZ - Math.cos(carYaw) * 3.15;
            draw3DBox(flameX, carY + 0.48, flameZ, 1.35, 0.28, 1.55, carYaw, '#00f0ff', '#38bdf8', '#38bdf8', '#ffffff');
        }

        if (isFlying && !isWrecked) {
            draw3DBox(carX, carY + 0.06, carZ, 1.9, 0.25, 3.2, carYaw, '#ffffff', '#e2e8f0', '#38bdf8', '#ffffff');
        }
    }

    function update(dt) {
        if (isBusted) {
            sound.updateContinuous(0, false, false, false, true);
            return;
        }

        simTime += dt;
        if (playerHitCooldown > 0) playerHitCooldown -= dt;
        player.prevY = player.y;

        const carSpec = SPORTS_CARS[currentCarIndex];
        const forwardX = Math.sin(player.yaw);
        const forwardZ = Math.cos(player.yaw);
        const rightX = Math.cos(player.yaw);
        const rightZ = -Math.sin(player.yaw);

        const throttle = (keys['KeyW'] || keys['ArrowUp'] ? 1 : 0) - (keys['KeyS'] || keys['ArrowDown'] ? 0.85 : 0);
        const steerInput = (keys['KeyA'] || keys['ArrowLeft'] ? 1 : 0) - (keys['KeyD'] || keys['ArrowRight'] ? 1 : 0);
        const handbrake = Boolean(keys['Space']);
        const wantsTurbo = Boolean(keys['ShiftLeft'] || keys['ShiftRight']) && throttle > 0 && player.turboEnergy > 2;
        const wantsClimb = Boolean(keys['KeyE']);
        const wantsFlight = Boolean(keys['KeyF']) && player.flightEnergy > 1;

        if (wantsTurbo) {
            player.turboEnergy = Math.max(0, player.turboEnergy - 32 * dt);
        } else {
            player.turboEnergy = Math.min(100, player.turboEnergy + 16 * dt);
        }

        let isFlying = false;
        if (wantsFlight) {
            isFlying = true;
            player.flightEnergy = Math.max(0, player.flightEnergy - 34 * dt);
            player.vy = Math.min(13.5, player.vy + 25 * dt);
        } else {
            const floorBefore = getFloorHeightAt(player.x, player.z, player.y, player.prevY);
            const onGround = player.y <= floorBefore + 0.08;
            if (onGround) {
                player.flightEnergy = Math.min(100, player.flightEnergy + 22 * dt);
            } else {
                player.flightEnergy = Math.min(100, player.flightEnergy + 5 * dt);
            }
            player.vy -= 22 * dt;
        }

        const forwardSpeed = player.vx * forwardX + player.vz * forwardZ;
        const lateralSpeed = player.vx * rightX + player.vz * rightZ;

        const speedFactor = Math.min(1, Math.abs(forwardSpeed) / 6);
        const reverseSign = forwardSpeed >= -0.2 ? 1 : -1;
        const turnRate = handbrake ? carSpec.driftTurnRate : carSpec.turnRate;
        player.yaw = normalizeAngle(player.yaw + steerInput * turnRate * speedFactor * reverseSign * dt);

        const turboBonus = wantsTurbo ? 44 : (isFlying ? 15 : 0);
        const newForwardSpeed = forwardSpeed + (throttle * carSpec.accel + turboBonus) * dt;
        const grip = isFlying ? 2.4 : (handbrake ? 1.9 : 8.8);
        const newLateralSpeed = lateralSpeed * Math.exp(-grip * dt);
        const drag = Math.exp(-(wantsTurbo ? 0.45 : 0.66) * dt);

        const updatedForward = newForwardSpeed * drag;
        player.vx = forwardX * updatedForward + rightX * newLateralSpeed;
        player.vz = forwardZ * updatedForward + rightZ * newLateralSpeed;

        player.x += player.vx * dt;
        player.z += player.vz * dt;
        player.y = Math.max(0, Math.min(34, player.y + player.vy * dt));

        handlePlayerBuildingsAndWalls(dt, wantsClimb, isFlying);

        const floorY = getFloorHeightAt(player.x, player.z, player.y, player.prevY);
        if (player.y <= floorY) {
            player.y = floorY;
            if (player.vy < 0) player.vy = 0;
        }

        const onRoofNow = floorY > 0.5 && player.y <= floorY + 0.12;
        if (onRoofNow && !player.wasOnRoof && player.prevY > floorY + 0.5) {
            showToast('AUF DACH GELANDET!');
        }
        player.wasOnRoof = onRoofNow;

        checkGlassBreak(player);

        if (isFlying) {
            rocketSmokeTimer -= dt;
            if (rocketSmokeTimer <= 0) {
                rocketSmokeTimer = 0.02;
                spawnRocketExhaust(player.x, player.y, player.z, player.yaw, forwardX, forwardZ, rightX);
            }
            if (player.y > 2.5) score += 45 * dt;
        }

        const isDrifting = player.y <= floorY + 0.1 && Math.abs(updatedForward) > 7 && (handbrake || Math.abs(newLateralSpeed) > 2.8);
        if (isDrifting || wantsTurbo || player.hp < 45) {
            smokeTimer -= dt;
            if (smokeTimer <= 0) {
                smokeTimer = player.hp < 45 ? 0.07 : 0.04;
                const rearOff = -1.7;
                const smokeCol = player.hp < 45 ? '#64748b' : (wantsTurbo ? '#38bdf8' : '#e2e8f0');
                spawnSmoke(player.x - rightX * 1.1 + forwardX * rearOff, player.y, player.z - rightZ * 1.1 + forwardZ * rearOff, smokeCol, 0, 1.8, 0, 0.55, 1.3, 0.75);
                spawnSmoke(player.x + rightX * 1.1 + forwardX * rearOff, player.y, player.z + rightZ * 1.1 + forwardZ * rearOff, smokeCol, 0, 1.8, 0, 0.55, 1.3, 0.75);
            }
            if (isDrifting) score += 30 * dt;
        }

        const speedMps = Math.hypot(player.vx, player.vz);
        const speedKmh = speedMps * 3.6;
        if (speedKmh > 40) score += speedKmh * 0.08 * dt;

        sound.updateContinuous(speedKmh, isDrifting, wantsTurbo, isFlying, false);

        let closestCopDist = Infinity;
        for (let i = 0; i < trafficCars.length; i++) {
            const npc = trafficCars[i];
            if (npc.hitCooldown > 0) npc.hitCooldown -= dt;

            const dxToPlayer = player.x - npc.x;
            const dzToPlayer = player.z - npc.z;
            const distToPlayer = Math.hypot(dxToPlayer, dzToPlayer) || 0.001;

            if (npc.isCop) closestCopDist = Math.min(closestCopDist, distToPlayer);

            if (npc.wrecked) {
                npc.x += npc.vx * dt;
                npc.z += npc.vz * dt;
                npc.vx *= Math.exp(-3.5 * dt);
                npc.vz *= Math.exp(-3.5 * dt);
                if (Math.random() < 0.25) {
                    spawnSmoke(npc.x, 0.5, npc.z, '#475569', 0, 2.2, 0, 0.6, 1.5, 0.7);
                }
            } else if (npc.isCop && wantedStars >= 1) {
                let desiredYaw = Math.atan2(dxToPlayer, dzToPlayer);
                const lookAhead = 8.5;
                if (isPointInsideCollider(npc.x + Math.sin(desiredYaw) * lookAhead, npc.z + Math.cos(desiredYaw) * lookAhead, 2.0)) {
                    const leftYaw = desiredYaw + 0.95;
                    const rightYaw = desiredYaw - 0.95;
                    const leftFree = !isPointInsideCollider(npc.x + Math.sin(leftYaw) * lookAhead, npc.z + Math.cos(leftYaw) * lookAhead, 2.0);
                    desiredYaw = leftFree ? leftYaw : rightYaw;
                }
                const yawDiff = normalizeAngle(desiredYaw - npc.yaw);
                npc.yaw = normalizeAngle(npc.yaw + Math.sign(yawDiff) * Math.min(Math.abs(yawDiff), 4.6 * dt));

                const chaseSpeed = Math.min(39, 23 + wantedStars * 2.8);
                npc.vx = Math.sin(npc.yaw) * chaseSpeed;
                npc.vz = Math.cos(npc.yaw) * chaseSpeed;
                npc.x += npc.vx * dt;
                npc.z += npc.vz * dt;
            } else {
                const moveStep = npc.speed * npc.dir * dt;
                if (npc.axis === 'x') {
                    npc.vx = npc.speed * npc.dir;
                    npc.vz = 0;
                    npc.x += moveStep;
                    npc.yaw = npc.dir > 0 ? Math.PI / 2 : -Math.PI / 2;
                    if (npc.x > WORLD_HALF - 20) npc.x = -WORLD_HALF + 20;
                    if (npc.x < -WORLD_HALF + 20) npc.x = WORLD_HALF - 20;
                } else {
                    npc.vx = 0;
                    npc.vz = npc.speed * npc.dir;
                    npc.z += moveStep;
                    npc.yaw = npc.dir > 0 ? 0 : Math.PI;
                    if (npc.z > WORLD_HALF - 20) npc.z = -WORLD_HALF + 20;
                    if (npc.z < -WORLD_HALF + 20) npc.z = WORLD_HALF - 20;
                }
            }

            resolveNpcCircleColliders(npc, 0.55);
            checkGlassBreak(npc);

            const colDist = player.radius + npc.radius;
            if (distToPlayer < colDist && player.y < 2.2) {
                const nx = -dxToPlayer / distToPlayer;
                const nz = -dzToPlayer / distToPlayer;
                const push = colDist - distToPlayer;

                const playerIntoNpc = player.vx * nx + player.vz * nz;
                const npcIntoPlayer = npc.vx * (-nx) + npc.vz * (-nz);
                const playerCausedHit = playerIntoNpc > npcIntoPlayer + 2.5 || speedMps > 7;

                player.x -= nx * push * 0.45;
                player.z -= nz * push * 0.45;
                npc.x += nx * push * 0.75;
                npc.z += nz * push * 0.75;

                const slideForce = Math.max(12, playerIntoNpc * 1.15);
                npc.vx = nx * slideForce + (Math.random() - 0.5) * 6;
                npc.vz = nz * slideForce + (Math.random() - 0.5) * 6;
                npc.yaw = normalizeAngle(npc.yaw + (Math.random() - 0.5) * 0.65);

                player.vx *= 0.72;
                player.vz *= 0.72;

                if (npc.hitCooldown <= 0) {
                    npc.hitCooldown = 0.35;
                    const dmg = Math.max(25, playerIntoNpc * 2.2);
                    npc.hp = Math.max(0, npc.hp - dmg);
                    if (npc.hp <= 0 && !npc.wrecked) {
                        npc.wrecked = true;
                        score += 350;
                        spawnSmoke(npc.x, 0.6, npc.z, '#e2e8f0', 0, 3.0, 0, 1.2, 2.8, 1.1);
                        showToast('GEGNER-WAGEN ZERSTÖRT! +350');
                    }

                    if (playerCausedHit && !npc.wrecked) {
                        wantedStars = Math.min(5, wantedStars + 1);
                        showToast('AUTO GERAMMT! ★');
                    }

                    sound.playCrash(playerIntoNpc > 16);
                    damagePlayerCar(Math.min(24, Math.max(6, Math.abs(playerIntoNpc) * 0.85)));
                }
            }
        }

        for (let i = 0; i < pedestrians.length; i++) {
            const ped = pedestrians[i];
            if (ped.aiState === 'HIT') {
                ped.stateTimer -= dt;
                ped.vy -= 20 * dt;
                ped.x += ped.vx * dt;
                ped.y = Math.max(0, ped.y + ped.vy * dt);
                ped.z += ped.vz * dt;
                ped.vx *= Math.exp(-3.2 * dt);
                ped.vz *= Math.exp(-3.2 * dt);

                if (ped.stateTimer <= 0) {
                    const bx = blockCoords[(i + Math.floor(simTime * 3)) % blockCoords.length];
                    const bz = blockCoords[(i * 3 + 1) % blockCoords.length];
                    ped.x = bx + 25;
                    ped.y = 0;
                    ped.z = bz - 25;
                    ped.vx = 0; ped.vy = 0; ped.vz = 0;
                    ped.aiState = 'WANDER';
                }
                continue;
            }

            const dxP = ped.x - player.x;
            const dzP = ped.z - player.z;
            const distP = Math.hypot(dxP, dzP) || 0.001;
            let dangerDx = 0, dangerDz = 0, inDanger = false;

            if (distP < 18 && speedMps > 3 && player.y < 3.5) {
                dangerDx += dxP / distP;
                dangerDz += dzP / distP;
                inDanger = true;
            }
            for (let j = 0; j < trafficCars.length; j++) {
                const c = trafficCars[j];
                if (c.wrecked) continue;
                const ddx = ped.x - c.x;
                const ddz = ped.z - c.z;
                const dd = Math.hypot(ddx, ddz);
                if (dd < 13) {
                    dangerDx += ddx / (dd || 1);
                    dangerDz += ddz / (dd || 1);
                    inDanger = true;
                }
            }

            if (inDanger) {
                ped.aiState = 'FLEE';
                ped.yaw = Math.atan2(dangerDx, dangerDz);
            } else {
                ped.aiState = 'WANDER';
                ped.stateTimer -= dt;
                if (ped.stateTimer <= 0) {
                    ped.stateTimer = 1.4 + Math.random() * 2.4;
                    ped.yaw = normalizeAngle(ped.yaw + (Math.random() - 0.5) * 2.4);
                }
            }

            const moveSpd = ped.aiState === 'FLEE' ? ped.walkSpeed * 2.15 : ped.walkSpeed;
            const nextX = ped.x + Math.sin(ped.yaw) * moveSpd * dt;
            const nextZ = ped.z + Math.cos(ped.yaw) * moveSpd * dt;

            if (isPointInsideCollider(nextX, nextZ, 0.9)) {
                ped.yaw = normalizeAngle(ped.yaw + Math.PI * 0.7);
            } else {
                ped.x = Math.max(-WORLD_HALF, Math.min(WORLD_HALF, nextX));
                ped.z = Math.max(-WORLD_HALF, Math.min(WORLD_HALF, nextZ));
            }
            ped.stepPhase += moveSpd * 3.4 * dt;

            if (distP < player.radius + ped.radius && speedMps > 1.8 && player.y < 2.0) {
                ped.aiState = 'HIT';
                ped.stateTimer = 3.0;
                score += 150;
                showToast('NPC ERFASST! +150');
                const len = Math.max(1, speedMps);
                ped.vx = (player.vx / len) * 18 + (Math.random() - 0.5) * 7;
                ped.vy = 7.0;
                ped.vz = (player.vz / len) * 18 + (Math.random() - 0.5) * 7;
            }
        }

        if (wantedStars > 0) {
            if (closestCopDist > 130 || player.y > 8) {
                escapeTimer += dt;
                if (escapeTimer >= 4.5) {
                    wantedStars = Math.max(0, wantedStars - 1);
                    escapeTimer = 0;
                }
            } else {
                escapeTimer = 0;
            }

            if (closestCopDist < 9.5 && speedKmh < 24 && player.y < 2.0) {
                bustProgress += dt * 0.55;
                if (bustProgress >= 1.0) {
                    isBusted = true;
                    document.getElementById('overlay-text').textContent =
                        'Du wurdest verhaftet! Punkte: ' + Math.floor(score) + ' | Wrecks: ' + wrecksCount + ' | Glas: ' + glassBrokenCount;
                    document.getElementById('overlay').style.display = 'flex';
                }
            } else {
                bustProgress = Math.max(0, bustProgress - dt * 0.55);
            }
        } else {
            bustProgress = 0;
        }

        for (let i = smokeParticles.length - 1; i >= 0; i--) {
            const sp = smokeParticles[i];
            sp.age += dt;
            sp.x += sp.vx * dt;
            sp.y += sp.vy * dt;
            sp.z += sp.vz * dt;
            sp.size += sp.growRate * dt;
            if (sp.age >= sp.maxAge) smokeParticles.splice(i, 1);
        }

        for (let i = glassShards.length - 1; i >= 0; i--) {
            const sh = glassShards[i];
            sh.age += dt;
            sh.vy -= 22 * dt;
            sh.x += sh.vx * dt;
            sh.y = Math.max(0.15, sh.y + sh.vy * dt);
            sh.z += sh.vz * dt;
            if (sh.age >= sh.maxAge) glassShards.splice(i, 1);
        }

        // Ruhige Kamera: folgt dem Auto weich, dreht aber NICHT hektisch mit jeder Lenkbewegung mit
        const targetCamX = player.x;
        const targetCamZ = player.z - 17.5;
        const targetCamY = player.y + 11.5;

        cam.x += (targetCamX - cam.x) * Math.min(1, 5.5 * dt);
        cam.z += (targetCamZ - cam.z) * Math.min(1, 5.5 * dt);
        cam.y += (targetCamY - cam.y) * Math.min(1, 6.5 * dt);

        cam.targetX += (player.x - cam.targetX) * Math.min(1, 7.0 * dt);
        cam.targetY += ((player.y + 1.0) - cam.targetY) * Math.min(1, 7.0 * dt);
        cam.targetZ += ((player.z + 2.5) - cam.targetZ) * Math.min(1, 7.0 * dt);

        document.getElementById('hud-speed').textContent = Math.round(speedKmh);
        document.getElementById('hud-alt').textContent = player.y.toFixed(1) + ' m';
        document.getElementById('hud-roof').textContent = onRoofNow ? 'JA' : 'NEIN';
        document.getElementById('hud-score').textContent = Math.floor(score);
        document.getElementById('hud-wrecks').textContent = wrecksCount;
        document.getElementById('hud-glass').textContent = glassBrokenCount;

        const hpPct = Math.round(player.hp);
        const turboPct = Math.round(player.turboEnergy);
        const flightPct = Math.round(player.flightEnergy);
        document.getElementById('hp-bar').style.width = hpPct + '%';
        document.getElementById('hud-hp-pct').textContent = hpPct + '%';
        document.getElementById('turbo-bar').style.width = turboPct + '%';
        document.getElementById('hud-turbo-pct').textContent = turboPct + '%';
        document.getElementById('flight-bar').style.width = flightPct + '%';
        document.getElementById('hud-flight-pct').textContent = flightPct + '%';

        const filled = '★'.repeat(wantedStars);
        const empty = '<span class="dim">' + '★'.repeat(5 - wantedStars) + '</span>';
        document.getElementById('hud-stars').innerHTML = filled + empty;

        const statusEl = document.getElementById('hud-status');
        if (isFlying) statusEl.innerHTML = 'STATUS: <strong style="color:#ffffff">RAKETENFLUG!</strong>';
        else if (onRoofNow) statusEl.innerHTML = 'STATUS: <strong style="color:#ffd166">AUF DACH</strong>';
        else if (player.isClimbing) statusEl.innerHTML = 'STATUS: <strong style="color:#00ffaa">WAND-CLIMB</strong>';
        else if (wantsTurbo) statusEl.innerHTML = 'STATUS: <strong style="color:#00f0ff">NITRO BOOST!</strong>';
        else if (wantedStars > 0) statusEl.innerHTML = 'STATUS: <strong style="color:#ff2a85">GEFAHNDET</strong>';
        else statusEl.innerHTML = 'STATUS: <strong>CRUISING</strong>';

        const bustWrap = document.getElementById('bust-bar-wrap');
        if (bustProgress > 0.02) {
            bustWrap.style.display = 'block';
            document.getElementById('bust-bar').style.width = Math.min(100, bustProgress * 100) + '%';
        } else {
            bustWrap.style.display = 'none';
        }
    }

    function render() {
        const w = canvas.width;
        const h = canvas.height;

        const skyGrad = ctx.createLinearGradient(0, 0, 0, h * 0.5);
        skyGrad.addColorStop(0, '#060a18');
        skyGrad.addColorStop(0.6, '#14193b');
        skyGrad.addColorStop(1, '#281c47');
        ctx.fillStyle = skyGrad;
        ctx.fillRect(0, 0, w, h);

        ctx.fillStyle = '#151c30';
        ctx.fillRect(0, h * 0.36, w, h * 0.64);

        for (let i = 0; i < roadCoords.length; i++) {
            const pos = roadCoords[i];
            if (Math.abs(pos - cam.z) < 260) {
                for (let x = -720; x <= 720; x += 40) {
                    if (Math.abs(x - cam.x) < 260) {
                        draw3DBox(x, 0.01, pos, 38, 0.02, 24, 0, '#232d4a', '#232d4a', '#232d4a', null);
                        draw3DBox(x, 0.03, pos, 14, 0.02, 0.7, 0, '#ffd166', '#ffd166', '#ffd166', null);
                    }
                }
            }
            if (Math.abs(pos - cam.x) < 260) {
                for (let z = -720; z <= 720; z += 40) {
                    if (Math.abs(z - cam.z) < 260) {
                        draw3DBox(pos, 0.01, z, 24, 0.02, 38, 0, '#232d4a', '#232d4a', '#232d4a', null);
                        draw3DBox(pos, 0.03, z, 0.7, 0.02, 14, 0, '#ffd166', '#ffd166', '#ffd166', null);
                    }
                }
            }
        }

        const renderList = [];

        for (let i = 0; i < buildings.length; i++) {
            const b = buildings[i];
            const dist = Math.hypot(b.x - cam.x, b.z - cam.z);
            if (dist < 280) renderList.push({ type: 'building', dist, data: b });
        }

        for (let i = 0; i < glassPanels.length; i++) {
            const g = glassPanels[i];
            if (g.broken) continue;
            const dist = Math.hypot(g.x - cam.x, g.z - cam.z);
            if (dist < 230) renderList.push({ type: 'glass', dist, data: g });
        }

        for (let i = 0; i < trafficCars.length; i++) {
            const c = trafficCars[i];
            const dist = Math.hypot(c.x - cam.x, c.z - cam.z);
            if (dist < 240) renderList.push({ type: 'npcCar', dist, data: c });
        }

        for (let i = 0; i < pedestrians.length; i++) {
            const p = pedestrians[i];
            const dist = Math.hypot(p.x - cam.x, p.z - cam.z);
            if (dist < 210) renderList.push({ type: 'ped', dist, data: p });
        }

        renderList.push({
            type: 'player',
            dist: Math.hypot(player.x - cam.x, player.z - cam.z),
            data: player
        });

        renderList.sort((a, b) => b.dist - a.dist);

        for (let i = 0; i < renderList.length; i++) {
            const item = renderList[i];
            if (item.type === 'building') {
                drawDetailedHouse(item.data);
            } else if (item.type === 'glass') {
                const g = item.data;
                draw3DBox(g.x, 0.1, g.z, g.w, 6.2, g.d, 0, '#38bdf8', '#0284c7', '#0369a1', '#bae6fd');
            } else if (item.type === 'npcCar') {
                const c = item.data;
                drawSportsCar3D(c.x, 0, c.z, c.yaw, c.color, c.isCop ? '#38bdf8' : '#e2e8f0', '#0f172a', c.isCop, false, false, false, c.wrecked, 0);
            } else if (item.type === 'ped') {
                drawRealisticHuman3D(item.data);
            } else if (item.type === 'player') {
                const spec = SPORTS_CARS[currentCarIndex];
                const isTurbo = Boolean(keys['ShiftLeft'] || keys['ShiftRight']) && player.turboEnergy > 2;
                const isFlying = Boolean(keys['KeyF']) && player.flightEnergy > 1;
                const roofUnder = getFloorHeightAt(player.x, player.z, player.y, player.prevY);
                drawSportsCar3D(player.x, player.y, player.z, player.yaw, spec, spec.accent, spec.roofGlass, false, isTurbo, isFlying, spec.isRoadster, false, roofUnder);
            }
        }

        for (let i = 0; i < smokeParticles.length; i++) {
            const sp = smokeParticles[i];
            const p = project3D(sp.x, sp.y, sp.z);
            if (!p) continue;
            const alpha = Math.max(0, 0.88 * (1 - sp.age / sp.maxAge));
            ctx.fillStyle = sp.color;
            ctx.globalAlpha = alpha;
            ctx.beginPath();
            ctx.arc(p.sx, p.sy, Math.max(3, sp.size * p.scale * 0.55), 0, Math.PI * 2);
            ctx.fill();
            ctx.globalAlpha = 1;
        }

        for (let i = 0; i < glassShards.length; i++) {
            const sh = glassShards[i];
            const p = project3D(sh.x, sh.y, sh.z);
            if (!p) continue;
            ctx.fillStyle = sh.color;
            ctx.globalAlpha = Math.max(0, 1 - sh.age / sh.maxAge);
            const sz = Math.max(2, 0.35 * p.scale);
            ctx.fillRect(p.sx - sz / 2, p.sy - sz / 2, sz, sz);
            ctx.globalAlpha = 1;
        }

        const rw = radarCanvas.width;
        const rh = radarCanvas.height;
        const rcx = rw / 2;
        const rcy = rh / 2;
        const rRad = rw / 2 - 4;
        const range = 220;

        radarCtx.clearRect(0, 0, rw, rh);
        radarCtx.save();
        radarCtx.beginPath();
        radarCtx.arc(rcx, rcy, rRad, 0, Math.PI * 2);
        radarCtx.clip();

        radarCtx.fillStyle = 'rgba(8, 13, 28, 0.94)';
        radarCtx.fillRect(0, 0, rw, rh);

        radarCtx.fillStyle = 'rgba(0, 255, 170, 0.55)';
        for (let i = 0; i < glassZones.length; i++) {
            const dx = (glassZones[i].x - player.x) / range * rRad;
            const dz = (glassZones[i].z - player.z) / range * rRad;
            if (dx * dx + dz * dz < rRad * rRad) radarCtx.fillRect(rcx + dx - 3, rcy + dz - 3, 6, 6);
        }

        radarCtx.fillStyle = '#ffd166';
        for (let i = 0; i < pedestrians.length; i++) {
            const p = pedestrians[i];
            if (p.aiState === 'HIT') continue;
            const dx = (p.x - player.x) / range * rRad;
            const dz = (p.z - player.z) / range * rRad;
            if (dx * dx + dz * dz < rRad * rRad) radarCtx.fillRect(rcx + dx - 1.5, rcy + dz - 1.5, 3, 3);
        }

        for (let i = 0; i < trafficCars.length; i++) {
            const c = trafficCars[i];
            const dx = (c.x - player.x) / range * rRad;
            const dz = (c.z - player.z) / range * rRad;
            if (dx * dx + dz * dz < rRad * rRad) {
                radarCtx.fillStyle = c.wrecked ? '#64748b' : (c.isCop ? '#ff1e42' : '#00f0ff');
                radarCtx.beginPath();
                radarCtx.arc(rcx + dx, rcy + dz, c.isCop ? 3.5 : 2.3, 0, Math.PI * 2);
                radarCtx.fill();
            }
        }

        radarCtx.fillStyle = '#ffffff';
        radarCtx.beginPath();
        radarCtx.arc(rcx, rcy, 4, 0, Math.PI * 2);
        radarCtx.fill();
        radarCtx.restore();
    }

    let lastTime = performance.now();
    function loop(now) {
        const dt = Math.min(0.05, (now - lastTime) / 1000);
        lastTime = now;
        update(dt);
        render();
        requestAnimationFrame(loop);
    }

    requestAnimationFrame(loop);
})();
</script>
</body>
</html>
