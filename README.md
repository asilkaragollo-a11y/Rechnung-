<!DOCTYPE html>
<html lang="de">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>VICE 6 NEON - Fixed Visibility Edition</title>
    <style>
        * { box-sizing: border-box; margin: 0; padding: 0; user-select: none; }
        body {
            background: #10162b;
            color: #f4f7fb;
            font-family: 'Segoe UI', Roboto, Arial, sans-serif;
            overflow: hidden;
        }
        canvas {
            display: block;
            width: 100vw;
            height: 100vh;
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
            width: 148px;
            height: 148px;
            border-radius: 50%;
            background: rgba(10, 16, 34, 0.9);
            border: 2px solid #00f0ff;
            box-shadow: 0 0 20px rgba(0, 240, 255, 0.3);
        }
        .hud-panel {
            background: rgba(12, 18, 38, 0.86);
            border: 1px solid rgba(255, 42, 133, 0.55);
            border-radius: 10px;
            padding: 12px 16px;
            box-shadow: 0 8px 25px rgba(0, 0, 0, 0.45);
            min-width: 255px;
        }
        .stars {
            font-size: 22px;
            letter-spacing: 4px;
            color: #ffd000;
            text-shadow: 0 0 12px rgba(255, 208, 0, 0.8);
        }
        .stars .dim { color: rgba(255, 255, 255, 0.2); text-shadow: none; }
        .hud-row {
            margin-top: 6px;
            font-size: 13px;
            color: #d6e0f0;
        }
        .hud-row strong { color: #00f0ff; }
        .speedo { text-align: right; min-width: 215px; }
        .speedo-val {
            font-size: 36px;
            font-weight: 900;
            color: #ff2a85;
            text-shadow: 0 0 16px rgba(255, 42, 133, 0.7);
            line-height: 1;
        }
        .speedo-unit {
            font-size: 11px;
            letter-spacing: 2px;
            color: #9fb0cc;
            margin-top: 4px;
        }
        .bar-label {
            margin-top: 9px;
            font-size: 11px;
            letter-spacing: 1.2px;
            color: #8be9fd;
            display: flex;
            justify-content: space-between;
        }
        .bar-wrap {
            margin-top: 4px;
            width: 100%;
            height: 7px;
            background: rgba(255, 255, 255, 0.16);
            border-radius: 4px;
            overflow: hidden;
        }
        #turbo-bar {
            width: 100%;
            height: 100%;
            background: linear-gradient(90deg, #0088ff, #00f0ff);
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
            top: 175px;
            left: 50%;
            transform: translateX(-50%);
            background: rgba(12, 18, 38, 0.92);
            border: 1px solid #00f0ff;
            color: #00f0ff;
            padding: 8px 18px;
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
            background: rgba(12, 18, 38, 0.9);
            border: 1px solid rgba(0, 240, 255, 0.4);
            padding: 9px 18px;
            border-radius: 999px;
            font-size: 12.5px;
            color: #e2e8f0;
            z-index: 10;
            white-space: nowrap;
        }
        #controls-hint span { color: #00f0ff; font-weight: 700; }
        #overlay {
            display: none;
            position: fixed;
            inset: 0;
            background: rgba(8, 12, 26, 0.9);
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
            max-width: 500px;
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
        #error-banner {
            display: none;
            position: fixed;
            inset: 0;
            background: #0f172a;
            color: #ff6b81;
            padding: 36px;
            z-index: 50;
            font-size: 17px;
            line-height: 1.6;
        }
    </style>
</head>
<body>
<div id="error-banner"></div>

<div id="hud">
    <div class="hud-left">
        <canvas id="radar" width="148" height="148"></canvas>
        <div class="hud-panel">
            <div class="stars" id="hud-stars"><span class="dim">★★★★★</span></div>
            <div class="hud-row">WAGEN: <strong id="hud-car-name">VICE GT-R</strong></div>
            <div class="hud-row">PUNKTE: <strong id="hud-score">0</strong> &nbsp;|&nbsp; GLAS: <strong id="hud-glass">0</strong></div>
            <div class="hud-row">NPC-MENSCHEN: <strong id="hud-peds">0</strong> &nbsp;|&nbsp; SOUND: <strong id="hud-sound">AN</strong></div>
            <div id="bust-bar-wrap"><div id="bust-bar"></div></div>
        </div>
    </div>
    <div class="hud-panel speedo">
        <div class="speedo-val" id="hud-speed">0</div>
        <div class="speedo-unit">KM/H</div>
        <div class="hud-row" id="hud-status">STATUS: <strong>CRUISING</strong></div>
        <div class="bar-label"><span>NITRO TURBO</span><span id="hud-turbo-pct">100%</span></div>
        <div class="bar-wrap"><div id="turbo-bar"></div></div>
    </div>
</div>

<div id="toast">GLAS ZERBROCHEN! +200</div>

<div id="controls-hint">
    <span>W A S D / ↑↓←→</span> Fahren &nbsp;|&nbsp;
    <span>SHIFT</span> Turbo &nbsp;|&nbsp;
    <span>LEERTASTE</span> Drift &nbsp;|&nbsp;
    <span>C / 1-4</span> Sportwagen wechseln &nbsp;|&nbsp;
    <span>M</span> Ton &nbsp;|&nbsp;
    <span>R</span> Reset
</div>

<div id="overlay">
    <h1>BUSTED</h1>
    <p id="overlay-text">Die Polizei hat dich festgesetzt.</p>
    <button id="restart-btn">NEU STARTEN</button>
</div>

<!-- Klassisches Three.js Bundle: läuft lokal per Doppelklick UND auf GitHub Pages ohne Modul-Fehler -->
<script src="https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js"></script>

<script>
(function() {
    const errorBanner = document.getElementById('error-banner');
    function showError(msg) {
        errorBanner.style.display = 'block';
        errorBanner.innerHTML = '<h2>3D-Ansicht konnte nicht geladen werden</h2><p>' + msg + '</p>';
    }

    if (typeof THREE === 'undefined') {
        showError('Die 3D-Bibliothek (Three.js) konnte nicht geladen werden. Bitte prüfe deine Internetverbindung und lade die Seite neu.');
        return;
    }

    const testCanvas = document.createElement('canvas');
    const gl = testCanvas.getContext('webgl2') || testCanvas.getContext('webgl');
    if (!gl) {
        showError('Dein Browser unterstützt kein WebGL. Aktiviere in den Browser-Einstellungen die Hardwarebeschleunigung.');
        return;
    }

    // Web-Audio Sound-Engine
    class SoundEngine {
        constructor() {
            this.ctx = null;
            this.muted = false;
            this.initialized = false;
            this.engineOsc = null;
            this.engineGain = null;
            this.driftGain = null;
            this.turboGain = null;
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
            const engineFilter = this.ctx.createBiquadFilter();
            engineFilter.type = 'lowpass';
            engineFilter.frequency.value = 260;
            this.engineGain = this.ctx.createGain();
            this.engineGain.gain.value = 0.0;
            this.engineOsc.connect(engineFilter);
            engineFilter.connect(this.engineGain);
            this.engineGain.connect(this.ctx.destination);
            this.engineOsc.start();

            const driftSource = this.ctx.createBufferSource();
            driftSource.buffer = noiseBuffer;
            driftSource.loop = true;
            const driftFilter = this.ctx.createBiquadFilter();
            driftFilter.type = 'bandpass';
            driftFilter.frequency.value = 1350;
            driftFilter.Q.value = 6.5;
            this.driftGain = this.ctx.createGain();
            this.driftGain.gain.value = 0.0;
            driftSource.connect(driftFilter);
            driftFilter.connect(this.driftGain);
            this.driftGain.connect(this.ctx.destination);
            driftSource.start();

            const turboSource = this.ctx.createBufferSource();
            turboSource.buffer = noiseBuffer;
            turboSource.loop = true;
            const turboFilter = this.ctx.createBiquadFilter();
            turboFilter.type = 'bandpass';
            turboFilter.frequency.value = 620;
            turboFilter.Q.value = 1.4;
            this.turboGain = this.ctx.createGain();
            this.turboGain.gain.value = 0.0;
            turboSource.connect(turboFilter);
            turboFilter.connect(this.turboGain);
            this.turboGain.connect(this.ctx.destination);
            turboSource.start();
        }
        updateContinuous(speedKmh, isDrifting, isTurboActive, isPaused) {
            if (!this.initialized || !this.ctx) return;
            const now = this.ctx.currentTime;
            if (this.muted || isPaused) {
                this.engineGain.gain.setTargetAtTime(0, now, 0.05);
                this.driftGain.gain.setTargetAtTime(0, now, 0.05);
                this.turboGain.gain.setTargetAtTime(0, now, 0.05);
                return;
            }
            const normSpeed = Math.min(1, speedKmh / 210);
            this.engineOsc.frequency.setTargetAtTime(48 + normSpeed * 125 + (isTurboActive ? 35 : 0), now, 0.06);
            this.engineGain.gain.setTargetAtTime(0.03 + normSpeed * 0.04, now, 0.08);
            this.driftGain.gain.setTargetAtTime(isDrifting ? 0.07 : 0.0, now, 0.05);
            this.turboGain.gain.setTargetAtTime(isTurboActive ? 0.09 : 0.0, now, 0.05);
        }
        playGlassShatter() {
            if (!this.initialized || !this.ctx || this.muted) return;
            const now = this.ctx.currentTime;
            [2400, 3250, 4100, 5200, 1850, 4700].forEach((f, idx) => {
                const osc = this.ctx.createOscillator();
                const gain = this.ctx.createGain();
                osc.type = 'triangle';
                const start = now + idx * 0.018;
                osc.frequency.setValueAtTime(f + Math.random() * 500, start);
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

    // Szene, Kamera & Renderer (klare, gut sichtbare Beleuchtung!)
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x141d38);
    scene.fog = new THREE.Fog(0x141d38, 120, 460);

    const camera = new THREE.PerspectiveCamera(64, window.innerWidth / window.innerHeight, 0.5, 600);

    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    document.body.appendChild(renderer.domElement);

    // Helle Lichtquellen, damit alles deutlich zu sehen ist
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.85);
    scene.add(ambientLight);

    const hemiLight = new THREE.HemisphereLight(0xa5c4ff, 0x3b285c, 0.9);
    scene.add(hemiLight);

    const dirLight = new THREE.DirectionalLight(0xffffff, 1.1);
    dirLight.position.set(120, 200, 100);
    scene.add(dirLight);

    // Große Stadt
    const WORLD_HALF = 440;
    const roadCoords = [-400, -320, -240, -160, -80, 0, 80, 160, 240, 320, 400];
    const blockCoords = [-360, -280, -200, -120, -40, 40, 120, 200, 280, 360];

    const ground = new THREE.Mesh(
        new THREE.PlaneGeometry(1100, 1100),
        new THREE.MeshLambertMaterial({ color: 0x1e263d })
    );
    ground.rotation.x = -Math.PI / 2;
    scene.add(ground);

    // Straßenbelag & gelbe Linien
    const roadMat = new THREE.MeshBasicMaterial({ color: 0x262f47 });
    const stripeMat = new THREE.MeshBasicMaterial({ color: 0xffd166 });

    for (let i = 0; i < roadCoords.length; i++) {
        const pos = roadCoords[i];
        const roadX = new THREE.Mesh(new THREE.PlaneGeometry(900, 26), roadMat);
        roadX.rotation.x = -Math.PI / 2;
        roadX.position.set(0, 0.02, pos);
        scene.add(roadX);

        const roadZ = new THREE.Mesh(new THREE.PlaneGeometry(26, 900), roadMat);
        roadZ.rotation.x = -Math.PI / 2;
        roadZ.position.set(pos, 0.02, 0);
        scene.add(roadZ);

        for (let x = -420; x <= 420; x += 32) {
            const dashX = new THREE.Mesh(new THREE.PlaneGeometry(13, 0.55), stripeMat);
            dashX.rotation.x = -Math.PI / 2;
            dashX.position.set(x, 0.04, pos);
            scene.add(dashX);
        }
        for (let z = -420; z <= 420; z += 32) {
            const dashZ = new THREE.Mesh(new THREE.PlaneGeometry(0.55, 13), stripeMat);
            dashZ.rotation.x = -Math.PI / 2;
            dashZ.position.set(pos, 0.04, z);
            scene.add(dashZ);
        }
    }

    // Gebäude & Glas-Showrooms
    const colliders = [];
    const glassPanels = [];
    const glassZones = [];
    const neonPalette = [0xff2a85, 0x00f0ff, 0xa855f7, 0xff7b00, 0x00ffaa];
    const buildingGeo = new THREE.BoxGeometry(1, 1, 1);

    const showroomGlassMat = new THREE.MeshBasicMaterial({
        color: 0x5ce1e6,
        transparent: true,
        opacity: 0.55
    });

    const entryPadMat = new THREE.MeshBasicMaterial({
        color: 0x00ffaa,
        transparent: true,
        opacity: 0.35
    });

    function createGlassShowroom(bx, bz, w, depth, h, neonColor) {
        const upperH = Math.max(10, h - 6.5);
        const upper = new THREE.Mesh(
            buildingGeo,
            new THREE.MeshLambertMaterial({ color: 0x2c3a63 })
        );
        upper.scale.set(w, upperH, depth);
        upper.position.set(bx, 6.5 + upperH / 2, bz);
        scene.add(upper);

        const neonBand = new THREE.Mesh(
            new THREE.BoxGeometry(w + 0.8, 1.0, depth + 0.8),
            new THREE.MeshBasicMaterial({ color: neonColor })
        );
        neonBand.position.set(bx, 6.5, bz);
        scene.add(neonBand);

        const pad = new THREE.Mesh(new THREE.PlaneGeometry(w + 6, depth + 6), entryPadMat);
        pad.rotation.x = -Math.PI / 2;
        pad.position.set(bx, 0.05, bz);
        scene.add(pad);

        const pillarSize = 2.4;
        const corners = [
            [-w / 2 + pillarSize / 2, -depth / 2 + pillarSize / 2],
            [w / 2 - pillarSize / 2, -depth / 2 + pillarSize / 2],
            [-w / 2 + pillarSize / 2, depth / 2 - pillarSize / 2],
            [w / 2 - pillarSize / 2, depth / 2 - pillarSize / 2]
        ];
        corners.forEach(([ox, oz]) => {
            const pillar = new THREE.Mesh(
                new THREE.BoxGeometry(pillarSize, 6.5, pillarSize),
                new THREE.MeshLambertMaterial({ color: 0x415285 })
            );
            pillar.position.set(bx + ox, 3.25, bz + oz);
            scene.add(pillar);

            colliders.push({
                minX: bx + ox - pillarSize / 2,
                maxX: bx + ox + pillarSize / 2,
                minZ: bz + oz - pillarSize / 2,
                maxZ: bz + oz + pillarSize / 2
            });
        });

        const sides = [
            { x: bx, z: bz - depth / 2, gw: w - pillarSize * 2, gd: 0.5, minX: bx - w / 2 + pillarSize, maxX: bx + w / 2 - pillarSize, minZ: bz - depth / 2 - 1.6, maxZ: bz - depth / 2 + 1.6 },
            { x: bx, z: bz + depth / 2, gw: w - pillarSize * 2, gd: 0.5, minX: bx - w / 2 + pillarSize, maxX: bx + w / 2 - pillarSize, minZ: bz + depth / 2 - 1.6, maxZ: bz + depth / 2 + 1.6 },
            { x: bx - w / 2, z: bz, gw: 0.5, gd: depth - pillarSize * 2, minX: bx - w / 2 - 1.6, maxX: bx - w / 2 + 1.6, minZ: bz - depth / 2 + pillarSize, maxZ: bz + depth / 2 - pillarSize },
            { x: bx + w / 2, z: bz, gw: 0.5, gd: depth - pillarSize * 2, minX: bx + w / 2 - 1.6, maxX: bx + w / 2 + 1.6, minZ: bz - depth / 2 + pillarSize, maxZ: bz + depth / 2 - pillarSize }
        ];

        sides.forEach(s => {
            const gMesh = new THREE.Mesh(new THREE.BoxGeometry(s.gw, 6.2, s.gd), showroomGlassMat);
            gMesh.position.set(s.x, 3.1, s.z);
            scene.add(gMesh);
            glassPanels.push({
                mesh: gMesh,
                minX: s.minX,
                maxX: s.maxX,
                minZ: s.minZ,
                maxZ: s.maxZ,
                broken: false
            });
        });

        glassZones.push({ x: bx, z: bz });
    }

    for (let ix = 0; ix < blockCoords.length; ix++) {
        for (let iz = 0; iz < blockCoords.length; iz++) {
            const bx = blockCoords[ix];
            const bz = blockCoords[iz];

            const seed = Math.abs(Math.sin(bx * 12.9898 + bz * 78.233));
            const h = 20 + seed * 58;
            const w = 40 + ((seed * 19) % 8);
            const depth = 40 + ((seed * 37) % 8);
            const neonColor = neonPalette[(ix + iz) % neonPalette.length];

            if ((ix + iz) % 2 === 0) {
                createGlassShowroom(bx, bz, w, depth, h, neonColor);
            } else {
                const mesh = new THREE.Mesh(
                    buildingGeo,
                    new THREE.MeshLambertMaterial({ color: seed > 0.5 ? 0x263254 : 0x212b47 })
                );
                mesh.scale.set(w, h, depth);
                mesh.position.set(bx, h / 2, bz);
                scene.add(mesh);

                const trim = new THREE.Mesh(
                    new THREE.BoxGeometry(w + 0.5, 0.7, depth + 0.5),
                    new THREE.MeshBasicMaterial({ color: neonColor })
                );
                trim.position.set(bx, Math.min(h - 1.5, 11 + seed * 14), bz);
                scene.add(trim);

                colliders.push({
                    minX: bx - w / 2,
                    maxX: bx + w / 2,
                    minZ: bz - depth / 2,
                    maxZ: bz + depth / 2
                });
            }
        }
    }

    // 4 wählbare Sportwagen
    const SPORTS_CARS = [
        { name: 'VICE GT-R', color: 0xff2a85, accent: 0x00f0ff, accel: 50, turnRate: 2.65, driftTurnRate: 3.55, wingStyle: 'gt' },
        { name: 'CYBER PHANTOM', color: 0x00e5ff, accent: 0xff2a85, accel: 56, turnRate: 2.5, driftTurnRate: 3.35, wingStyle: 'twin' },
        { name: 'SOLAR APEX', color: 0xff9e00, accent: 0xffffff, accel: 60, turnRate: 2.75, driftTurnRate: 3.65, wingStyle: 'gt' },
        { name: 'NIGHT SHADOW', color: 0x9d4edd, accent: 0x00ffaa, accel: 53, turnRate: 2.95, driftTurnRate: 3.85, wingStyle: 'low' }
    ];

    function createSportsCarMesh(bodyColor, isPolice = false, accentColor = 0x00f0ff, wingStyle = 'gt') {
        const car = new THREE.Group();

        const paintMat = new THREE.MeshLambertMaterial({ color: bodyColor });
        const carbonMat = new THREE.MeshLambertMaterial({ color: 0x111622 });
        const canopyMat = new THREE.MeshLambertMaterial({ color: 0x0b192e });
        const accentMat = new THREE.MeshBasicMaterial({ color: accentColor });

        const mainBody = new THREE.Mesh(new THREE.BoxGeometry(2.32, 0.54, 4.9), paintMat);
        mainBody.position.y = 0.58;
        car.add(mainBody);

        const sideStripe = new THREE.Mesh(new THREE.BoxGeometry(2.38, 0.1, 3.6), accentMat);
        sideStripe.position.set(0, 0.36, 0);
        car.add(sideStripe);

        const splitter = new THREE.Mesh(new THREE.BoxGeometry(2.38, 0.16, 0.6), carbonMat);
        splitter.position.set(0, 0.36, 2.38);
        car.add(splitter);

        const diffuser = new THREE.Mesh(new THREE.BoxGeometry(2.34, 0.28, 0.5), carbonMat);
        diffuser.position.set(0, 0.42, -2.38);
        car.add(diffuser);

        const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.46, 2.2), canopyMat);
        cabin.position.set(0, 1.02, -0.18);
        car.add(cabin);

        if (wingStyle === 'gt') {
            [-0.72, 0.72].forEach(xOff => {
                const strut = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.36, 0.32), carbonMat);
                strut.position.set(xOff, 0.94, -2.12);
                car.add(strut);
            });
            const wing = new THREE.Mesh(new THREE.BoxGeometry(2.44, 0.11, 0.52), paintMat);
            wing.position.set(0, 1.15, -2.18);
            car.add(wing);
        } else if (wingStyle === 'twin') {
            [-0.85, 0.85].forEach(xOff => {
                const fin = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.48, 0.9), paintMat);
                fin.position.set(xOff, 1.02, -1.95);
                car.add(fin);
            });
        } else {
            const lipWing = new THREE.Mesh(new THREE.BoxGeometry(2.34, 0.14, 0.36), carbonMat);
            lipWing.position.set(0, 0.92, -2.25);
            car.add(lipWing);
        }

        const headMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
        [-0.84, 0.84].forEach(xOff => {
            const hl = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.16, 0.14), headMat);
            hl.position.set(xOff, 0.66, 2.46);
            car.add(hl);
        });

        const tailBar = new THREE.Mesh(
            new THREE.BoxGeometry(2.12, 0.18, 0.14),
            new THREE.MeshBasicMaterial({ color: 0xff1744 })
        );
        tailBar.position.set(0, 0.68, -2.46);
        car.add(tailBar);

        const flameMat = new THREE.MeshBasicMaterial({ color: 0x00f0ff, transparent: true, opacity: 0.95 });
        const flames = [];
        [-0.58, 0.58].forEach(xOff => {
            const cone = new THREE.Mesh(new THREE.ConeGeometry(0.24, 1.4, 10), flameMat);
            cone.rotation.x = -Math.PI / 2;
            cone.position.set(xOff, 0.46, -3.05);
            cone.visible = false;
            car.add(cone);
            flames.push(cone);
        });
        car.userData.flames = flames;

        const tireGeo = new THREE.CylinderGeometry(0.45, 0.45, 0.38, 14);
        tireGeo.rotateZ(Math.PI / 2);
        const tireMat = new THREE.MeshLambertMaterial({ color: 0x111318 });

        const rimGeo = new THREE.CylinderGeometry(0.28, 0.28, 0.4, 10);
        rimGeo.rotateZ(Math.PI / 2);
        const rimMat = new THREE.MeshBasicMaterial({ color: 0xe2e8f0 });

        const wheels = [];
        [
            [-1.22, 0.45, 1.52],
            [1.22, 0.45, 1.52],
            [-1.22, 0.45, -1.52],
            [1.22, 0.45, -1.52]
        ].forEach(([wx, wy, wz]) => {
            const wGroup = new THREE.Group();
            wGroup.position.set(wx, wy, wz);
            const tire = new THREE.Mesh(tireGeo, tireMat);
            const rim = new THREE.Mesh(rimGeo, rimMat);
            wGroup.add(tire, rim);
            car.add(wGroup);
            wheels.push(tire);
        });
        car.userData.wheels = wheels;

        if (isPolice) {
            const lightBar = new THREE.Mesh(
                new THREE.BoxGeometry(1.45, 0.26, 0.4),
                new THREE.MeshBasicMaterial({ color: 0x0088ff })
            );
            lightBar.position.set(0, 1.38, -0.15);
            car.add(lightBar);
            car.userData.lightBar = lightBar;
        }

        return car;
    }

    // Partikel
    const smokeParticles = [];
    const glassShards = [];
    const smokeGeo = new THREE.SphereGeometry(0.5, 7, 7);
    const shardGeo = new THREE.TetrahedronGeometry(0.32, 0);

    function spawnSmoke(x, z, isTurboSmoke = false) {
        const mat = new THREE.MeshBasicMaterial({
            color: isTurboSmoke ? 0x67e8f9 : 0xe2e8f0,
            transparent: true,
            opacity: 0.55
        });
        const m = new THREE.Mesh(smokeGeo, mat);
        m.position.set(x + (Math.random() - 0.5) * 0.4, 0.45, z + (Math.random() - 0.5) * 0.4);
        const s = 0.7 + Math.random() * 0.65;
        m.scale.set(s, s, s);
        scene.add(m);
        smokeParticles.push({
            mesh: m,
            vx: (Math.random() - 0.5) * 1.8,
            vy: 1.5 + Math.random() * 1.5,
            vz: (Math.random() - 0.5) * 1.8,
            age: 0,
            maxAge: 0.75 + Math.random() * 0.35
        });
    }

    function spawnGlassShards(x, z, impactVx, impactVz) {
        for (let i = 0; i < 22; i++) {
            const mat = new THREE.MeshBasicMaterial({
                color: i % 2 === 0 ? 0x7ef9ff : 0xffffff,
                transparent: true,
                opacity: 0.95
            });
            const m = new THREE.Mesh(shardGeo, mat);
            m.position.set(x, 1.2 + Math.random() * 3.0, z);
            scene.add(m);
            glassShards.push({
                mesh: m,
                vx: impactVx * 0.45 + (Math.random() - 0.5) * 14,
                vy: 4.0 + Math.random() * 6.5,
                vz: impactVz * 0.45 + (Math.random() - 0.5) * 14,
                rotSpeed: (Math.random() - 0.5) * 15,
                age: 0,
                maxAge: 1.15
            });
        }
    }

    // Spieler
    let currentCarIndex = 0;
    const player = {
        mesh: null,
        x: 0,
        z: 0,
        vx: 0,
        vz: 0,
        yaw: 0,
        radius: 1.7,
        turboEnergy: 100
    };

    let toastTimeout = null;
    function showToast(text) {
        const toast = document.getElementById('toast');
        if (!toast) return;
        toast.textContent = text;
        toast.style.opacity = '1';
        if (toastTimeout) clearTimeout(toastTimeout);
        toastTimeout = setTimeout(() => { toast.style.opacity = '0'; }, 1400);
    }

    function equipPlayerCar(index) {
        currentCarIndex = ((index % SPORTS_CARS.length) + SPORTS_CARS.length) % SPORTS_CARS.length;
        const spec = SPORTS_CARS[currentCarIndex];
        if (player.mesh) scene.remove(player.mesh);
        player.mesh = createSportsCarMesh(spec.color, false, spec.accent, spec.wingStyle);
        player.mesh.position.set(player.x, 0, player.z);
        player.mesh.rotation.y = player.yaw;
        scene.add(player.mesh);
        document.getElementById('hud-car-name').textContent = spec.name;
        sound.playCarSwitch();
        showToast('SPORTWAGEN: ' + spec.name);
    }

    equipPlayerCar(0);

    // NPC-Sportwagen & Polizei
    const trafficCars = [];
    const sportsColors = [0x00f0ff, 0xa855f7, 0xffbe0b, 0x06d6a0, 0xf72585, 0x3a86ff, 0xff5400, 0x80ed99];

    function spawnTraffic() {
        for (let i = 0; i < trafficCars.length; i++) scene.remove(trafficCars[i].mesh);
        trafficCars.length = 0;

        for (let i = 0; i < 36; i++) {
            const isCop = i < 6;
            const mesh = createSportsCarMesh(
                isCop ? 0x1b2e5e : sportsColors[i % sportsColors.length],
                isCop,
                isCop ? 0x0088ff : 0xffffff,
                i % 2 === 0 ? 'gt' : 'low'
            );
            const axis = i % 2 === 0 ? 'x' : 'z';
            const roadLine = roadCoords[i % roadCoords.length];
            const laneOffset = (i % 4 < 2 ? -2.4 : 2.4);
            const alongCoord = -360 + ((i * 53) % 720);

            let x = axis === 'x' ? alongCoord : roadLine + laneOffset;
            let z = axis === 'z' ? alongCoord : roadLine + laneOffset;
            if (Math.hypot(x - player.x, z - player.z) < 26) x += 80;

            mesh.position.set(x, 0, z);
            scene.add(mesh);

            trafficCars.push({
                mesh,
                x,
                z,
                vx: 0,
                vz: 0,
                yaw: axis === 'x' ? (laneOffset >= 0 ? Math.PI / 2 : -Math.PI / 2) : (laneOffset >= 0 ? 0 : Math.PI),
                speed: isCop ? 24 : 14 + (i % 5) * 2.5,
                isCop,
                axis,
                dir: laneOffset >= 0 ? 1 : -1,
                radius: 1.7
            });
        }
    }

    // NPC-Menschen
    const pedestrians = [];
    const pedShirtColors = [0xff4d6d, 0xffbe0b, 0x00f5d4, 0x9b5de5, 0xf15bb5, 0x4cc9f0, 0xff9f1c];

    function createPedMesh(shirtColor) {
        const g = new THREE.Group();
        const torso = new THREE.Mesh(
            new THREE.BoxGeometry(0.65, 1.1, 0.45),
            new THREE.MeshLambertMaterial({ color: shirtColor })
        );
        torso.position.y = 0.95;

        const head = new THREE.Mesh(
            new THREE.SphereGeometry(0.3, 10, 10),
            new THREE.MeshLambertMaterial({ color: 0xf4c79a })
        );
        head.position.y = 1.76;

        const beacon = new THREE.Mesh(
            new THREE.SphereGeometry(0.16, 8, 8),
            new THREE.MeshBasicMaterial({ color: 0xffffff })
        );
        beacon.position.y = 2.22;

        g.add(torso, head, beacon);
        return g;
    }

    function spawnPedestrians() {
        for (let i = 0; i < pedestrians.length; i++) scene.remove(pedestrians[i].mesh);
        pedestrians.length = 0;

        for (let i = 0; i < 64; i++) {
            const bx = blockCoords[i % blockCoords.length];
            const bz = blockCoords[Math.floor(i / blockCoords.length) % blockCoords.length];
            const sideX = (i % 2 === 0 ? 1 : -1) * 23;
            const sideZ = (((i >> 1) % 2 === 0 ? 1 : -1) * 23);
            const x = bx + sideX;
            const z = bz + sideZ;

            const mesh = createPedMesh(pedShirtColors[i % pedShirtColors.length]);
            mesh.position.set(x, 0, z);
            scene.add(mesh);

            pedestrians.push({
                mesh,
                x,
                y: 0,
                z,
                vx: 0,
                vy: 0,
                vz: 0,
                yaw: Math.random() * Math.PI * 2,
                walkSpeed: 3.2 + (i % 3) * 0.6,
                aiState: 'WANDER',
                stateTimer: 1 + Math.random() * 2,
                radius: 0.95
            });
        }
    }

    function isPointInsideCollider(px, pz, margin = 1.8) {
        if (Math.abs(px) > WORLD_HALF || Math.abs(pz) > WORLD_HALF) return true;
        for (let i = 0; i < colliders.length; i++) {
            const c = colliders[i];
            if (px > c.minX - margin && px < c.maxX + margin && pz > c.minZ - margin && pz < c.maxZ + margin) return true;
        }
        return false;
    }

    function resolveCircleColliders(entity, dampenFactor = 0.62) {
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
                    entity.vx *= dampenFactor;
                    entity.vz *= dampenFactor;
                }
            }
        }
    }

    function checkGlassBreak(entity) {
        const speed = Math.hypot(entity.vx || 0, entity.vz || 0);
        if (speed < 2.5) return;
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
                scene.remove(g.mesh);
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

    function normalizeAngle(a) {
        while (a > Math.PI) a -= Math.PI * 2;
        while (a < -Math.PI) a += Math.PI * 2;
        return a;
    }

    const keys = {};
    let isBusted = false;
    let wantedStars = 0;
    let score = 0;
    let glassBrokenCount = 0;
    let pedsHitCount = 0;
    let policeCooldown = 0;
    let escapeTimer = 0;
    let bustProgress = 0;
    let smokeTimer = 0;
    let simTime = 0;

    const hudStars = document.getElementById('hud-stars');
    const hudScore = document.getElementById('hud-score');
    const hudGlass = document.getElementById('hud-glass');
    const hudPeds = document.getElementById('hud-peds');
    const hudSound = document.getElementById('hud-sound');
    const hudSpeed = document.getElementById('hud-speed');
    const hudStatus = document.getElementById('hud-status');
    const turboBar = document.getElementById('turbo-bar');
    const hudTurboPct = document.getElementById('hud-turbo-pct');
    const bustBarWrap = document.getElementById('bust-bar-wrap');
    const bustBar = document.getElementById('bust-bar');
    const overlay = document.getElementById('overlay');
    const overlayText = document.getElementById('overlay-text');
    const restartBtn = document.getElementById('restart-btn');
    const radarCanvas = document.getElementById('radar');
    const radarCtx = radarCanvas.getContext('2d');

    function clearParticles() {
        for (let i = 0; i < smokeParticles.length; i++) {
            scene.remove(smokeParticles[i].mesh);
            smokeParticles[i].mesh.material.dispose();
        }
        smokeParticles.length = 0;
        for (let i = 0; i < glassShards.length; i++) {
            scene.remove(glassShards[i].mesh);
            glassShards[i].mesh.material.dispose();
        }
        glassShards.length = 0;
    }

    function resetGame() {
        player.x = 0;
        player.z = 0;
        player.vx = 0;
        player.vz = 0;
        player.yaw = 0;
        player.turboEnergy = 100;

        wantedStars = 0;
        score = 0;
        glassBrokenCount = 0;
        pedsHitCount = 0;
        policeCooldown = 0;
        escapeTimer = 0;
        bustProgress = 0;
        isBusted = false;

        clearParticles();
        for (let i = 0; i < glassPanels.length; i++) {
            if (glassPanels[i].broken) {
                glassPanels[i].broken = false;
                scene.add(glassPanels[i].mesh);
            }
        }

        bustBarWrap.style.display = 'none';
        bustBar.style.width = '0%';
        overlay.style.display = 'none';

        spawnTraffic();
        spawnPedestrians();
    }

    window.addEventListener('keydown', (e) => {
        sound.init();
        keys[e.code] = true;
        if (e.code === 'KeyR') resetGame();
        if (e.code === 'KeyC') equipPlayerCar(currentCarIndex + 1);
        if (e.code === 'Digit1') equipPlayerCar(0);
        if (e.code === 'Digit2') equipPlayerCar(1);
        if (e.code === 'Digit3') equipPlayerCar(2);
        if (e.code === 'Digit4') equipPlayerCar(3);
        if (e.code === 'KeyM') {
            const active = sound.toggleMute();
            hudSound.textContent = active ? 'AN' : 'AUS';
            showToast(active ? 'SOUND AKTIVIERT' : 'SOUND STUMM');
        }
    });
    window.addEventListener('keyup', (e) => { keys[e.code] = false; });
    restartBtn.addEventListener('click', () => { sound.init(); resetGame(); });

    resetGame();

    function drawRadar() {
        const w = radarCanvas.width;
        const h = radarCanvas.height;
        const cx = w / 2;
        const cy = h / 2;
        const radius = w / 2 - 4;
        const range = 170;

        radarCtx.clearRect(0, 0, w, h);
        radarCtx.save();
        radarCtx.beginPath();
        radarCtx.arc(cx, cy, radius, 0, Math.PI * 2);
        radarCtx.clip();

        radarCtx.fillStyle = 'rgba(10, 16, 34, 0.92)';
        radarCtx.fillRect(0, 0, w, h);

        radarCtx.fillStyle = 'rgba(0, 255, 170, 0.55)';
        for (let i = 0; i < glassZones.length; i++) {
            const dx = (glassZones[i].x - player.x) / range * radius;
            const dz = (glassZones[i].z - player.z) / range * radius;
            if (dx * dx + dz * dz < radius * radius) radarCtx.fillRect(cx + dx - 3, cy + dz - 3, 6, 6);
        }

        radarCtx.fillStyle = '#ffd166';
        for (let i = 0; i < pedestrians.length; i++) {
            const p = pedestrians[i];
            if (p.aiState === 'HIT') continue;
            const dx = (p.x - player.x) / range * radius;
            const dz = (p.z - player.z) / range * radius;
            if (dx * dx + dz * dz < radius * radius) radarCtx.fillRect(cx + dx - 1.5, cy + dz - 1.5, 3, 3);
        }

        for (let i = 0; i < trafficCars.length; i++) {
            const c = trafficCars[i];
            const dx = (c.x - player.x) / range * radius;
            const dz = (c.z - player.z) / range * radius;
            if (dx * dx + dz * dz < radius * radius) {
                radarCtx.fillStyle = c.isCop ? '#ff1e42' : '#00f0ff';
                radarCtx.beginPath();
                radarCtx.arc(cx + dx, cy + dz, c.isCop ? 3.5 : 2.3, 0, Math.PI * 2);
                radarCtx.fill();
            }
        }

        radarCtx.fillStyle = '#ffffff';
        radarCtx.beginPath();
        radarCtx.arc(cx, cy, 4, 0, Math.PI * 2);
        radarCtx.fill();
        radarCtx.restore();
    }

    function updateHud(speedKmh, isTurboActive) {
        hudSpeed.textContent = Math.round(speedKmh);
        hudScore.textContent = Math.floor(score);
        hudGlass.textContent = glassBrokenCount;
        hudPeds.textContent = pedsHitCount;

        const turboPct = Math.round(player.turboEnergy);
        turboBar.style.width = turboPct + '%';
        hudTurboPct.textContent = turboPct + '%';

        const filled = '★'.repeat(wantedStars);
        const empty = '<span class="dim">' + '★'.repeat(5 - wantedStars) + '</span>';
        hudStars.innerHTML = filled + empty;

        if (isTurboActive) {
            hudStatus.innerHTML = 'STATUS: <strong style="color:#00f0ff">NITRO BOOST!</strong>';
        } else if (wantedStars > 0) {
            hudStatus.innerHTML = 'STATUS: <strong style="color:#ff2a85">GEFAHNDET</strong>';
        } else if (speedKmh > 105) {
            hudStatus.innerHTML = 'STATUS: <strong style="color:#ffd000">HIGH SPEED</strong>';
        } else {
            hudStatus.innerHTML = 'STATUS: <strong>CRUISING</strong>';
        }

        if (bustProgress > 0.02) {
            bustBarWrap.style.display = 'block';
            bustBar.style.width = Math.min(100, bustProgress * 100) + '%';
        } else {
            bustBarWrap.style.display = 'none';
        }
    }

    function update(dt) {
        if (isBusted) {
            sound.updateContinuous(0, false, false, true);
            return;
        }

        simTime += dt;
        if (policeCooldown > 0) policeCooldown -= dt;

        const carSpec = SPORTS_CARS[currentCarIndex];
        const forwardX = Math.sin(player.yaw);
        const forwardZ = Math.cos(player.yaw);
        const rightX = Math.cos(player.yaw);
        const rightZ = -Math.sin(player.yaw);

        const throttle = (keys['KeyW'] || keys['ArrowUp'] ? 1 : 0) - (keys['KeyS'] || keys['ArrowDown'] ? 0.8 : 0);
        const steerInput = (keys['KeyA'] || keys['ArrowLeft'] ? 1 : 0) - (keys['KeyD'] || keys['ArrowRight'] ? 1 : 0);
        const handbrake = Boolean(keys['Space']);
        const wantsTurbo = Boolean(keys['ShiftLeft'] || keys['ShiftRight']) && throttle > 0 && player.turboEnergy > 2;

        if (wantsTurbo) {
            player.turboEnergy = Math.max(0, player.turboEnergy - 32 * dt);
        } else {
            player.turboEnergy = Math.min(100, player.turboEnergy + 16 * dt);
        }

        const forwardSpeed = player.vx * forwardX + player.vz * forwardZ;
        const lateralSpeed = player.vx * rightX + player.vz * rightZ;

        const speedFactor = Math.min(1, Math.abs(forwardSpeed) / 6);
        const reverseSign = forwardSpeed >= -0.2 ? 1 : -1;
        const turnRate = handbrake ? carSpec.driftTurnRate : carSpec.turnRate;
        player.yaw = normalizeAngle(player.yaw + steerInput * turnRate * speedFactor * reverseSign * dt);

        const turboBonus = wantsTurbo ? 38 : 0;
        const newForwardSpeed = forwardSpeed + (throttle * carSpec.accel + turboBonus) * dt;
        const grip = handbrake ? 1.9 : 8.8;
        const newLateralSpeed = lateralSpeed * Math.exp(-grip * dt);
        const drag = Math.exp(-(wantsTurbo ? 0.45 : 0.68) * dt);

        const updatedForward = newForwardSpeed * drag;
        player.vx = forwardX * updatedForward + rightX * newLateralSpeed;
        player.vz = forwardZ * updatedForward + rightZ * newLateralSpeed;

        player.x += player.vx * dt;
        player.z += player.vz * dt;
        resolveCircleColliders(player, 0.65);
        checkGlassBreak(player);

        player.mesh.position.set(player.x, 0, player.z);
        player.mesh.rotation.y = player.yaw;

        if (player.mesh.userData.flames) {
            const flicker = 0.85 + Math.random() * 0.45;
            player.mesh.userData.flames.forEach(f => {
                f.visible = wantsTurbo;
                if (wantsTurbo) f.scale.set(1, flicker, 1);
            });
        }

        const isDrifting = Math.abs(updatedForward) > 7 && (handbrake || Math.abs(newLateralSpeed) > 2.8);
        if (isDrifting || wantsTurbo) {
            smokeTimer -= dt;
            if (smokeTimer <= 0) {
                smokeTimer = wantsTurbo ? 0.032 : 0.042;
                const rearOff = -1.55;
                spawnSmoke(player.x - rightX * 1.22 + forwardX * rearOff, player.z - rightZ * 1.22 + forwardZ * rearOff, wantsTurbo);
                spawnSmoke(player.x + rightX * 1.22 + forwardX * rearOff, player.z + rightZ * 1.22 + forwardZ * rearOff, wantsTurbo);
            }
            if (isDrifting) score += 30 * dt;
        }

        const wheelSpin = updatedForward * dt * 2.2;
        for (let i = 0; i < player.mesh.userData.wheels.length; i++) {
            player.mesh.userData.wheels[i].rotation.x += wheelSpin;
        }

        const speedMps = Math.hypot(player.vx, player.vz);
        const speedKmh = speedMps * 3.6;
        if (speedKmh > 40) score += speedKmh * 0.08 * dt;

        sound.updateContinuous(speedKmh, isDrifting, wantsTurbo, false);

        let closestCopDist = Infinity;

        for (let i = 0; i < trafficCars.length; i++) {
            const npc = trafficCars[i];
            const dxToPlayer = player.x - npc.x;
            const dzToPlayer = player.z - npc.z;
            const distToPlayer = Math.hypot(dxToPlayer, dzToPlayer) || 0.001;

            if (npc.isCop) {
                closestCopDist = Math.min(closestCopDist, distToPlayer);
                if (wantedStars === 0 && speedKmh > 135 && distToPlayer < 75 && policeCooldown <= 0) {
                    wantedStars = 1;
                    policeCooldown = 2.0;
                }
            }

            const shouldChase = npc.isCop && wantedStars >= 1;

            if (shouldChase) {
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

                if (npc.mesh.userData.lightBar) {
                    const flash = Math.floor(simTime * 12) % 2 === 0;
                    npc.mesh.userData.lightBar.material.color.setHex(flash ? 0x0088ff : 0xff1e42);
                }
            } else {
                const moveStep = npc.speed * npc.dir * dt;
                if (npc.axis === 'x') {
                    npc.vx = npc.speed * npc.dir;
                    npc.vz = 0;
                    npc.x += moveStep;
                    npc.yaw = npc.dir > 0 ? Math.PI / 2 : -Math.PI / 2;
                    if (npc.x > 410) npc.x = -410;
                    if (npc.x < -410) npc.x = 410;
                } else {
                    npc.vx = 0;
                    npc.vz = npc.speed * npc.dir;
                    npc.z += moveStep;
                    npc.yaw = npc.dir > 0 ? 0 : Math.PI;
                    if (npc.z > 410) npc.z = -410;
                    if (npc.z < -410) npc.z = 410;
                }
                if (npc.mesh.userData.lightBar) {
                    npc.mesh.userData.lightBar.material.color.setHex(0x004488);
                }
            }

            resolveCircleColliders(npc, 0.55);
            checkGlassBreak(npc);

            const colDist = player.radius + npc.radius;
            if (distToPlayer < colDist) {
                const nx = dxToPlayer / distToPlayer;
                const nz = dzToPlayer / distToPlayer;
                const push = colDist - distToPlayer;
                player.x += nx * push * 0.65;
                player.z += nz * push * 0.65;
                npc.x -= nx * push * 0.35;
                npc.z -= nz * push * 0.35;
                player.vx += nx * 8;
                player.vz += nz * 8;
                if (policeCooldown <= 0) {
                    wantedStars = Math.min(5, wantedStars + 1);
                    policeCooldown = 1.8;
                }
            }

            npc.mesh.position.set(npc.x, 0, npc.z);
            npc.mesh.rotation.y = npc.yaw;
            for (let w = 0; w < npc.mesh.userData.wheels.length; w++) {
                npc.mesh.userData.wheels[w].rotation.x += npc.speed * dt * 2.2;
            }
        }

        // Passanten-KI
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
                ped.mesh.position.set(ped.x, ped.y, ped.z);
                ped.mesh.rotation.x = Math.min(Math.PI / 2, ped.mesh.rotation.x + 12 * dt);

                if (ped.stateTimer <= 0) {
                    const bx = blockCoords[(i + Math.floor(simTime * 3)) % blockCoords.length];
                    const bz = blockCoords[(i * 3 + 1) % blockCoords.length];
                    ped.x = bx + 23;
                    ped.y = 0;
                    ped.z = bz - 23;
                    ped.vx = 0;
                    ped.vy = 0;
                    ped.vz = 0;
                    ped.mesh.rotation.set(0, 0, 0);
                    ped.aiState = 'WANDER';
                }
                continue;
            }

            const dxP = ped.x - player.x;
            const dzP = ped.z - player.z;
            const distP = Math.hypot(dxP, dzP) || 0.001;
            let dangerDx = 0, dangerDz = 0, inDanger = false;

            if (distP < 18 && speedMps > 3) {
                dangerDx += dxP / distP;
                dangerDz += dzP / distP;
                inDanger = true;
            }
            for (let j = 0; j < trafficCars.length; j++) {
                const c = trafficCars[j];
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

            const moveSpd = ped.aiState === 'FLEE' ? ped.walkSpeed * 2.1 : ped.walkSpeed;
            const nextX = ped.x + Math.sin(ped.yaw) * moveSpd * dt;
            const nextZ = ped.z + Math.cos(ped.yaw) * moveSpd * dt;

            if (isPointInsideCollider(nextX, nextZ, 0.9)) {
                ped.yaw = normalizeAngle(ped.yaw + Math.PI * 0.7);
            } else {
                ped.x = Math.max(-WORLD_HALF, Math.min(WORLD_HALF, nextX));
                ped.z = Math.max(-WORLD_HALF, Math.min(WORLD_HALF, nextZ));
            }

            if (distP < player.radius + ped.radius && speedMps > 1.8) {
                ped.aiState = 'HIT';
                ped.stateTimer = 3.0;
                pedsHitCount++;
                score += 150;
                showToast('NPC ERFASST! +150');
                const len = Math.max(1, speedMps);
                ped.vx = (player.vx / len) * 18 + (Math.random() - 0.5) * 7;
                ped.vy = 7.0;
                ped.vz = (player.vz / len) * 18 + (Math.random() - 0.5) * 7;
                if (policeCooldown <= 0) {
                    wantedStars = Math.min(5, wantedStars + 1);
                    policeCooldown = 1.8;
                }
            }

            ped.mesh.position.set(ped.x, 0, ped.z);
            ped.mesh.rotation.y = ped.yaw;
        }

        // Fahndung & Verhaftung
        if (wantedStars > 0) {
            if (closestCopDist > 125) {
                escapeTimer += dt;
                if (escapeTimer >= 5.0) {
                    wantedStars = Math.max(0, wantedStars - 1);
                    escapeTimer = 0;
                }
            } else {
                escapeTimer = 0;
            }

            if (closestCopDist < 8.5 && speedKmh < 22) {
                bustProgress += dt * 0.55;
                if (bustProgress >= 1.0) {
                    isBusted = true;
                    overlayText.textContent = 'Du wurdest verhaftet! Punkte: ' + Math.floor(score) + ' | Glas: ' + glassBrokenCount + ' | NPCs: ' + pedsHitCount;
                    overlay.style.display = 'flex';
                }
            } else {
                bustProgress = Math.max(0, bustProgress - dt * 0.55);
            }
        } else {
            bustProgress = 0;
        }

        // Partikel
        for (let i = smokeParticles.length - 1; i >= 0; i--) {
            const sp = smokeParticles[i];
            sp.age += dt;
            sp.mesh.position.x += sp.vx * dt;
            sp.mesh.position.y += sp.vy * dt;
            sp.mesh.position.z += sp.vz * dt;
            const t = sp.age / sp.maxAge;
            sp.mesh.scale.multiplyScalar(1 + 1.6 * dt);
            sp.mesh.material.opacity = Math.max(0, 0.55 * (1 - t));
            if (sp.age >= sp.maxAge) {
                scene.remove(sp.mesh);
                sp.mesh.material.dispose();
                smokeParticles.splice(i, 1);
            }
        }

        for (let i = glassShards.length - 1; i >= 0; i--) {
            const sh = glassShards[i];
            sh.age += dt;
            sh.vy -= 22 * dt;
            sh.mesh.position.x += sh.vx * dt;
            sh.mesh.position.y = Math.max(0.15, sh.mesh.position.y + sh.vy * dt);
            sh.mesh.position.z += sh.vz * dt;
            sh.mesh.rotation.x += sh.rotSpeed * dt;
            sh.mesh.rotation.y += sh.rotSpeed * dt;
            sh.mesh.material.opacity = Math.max(0, 0.95 * (1 - sh.age / sh.maxAge));
            if (sh.age >= sh.maxAge) {
                scene.remove(sh.mesh);
                sh.mesh.material.dispose();
                glassShards.splice(i, 1);
            }
        }

        // Kamera
        const targetFov = wantsTurbo ? 75 : 64;
        if (Math.abs(camera.fov - targetFov) > 0.1) {
            camera.fov += (targetFov - camera.fov) * Math.min(1, 8 * dt);
            camera.updateProjectionMatrix();
        }

        const camDist = wantsTurbo ? 13.6 : 12.4;
        const camHeight = 5.8;
        const desiredCamX = player.x - Math.sin(player.yaw) * camDist;
        const desiredCamZ = player.z - Math.cos(player.yaw) * camDist;

        camera.position.x += (desiredCamX - camera.position.x) * Math.min(1, 7.5 * dt);
        camera.position.y += (camHeight - camera.position.y) * Math.min(1, 7.5 * dt);
        camera.position.z += (desiredCamZ - camera.position.z) * Math.min(1, 7.5 * dt);

        camera.lookAt(
            player.x + Math.sin(player.yaw) * 4.8,
            1.35,
            player.z + Math.cos(player.yaw) * 4.8
        );

        updateHud(speedKmh, wantsTurbo);
        drawRadar();
    }

    let lastTime = performance.now();
    function animate(now) {
        const dt = Math.min(0.05, (now - lastTime) / 1000);
        lastTime = now;
        update(dt);
        renderer.render(scene, camera);
        requestAnimationFrame(animate);
    }

    window.addEventListener('resize', () => {
        camera.aspect = window.innerWidth / window.innerHeight;
        camera.updateProjectionMatrix();
        renderer.setSize(window.innerWidth, window.innerHeight);
    });

    requestAnimationFrame(animate);
})();
</script>
</body>
</html>
