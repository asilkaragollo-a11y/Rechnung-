<!DOCTYPE html>
<html lang="de">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>VICE DRIFT 3D - Perfected Edition</title>
    <style>
        * { box-sizing: border-box; margin: 0; padding: 0; user-select: none; }
        body {
            background: #070811;
            color: #f4f7fb;
            font-family: 'Segoe UI', Roboto, Arial, sans-serif;
            overflow: hidden;
        }
        #hud {
            position: fixed;
            top: 0; left: 0; right: 0;
            padding: 16px 24px;
            display: flex;
            justify-content: space-between;
            align-items: flex-start;
            pointer-events: none;
            z-index: 10;
        }
        .hud-panel {
            background: rgba(10, 13, 25, 0.78);
            backdrop-filter: blur(8px);
            border: 1px solid rgba(255, 42, 133, 0.4);
            border-radius: 10px;
            padding: 12px 18px;
            box-shadow: 0 8px 25px rgba(0, 0, 0, 0.5);
            min-width: 210px;
        }
        .stars {
            font-size: 22px;
            letter-spacing: 4px;
            color: #ffd000;
            text-shadow: 0 0 12px rgba(255, 208, 0, 0.7);
        }
        .stars .dim { color: rgba(255, 255, 255, 0.18); text-shadow: none; }
        .hud-row {
            margin-top: 6px;
            font-size: 13px;
            color: #b8c4d9;
            letter-spacing: 0.4px;
        }
        .hud-row strong { color: #00f0ff; }
        .speedo { text-align: right; }
        .speedo-val {
            font-size: 34px;
            font-weight: 800;
            color: #ff2a85;
            text-shadow: 0 0 14px rgba(255, 42, 133, 0.55);
            line-height: 1;
        }
        .speedo-unit {
            font-size: 11px;
            letter-spacing: 2px;
            color: #8b9bb4;
            margin-top: 3px;
        }
        #bust-bar-wrap {
            margin-top: 8px;
            width: 100%;
            height: 6px;
            background: rgba(255, 255, 255, 0.12);
            border-radius: 4px;
            overflow: hidden;
            display: none;
        }
        #bust-bar {
            width: 0%;
            height: 100%;
            background: linear-gradient(90deg, #ff9f1c, #ff1e42);
        }
        #controls-hint {
            position: fixed;
            bottom: 16px;
            left: 50%;
            transform: translateX(-50%);
            background: rgba(10, 13, 25, 0.82);
            border: 1px solid rgba(0, 240, 255, 0.3);
            padding: 9px 18px;
            border-radius: 999px;
            font-size: 13px;
            color: #c7d2e5;
            z-index: 10;
            white-space: nowrap;
        }
        #controls-hint span { color: #00f0ff; font-weight: 700; }
        #overlay {
            display: none;
            position: fixed;
            inset: 0;
            background: rgba(7, 8, 17, 0.86);
            backdrop-filter: blur(6px);
            z-index: 30;
            flex-direction: column;
            align-items: center;
            justify-content: center;
            text-align: center;
            padding: 24px;
        }
        #overlay h1 {
            font-size: 52px;
            color: #ff2a85;
            text-shadow: 0 0 24px rgba(255, 42, 133, 0.75);
            letter-spacing: 4px;
            margin-bottom: 10px;
        }
        #overlay p {
            color: #c7d2e5;
            font-size: 16px;
            margin-bottom: 24px;
            max-width: 460px;
            line-height: 1.5;
        }
        #restart-btn {
            background: #00f0ff;
            color: #070811;
            border: none;
            padding: 13px 32px;
            font-size: 16px;
            font-weight: 800;
            border-radius: 6px;
            cursor: pointer;
            letter-spacing: 1px;
            box-shadow: 0 0 18px rgba(0, 240, 255, 0.5);
        }
        #restart-btn:hover { background: #ffffff; }
        #error-banner {
            display: none;
            position: fixed;
            inset: 0;
            background: #090b12;
            color: #ff5c77;
            padding: 30px;
            z-index: 50;
            font-size: 16px;
            line-height: 1.6;
        }
    </style>
</head>
<body>
<div id="error-banner"></div>

<div id="hud">
    <div class="hud-panel">
        <div class="stars" id="hud-stars"><span class="dim">★★★★★</span></div>
        <div class="hud-row">ZONE: <strong>OCEAN NEON STRIP</strong></div>
        <div class="hud-row">PUNKTE: <strong id="hud-score">0</strong></div>
        <div id="bust-bar-wrap"><div id="bust-bar"></div></div>
    </div>
    <div class="hud-panel speedo">
        <div class="speedo-val" id="hud-speed">0</div>
        <div class="speedo-unit">KM/H</div>
        <div class="hud-row" id="hud-status">STATUS: <strong>CRUISING</strong></div>
    </div>
</div>

<div id="controls-hint">
    <span>W / ↑</span> Gas &nbsp;|&nbsp;
    <span>S / ↓</span> Bremse / Rückwärts &nbsp;|&nbsp;
    <span>A D / ← →</span> Lenken &nbsp;|&nbsp;
    <span>LEERTASTE</span> Handbremse / Drift &nbsp;|&nbsp;
    <span>R</span> Reset
</div>

<div id="overlay">
    <h1>BUSTED</h1>
    <p id="overlay-text">Die Polizei hat dein Fahrzeug festgesetzt.</p>
    <button id="restart-btn">NEU STARTEN</button>
</div>

<script type="importmap">
{
  "imports": {
    "three": "https://cdn.jsdelivr.net/npm/three@0.169.0/build/three.module.js"
  }
}
</script>

<script type="module">
import * as THREE from 'three';

const errorBanner = document.getElementById('error-banner');
function showError(msg) {
    errorBanner.style.display = 'block';
    errorBanner.innerHTML = '<h2>3D-Engine Fehler</h2><p>' + msg + '</p>';
}

// 1. WebGL-Check
const testCanvas = document.createElement('canvas');
const gl = testCanvas.getContext('webgl2') || testCanvas.getContext('webgl');
if (!gl) {
    showError('Dein Browser unterstützt kein WebGL. Bitte aktiviere die Hardwarebeschleunigung.');
    throw new Error('WebGL unavailable');
}

// 2. Szene, Kamera & Renderer
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x090b18);
scene.fog = new THREE.FogExp2(0x090b18, 0.004);

const camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.2, 450);

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;
document.body.appendChild(renderer.domElement);

// 3. Beleuchtung
const hemiLight = new THREE.HemisphereLight(0x7c9aff, 0x1b102b, 0.95);
scene.add(hemiLight);

const dirLight = new THREE.DirectionalLight(0xdbe8ff, 1.35);
dirLight.position.set(80, 120, 60);
dirLight.castShadow = true;
dirLight.shadow.mapSize.width = 1024;
dirLight.shadow.mapSize.height = 1024;
const shadowBound = 140;
dirLight.shadow.camera.left = -shadowBound;
dirLight.shadow.camera.right = shadowBound;
dirLight.shadow.camera.top = shadowBound;
dirLight.shadow.camera.bottom = -shadowBound;
scene.add(dirLight);

// 4. Asphalt-Boden
const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(600, 600),
    new THREE.MeshStandardMaterial({ color: 0x121524, roughness: 0.45, metalness: 0.25 })
);
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
scene.add(ground);

// 5. Exaktes Straßen- und Häuser-Layout (Straßen bei -180..180 in 60er Schritten, Häuser dazwischen!)
const roadCoords = [-180, -120, -60, 0, 60, 120, 180];
const blockCoords = [-150, -90, -30, 30, 90, 150];

const stripeMat = new THREE.MeshBasicMaterial({ color: 0xffd166 });
for (let i = 0; i < roadCoords.length; i++) {
    const pos = roadCoords[i];
    for (let x = -210; x <= 210; x += 24) {
        const dashX = new THREE.Mesh(new THREE.PlaneGeometry(10, 0.45), stripeMat);
        dashX.rotation.x = -Math.PI / 2;
        dashX.position.set(x, 0.03, pos);
        scene.add(dashX);
    }
    for (let z = -210; z <= 210; z += 24) {
        const dashZ = new THREE.Mesh(new THREE.PlaneGeometry(0.45, 10), stripeMat);
        dashZ.rotation.x = -Math.PI / 2;
        dashZ.position.set(pos, 0.03, z);
        scene.add(dashZ);
    }
}

// Gebäude & AABB-Kollisionsboxen (garantiert mindestens 24 Einheiten breite Straßen dazwischen!)
const colliders = [];
const neonPalette = [0xff2a85, 0x00f0ff, 0xa855f7, 0xff7b00];
const buildingGeo = new THREE.BoxGeometry(1, 1, 1);

for (let ix = 0; ix < blockCoords.length; ix++) {
    for (let iz = 0; iz < blockCoords.length; iz++) {
        const bx = blockCoords[ix];
        const bz = blockCoords[iz];

        const seed = Math.abs(Math.sin(bx * 12.9898 + bz * 78.233));
        const h = 16 + seed * 46;
        const w = 28 + ((seed * 17) % 6);     // max 34 -> bei 60er Raster bleiben 26 Einheiten Straße frei
        const depth = 28 + ((seed * 31) % 6);

        const bMat = new THREE.MeshStandardMaterial({
            color: seed > 0.5 ? 0x1a2038 : 0x161b2e,
            roughness: 0.6,
            metalness: 0.3
        });

        const mesh = new THREE.Mesh(buildingGeo, bMat);
        mesh.scale.set(w, h, depth);
        mesh.position.set(bx, h / 2, bz);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        scene.add(mesh);

        const neonColor = neonPalette[(ix + iz) % neonPalette.length];
        const trim = new THREE.Mesh(
            new THREE.BoxGeometry(w + 0.3, 0.55, depth + 0.3),
            new THREE.MeshBasicMaterial({ color: neonColor })
        );
        trim.position.set(bx, Math.min(h - 1.5, 9 + seed * 12), bz);
        scene.add(trim);

        colliders.push({
            minX: bx - w / 2,
            maxX: bx + w / 2,
            minZ: bz - depth / 2,
            maxZ: bz + depth / 2
        });
    }
}

// 6. Fahrzeug-Generator mit animierbaren Rädern
function createCarMesh(bodyColor, hasPoliceLight = false) {
    const car = new THREE.Group();

    const chassisMat = new THREE.MeshStandardMaterial({
        color: bodyColor,
        roughness: 0.25,
        metalness: 0.65
    });
    const cabinMat = new THREE.MeshStandardMaterial({
        color: 0x0d1524,
        roughness: 0.1,
        metalness: 0.8
    });

    const body = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.75, 4.4), chassisMat);
    body.position.y = 0.72;
    body.castShadow = true;
    car.add(body);

    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.55, 2.1), cabinMat);
    cabin.position.set(0, 1.28, -0.2);
    cabin.castShadow = true;
    car.add(cabin);

    const headMat = new THREE.MeshBasicMaterial({ color: 0xe8fbff });
    const tailMat = new THREE.MeshBasicMaterial({ color: 0xff1e42 });

    [-0.72, 0.72].forEach(xOff => {
        const hl = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.18, 0.1), headMat);
        hl.position.set(xOff, 0.75, 2.22);
        car.add(hl);

        const tl = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.18, 0.1), tailMat);
        tl.position.set(xOff, 0.75, -2.22);
        car.add(tl);
    });

    const wheelGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.32, 14);
    wheelGeo.rotateZ(Math.PI / 2);
    const wheelMat = new THREE.MeshStandardMaterial({ color: 0x111318, roughness: 0.85 });

    const wheels = [];
    const wheelPositions = [
        [-1.12, 0.42, 1.35],
        [1.12, 0.42, 1.35],
        [-1.12, 0.42, -1.35],
        [1.12, 0.42, -1.35]
    ];
    wheelPositions.forEach(([wx, wy, wz]) => {
        const w = new THREE.Mesh(wheelGeo, wheelMat);
        w.position.set(wx, wy, wz);
        w.castShadow = true;
        car.add(w);
        wheels.push(w);
    });
    car.userData.wheels = wheels;

    if (hasPoliceLight) {
        const lightBar = new THREE.Mesh(
            new THREE.BoxGeometry(1.3, 0.22, 0.35),
            new THREE.MeshBasicMaterial({ color: 0x0088ff })
        );
        lightBar.position.set(0, 1.66, -0.1);
        car.add(lightBar);
        car.userData.lightBar = lightBar;
    }

    return car;
}

// Spieler startet exakt auf der zentralen Kreuzung (0, 0)
const player = {
    mesh: createCarMesh(0xff2a85, false),
    x: 0,
    z: 0,
    vx: 0,
    vz: 0,
    yaw: 0,
    radius: 1.55
};
scene.add(player.mesh);

// 7. NPC-Verkehr & Polizei-KI (starten alle sauber auf den Straßenkoordinaten)
const trafficCars = [];
const npcColors = [0x00f0ff, 0xa855f7, 0xffbe0b, 0x06d6a0];

function spawnTraffic() {
    trafficCars.forEach(c => scene.remove(c.mesh));
    trafficCars.length = 0;

    for (let i = 0; i < 10; i++) {
        const isCop = i < 3;
        const mesh = createCarMesh(isCop ? 0x162447 : npcColors[i % npcColors.length], isCop);
        const axis = i % 2 === 0 ? 'x' : 'z';
        const roadLine = roadCoords[(i + 1) % roadCoords.length];
        const offsetAlongRoad = -150 + i * 33;

        const x = axis === 'x' ? offsetAlongRoad : roadLine;
        const z = axis === 'z' ? offsetAlongRoad : roadLine;

        // Nicht direkt auf dem Spieler spawnen
        const safeX = (Math.abs(x) < 18 && Math.abs(z) < 18) ? x + 60 : x;

        mesh.position.set(safeX, 0, z);
        scene.add(mesh);

        trafficCars.push({
            mesh,
            x: safeX,
            z,
            yaw: axis === 'x' ? Math.PI / 2 : 0,
            speed: isCop ? 19 : 12 + (i % 3) * 2.5,
            isCop,
            axis,
            dir: i % 4 < 2 ? 1 : -1,
            radius: 1.55
        });
    }
}

// 8. Kollisions- & Sensor-Hilfsfunktionen
function isPointInsideCollider(px, pz, margin = 1.6) {
    if (Math.abs(px) > 225 || Math.abs(pz) > 225) return true;
    for (let i = 0; i < colliders.length; i++) {
        const c = colliders[i];
        if (px > c.minX - margin && px < c.maxX + margin && pz > c.minZ - margin && pz < c.maxZ + margin) {
            return true;
        }
    }
    return false;
}

function resolveCircleColliders(entity) {
    const bound = 225;
    entity.x = Math.max(-bound, Math.min(bound, entity.x));
    entity.z = Math.max(-bound, Math.min(bound, entity.z));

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

            if (entity === player) {
                player.vx *= 0.6;
                player.vz *= 0.6;
            }
        }
    }
}

function normalizeAngle(a) {
    while (a > Math.PI) a -= Math.PI * 2;
    while (a < -Math.PI) a += Math.PI * 2;
    return a;
}

// 9. Input & Spielzustand
const keys = {};
let isBusted = false;
let wantedStars = 0;
let score = 0;
let policeCooldown = 0;
let escapeTimer = 0;
let bustProgress = 0;
let simTime = 0;

const hudStars = document.getElementById('hud-stars');
const hudScore = document.getElementById('hud-score');
const hudSpeed = document.getElementById('hud-speed');
const hudStatus = document.getElementById('hud-status');
const bustBarWrap = document.getElementById('bust-bar-wrap');
const bustBar = document.getElementById('bust-bar');
const overlay = document.getElementById('overlay');
const overlayText = document.getElementById('overlay-text');
const restartBtn = document.getElementById('restart-btn');

function resetGame() {
    player.x = 0;
    player.z = 0;
    player.vx = 0;
    player.vz = 0;
    player.yaw = 0;

    wantedStars = 0;
    score = 0;
    policeCooldown = 0;
    escapeTimer = 0;
    bustProgress = 0;
    isBusted = false;

    bustBarWrap.style.display = 'none';
    bustBar.style.width = '0%';
    overlay.style.display = 'none';

    spawnTraffic();
}

window.addEventListener('keydown', (e) => {
    keys[e.code] = true;
    if (e.code === 'KeyR') resetGame();
});
window.addEventListener('keyup', (e) => {
    keys[e.code] = false;
});
restartBtn.addEventListener('click', resetGame);

resetGame();

function updateHud(speedKmh) {
    hudSpeed.textContent = Math.round(speedKmh);
    hudScore.textContent = Math.floor(score);

    const filled = '★'.repeat(wantedStars);
    const empty = '<span class="dim">' + '★'.repeat(5 - wantedStars) + '</span>';
    hudStars.innerHTML = filled + empty;

    if (wantedStars > 0) {
        hudStatus.innerHTML = 'STATUS: <strong style="color:#ff2a85">GEFAHNDET</strong>';
    } else if (speedKmh > 95) {
        hudStatus.innerHTML = 'STATUS: <strong style="color:#ffd000">DRIFT / SPEED</strong>';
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

// 10. Haupt-Simulationsschleife
function update(dt) {
    if (isBusted) return;

    simTime += dt;
    if (policeCooldown > 0) policeCooldown -= dt;

    // Spieler-Fahrzeugphysik
    const forwardX = Math.sin(player.yaw);
    const forwardZ = Math.cos(player.yaw);
    const rightX = Math.cos(player.yaw);
    const rightZ = -Math.sin(player.yaw);

    const throttle = (keys['KeyW'] || keys['ArrowUp'] ? 1 : 0) - (keys['KeyS'] || keys['ArrowDown'] ? 0.75 : 0);
    const steerInput = (keys['KeyA'] || keys['ArrowLeft'] ? 1 : 0) - (keys['KeyD'] || keys['ArrowRight'] ? 1 : 0);
    const handbrake = Boolean(keys['Space']);

    const forwardSpeed = player.vx * forwardX + player.vz * forwardZ;
    const lateralSpeed = player.vx * rightX + player.vz * rightZ;

    const speedFactor = Math.min(1, Math.abs(forwardSpeed) / 7);
    const reverseSign = forwardSpeed >= -0.2 ? 1 : -1;
    const turnRate = handbrake ? 3.25 : 2.45;
    player.yaw = normalizeAngle(player.yaw + steerInput * turnRate * speedFactor * reverseSign * dt);

    const accel = 44;
    const newForwardSpeed = forwardSpeed + throttle * accel * dt;
    const grip = handbrake ? 2.1 : 8.8;
    const newLateralSpeed = lateralSpeed * Math.exp(-grip * dt);
    const drag = Math.exp(-0.75 * dt);

    const updatedForward = newForwardSpeed * drag;
    player.vx = forwardX * updatedForward + rightX * newLateralSpeed;
    player.vz = forwardZ * updatedForward + rightZ * newLateralSpeed;

    player.x += player.vx * dt;
    player.z += player.vz * dt;
    resolveCircleColliders(player);

    player.mesh.position.set(player.x, 0, player.z);
    player.mesh.rotation.y = player.yaw;

    // Räder drehen
    const wheelSpin = updatedForward * dt * 2.2;
    player.mesh.userData.wheels.forEach(w => { w.rotation.x += wheelSpin; });

    const speedMps = Math.hypot(player.vx, player.vz);
    const speedKmh = speedMps * 3.6;

    // Punkte sammeln
    if (speedKmh > 35) {
        score += (speedKmh * 0.08 + (handbrake ? 18 : 0)) * dt;
    }

    // Raserei in der Nähe von Polizei löst 1 Stern aus
    let closestCopDist = Infinity;

    for (let i = 0; i < trafficCars.length; i++) {
        const npc = trafficCars[i];
        const dxToPlayer = player.x - npc.x;
        const dzToPlayer = player.z - npc.z;
        const distToPlayer = Math.hypot(dxToPlayer, dzToPlayer);

        if (npc.isCop) {
            closestCopDist = Math.min(closestCopDist, distToPlayer);
            if (wantedStars === 0 && speedKmh > 115 && distToPlayer < 65 && policeCooldown <= 0) {
                wantedStars = 1;
                policeCooldown = 2.0;
            }
        }

        const shouldChase = npc.isCop && wantedStars >= 1;

        if (shouldChase) {
            // Intelligente Polizei-KI mit Hindernis-Ausweichsensorik (Whiskers)
            let desiredYaw = Math.atan2(dxToPlayer, dzToPlayer);
            const lookAhead = 7.5;

            const centerBlocked = isPointInsideCollider(
                npc.x + Math.sin(desiredYaw) * lookAhead,
                npc.z + Math.cos(desiredYaw) * lookAhead,
                1.8
            );

            if (centerBlocked) {
                const leftYaw = desiredYaw + 0.85;
                const rightYaw = desiredYaw - 0.85;
                const leftFree = !isPointInsideCollider(
                    npc.x + Math.sin(leftYaw) * lookAhead,
                    npc.z + Math.cos(leftYaw) * lookAhead,
                    1.8
                );
                desiredYaw = leftFree ? leftYaw : rightYaw;
            }

            const yawDiff = normalizeAngle(desiredYaw - npc.yaw);
            npc.yaw = normalizeAngle(npc.yaw + Math.sign(yawDiff) * Math.min(Math.abs(yawDiff), 4.2 * dt));

            const chaseSpeed = Math.min(35, 21 + wantedStars * 2.6);
            npc.x += Math.sin(npc.yaw) * chaseSpeed * dt;
            npc.z += Math.cos(npc.yaw) * chaseSpeed * dt;

            if (npc.mesh.userData.lightBar) {
                const flashBlue = Math.floor(simTime * 11) % 2 === 0;
                npc.mesh.userData.lightBar.material.color.setHex(flashBlue ? 0x0088ff : 0xff1e42);
            }
        } else {
            // Normaler Straßenverkehr entlang der freien Straßenachsen
            const moveStep = npc.speed * npc.dir * dt;
            if (npc.axis === 'x') {
                npc.x += moveStep;
                npc.yaw = npc.dir > 0 ? Math.PI / 2 : -Math.PI / 2;
                if (npc.x > 215) npc.x = -215;
                if (npc.x < -215) npc.x = 215;
            } else {
                npc.z += moveStep;
                npc.yaw = npc.dir > 0 ? 0 : Math.PI;
                if (npc.z > 215) npc.z = -215;
                if (npc.z < -215) npc.z = 215;
            }
            if (npc.mesh.userData.lightBar) {
                npc.mesh.userData.lightBar.material.color.setHex(0x004488);
            }
        }

        resolveCircleColliders(npc);

        // Kollision Spieler <-> NPC
        const colDist = player.radius + npc.radius;
        if (distToPlayer < colDist && distToPlayer > 0.001) {
            const nx = dxToPlayer / distToPlayer;
            const nz = dzToPlayer / distToPlayer;
            const push = colDist - distToPlayer;

            player.x += nx * push * 0.65;
            player.z += nz * push * 0.65;
            npc.x -= nx * push * 0.35;
            npc.z -= nz * push * 0.35;

            player.vx += nx * 7;
            player.vz += nz * 7;

            if (policeCooldown <= 0) {
                wantedStars = Math.min(5, wantedStars + 1);
                policeCooldown = 1.8;
            }
        }

        npc.mesh.position.set(npc.x, 0, npc.z);
        npc.mesh.rotation.y = npc.yaw;
        npc.mesh.userData.wheels.forEach(w => { w.rotation.x += npc.speed * dt * 2.2; });
    }

    // Flucht- & Verhaftungs-Logik
    if (wantedStars > 0) {
        if (closestCopDist > 95) {
            escapeTimer += dt;
            if (escapeTimer >= 5.0) {
                wantedStars = Math.max(0, wantedStars - 1);
                escapeTimer = 0;
            }
        } else {
            escapeTimer = 0;
        }

        // Wenn Polizei direkt dran ist und der Spieler steht/langsam ist -> Verhaftung
        if (closestCopDist < 6.0 && speedKmh < 18) {
            bustProgress += dt * 0.45;
            if (bustProgress >= 1.0) {
                isBusted = true;
                overlayText.textContent = `Die Polizei hat dich nach ${Math.floor(score)} Punkten festgesetzt!`;
                overlay.style.display = 'flex';
            }
        } else {
            bustProgress = Math.max(0, bustProgress - dt * 0.5);
        }
    } else {
        bustProgress = 0;
    }

    // Verfolgerkamera
    const camDist = 11.5;
    const camHeight = 5.4;
    const desiredCamX = player.x - Math.sin(player.yaw) * camDist;
    const desiredCamZ = player.z - Math.cos(player.yaw) * camDist;

    camera.position.x += (desiredCamX - camera.position.x) * Math.min(1, 7.5 * dt);
    camera.position.y += (camHeight - camera.position.y) * Math.min(1, 7.5 * dt);
    camera.position.z += (desiredCamZ - camera.position.z) * Math.min(1, 7.5 * dt);

    camera.lookAt(
        player.x + Math.sin(player.yaw) * 4.5,
        1.3,
        player.z + Math.cos(player.yaw) * 4.5
    );

    updateHud(speedKmh);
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
</script>
</body>
</html>
