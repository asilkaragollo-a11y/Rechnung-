<!DOCTYPE html>
<html lang="de">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
  <title>J.A.R.V.I.S. // VOICE LINK</title>
  <script src="https://accounts.google.com/gsi/client" async defer></script>
  <style>
    :root {
      --bg: #030914;
      --grid: rgba(56, 189, 248, 0.08);
      --cyan: #38bdf8;
      --cyan-dim: rgba(56, 189, 248, 0.35);
      --gold: #f5b942;
      --gold-dim: rgba(245, 185, 66, 0.35);
      --ok: #34d399;
      --text: #d7ecff;
      --muted: #6c96bb;
      --panel-bg: rgba(4, 14, 28, 0.62);
    }

    * { box-sizing: border-box; -webkit-tap-highlight-color: transparent; }

    html, body {
      margin: 0;
      padding: 0;
      width: 100%;
      height: 100%;
      background-color: var(--bg);
      background-image:
        radial-gradient(circle at 50% 48%, rgba(14, 116, 194, 0.24) 0%, rgba(3, 9, 20, 0.96) 62%),
        linear-gradient(var(--grid) 1px, transparent 1px),
        linear-gradient(90deg, var(--grid) 1px, transparent 1px);
      background-size: 100% 100%, 28px 28px, 28px 28px;
      color: var(--text);
      font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", monospace;
      overflow: hidden;
    }

    .hud {
      display: grid;
      grid-template-columns: 270px 1fr 270px;
      grid-template-rows: 46px 1fr 78px;
      width: 100%;
      height: 100%;
      padding: 10px 14px;
      gap: 10px;
    }

    /* TOP BAR */
    .topbar {
      grid-column: 1 / -1;
      display: flex;
      align-items: center;
      justify-content: space-between;
      border-bottom: 1px solid rgba(56, 189, 248, 0.22);
      padding: 0 6px;
      font-size: 11px;
      letter-spacing: 0.12em;
    }

    .brand-block {
      display: flex;
      align-items: center;
      gap: 10px;
      color: var(--gold);
      font-weight: 700;
    }

    .pill {
      padding: 2px 8px;
      border: 1px solid var(--cyan-dim);
      border-radius: 3px;
      font-size: 10px;
      color: var(--cyan);
      background: rgba(56, 189, 248, 0.08);
    }

    .pill.live {
      border-color: var(--gold);
      color: var(--gold);
      background: rgba(245, 185, 66, 0.12);
    }

    .top-right {
      display: flex;
      align-items: center;
      gap: 12px;
      color: var(--muted);
    }

    .clock {
      color: var(--gold);
      font-weight: 700;
      font-size: 12px;
      letter-spacing: 0.08em;
    }

    /* SIDEBARS */
    .side {
      display: flex;
      flex-direction: column;
      gap: 10px;
      overflow: hidden;
      font-size: 10px;
    }

    .box {
      background: var(--panel-bg);
      border: 1px solid rgba(56, 189, 248, 0.2);
      border-radius: 4px;
      padding: 8px 10px;
      backdrop-filter: blur(6px);
    }

    .box-title {
      color: var(--gold);
      letter-spacing: 0.14em;
      font-size: 10px;
      border-bottom: 1px solid rgba(245, 185, 66, 0.22);
      padding-bottom: 4px;
      margin-bottom: 6px;
      display: flex;
      justify-content: space-between;
    }

    .vital-row {
      display: flex;
      justify-content: space-between;
      margin: 4px 0;
      color: var(--muted);
    }

    .vital-row span:last-child { color: var(--cyan); }

    .bar {
      height: 3px;
      background: rgba(56, 189, 248, 0.12);
      margin-bottom: 6px;
      overflow: hidden;
    }

    .bar > div {
      height: 100%;
      background: linear-gradient(90deg, var(--cyan), var(--gold));
      transition: width 0.35s ease;
    }

    .log-box {
      flex: 1;
      overflow: hidden;
      display: flex;
      flex-direction: column;
    }

    #telemetryLog {
      flex: 1;
      overflow: hidden;
      line-height: 1.45;
      color: rgba(125, 211, 252, 0.78);
      font-size: 9.5px;
      white-space: nowrap;
      text-overflow: ellipsis;
    }

    #radarCanvas, #waveCanvas {
      width: 100%;
      display: block;
      background: rgba(2, 8, 18, 0.55);
      border: 1px solid rgba(56, 189, 248, 0.14);
    }

    #mailList {
      max-height: 150px;
      overflow-y: auto;
    }

    .mail-item {
      border-left: 2px solid var(--cyan);
      padding: 4px 6px;
      margin-bottom: 6px;
      background: rgba(14, 165, 233, 0.06);
      font-size: 10px;
    }
    .mail-from { color: var(--gold); font-weight: 700; }
    .mail-subj { color: var(--text); margin-top: 2px; }

    /* CENTER STAGE */
    .stage {
      position: relative;
      display: flex;
      align-items: center;
      justify-content: center;
      overflow: hidden;
    }

    #sphereCanvas {
      width: 100%;
      height: 100%;
      touch-action: none;
      cursor: grab;
    }
    #sphereCanvas:active { cursor: grabbing; }

    #screenPreview {
      position: absolute;
      top: 10px;
      right: 10px;
      width: 150px;
      border: 1px solid var(--gold);
      border-radius: 4px;
      display: none;
      box-shadow: 0 0 18px rgba(245, 185, 66, 0.25);
      background: #000;
    }

    .transcript-bar {
      position: absolute;
      bottom: 8px;
      left: 50%;
      transform: translateX(-50%);
      width: min(94%, 640px);
      background: rgba(3, 12, 24, 0.84);
      border: 1px solid rgba(56, 189, 248, 0.35);
      padding: 7px 12px;
      font-size: 11.5px;
      color: var(--text);
      text-align: center;
      border-radius: 3px;
      max-height: 68px;
      overflow-y: auto;
    }

    /* BOTTOM DOCK */
    .dock {
      grid-column: 1 / -1;
      display: flex;
      align-items: center;
      gap: 8px;
      border-top: 1px solid rgba(56, 189, 248, 0.22);
      padding: 8px 6px 2px;
    }

    .btn {
      border: 1px solid var(--cyan-dim);
      background: rgba(56, 189, 248, 0.1);
      color: var(--cyan);
      padding: 9px 12px;
      border-radius: 3px;
      font-family: inherit;
      font-size: 11px;
      font-weight: 700;
      letter-spacing: 0.06em;
      cursor: pointer;
      white-space: nowrap;
      text-transform: uppercase;
    }

    .btn:hover { background: rgba(56, 189, 248, 0.2); }

    .btn.active {
      border-color: var(--gold);
      color: var(--gold);
      background: rgba(245, 185, 66, 0.16);
      box-shadow: 0 0 12px rgba(245, 185, 66, 0.2);
    }

    .cmd-input {
      flex: 1;
      min-width: 100px;
      padding: 9px 12px;
      background: rgba(2, 10, 22, 0.9);
      border: 1px solid rgba(56, 189, 248, 0.35);
      border-radius: 3px;
      color: var(--text);
      font-family: inherit;
      font-size: 12px;
      outline: none;
    }

    .cmd-input:focus { border-color: var(--gold); }

    /* MODAL */
    .modal {
      position: fixed;
      inset: 0;
      background: rgba(1, 5, 12, 0.8);
      display: none;
      align-items: center;
      justify-content: center;
      z-index: 60;
      padding: 16px;
    }
    .modal.open { display: flex; }

    .modal-card {
      width: 100%;
      max-width: 420px;
      background: #061224;
      border: 1px solid var(--cyan-dim);
      padding: 18px;
      display: flex;
      flex-direction: column;
      gap: 10px;
      font-size: 11px;
    }

    .modal-card label {
      display: flex;
      flex-direction: column;
      gap: 4px;
      color: var(--muted);
    }

    .modal-card input {
      padding: 8px 10px;
      background: #020814;
      border: 1px solid var(--cyan-dim);
      color: var(--text);
      font-family: inherit;
    }

    @media (max-width: 960px) {
      .hud {
        grid-template-columns: 1fr;
        grid-template-rows: 42px 1fr 72px;
      }
      .side { display: none; }
      .dock { flex-wrap: wrap; gap: 6px; padding-bottom: 6px; }
      .btn { padding: 7px 9px; font-size: 10px; }
    }
  </style>
</head>
<body>
  <div class="hud">
    <!-- TOP BAR -->
    <header class="topbar">
      <div class="brand-block">
        <span>JARVIS // VOICE LINK</span>
        <span class="pill" id="modePill">STANDBY</span>
        <span class="pill" id="screenPill">VISION: OFF</span>
      </div>
      <div class="top-right">
        <span id="authState">GMAIL: OFFLINE</span>
        <span class="clock" id="clockText">00:00:00</span>
        <button class="btn" style="padding:4px 8px;font-size:10px;" onclick="openSettings()">Keys</button>
      </div>
    </header>

    <!-- LEFT SIDEBAR -->
    <aside class="side">
      <div class="box">
        <div class="box-title"><span>SYSTEM VITALS</span><span id="coreTemp">38.4°C</span></div>
        <div class="vital-row"><span>NEURAL CORE</span><span id="vCore">42%</span></div>
        <div class="bar"><div id="bCore" style="width:42%"></div></div>
        <div class="vital-row"><span>AUDIO LINK</span><span id="vAudio">IDLE</span></div>
        <div class="bar"><div id="bAudio" style="width:12%"></div></div>
        <div class="vital-row"><span>VISION FEED</span><span id="vVision">OFFLINE</span></div>
        <div class="bar"><div id="bVision" style="width:0%"></div></div>
      </div>

      <div class="box log-box">
        <div class="box-title"><span>TELEMETRY</span><span>LIVE</span></div>
        <div id="telemetryLog"></div>
      </div>
    </aside>

    <!-- CENTER STAGE -->
    <main class="stage">
      <canvas id="sphereCanvas"></canvas>
      <video id="screenPreview" autoplay muted playsinline></video>
      <div class="transcript-bar" id="transcript">
        VOICE LINK // STANDBY · Drücke „Anruf“ zum Reden oder „Bildschirm“ damit ich sehen kann.
      </div>
    </main>

    <!-- RIGHT SIDEBAR -->
    <aside class="side">
      <div class="box">
        <div class="box-title"><span>RADAR SCAN</span><span>ACTIVE</span></div>
        <canvas id="radarCanvas" width="240" height="165"></canvas>
      </div>

      <div class="box">
        <div class="box-title"><span>DIAGNOSTICS</span><span id="llmBadge">AUTO</span></div>
        <canvas id="waveCanvas" width="240" height="60"></canvas>
      </div>

      <div class="box" style="flex:1;overflow:hidden;">
        <div class="box-title"><span>GMAIL INBOX</span><span id="unreadCount">0</span></div>
        <div id="mailList">
          <div class="mail-item">
            <div class="mail-from">OFFLINE</div>
            <div class="mail-subj">Unten auf „Gmail“ tippen.</div>
          </div>
        </div>
      </div>
    </aside>

    <!-- BOTTOM DOCK -->
    <footer class="dock">
      <button class="btn" id="callBtn" onclick="toggleCallMode()">📞 Anruf</button>
      <button class="btn" id="micBtn" onclick="toggleMic()">🎤 Reden</button>
      <button class="btn" id="screenBtn" onclick="toggleScreenShare()">🖥️ Bildschirm</button>
      <button class="btn" id="gmailBtn" onclick="connectGmail()">✉️ Gmail</button>
      <input class="cmd-input" id="promptInput" type="text" placeholder="Befehl oder Frage an J.A.R.V.I.S. ..." onkeydown="if(event.key==='Enter') sendPrompt()" />
      <button class="btn" onclick="sendPrompt()">Send</button>
    </footer>
  </div>

  <!-- SETTINGS MODAL -->
  <div class="modal" id="settingsModal" onclick="if(event.target===this) closeSettings()">
    <div class="modal-card">
      <div class="box-title"><span>API-SCHLÜSSEL (LOKAL)</span><span>SECURE</span></div>
      <label>
        Gemini API Key (nötig für Bildschirm-Sehen / Vision)
        <input id="geminiKeyInput" type="password" placeholder="AIza..." />
      </label>
      <label>
        Groq API Key (optional, Text)
        <input id="groqKeyInput" type="password" placeholder="gsk_..." />
      </label>
      <label>
        Fish Audio API Key (optional)
        <input id="fishKeyInput" type="password" placeholder="fish_..." />
      </label>
      <div style="display:flex;gap:8px;justify-content:flex-end;margin-top:6px;">
        <button class="btn" onclick="closeSettings()">Abbrechen</button>
        <button class="btn active" onclick="saveSettings()">Speichern</button>
      </div>
    </div>
  </div>

  <script>
    const GMAIL_CLIENT_ID = "323882035476-2fn05q3ucmpst42k3l65nc9ji3sb0erp.apps.googleusercontent.com";
    const MAIL_KEY = "jarvis_gmail_cache_v1";
    const KEYS_STORAGE = "jarvis_api_keys_v1";

    let gmailTokenClient = null;
    let gmailAccessToken = null;
    let emails = JSON.parse(localStorage.getItem(MAIL_KEY) || "[]");

    let callMode = false;
    let listening = false;
    let recognition = null;
    let screenStream = null;

    let voiceAmp = 0;
    let targetAmp = 0;

    // --- 3D KERN + GOLDENE ZIELRINGE ---
    const sphereCanvas = document.getElementById("sphereCanvas");
    const sCtx = sphereCanvas.getContext("2d");
    const particles = [];
    const COUNT = 640;
    let rotX = 0.2, rotY = 0;
    let dragging = false, lastX = 0, lastY = 0;

    for (let i = 0; i < COUNT; i++) {
      const phi = Math.acos(1 - (2 * (i + 0.5)) / COUNT);
      const theta = Math.PI * (1 + Math.sqrt(5)) * i;
      const rScale = 0.55 + Math.random() * 0.48;
      particles.push({
        x: Math.sin(phi) * Math.cos(theta) * rScale,
        y: Math.cos(phi) * rScale,
        z: Math.sin(phi) * Math.sin(theta) * rScale,
        phase: Math.random() * Math.PI * 2
      });
    }

    sphereCanvas.addEventListener("pointerdown", e => {
      dragging = true; lastX = e.clientX; lastY = e.clientY;
    });
    window.addEventListener("pointermove", e => {
      if (!dragging) return;
      rotY += (e.clientX - lastX) * 0.008;
      rotX += (e.clientY - lastY) * 0.008;
      lastX = e.clientX; lastY = e.clientY;
    });
    window.addEventListener("pointerup", () => { dragging = false; });

    function resizeSphere() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const r = sphereCanvas.getBoundingClientRect();
      sphereCanvas.width = Math.max(1, r.width * dpr);
      sphereCanvas.height = Math.max(1, r.height * dpr);
      sCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    window.addEventListener("resize", resizeSphere);
    resizeSphere();

    // --- RADAR & WAVE ---
    const radarCanvas = document.getElementById("radarCanvas");
    const rCtx = radarCanvas.getContext("2d");
    const waveCanvas = document.getElementById("waveCanvas");
    const wCtx = waveCanvas.getContext("2d");
    let radarAngle = 0;

    function drawHUD() {
      const t = Date.now() * 0.001;
      const w = sphereCanvas.clientWidth;
      const h = sphereCanvas.clientHeight;
      const cx = w / 2, cy = h / 2;
      const baseR = Math.min(w, h) * 0.25;

      voiceAmp += (targetAmp - voiceAmp) * 0.14;
      if (targetAmp > 0.01) targetAmp *= 0.94;
      if (!dragging) rotY += callMode ? 0.012 : 0.0045;

      sCtx.clearRect(0, 0, w, h);

      // Glow im Kern
      const grad = sCtx.createRadialGradient(cx, cy, 4, cx, cy, baseR * 1.15);
      grad.addColorStop(0, callMode ? "rgba(56, 189, 248, 0.35)" : "rgba(56, 189, 248, 0.22)");
      grad.addColorStop(0.55, "rgba(14, 116, 194, 0.08)");
      grad.addColorStop(1, "rgba(0, 0, 0, 0)");
      sCtx.fillStyle = grad;
      sCtx.beginPath();
      sCtx.arc(cx, cy, baseR * 1.15, 0, Math.PI * 2);
      sCtx.fill();

      // Äußere goldene & blaue Zielringe wie im Screenshot
      const ringR = baseR * (1.28 + voiceAmp * 0.08);
      sCtx.save();
      sCtx.translate(cx, cy);

      // Dünner blauer Außenring
      sCtx.strokeStyle = "rgba(56, 189, 248, 0.4)";
      sCtx.lineWidth = 1;
      sCtx.beginPath();
      sCtx.arc(0, 0, ringR * 1.12, 0, Math.PI * 2);
      sCtx.stroke();

      // Rotierender goldener Haupt-Ring (Segmente)
      sCtx.rotate(t * 0.25);
      sCtx.strokeStyle = callMode ? "rgba(245, 185, 66, 0.95)" : "rgba(245, 185, 66, 0.72)";
      sCtx.lineWidth = 2;
      for (let i = 0; i < 6; i++) {
        const start = i * (Math.PI / 3) + 0.12;
        sCtx.beginPath();
        sCtx.arc(0, 0, ringR, start, start + 0.65);
        sCtx.stroke();
      }

      // Gegenläufige kleine Striche (Ticks)
      sCtx.rotate(-t * 0.45);
      sCtx.strokeStyle = "rgba(56, 189, 248, 0.65)";
      sCtx.lineWidth = 1.2;
      for (let i = 0; i < 36; i++) {
        const a = (i / 36) * Math.PI * 2;
        const inner = ringR * 0.88;
        const outer = ringR * (i % 3 === 0 ? 0.95 : 0.91);
        sCtx.beginPath();
        sCtx.moveTo(Math.cos(a) * inner, Math.sin(a) * inner);
        sCtx.lineTo(Math.cos(a) * outer, Math.sin(a) * outer);
        sCtx.stroke();
      }
      sCtx.restore();

      // 3D Partikel-Gehirn
      const cosX = Math.cos(rotX), sinX = Math.sin(rotX);
      const cosY = Math.cos(rotY), sinY = Math.sin(rotY);
      const pulse = 1 + voiceAmp * 0.25;

      const pts = particles.map(p => {
        const jitter = 1 + Math.sin(t * 3 + p.phase) * (0.025 + voiceAmp * 0.12);
        const x = p.x * baseR * pulse * jitter;
        const y = p.y * baseR * pulse * jitter;
        const z = p.z * baseR * pulse * jitter;

        const x1 = x * cosY - z * sinY;
        const z1 = z * cosY + x * sinY;
        const y2 = y * cosX - z1 * sinX;
        const z2 = z1 * cosX + y * sinX;
        const depth = (z2 + baseR * 1.4) / (baseR * 2.8);
        return { sx: cx + x1, sy: cy + y2, depth };
      }).sort((a, b) => a.depth - b.depth);

      for (const pt of pts) {
        const a = Math.max(0.18, Math.min(0.95, pt.depth));
        const sz = 0.9 + pt.depth * 1.9 + voiceAmp * 1.2;
        sCtx.fillStyle = pt.depth > 0.82
          ? `rgba(245, 224, 150, ${a})`
          : `rgba(56, 189, 248, ${a})`;
        sCtx.beginPath();
        sCtx.arc(pt.sx, pt.sy, sz, 0, Math.PI * 2);
        sCtx.fill();
      }

      // Radar
      const rw = radarCanvas.width, rh = radarCanvas.height;
      const rcx = rw / 2, rcy = rh / 2, rr = Math.min(rw, rh) * 0.42;
      rCtx.clearRect(0, 0, rw, rh);
      rCtx.strokeStyle = "rgba(56, 189, 248, 0.24)";
      [0.35, 0.7, 1].forEach(f => {
        rCtx.beginPath();
        rCtx.arc(rcx, rcy, rr * f, 0, Math.PI * 2);
        rCtx.stroke();
      });
      radarAngle += 0.03;
      rCtx.strokeStyle = "rgba(245, 185, 66, 0.85)";
      rCtx.beginPath();
      rCtx.moveTo(rcx, rcy);
      rCtx.lineTo(rcx + Math.cos(radarAngle) * rr, rcy + Math.sin(radarAngle) * rr);
      rCtx.stroke();

      // Wellenform
      const ww = waveCanvas.width, wh = waveCanvas.height;
      wCtx.clearRect(0, 0, ww, wh);
      wCtx.strokeStyle = callMode ? "#f5b942" : "#38bdf8";
      wCtx.lineWidth = 1.4;
      wCtx.beginPath();
      for (let x = 0; x < ww; x += 4) {
        const amp = 4 + voiceAmp * 20;
        const y = wh / 2 + Math.sin(x * 0.08 + t * 8) * amp * Math.sin((x / ww) * Math.PI);
        if (x === 0) wCtx.moveTo(x, y); else wCtx.lineTo(x, y);
      }
      wCtx.stroke();

      requestAnimationFrame(drawHUD);
    }
    drawHUD();

    // --- TELEMETRY & UHR ---
    const logLines = [];
    const sampleEvents = [
      "voice.query lock acquired",
      "neural.core sync ok",
      "token.stream latency 18ms",
      "vision.frame buffer ready",
      "audio.pipeline nominal",
      "oauth.gmail token active",
      "ring.servo calibrated"
    ];
    function pushLog(msg) {
      const ts = new Date().toLocaleTimeString("de-DE", { hour12: false });
      logLines.unshift(`[${ts}] ${msg}`);
      if (logLines.length > 22) logLines.pop();
      document.getElementById("telemetryLog").innerHTML = logLines.map(l => `<div>${escapeHtml(l)}</div>`).join("");
    }
    setInterval(() => {
      pushLog(sampleEvents[Math.floor(Math.random() * sampleEvents.length)]);
      const load = 32 + Math.floor(Math.random() * 28 + voiceAmp * 25);
      document.getElementById("vCore").textContent = load + "%";
      document.getElementById("bCore").style.width = load + "%";
    }, 1800);

    setInterval(() => {
      document.getElementById("clockText").textContent = new Date().toLocaleTimeString("de-DE", { hour12: false });
    }, 1000);

    function escapeHtml(s) {
      return String(s).replace(/[&<>"']/g, c => ({ "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;" }[c]));
    }

    function setTranscript(text) {
      document.getElementById("transcript").textContent = text;
    }

    function speakText(text) {
      targetAmp = 0.9;
      document.getElementById("vAudio").textContent = "SPEAKING";
      document.getElementById("bAudio").style.width = "88%";
      if (!("speechSynthesis" in window)) return;
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = "de-DE";
      u.onend = () => {
        targetAmp = 0;
        document.getElementById("vAudio").textContent = callMode ? "LIVE" : "IDLE";
        document.getElementById("bAudio").style.width = callMode ? "30%" : "12%";
        if (callMode && !listening) setTimeout(() => startMic(), 300);
      };
      window.speechSynthesis.speak(u);
    }

    function replyJarvis(text) {
      setTranscript("JARVIS: " + text);
      pushLog("jarvis.reply dispatched");
      speakText(text);
    }

    // --- BILDSCHIRM TEILEN (VISION) ---
    async function toggleScreenShare() {
      const video = document.getElementById("screenPreview");
      const btn = document.getElementById("screenBtn");
      const pill = document.getElementById("screenPill");

      if (screenStream) {
        screenStream.getTracks().forEach(t => t.stop());
        screenStream = null;
        video.srcObject = null;
        video.style.display = "none";
        btn.classList.remove("active");
        pill.textContent = "VISION: OFF";
        pill.classList.remove("live");
        document.getElementById("vVision").textContent = "OFFLINE";
        document.getElementById("bVision").style.width = "0%";
        pushLog("vision.feed stopped");
        return;
      }

      if (!navigator.mediaDevices?.getDisplayMedia) {
        replyJarvis("Bildschirmfreigabe wird von diesem Browser oder Gerät nicht unterstützt.");
        return;
      }

      try {
        screenStream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: false });
        video.srcObject = screenStream;
        video.style.display = "block";
        btn.classList.add("active");
        pill.textContent = "VISION: ON";
        pill.classList.add("live");
        document.getElementById("vVision").textContent = "ACTIVE";
        document.getElementById("bVision").style.width = "100%";
        pushLog("vision.feed connected");
        screenStream.getVideoTracks()[0].onended = () => {
          if (screenStream) toggleScreenShare();
        };
        replyJarvis("Bildschirm verbunden. Frag mich einfach, was du darauf siehst.");
      } catch (err) {
        replyJarvis("Bildschirmfreigabe abgebrochen.");
      }
    }

    function captureScreenBase64() {
      const video = document.getElementById("screenPreview");
      if (!screenStream || !video.videoWidth) return null;
      const c = document.createElement("canvas");
      const maxW = 1024;
      const scale = Math.min(1, maxW / video.videoWidth);
      c.width = Math.round(video.videoWidth * scale);
      c.height = Math.round(video.videoHeight * scale);
      c.getContext("2d").drawImage(video, 0, 0, c.width, c.height);
      return c.toDataURL("image/jpeg", 0.72).split(",")[1];
    }

    // --- CALL MODE & SPRACHEINGABE ---
    function toggleCallMode() {
      callMode = !callMode;
      const btn = document.getElementById("callBtn");
      const pill = document.getElementById("modePill");
      btn.classList.toggle("active", callMode);
      btn.textContent = callMode ? "📵 Beenden" : "📞 Anruf";
      pill.textContent = callMode ? "VOICE LIVE" : "STANDBY";
      pill.classList.toggle("live", callMode);
      if (callMode) {
        replyJarvis("Verbindung steht. Ich höre zu.");
      } else {
        recognition?.stop();
        replyJarvis("Verbindung beendet.");
      }
    }

    function toggleMic() {
      if (listening) {
        recognition?.stop();
      } else {
        startMic();
      }
    }

    function startMic() {
      const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
      if (!SR) {
        replyJarvis("Spracherkennung wird in diesem Browser nicht unterstützt.");
        return;
      }
      recognition = new SR();
      recognition.lang = "de-DE";
      recognition.onstart = () => {
        listening = true;
        targetAmp = 0.35;
        document.getElementById("micBtn").classList.add("active");
        document.getElementById("vAudio").textContent = "LISTEN";
        setTranscript("Ich höre zu ...");
      };
      recognition.onresult = (e) => {
        const text = e.results[0][0].transcript;
        document.getElementById("promptInput").value = text;
        sendPrompt();
      };
      recognition.onend = () => {
        listening = false;
        document.getElementById("micBtn").classList.remove("active");
      };
      try { recognition.start(); } catch {}
    }

    // --- GMAIL OAUTH ---
    function renderMails() {
      const list = document.getElementById("mailList");
      document.getElementById("unreadCount").textContent = String(emails.length);
      if (!emails.length) {
        list.innerHTML = `<div class="mail-item"><div class="mail-from">CLEAR</div><div class="mail-subj">Keine ungelesenen Mails.</div></div>`;
        return;
      }
      list.innerHTML = emails.map(m => `
        <div class="mail-item">
          <div class="mail-from">${escapeHtml(m.from)}</div>
          <div class="mail-subj">${escapeHtml(m.subject)}</div>
        </div>
      `).join("");
    }
    renderMails();

    function connectGmail() {
      if (!window.google?.accounts?.oauth2) {
        replyJarvis("Google-Login lädt noch. Kurz nochmal tippen.");
        return;
      }
      if (!gmailTokenClient) {
        gmailTokenClient = google.accounts.oauth2.initTokenClient({
          client_id: GMAIL_CLIENT_ID,
          scope: "https://www.googleapis.com/auth/gmail.readonly",
          callback: async (res) => {
            if (res.error) return replyJarvis("Gmail-Fehler: " + res.error);
            gmailAccessToken = res.access_token;
            document.getElementById("authState").textContent = "GMAIL: ONLINE";
            document.getElementById("gmailBtn").classList.add("active");
            await fetchLatestEmails();
          }
        });
      }
      gmailTokenClient.requestAccessToken({ prompt: gmailAccessToken ? "" : "consent" });
    }

    async function fetchLatestEmails() {
      if (!gmailAccessToken) return;
      try {
        const listRes = await fetch("https://gmail.googleapis.com/gmail/v1/users/me/messages?maxResults=5&q=is:unread", {
          headers: { Authorization: `Bearer ${gmailAccessToken}` }
        });
        const listData = await listRes.json();
        const ids = (listData.messages || []).map(m => m.id);
        if (!ids.length) {
          emails = [];
          localStorage.setItem(MAIL_KEY, "[]");
          renderMails();
          return replyJarvis("Du hast keine ungelesenen E-Mails.");
        }
        emails = await Promise.all(ids.map(async id => {
          const r = await fetch(`https://gmail.googleapis.com/gmail/v1/users/me/messages/${id}?format=metadata&metadataHeaders=From&metadataHeaders=Subject`, {
            headers: { Authorization: `Bearer ${gmailAccessToken}` }
          });
          const d = await r.json();
          const h = d.payload?.headers || [];
          const from = (h.find(x => x.name === "From")?.value || "Unbekannt").replace(/<.*>/, "").replace(/"/g, "").trim();
          const subject = h.find(x => x.name === "Subject")?.value || "Ohne Betreff";
          return { from, subject };
        }));
        localStorage.setItem(MAIL_KEY, JSON.stringify(emails));
        renderMails();
        replyJarvis(`${emails.length} ungelesene Mails geladen. Neueste von ${emails[0].from}: ${emails[0].subject}.`);
      } catch (err) {
        replyJarvis("Mail-Abruf fehlgeschlagen.");
      }
    }

    // --- KI ANTWORT (MIT SCREENSHOT-VISION) ---
    function getKeys() {
      return JSON.parse(localStorage.getItem(KEYS_STORAGE) || "{}");
    }

    async function sendPrompt() {
      const input = document.getElementById("promptInput");
      const query = input.value.trim();
      if (!query) return;
      input.value = "";
      setTranscript("DU: " + query);
      pushLog("voice.query -> llm");

      const keys = getKeys();
      const mailCtx = emails.length ? emails.map(m => `${m.from}: ${m.subject}`).join(" | ") : "Keine geladenen Mails.";
      const screenB64 = captureScreenBase64();

      try {
        if (keys.gemini) {
          document.get
