<!DOCTYPE html>
<html lang="de">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>J.A.R.V.I.S. // CALL LINK</title>
  <style>
    :root {
      --bg: #03060a;
      --cyan: #38bdf8;
      --cyan-bright: #38e8ff;
      --orange: #f59e0b;
      --green: #34d399;
      --text: #94a3b8;
      --bright: #e2e8f0;
      --panel-border: rgba(56, 189, 248, 0.22);
    }

    * { box-sizing: border-box; margin: 0; padding: 0; font-family: "Courier New", Courier, monospace; }

    body {
      min-height: 100vh;
      background-color: var(--bg);
      background-image:
        radial-gradient(circle at 50% 50%, rgba(14, 165, 233, 0.1) 0%, transparent 60%),
        radial-gradient(rgba(56, 189, 248, 0.14) 1px, transparent 1px);
      background-size: 100% 100%, 26px 26px;
      color: var(--text);
      overflow: hidden;
      user-select: none;
    }

    .top-bar {
      position: fixed;
      top: 14px; left: 20px; right: 20px;
      display: flex; justify-content: space-between; align-items: flex-start;
      z-index: 30; pointer-events: none; gap: 10px;
    }
    .top-bar > * { pointer-events: auto; }

    .brand-box { font-size: 0.85rem; font-weight: bold; letter-spacing: 0.14em; color: var(--bright); }
    .status-row { display: flex; gap: 6px; margin-top: 6px; font-size: 0.66rem; flex-wrap: wrap; }
    .badge {
      border: 1px solid var(--cyan);
      padding: 2px 7px; border-radius: 3px;
      color: var(--cyan); font-weight: bold;
    }
    .badge.active { background: rgba(56, 189, 248, 0.18); }
    .badge.live { border-color: var(--green); color: var(--green); background: rgba(52, 211, 153, 0.14); }

    .clock-box { text-align: right; font-size: 1rem; font-weight: bold; color: var(--bright); }
    .sys-ready {
      display: inline-block; font-size: 0.64rem; border: 1px solid var(--orange);
      color: var(--orange); padding: 2px 6px; margin-left: 6px; font-weight: bold;
    }

    .hud-container {
      position: fixed; inset: 0;
      display: grid; grid-template-columns: 260px 1fr 260px;
      padding: 74px 20px 104px 20px;
      pointer-events: none;
      z-index: 10;
    }
    @media (max-width: 920px) {
      .hud-container { grid-template-columns: 1fr; padding: 110px 14px 124px 14px; }
      .col-left, .col-right { display: none; }
    }

    .col-left, .col-right { display: flex; flex-direction: column; gap: 12px; pointer-events: auto; }

    .widget {
      background: rgba(4, 8, 15, 0.74);
      border-left: 2px solid var(--cyan);
      padding: 10px; font-size: 0.68rem;
    }
    .widget-title {
      font-size: 0.7rem; font-weight: bold; color: var(--bright);
      letter-spacing: 0.1em; margin-bottom: 8px;
      border-bottom: 1px solid var(--panel-border); padding-bottom: 3px;
    }

    .vitals-grid { display: flex; flex-direction: column; gap: 4px; }
    .vital-item { display: flex; justify-content: space-between; }
    .vital-val { color: var(--cyan); }

    .log-box {
      flex: 1; overflow-y: auto; max-height: 230px;
      font-size: 0.62rem; line-height: 1.45; color: var(--cyan);
    }
    .log-line { margin-bottom: 5px; word-break: break-word; }

    .radar-widget { display: flex; flex-direction: column; align-items: center; padding: 8px; }
    .radar-canvas { width: 96px; height: 96px; }

    .center-stage {
      position: fixed; inset: 0;
      display: flex; align-items: center; justify-content: center;
      z-index: 5; pointer-events: auto;
    }
    #canvas3d { width: 100vw; height: 100vh; display: block; cursor: grab; }
    #canvas3d:active { cursor: grabbing; }

    .bottom-dock {
      position: fixed; bottom: 14px; left: 50%; transform: translateX(-50%);
      width: min(740px, calc(100vw - 24px));
      background: rgba(5, 11, 21, 0.92);
      border: 1px solid var(--cyan);
      padding: 9px 12px; border-radius: 4px;
      display: flex; flex-direction: column; gap: 8px;
      z-index: 30; font-size: 0.72rem;
    }
    .dock-top { display: flex; justify-content: space-between; align-items: center; gap: 8px; flex-wrap: wrap; }
    .voice-status-text { color: var(--bright); font-weight: bold; flex: 1; min-width: 190px; line-height: 1.35; }

    .ctrl-btn {
      background: rgba(56, 189, 248, 0.15);
      border: 1px solid var(--cyan);
      color: var(--cyan); font-weight: bold;
      padding: 6px 10px; border-radius: 2px;
      cursor: pointer; font-size: 0.68rem;
    }
    .ctrl-btn:hover { background: rgba(56, 189, 248, 0.32); }
    .ctrl-btn.call-on {
      border-color: var(--green);
      color: var(--green);
      background: rgba(52, 211, 153, 0.16);
    }

    .cmd-row { display: flex; gap: 6px; }
    .cmd-row input {
      flex: 1; background: #03070e; border: 1px solid rgba(56, 189, 248, 0.35);
      color: var(--bright); padding: 6px 8px; font-size: 0.72rem; outline: none;
    }

    .api-btn {
      position: fixed; top: 14px; left: 50%; transform: translateX(-50%);
      z-index: 35; background: rgba(4, 8, 15, 0.92); border: 1px solid var(--orange);
      color: var(--orange); padding: 4px 10px; font-size: 0.65rem; font-weight: bold;
      cursor: pointer; border-radius: 2px;
    }

    .modal-bg {
      position: fixed; inset: 0; background: rgba(0, 0, 0, 0.82);
      display: none; align-items: center; justify-content: center; z-index: 50; padding: 14px;
    }
    .modal-bg.open { display: flex; }
    .modal {
      background: #060c16; border: 1px solid var(--cyan);
      padding: 16px; width: min(380px, 100%); border-radius: 4px;
      display: flex; flex-direction: column; gap: 8px;
    }
    .modal label { font-size: 0.65rem; color: var(--cyan); }
    .modal input, .modal select {
      background: #03060b; border: 1px solid rgba(56, 189, 248, 0.35);
      color: var(--bright); padding: 6px; font-size: 0.74rem; outline: none;
    }
  </style>
</head>
<body>

  <button class="api-btn" onclick="openSettings()">[ API &amp; STIMME ]</button>

  <header class="top-bar">
    <div class="brand-box">
      JARVIS // CALL LINK
      <div class="status-row">
        <span class="badge active">ONLINE</span>
        <span class="badge" id="callBadge">CALL: OFF</span>
        <span class="badge active" id="ttsBadge">VOICE: READY</span>
        <span class="badge" id="micBadge">[ STANDBY ]</span>
      </div>
    </div>
    <div class="clock-box">
      <span id="clockTime">00:00:00.00</span>
      <span class="sys-ready">[ SYS READY ]</span>
    </div>
  </header>

  <main class="hud-container">
    <div class="col-left">
      <div class="widget">
        <div class="widget-title">SYSTEM VITALS</div>
        <div class="vitals-grid">
          <div class="vital-item"><span>MODE</span><span class="vital-val" id="modeVal">STANDBY</span></div>
          <div class="vital-item"><span>STANDORT</span><span class="vital-val">GIESSEN</span></div>
          <div class="vital-item"><span>VOICE ENGINE</span><span class="vital-val" id="engineVal">BROWSER DE</span></div>
          <div class="vital-item"><span>LATENCY</span><span class="vital-val">0.8ms</span></div>
        </div>
      </div>

      <div class="widget" style="flex: 1; display: flex; flex-direction: column;">
        <div class="widget-title">TELEMETRY / LOGS</div>
        <div class="log-box" id="logBox"></div>
      </div>
    </div>

    <div class="center-stage">
      <canvas id="canvas3d"></canvas>
    </div>

    <div class="col-right">
      <div class="widget radar-widget">
        <div class="widget-title" style="width: 100%;">DIAGNOSTICS</div>
        <canvas class="radar-canvas" id="radarCanvas"></canvas>
      </div>

      <div class="widget" style="flex: 1; display: flex; flex-direction: column;">
        <div class="widget-title">KALENDER &amp; POSTFACH</div>
        <div class="log-box" id="inboxSummary"></div>
      </div>
    </div>
  </main>

  <footer class="bottom-dock">
    <div class="dock-top">
      <span class="voice-status-text" id="voiceStatus">Tippe auf „📞 Anruf starten“, damit Jarvis mit dir spricht.</span>
      <div style="display:flex; gap:6px; flex-wrap:wrap;">
        <button class="ctrl-btn" id="callBtn" onclick="toggleCallMode()">📞 Anruf starten</button>
        <button class="ctrl-btn" onclick="toggleMic()">🎤 Sprechen</button>
      </div>
    </div>
    <form class="cmd-row" onsubmit="onSubmit(event)">
      <input type="text" id="cmdInput" placeholder="Schreibe an Jarvis (er antwortet dir per Stimme)..." autocomplete="off" />
      <button type="submit" class="ctrl-btn">Senden</button>
    </form>
  </footer>

  <!-- Settings Modal -->
  <div class="modal-bg" id="settingsModal">
    <div class="modal">
      <div style="color:var(--cyan); font-weight:bold; font-size:0.8rem; border-bottom:1px solid var(--cyan); padding-bottom:4px;">KI &amp; STIMME</div>
      <label>KI-Anbieter</label>
      <select id="provider">
        <option value="groq">Groq (Free Tier)</option>
        <option value="gemini">Google Gemini (Free Tier)</option>
      </select>
      <label>KI API-Key</label>
      <input type="password" id="llmKey" placeholder="gsk_... oder AIza..." />
      <label>Fish Audio API-Key (optional)</label>
      <input type="password" id="fishKey" placeholder="Fish Audio Key..." />
      <label>Fish Audio Voice-ID (optional)</label>
      <input type="text" id="fishVoiceId" placeholder="reference_id..." />
      <div style="display:flex; justify-content:flex-end; gap:8px; margin-top:6px;">
        <button class="ctrl-btn" onclick="closeSettings()">Abbrechen</button>
        <button class="ctrl-btn" onclick="saveSettings()">Speichern</button>
      </div>
    </div>
  </div>

  <script>
    const CFG_KEY = "jarvis_call_cfg_v1";
    const EVT_KEY = "jarvis_call_ev_v1";
    const MAIL_KEY = "jarvis_call_mail_v1";

    let cfg = JSON.parse(localStorage.getItem(CFG_KEY) || '{"provider":"groq","llmKey":"","fishKey":"","fishVoiceId":""}');
    let events = JSON.parse(localStorage.getItem(EVT_KEY) || '[{"time":"17:00","title":"Training"},{"time":"20:30","title":"System Check"}]');
    let emails = JSON.parse(localStorage.getItem(MAIL_KEY) || '[{"from":"Klinik-Leitung","subject":"Schichtplan & Raumplan","unread":true},{"from":"Cloud-Ops","subject":"API-Quota Bericht","unread":true}]');

    let isSpeaking = false;
    let speechPhase = 0;
    let callActive = false;
    let audioUnlocked = false;
    let availableVoices = [];

    function loadVoices() {
      if ("speechSynthesis" in window) {
        availableVoices = window.speechSynthesis.getVoices() || [];
      }
    }
    loadVoices();
    if ("speechSynthesis" in window) {
      window.speechSynthesis.onvoiceschanged = loadVoices;
    }

    function updateEngineLabel() {
      document.getElementById("engineVal").textContent = cfg.fishKey ? "FISH + DE" : "BROWSER DE";
    }
    updateEngineLabel();

    function renderSideSummary() {
      const box = document.getElementById("inboxSummary");
      const evHtml = events.map(e => `<div>• [KAL] ${escapeHtml(e.time)} – ${escapeHtml(e.title)}</div>`).join("");
      const mailHtml = emails.map(m => `<div>• [MAIL] ${escapeHtml(m.from)}: ${escapeHtml(m.subject)}</div>`).join("");
      box.innerHTML = `<div style="color:var(--bright); margin-bottom:4px;">TERMINE (${events.length}):</div>${evHtml || "<div>Keine</div>"}<div style="color:var(--bright); margin:6px 0 4px;">E-MAILS (${emails.length}):</div>${mailHtml || "<div>Keine</div>"}`;
    }
    renderSideSummary();

    function addLog(text) {
      const box = document.getElementById("logBox");
      const div = document.createElement("div");
      div.className = "log-line";
      div.textContent = `${new Date().toLocaleTimeString("de-DE")} ${text}`;
      box.appendChild(div);
      box.scrollTop = box.scrollHeight;
    }
    addLog("CALL LINK INITIALIZED");

    function escapeHtml(s) {
      return String(s).replace(/[&<>"']/g, c => ({ "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;" }[c]));
    }

    // 3D Particle Sphere
    const canvas = document.getElementById("canvas3d");
    const ctx = canvas.getContext("2d");
    let rotX = 0.45, rotY = 0.45, isDragging = false, prevX = 0, prevY = 0;
    const particles = [];
    for (let i = 0; i < 1100; i++) {
      const u = Math.random(), v = Math.random();
      const theta = u * Math.PI * 2;
      const phi = Math.acos(2 * v - 1);
      particles.push({
        x: Math.sin(phi) * Math.cos(theta),
        y: Math.sin(phi) * Math.sin(theta),
        z: Math.cos(phi),
        phase: Math.random() * Math.PI * 2,
        size: 0.7 + Math.random() * 1.3
      });
    }

    function resize3d() { canvas.width = window.innerWidth; canvas.height = window.innerHeight; }
    window.addEventListener("resize", resize3d);
    resize3d();

    canvas.addEventListener("pointerdown", e => { isDragging = true; prevX = e.clientX; prevY = e.clientY; });
    window.addEventListener("pointermove", e => {
      if (!isDragging) return;
      rotY += (e.clientX - prevX) * 0.006;
      rotX += (e.clientY - prevY) * 0.006;
      prevX = e.clientX; prevY = e.clientY;
    });
    window.addEventListener("pointerup", () => { isDragging = false; });

    function drawSphere() {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      const cx = canvas.width / 2, cy = canvas.height / 2;

      if (isSpeaking) speechPhase += 0.3;
      const voiceOpen = isSpeaking
        ? (0.2 + Math.abs(Math.sin(speechPhase)) * 0.44 + Math.abs(Math.cos(speechPhase * 1.8)) * 0.16)
        : (Math.sin(Date.now() * 0.002) * 0.02);
      const baseR = Math.min(canvas.width, canvas.height) * 0.21 * (1 + voiceOpen * 0.35);

      ctx.strokeStyle = isSpeaking ? "rgba(56, 232, 255, 0.6)" : "rgba(56, 189, 248, 0.24)";
      ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.arc(cx, cy, baseR * 1.35, 0, Math.PI * 2); ctx.stroke();

      const cosX = Math.cos(rotX), sinX = Math.sin(rotX);
      const cosY = Math.cos(rotY), sinY = Math.sin(rotY);

      particles.forEach(p => {
        const radialSpread = 1 + voiceOpen * (0.26 + 0.24 * Math.sin(speechPhase + p.phase));
        let px3 = p.x * radialSpread, py3 = p.y * radialSpread, pz3 = p.z * radialSpread;
        let x1 = px3 * cosY - pz3 * sinY, z1 = px3 * sinY + pz3 * cosY;
        let y1 = py3 * cosX - z1 * sinX, z2 = py3 * sinX + z1 * cosX;
        const persp = 360 / (360 + z2 * baseR);
        const sx = cx + x1 * baseR * persp;
        const sy = cy + y1 * baseR * persp;
        const alpha = Math.max(0.15, (z2 + 1.3) / 2.4);

        ctx.fillStyle = isSpeaking ? `rgba(56, 232, 255, ${alpha})` : `rgba(56, 189, 248, ${alpha * 0.85})`;
        ctx.beginPath();
        ctx.arc(sx, sy, p.size * persp, 0, Math.PI * 2);
        ctx.fill();
      });

      if (!isDragging) rotY += isSpeaking ? 0.015 : 0.0025;
      requestAnimationFrame(drawSphere);
    }
    drawSphere();

    // Radar
    const rCanvas = document.getElementById("radarCanvas");
    const rCtx = rCanvas.getContext("2d");
    function drawRadar() {
      rCtx.clearRect(0, 0, 96, 96);
      rCtx.strokeStyle = "rgba(56, 189, 248, 0.35)";
      rCtx.beginPath(); rCtx.arc(48, 48, 40, 0, Math.PI * 2); rCtx.stroke();
      rCtx.beginPath(); rCtx.arc(48, 48, 20, 0, Math.PI * 2); rCtx.stroke();
      const ang = Date.now() * 0.003;
      rCtx.strokeStyle = "#38e8ff";
      rCtx.beginPath(); rCtx.moveTo(48, 48); rCtx.lineTo(48 + Math.cos(ang) * 40, 48 + Math.sin(ang) * 40); rCtx.stroke();
      requestAnimationFrame(drawRadar);
    }
    drawRadar();

    // Clock
    setInterval(() => {
      const n = new Date();
      const cs = String(Math.floor(n.getMilliseconds() / 10)).padStart(2, "0");
      document.getElementById("clockTime").textContent = `${n.toLocaleTimeString("de-DE")}.${cs}`;
    }, 50);

    // Satzweise Browser-Sprachausgabe (sehr stabil auf Safari/iPad/Chrome)
    function speakBrowserChunks(text, onDone) {
      if (!("speechSynthesis" in window)) {
        if (onDone) onDone();
        return;
      }
      loadVoices();
      window.speechSynthesis.cancel();

      const chunks = text
        .replace(/\s+/g, " ")
        .match(/[^.!?]+[.!?]?/g)
        ?.map(s => s.trim())
        .filter(Boolean) || [text];

      const deVoice = availableVoices.find(v => v.lang.toLowerCase().startsWith("de"));
      let idx = 0;

      function nextChunk() {
        if (idx >= chunks.length) {
          if (onDone) onDone();
          return;
        }
        const utter = new SpeechSynthesisUtterance(chunks[idx++]);
        utter.lang = "de-DE";
        utter.rate = 1.02;
        if (deVoice) utter.voice = deVoice;
        utter.onend = nextChunk;
        utter.onerror = nextChunk;
        try {
          window.speechSynthesis.speak(utter);
        } catch {
          nextChunk();
        }
      }
      nextChunk();
    }

    async function speakOut(text) {
      audioUnlocked = true;
      isSpeaking = true;
      document.getElementById("ttsBadge").textContent = "VOICE: SPEAKING";

      const finishSpeech = () => {
        isSpeaking = false;
        document.getElementById("ttsBadge").textContent = "VOICE: READY";
        if (callActive) {
          startMicOnce(true);
        }
      };

      if (cfg.fishKey) {
        try {
          const payload = { text, format: "mp3" };
          if (cfg.fishVoiceId) payload.reference_id = cfg.fishVoiceId;
          const res = await fetch("https://api.fish.audio/v1/tts", {
            method: "POST",
            headers: {
              "Authorization": `Bearer ${cfg.fishKey}`,
              "Content-Type": "application/json",
              "model": "s3-pro-free"
            },
            body: JSON.stringify(payload)
          });
          if (!res.ok) throw new Error(`Fish HTTP ${res.status}`);
          const url = URL.createObjectURL(await res.blob());
          const audio = new Audio(url);
          audio.onended = () => { URL.revokeObjectURL(url); finishSpeech(); };
          audio.onerror = () => { URL.revokeObjectURL(url); speakBrowserChunks(text, finishSpeech); };
          await audio.play();
          return;
        } catch (err) {
          addLog("FISH FALLBACK -> BROWSER VOICE: " + err.message);
        }
      }

      speakBrowserChunks(text, finishSpeech);
    }

    function replyJarvis(text) {
      document.getElementById("voiceStatus").textContent = "Jarvis: " + text;
      addLog("JARVIS: " + text);
      speakOut(text);
    }

    function toggleCallMode() {
      audioUnlocked = true;
      callActive = !callActive;
      const btn = document.getElementById("callBtn");
      const badge = document.getElementById("callBadge");
      if (callActive) {
        btn.classList.add("call-on");
        btn.textContent = "📵 Anruf beenden";
        badge.textContent = "CALL: LIVE";
        badge.classList.add("live");
        document.getElementById("modeVal").textContent = "CALL LIVE";
        replyJarvis("Verbindung steht. Ich höre dir zu.");
      } else {
        btn.classList.remove("call-on");
        btn.textContent = "📞 Anruf starten";
        badge.textContent = "CALL: OFF";
        badge.classList.remove("live");
        document.getElementById("modeVal").textContent = "STANDBY";
        if (rec && listening) {
          try { rec.stop(); } catch {}
        }
        if ("speechSynthesis" in window) {
          try { window.speechSynthesis.cancel(); } catch {}
        }
        isSpeaking = false;
        document.getElementById("ttsBadge").textContent = "VOICE: READY";
      }
    }

    async function handleCommand(raw) {
      const text = raw.trim();
      if (!text) return;
      addLog("DU: " + text);

      const lower = text.toLowerCase();
      const checksMail = lower.includes("e-mail") || lower.includes("email") || lower.includes("mail") || lower.includes("postfach");
      const checksCal = lower.includes("kalender") || lower.includes("termin");

      if ((checksMail || checksCal) && !cfg.llmKey) {
        const parts = [];
        if (checksMail) {
          parts.push(emails.length ? `Du hast ${emails.length} Nachrichten: ${emails.map(m => `${m.from} (${m.subject})`).join(", ")}.` : "Keine neuen E-Mails.");
        }
        if (checksCal) {
          parts.push(events.length ? `Im Kalender stehen: ${events.map(e => `${e.time} Uhr ${e.title}`).join(", ")}.` : "Keine Termine eingetragen.");
        }
        replyJarvis(parts.join(" "));
        return;
      }

      if (!cfg.llmKey) {
        replyJarvis("Kein KI-Key hinterlegt. Tippe oben auf API und Stimme, um deinen kostenlosen Groq- oder Gemini-Key einzutragen.");
        return;
      }

      const sys = `Du bist J.A.R.V.I.S. in einem Telefonat. Antworte natürlich, kurz und gesprochen klingend auf Deutsch (ohne Markdown-Sterne oder Aufzählungszeichen, damit es sich gut vorlesen lässt).
Aktuelle Uhrzeit: ${new Date().toLocaleTimeString("de-DE")}.
Kalender: ${JSON.stringify(events)}.
E-Mails: ${JSON.stringify(emails)}.
Wenn der Nutzer einen Termin anlegt, hänge am Ende exakt an: ACTION_EVENT:{"title":"...","time":"HH:MM"}`;

      try {
        let answer = "";
        if (cfg.provider === "groq") {
          const r = await fetch("https://api.groq.com/openai/v1/chat/completions", {
            method: "POST",
            headers: { "Content-Type": "application/json", "Authorization": `Bearer ${cfg.llmKey}` },
            body: JSON.stringify({
              model: "openai/gpt-oss-120b",
              messages: [{ role: "system", content: sys }, { role: "user", content: text }],
              temperature: 0.6
            })
          });
          const d = await r.json();
          if (d.error) throw new Error(d.error.message);
          answer = d.choices[0].message.content;
        } else {
          const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(cfg.llmKey)}`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ contents: [{ parts: [{ text: `${sys}\n\n${text}` }] }] })
          });
          const d = await r.json();
          if (d.error) throw new Error(d.error.message);
          answer = d.candidates[0].content.parts[0].text;
        }

        const m = answer.match(/ACTION_EVENT:\s*(\{.*?\})/);
        if (m) {
          try {
            const p = JSON.parse(m[1]);
            events.push({ title: p.title || "Termin", time: p.time || "17:00" });
            localStorage.setItem(EVT_KEY, JSON.stringify(events));
            renderSideSummary();
          } catch {}
          answer = answer.replace(/ACTION_EVENT:\s*\{.*?\}/g, "").trim();
        }

        replyJarvis(answer);
      } catch (err) {
        replyJarvis("Es gab ein Problem mit der KI-Verbindung: " + err.message);
      }
    }

    function onSubmit(e) {
      e.preventDefault();
      audioUnlocked = true;
      loadVoices();
      const inp = document.getElementById("cmdInput");
      handleCommand(inp.value);
      inp.value = "";
    }

    let rec, listening = false;
    function startMicOnce(fromCallAuto = false) {
      const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
      if (!SR) {
        if (!fromCallAuto) {
          replyJarvis("Spracherkennung ist hier im Browser nicht verfügbar. Nutze gerne das Textfeld unten – ich antworte dir trotzdem per Stimme.");
        }
        return;
      }
      if (!rec) {
        rec = new SR();
        rec.lang = "de-DE";
        rec.interimResults = false;
        rec.onresult = e => {
          const spoken = e.results[0][0].transcript;
          handleCommand(spoken);
        };
        rec.onend = () => {
          listening = false;
          document.getElementById("micBadge").textContent = "[ STANDBY ]";
        };
        rec.onerror = () => {
          listening = false;
          document.getElementById("micBadge").textContent = "[ STANDBY ]";
        };
      }
      if (!listening) {
        try {
          listening = true;
          document.getElementById("micBadge").textContent = "[ LISTENING ]";
          document.getElementById("voiceStatus").textContent = "Höre zu...";
          rec.start();
        } catch {
          listening = false;
        }
      }
    }

    function toggleMic() {
      audioUnlocked = true;
      loadVoices();
      if (listening && rec) {
        try { rec.stop(); } catch {}
        return;
      }
      startMicOnce(false);
    }

    function openSettings() {
      document.getElementById("provider").value = cfg.provider;
      document.getElementById("llmKey").value = cfg.llmKey;
      document.getElementById("fishKey").value = cfg.fishKey;
      document.getElementById("fishVoiceId").value = cfg.fishVoiceId;
      document.getElementById("settingsModal").classList.add("open");
    }
    function closeSettings() { document.getElementById("settingsModal").classList.remove("open"); }
    function saveSettings() {
      cfg = {
        provider: document.getElementById("provider").value,
        llmKey: document.getElementById("llmKey").value.trim(),
        fishKey: document.getElementById("fishKey").value.trim(),
        fishVoiceId: document.getElementById("fishVoiceId").value.trim()
      };
      localStorage.setItem(CFG_KEY, JSON.stringify(cfg));
      updateEngineLabel();
      closeSettings();
      replyJarvis("Einstellungen gespeichert.");
    }
  </script>
</body>
</html>
