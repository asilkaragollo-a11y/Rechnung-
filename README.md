<!DOCTYPE html>
<html lang="de">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>J.A.R.V.I.S. // VOICE LINK</title>
  <style>
    :root {
      --bg: #03060a;
      --cyan: #38bdf8;
      --cyan-bright: #38e8ff;
      --orange: #f59e0b;
      --text: #94a3b8;
      --bright: #e2e8f0;
      --panel-border: rgba(56, 189, 248, 0.18);
    }

    * { box-sizing: border-box; margin: 0; padding: 0; font-family: "Courier New", Courier, monospace; }

    body {
      min-height: 100vh;
      background-color: var(--bg);
      background-image: 
        radial-gradient(circle at 50% 50%, rgba(14, 165, 233, 0.08) 0%, transparent 60%),
        radial-gradient(rgba(56, 189, 248, 0.12) 1px, transparent 1px);
      background-size: 100% 100%, 26px 26px;
      color: var(--text);
      overflow: hidden;
      user-select: none;
    }

    /* Top Strip */
    .top-bar {
      position: fixed;
      top: 14px; left: 24px; right: 24px;
      display: flex; justify-content: space-between; align-items: flex-start;
      z-index: 30; pointer-events: none;
    }
    .top-bar > * { pointer-events: auto; }

    .brand-box { font-size: 0.85rem; font-weight: bold; letter-spacing: 0.14em; color: var(--bright); }
    .status-row { display: flex; gap: 8px; margin-top: 6px; font-size: 0.68rem; }
    .badge {
      border: 1px solid var(--cyan);
      padding: 2px 7px; border-radius: 3px;
      color: var(--cyan); font-weight: bold;
    }
    .badge.active { background: rgba(56, 189, 248, 0.15); }

    .clock-box { text-align: right; font-size: 1.1rem; font-weight: bold; color: var(--bright); letter-spacing: 0.05em; }
    .sys-ready {
      display: inline-block; font-size: 0.65rem; border: 1px solid var(--orange);
      color: var(--orange); padding: 2px 6px; margin-left: 8px; font-weight: bold;
    }

    /* Layout Columns */
    .hud-container {
      position: fixed; inset: 0;
      display: grid; grid-template-columns: 280px 1fr 280px;
      padding: 74px 24px 70px 24px;
      pointer-events: none;
      z-index: 10;
    }
    .col-left, .col-right {
      display: flex; flex-direction: column; gap: 14px; pointer-events: auto;
    }

    .widget {
      background: rgba(4, 8, 15, 0.65);
      border-left: 2px solid var(--cyan);
      padding: 10px; font-size: 0.68rem;
    }
    .widget-title {
      font-size: 0.72rem; font-weight: bold; color: var(--bright);
      letter-spacing: 0.1em; margin-bottom: 8px; border-bottom: 1px solid var(--panel-border);
      padding-bottom: 3px; display: flex; justify-content: space-between;
    }

    /* Left Vitals & Logs */
    .vitals-grid { display: flex; flex-direction: column; gap: 4px; }
    .vital-item { display: flex; justify-content: space-between; }
    .vital-val { color: var(--cyan); }

    .log-box {
      flex: 1; overflow-y: hidden;
      font-size: 0.6rem; line-height: 1.35;
      color: var(--cyan); opacity: 0.85;
    }
    .log-line { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }

    /* Right Telemetry & Radar */
    .radar-widget { display: flex; flex-direction: column; align-items: center; padding: 6px; }
    .radar-canvas { width: 100px; height: 100px; }

    .telemetry-box {
      flex: 1; overflow-y: hidden; font-size: 0.58rem; line-height: 1.4; color: #7892b0;
    }

    /* Central Interactive Sphere Stage */
    .center-stage {
      position: fixed; inset: 0;
      display: flex; align-items: center; justify-content: center;
      z-index: 5; pointer-events: auto;
    }
    #canvas3d {
      width: 100vw; height: 100vh; display: block;
      cursor: grab;
    }
    #canvas3d:active { cursor: grabbing; }

    /* Bottom Voice Link Control */
    .bottom-dock {
      position: fixed; bottom: 16px; left: 50%; transform: translateX(-50%);
      width: min(640px, calc(100vw - 32px));
      background: rgba(5, 11, 21, 0.85);
      border: 1px solid var(--cyan);
      padding: 8px 14px; border-radius: 4px;
      display: flex; justify-content: space-between; align-items: center;
      z-index: 30; font-size: 0.7rem;
    }
    .voice-status-text { color: var(--cyan); font-weight: bold; letter-spacing: 0.05em; }
    .ctrl-btn {
      background: rgba(56, 189, 248, 0.15);
      border: 1px solid var(--cyan);
      color: var(--cyan); font-weight: bold;
      padding: 5px 12px; border-radius: 2px;
      cursor: pointer; font-size: 0.68rem;
      transition: all 0.2s ease;
    }
    .ctrl-btn:hover { background: rgba(56, 189, 248, 0.35); box-shadow: 0 0 10px var(--cyan); }

    /* API Button */
    .api-btn {
      position: fixed; top: 14px; left: 50%; transform: translateX(-50%);
      z-index: 35; background: rgba(4, 8, 15, 0.85); border: 1px solid var(--orange);
      color: var(--orange); padding: 4px 10px; font-size: 0.65rem; font-weight: bold;
      cursor: pointer; border-radius: 2px;
    }

    /* Modal */
    .modal-bg {
      position: fixed; inset: 0; background: rgba(0, 0, 0, 0.8);
      display: none; align-items: center; justify-content: center; z-index: 50;
    }
    .modal-bg.open { display: flex; }
    .modal {
      background: #060c16; border: 1px solid var(--cyan);
      padding: 16px; width: 340px; border-radius: 4px;
      display: flex; flex-direction: column; gap: 10px;
    }
    .modal label { font-size: 0.65rem; color: var(--cyan); }
    .modal input, .modal select {
      background: #03060b; border: 1px solid rgba(56, 189, 248, 0.3);
      color: var(--bright); padding: 6px; font-size: 0.75rem; outline: none;
    }
  </style>
</head>
<body>

  <button class="api-btn" onclick="openSettings()">[ SETTINGS // API KEYS ]</button>

  <header class="top-bar">
    <div class="brand-box">
      JARVIS // VOICE LINK
      <div class="status-row">
        <span class="badge active">ONLINE</span>
        <span class="badge active">ONLINE 1</span>
        <span class="badge">[ STANDBY ]</span>
      </div>
    </div>
    <div class="clock-box">
      <span id="clockTime">17:12:29.61</span>
      <span class="sys-ready">[ SYS READY ]</span>
    </div>
  </header>

  <main class="hud-container">
    <!-- Left Column -->
    <div class="col-left">
      <div class="widget">
        <div class="widget-title">SYSTEM VITALS</div>
        <div class="vitals-grid">
          <div class="vital-item"><span>CPU</span><span class="vital-val" id="cpuVal">89.5%</span></div>
          <div class="vital-item"><span>RAM</span><span class="vital-val">89.8%</span></div>
          <div class="vital-item"><span>NETWORK</span><span class="vital-val">68.0Mz</span></div>
          <div class="vital-item"><span>FREQUENCY</span><span class="vital-val">10 Hz</span></div>
          <div class="vital-item"><span>TEMP</span><span class="vital-val">16.3°C</span></div>
          <div class="vital-item"><span>LATENCY</span><span class="vital-val">0.8ms</span></div>
        </div>
      </div>

      <div class="widget" style="flex: 1; display: flex; flex-direction: column;">
        <div class="widget-title">TELEMETRY / LOGS</div>
        <div class="log-box" id="logBox"></div>
      </div>
    </div>

    <!-- Center Stage -->
    <div class="center-stage">
      <canvas id="canvas3d"></canvas>
    </div>

    <!-- Right Column -->
    <div class="col-right">
      <div class="widget radar-widget">
        <div class="widget-title" style="width: 100%;">DIAGNOSTICS</div>
        <canvas class="radar-canvas" id="radarCanvas"></canvas>
      </div>

      <div class="widget" style="flex: 1; display: flex; flex-direction: column;">
        <div class="widget-title">AUDIO LINK / TELEMETRY</div>
        <div class="telemetry-box" id="telemetryBox"></div>
      </div>
    </div>
  </main>

  <footer class="bottom-dock">
    <span class="voice-status-text" id="voiceStatus">★ VOICE LINK - STANDBY - Press Start and speak. Voice continues conversation.</span>
    <button class="ctrl-btn" onclick="toggleSpeech()">▶ START</button>
  </footer>

  <!-- Settings Modal -->
  <div class="modal-bg" id="settingsModal">
    <div class="modal">
      <div style="color:var(--cyan); font-weight:bold; font-size:0.8rem; border-bottom:1px solid var(--cyan); padding-bottom:4px;">SETTINGS</div>
      <label>LLM API-Key (Groq / Gemini)</label>
      <input type="password" id="llmKey" placeholder="API Key..." />
      <label>Fish Audio API-Key</label>
      <input type="password" id="fishKey" placeholder="Fish Audio Key..." />
      <label>Voice-ID (optional)</label>
      <input type="text" id="fishVoiceId" placeholder="reference_id..." />
      <div style="display:flex; justify-content:flex-end; gap:8px; margin-top:8px;">
        <button class="ctrl-btn" onclick="closeSettings()">Abbrechen</button>
        <button class="ctrl-btn" onclick="saveSettings()">Speichern</button>
      </div>
    </div>
  </div>

  <script>
    const CFG_KEY = "jarvis_video_cfg";
    let cfg = JSON.parse(localStorage.getItem(CFG_KEY) || '{"llmKey":"","fishKey":"","fishVoiceId":""}');

    // Particle Sphere Logic
    const canvas = document.getElementById("canvas3d");
    const ctx = canvas.getContext("2d");

    let particles = [];
    const particleCount = 1250;
    const sphereRadius = 135;

    let rotX = 0.5, rotY = 0.5;
    let isDragging = false;
    let prevMouseX = 0, prevMouseY = 0;
    let volumeScale = 1.0;

    // Audio Analysis
    let audioContext, analyser, dataArray;
    let microphoneStream;

    function resizeCanvas() {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    }
    window.addEventListener("resize", resizeCanvas);
    resizeCanvas();

    // Initialize 3D particles on sphere
    for (let i = 0; i < particleCount; i++) {
      const u = Math.random();
      const v = Math.random();
      const theta = u * 2.0 * Math.PI;
      const phi = Math.acos(2.0 * v - 1.0);
      particles.push({
        x: Math.sin(phi) * Math.cos(theta),
        y: Math.sin(phi) * Math.sin(theta),
        z: Math.cos(phi),
        brightness: 0.3 + Math.random() * 0.7,
        size: 0.6 + Math.random() * 1.4
      });
    }

    // Interaction (Drag & Rotate Kugel)
    canvas.addEventListener("mousedown", (e) => {
      isDragging = true;
      prevMouseX = e.clientX;
      prevMouseY = e.clientY;
    });
    canvas.addEventListener("mousemove", (e) => {
      if (!isDragging) return;
      const dx = e.clientX - prevMouseX;
      const dy = e.clientY - prevMouseY;
      rotY += dx * 0.005;
      rotX += dy * 0.005;
      prevMouseX = e.clientX;
      prevMouseY = e.clientY;
    });
    window.addEventListener("mouseup", () => { isDragging = false; });

    // Touch support for iPad
    canvas.addEventListener("touchstart", (e) => {
      isDragging = true;
      prevMouseX = e.touches[0].clientX;
      prevMouseY = e.touches[0].clientY;
    });
    canvas.addEventListener("touchmove", (e) => {
      if (!isDragging) return;
      const dx = e.touches[0].clientX - prevMouseX;
      const dy = e.touches[0].clientY - prevMouseY;
      rotY += dx * 0.005;
      rotX += dy * 0.005;
      prevMouseX = e.touches[0].clientX;
      prevMouseY = e.touches[0].clientY;
    });
    window.addEventListener("touchend", () => { isDragging = false; });

    // Render loop
    function animate() {
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      const cx = canvas.width / 2;
      const cy = canvas.height / 2;

      // Audio analysis for pulsing
      if (analyser) {
        analyser.getByteFrequencyData(dataArray);
        let sum = 0;
        for (let i = 0; i < dataArray.length; i++) sum += dataArray[i];
        const average = sum / dataArray.length;
        // Kugel "öffnet sich" / bläht sich auf bei Lautstärke
        volumeScale = 1.0 + (average / 128.0) * 0.55;
      } else {
        volumeScale = 1.0 + Math.sin(Date.now() * 0.002) * 0.02;
      }

      // Outer HUD rings around sphere
      const currentRadius = sphereRadius * volumeScale;
      ctx.strokeStyle = "rgba(56, 189, 248, 0.22)";
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(cx, cy, currentRadius * 1.45, 0, Math.PI * 2); ctx.stroke();

      ctx.strokeStyle = "rgba(245, 158, 11, 0.45)";
      ctx.setLineDash([8, 14]);
      ctx.beginPath(); ctx.arc(cx, cy, currentRadius * 1.35, Date.now() * 0.0004, Date.now() * 0.0004 + Math.PI * 1.2); ctx.stroke();
      ctx.setLineDash([]);

      // Draw particle constellation
      const cosX = Math.cos(rotX), sinX = Math.sin(rotX);
      const cosY = Math.cos(rotY), sinY = Math.sin(rotY);

      particles.forEach(p => {
        // 3D rotation
        let x1 = p.x * cosY - p.z * sinY;
        let z1 = p.x * sinY + p.z * cosY;
        let y1 = p.y * cosX - z1 * sinX;
        let z2 = p.y * sinX + z1 * cosX;

        // Perspective projection
        const scale = 320 / (320 + z2);
        const r = currentRadius * scale;
        const px = cx + x1 * r;
        const py = cy + y1 * r;

        const alpha = Math.max(0.1, (z2 + 1.2) / 2.4) * p.brightness;
        ctx.fillStyle = `rgba(56, 232, 255, ${alpha})`;
        ctx.beginPath();
        ctx.arc(px, py, p.size * scale, 0, Math.PI * 2);
        ctx.fill();
      });

      // Slowly auto-rotate if not dragging
      if (!isDragging) {
        rotY += 0.0018;
      }

      requestAnimationFrame(animate);
    }
    animate();

    // Radar & Clock & Logs
    const rCanvas = document.getElementById("radarCanvas");
    const rCtx = rCanvas.getContext("2d");
    function drawRadar() {
      rCtx.clearRect(0, 0, 100, 100);
      rCtx.strokeStyle = "rgba(56, 189, 248, 0.3)";
      rCtx.beginPath(); rCtx.arc(50, 50, 44, 0, Math.PI * 2); rCtx.stroke();
      rCtx.beginPath(); rCtx.arc(50, 50, 24, 0, Math.PI * 2); rCtx.stroke();
      // Sweep
      rCtx.strokeStyle = "rgba(56, 189, 248, 0.7)";
      rCtx.beginPath();
      rCtx.moveTo(50, 50);
      const angle = (Date.now() * 0.003) % (Math.PI * 2);
      rCtx.lineTo(50 + Math.cos(angle) * 44, 50 + Math.sin(angle) * 44);
      rCtx.stroke();
      requestAnimationFrame(drawRadar);
    }
    drawRadar();

    function updateClock() {
      const now = new Date();
      const ms = String(now.getMilliseconds()).padStart(3, "0").slice(0, 2);
      document.getElementById("clockTime").textContent = 
        now.toLocaleTimeString("de-DE") + "." + ms;
      document.getElementById("cpuVal").textContent = (85 + Math.random() * 8).toFixed(1) + "%";
    }
    setInterval(updateClock, 30);

    // Simulated terminal logs
    const logBox = document.getElementById("logBox");
    const logPool = [
      "07:27:21.55 SYSTEM_THREAD_INIT: 0x00A38B",
      "07:27:21.72 CORE_AUDIO_LINK: CONNECTED",
      "07:27:21.90 ANALYSER_STREAM: ACTIVE",
      "07:27:22.04 PROTOCOL_STANDBY: STABLE",
      "07:27:22.18 VOICE_SYNTH_READY: 100%",
      "07:27:22.35 MEM_ALLOC: 1.049 GB / 1.100 GB",
      "07:27:22.50 JARVIS_PROTOCOL: LISTENING"
    ];
    logBox.innerHTML = logPool.map(l => `<div class="log-line">${l}</div>`).join("");
    setInterval(() => {
      const timeStr = new Date().toLocaleTimeString("de-DE") + "." + String(Math.floor(Math.random() * 99)).padStart(2, "0");
      const lines = [
        `${timeStr} DATA_STREAM_SYNC: OK`,
        `${timeStr} VOICE_LINK: STANDBY`,
        `${timeStr} THREAD_PROCESS: IDLE`,
        `${timeStr} TELEMETRY_PING: 0.8ms`
      ];
      const p = document.createElement("div");
      p.className = "log-line";
      p.textContent = lines[Math.floor(Math.random() * lines.length)];
      logBox.appendChild(p);
      if (logBox.children.length > 24) logBox.removeChild(logBox.firstChild);
    }, 1800);

    // Audio Activation
    async function toggleSpeech() {
      if (!audioContext) {
        audioContext = new (window.AudioContext || window.webkitAudioContext)();
        analyser = audioContext.createAnalyser();
        analyser.fftSize = 64;
        dataArray = new Uint8Array(analyser.frequencyBinCount);

        try {
          microphoneStream = await navigator.mediaDevices.getUserMedia({ audio: true });
          const source = audioContext.createMediaStreamSource(microphoneStream);
          source.connect(analyser);
          document.getElementById("voiceStatus").textContent = "★ VOICE LINK - ACTIVE - Spreche jetzt mit Jarvis...";
        } catch {
          document.getElementById("voiceStatus").textContent = "★ VOICE LINK - STANDBY (Mikrofon blockiert)";
        }
      }
    }

    function openSettings() { document.getElementById("settingsModal").classList.add("open"); }
    function closeSettings() { document.getElementById("settingsModal").classList.remove("open"); }
    function saveSettings() {
      cfg = {
        llmKey: document.getElementById("llmKey").value.trim(),
        fishKey: document.getElementById("fishKey").value.trim(),
        fishVoiceId: document.getElementById("fishVoiceId").value.trim()
      };
      localStorage.setItem(CFG_KEY, JSON.stringify(cfg));
      closeSettings();
    }
  </script>
</body>
</html>
