<!DOCTYPE html>
<html lang="de">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>VICE DRIFT 3D - Neon Open World Prototype</title>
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
            background: rgba(10, 13, 25, 0.72);
            backdrop-filter: blur(8px);
            border: 1px solid rgba(255, 42, 133, 0.35);
            border-radius: 10px;
            padding: 12px 18px;
            box-shadow: 0 8px 25px rgba(0, 0, 0, 0.45);
        }
        .stars {
            font-size: 22px;
            letter-spacing: 4px;
            color: #ffd000;
            text-shadow: 0 0 12px rgba(255, 208, 0, 0.65);
        }
        .stars .dim { color: rgba(255, 255, 255, 0.18); text-shadow: none; }
        .hud-row {
            margin-top: 6px;
            font-size: 14px;
            color: #b8c4d9;
        }
        .hud-row strong { color: #00f0ff; }
        .speedo {
            text-align: right;
        }
        .speedo-val {
            font-size: 32px;
            font-weight: 800;
            color: #ff2a85;
            text-shadow: 0 0 14px rgba(255, 42, 133, 0.5);
        }
        .speedo-unit {
            font-size: 12px;
            letter-spacing: 2px;
            color: #8b9bb4;
        }
        #controls-hint {
            position: fixed;
            bottom: 16px;
            left: 50%;
            transform: translateX(-50%);
            background: rgba(10, 13, 25, 0.78);
            border: 1px solid rgba(0, 240, 255, 0.25);
            padding: 9px 18px;
            border-radius: 999px;
            font-size: 13px;
            color: #c7d2e5;
            z-index: 10;
            white-space: nowrap;
        }
        #controls-hint span { color: #00f0ff; font-weight: 700; }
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
        <div class="stars" id="hud-stars">★<span class="dim">★★★★</span></div>
        <div class="hud-row">ZONE: <strong>OCEAN NEON STRIP</strong></div>
        <div class="hud-row">PUNKTE: <strong id="hud-score">0</strong></div>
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
    errorBanner.innerHTML = '<h2>3D-Engine konnte nicht initialisiert werden</h2><p>' + msg + '</p>';
}

// WebGL-Verfügbarkeit prüfen
const testCanvas = document.createElement('canvas');
const gl = testCanvas.getContext('webgl2') || testCanvas.getContext('webgl');
if (!gl) {
    showError('Dein Browser oder Gerät unterstützt kein WebGL. Prüfe die Hardwarebeschleunigung im Browser.');
    throw new Error('WebGL unavailable');
}

// Szene, Kamera, Renderer
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x090b18);
scene.fog = new THREE.FogExp2(0x090b18, 0.0042);

const camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.2, 420);

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;
document.body.appendChild(renderer.domElement);

// Beleuchtung (Neon-Nacht + Mondlicht)
const hemiLight = new THREE.HemisphereLight(0x6c8cff, 0x1b102b, 0.9);
scene.add(hemiLight);

const dirLight = new THREE.DirectionalLight(0xdbe8ff, 1.35);
dirLight.position.set(70, 110, 55);
dirLight.castShadow = true;
dirLight.shadow.mapSize.width = 1024;
dirLight.shadow.mapSize.height = 1024;
const d = 130;
dirLight.shadow.camera.left = -d;
dirLight.shadow.camera.right = d;
dirLight.shadow.camera.top = d;
dirLight.shadow.camera.bottom = -d;
scene.add(dirLight);

// Boden / Asphalt
const groundGeo = new THREE.PlaneGeometry(600, 600);
const groundMat = new THREE.MeshStandardMaterial({
    color: 0x121524,
    roughness: 0.45,
    metalness: 0.25
});
const ground = new THREE.Mesh(groundGeo, groundMat);
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
scene.add(ground);

// Straßen-Markierungen (Raster)
const stripeMat = new THREE.MeshBasicMaterial({ color: 0xffd166 });
for (let pos = -180; pos <= 180; pos += 60) {
    // Horizontale Straßenlinie
    for (let x = -220; x <= 220; x += 24) {
        const dash = new THREE.Mesh(new THREE.PlaneGeometry(10, 0.45), stripeMat);
        dash.rotation.x = -Math.PI / 2;
        dash.position.set(x, 0.03, pos);
        scene.add(dash);
    }
    // Vertikale Straßenlinie
    for (let z = -220; z <= 220; z += 24) {
        const dash = new THREE.Mesh(new THREE.PlaneGeometry(0.45, 10), stripeMat);
        dash.rotation.x = -Math.PI / 2;
        dash.position.set(pos, 0.03, z);
        scene.add(dash);
    }
}

// Stadtblöcke & Neon-Akzente + Kollisionsboxen
const colliders = []; // { minX, maxX, minZ, maxZ }
const blockCoords = [-150, -90, -30, 30, 90, 150];
const neonPalette = [0xff2a85, 0x00f0ff, 0xa855f7, 0xff7b00];

const buildingGeo = new THREE.BoxGeometry(1, 1, 1);

for (let ix = 0; ix < blockCoords.length; ix++) {
    for (let iz = 0; iz < blockCoords.length; iz++) {
        const bx = blockCoords[ix];
        const bz = blockCoords[iz];

        // Startzone freihalten
        if (Math.abs(bx) < 20 && Math.abs(bz) < 20) continue;

        const seed = Math.abs(Math.sin(bx * 12.9898 + bz * 78.233));
        const h = 14 + seed * 46;
        const w = 26 + ((seed * 17) % 8);
        const depth = 26 + ((seed * 31) % 8);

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

        // Neon-Leiste am Gebäude
        const neonColor = neonPalette[(ix + iz) % neonPalette.length];
        const trimMat = new THREE.MeshBasicMaterial({ color: neonColor });
        const trim = new THREE.Mesh(new THREE.BoxGeometry(w + 0.3, 0.55, depth + 0.3), trimMat);
        trim.position.set(bx, Math.min(h - 1.5, 9 + (seed * 12)), bz);
        scene.add(trim);

        colliders.push({
            minX: bx - w / 2,
            maxX: bx + w / 2,
            minZ: bz - depth / 2,
            maxZ: bz + depth / 2
        });
    }
}

// Spieler-Fahrzeug erstellen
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

    // Scheinwerfer & Rücklichter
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

    // Räder
    const wheelGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.32, 14);
    wheelGeo.rotateZ(Math.PI / 2);
    const wheelMat = new THREE.MeshStandardMaterial({ color: 0x111318, roughness: 0.85 });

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
    });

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

const player = {
    mesh: createCarMesh(0xff2a85, false),
    x: 0,
    y: 0,
    z: 0,
    vx: 0,
    vz: 0,
    yaw: 0,
    radius: 1.55
};
scene.add(player.mesh);

// NPC-Verkehr & Polizei-KI
const trafficCars = [];
for (let i = 0; i < 8; i++) {
    const isCop = i < 2;
    const mesh = createCarMesh(isCop ? 0x162447 : 0x00f0ff, isCop);
    const laneZ = blockCoords[i % blockCoords.length] - 30;
    const startX = -140 + i * 38;
    mesh.position.set(startX, 0, laneZ);
    scene.add(mesh);

    trafficCars.push({
        mesh,
        x: startX,
        z: laneZ,
        yaw: Math.PI / 2,
        speed: isCop ? 18 : 11 + (i % 4) * 2,
        isCop,
        axis: i % 2 === 0 ? 'x' : 'z',
        dir: i % 4 < 2 ? 1 : -1,
        radius: 1.55
    });
}

// Input-Steuerung
const keys = {};
window.addEventListener('keydown', (e) => {
    keys[e.code] = true;
    if (e.code === 'KeyR') resetPlayer();
});
window.addEventListener('keyup', (e) => {
    keys[e.code] = false;
});

function resetPlayer() {
    player.x = 0;
    player.z = 0;
    player.vx = 0;
    player.vz = 0;
    player.yaw = 0;
}

// Kreis-gegen-AABB Kollisionsauflösung
function resolveCircleColliders(entity) {
    const bound = 240;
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

            // Geschwindigkeit bei Aufprall dämpfen
            if (entity === player) {
                player.vx *= 0.55;
                player.vz *= 0.55;
            }
        }
    }
}

// Spielzustand
let wantedStars = 1;
let score = 0;
let policeCooldown = 0;
let simTime = 0;

const hudStars = document.getElementById('hud-stars');
const hudScore = document.getElementById('hud-score');
const hudSpeed = document.getElementById('hud-speed');
const hudStatus = document.getElementById('hud-status');

function updateHud(speedKmh) {
    hudSpeed.textContent = Math.round(speedKmh);
    hudScore.textContent = Math.floor(score);

    const filled = '★'.repeat(wantedStars);
    const empty = '<span class="dim">' + '★'.repeat(5 - wantedStars) + '</span>';
    hudStars.innerHTML = filled + empty;

    if (wantedStars >= 3) {
        hudStatus.innerHTML = 'STATUS: <strong style="color:#ff2a85">GEFAHNDET</strong>';
    } else if (speedKmh > 95) {
        hudStatus.innerHTML = 'STATUS: <strong style="color:#ffd000">DRIFT / SPEED</strong>';
    } else {
        hudStatus.innerHTML = 'STATUS: <strong>CRUISING</strong>';
    }
}

function update(dt) {
    simTime += dt;
    if (policeCooldown > 0) policeCooldown -= dt;

    // Vorwärts- und Seitwärtsvektoren des Fahrzeugs
    const forwardX = Math.sin(player.yaw);
    const forwardZ = Math.cos(player.yaw);
    const rightX = Math.cos(player.yaw);
    const rightZ = -Math.sin(player.yaw);

    const throttle = (keys['KeyW'] || keys['ArrowUp'] ? 1 : 0) - (keys['KeyS'] || keys['ArrowDown'] ? 0.75 : 0);
    const steerInput = (keys['KeyA'] || keys['ArrowLeft'] ? 1 : 0) - (keys['KeyD'] || keys['ArrowRight'] ? 1 : 0);
    const handbrake = Boolean(keys['Space']);

    const forwardSpeed = player.vx * forwardX + player.vz * forwardZ;
    const lateralSpeed = player.vx * rightX + player.vz * rightZ;

    // Lenkung skaliert mit Geschwindigkeit
    const speedFactor = Math.min(1, Math.abs(forwardSpeed) / 8);
    const reverseSign = forwardSpeed >= -0.5 ? 1 : -1;
    const turnRate = handbrake ? 3.2 : 2.35;
    player.yaw += steerInput * turnRate * speedFactor * reverseSign * dt;

    // Antrieb & Reibung
    const accel = 42;
    const newForwardSpeed = forwardSpeed + throttle * accel * dt;
    const grip = handbrake ? 2.2 : 8.5;
    const newLateralSpeed = lateralSpeed * Math.exp(-grip * dt);
    const drag = Math.exp(-0.75 * dt);

    const updatedForward = newForwardSpeed * drag;
    player.vx = (forwardX * updatedForward + rightX * newLateralSpeed);
    player.vz = (forwardZ * updatedForward + rightZ * newLateralSpeed);

    player.x += player.vx * dt;
    player.z += player.vz * dt;
    resolveCircleColliders(player);

    player.mesh.position.set(player.x, 0, player.z);
    player.mesh.rotation.y = player.yaw;

    const speedMps = Math.hypot(player.vx, player.vz);
    const speedKmh = speedMps * 3.6;

    // Drift- & Fahrpunkte
    if (speedKmh > 35) {
        score += (speedKmh * 0.08 + (handbrake ? 15 : 0)) * dt;
    }

    // NPC-Verkehr & Polizei-KI
    for (let i = 0; i < trafficCars.length; i++) {
        const npc = trafficCars[i];
        const dxToPlayer = player.x - npc.x;
        const dzToPlayer = player.z - npc.z;
        const distToPlayer = Math.hypot(dxToPlayer, dzToPlayer);

        // Polizei verfolgt den Spieler bei hoher Geschwindigkeit oder Fahndungsstern >= 2
        const shouldChase = npc.isCop && (wantedStars >= 2 || (speedKmh > 110 && distToPlayer < 85));

        if (shouldChase) {
            const targetYaw = Math.atan2(dxToPlayer, dzToPlayer);
            npc.yaw = targetYaw;
            const chaseSpeed = Math.min(34, 21 + wantedStars * 2.5);
            npc.x += Math.sin(npc.yaw) * chaseSpeed * dt;
            npc.z += Math.cos(npc.yaw) * chaseSpeed * dt;

            // Blaulicht-Farbwechsel
            if (npc.mesh.userData.lightBar) {
                const flashBlue = Math.floor(simTime * 10) % 2 === 0;
                npc.mesh.userData.lightBar.material.color.setHex(flashBlue ? 0x0088ff : 0xff1e42);
            }
        } else {
            // Normaler Straßenverkehr entlang der Achse
            const moveStep = npc.speed * npc.dir * dt;
            if (npc.axis === 'x') {
                npc.x += moveStep;
                npc.yaw = npc.dir > 0 ? Math.PI / 2 : -Math.PI / 2;
                if (npc.x > 220) npc.x = -220;
                if (npc.x < -220) npc.x = 220;
            } else {
                npc.z += moveStep;
                npc.yaw = npc.dir > 0 ? 0 : Math.PI;
                if (npc.z > 220) npc.z = -220;
                if (npc.z < -220) npc.z = 220;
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

            player.vx += nx * 8;
            player.vz += nz * 8;

            if (policeCooldown <= 0) {
                wantedStars = Math.min(5, wantedStars + 1);
                policeCooldown = 1.8;
            }
        }

        npc.mesh.position.set(npc.x, 0, npc.z);
        npc.mesh.rotation.y = npc.yaw;
    }

    // Sanfte Verfolgerkamera hinter dem Wagen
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
