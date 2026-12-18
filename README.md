<!DOCTYPE html>
<html lang="de">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
  <title>J.A.R.V.I.S. — HUD</title>
  <script src="https://accounts.google.com/gsi/client" async defer></script>
  <style>
    :root {
      --bg: #050912;
      --panel: rgba(8, 18, 34, 0.78);
      --border: rgba(56, 189, 248, 0.28);
      --cyan: #38bdf8;
      --cyan-soft: rgba(56, 189, 248, 0.16);
      --text: #e2f1ff;
      --muted: #7da2c4;
      --ok: #34d399;
      --warn: #fbbf24;
    }

    * { box-sizing: border-box; -webkit-tap-highlight-color: transparent; }

    html, body {
      margin: 0;
      padding: 0;
      width: 100%;
      height: 100%;
      background: radial-gradient(circle at 50% 42%, #0c223d 0%, var(--bg) 68%);
      color: var(--text);
      font-family: -apple-system, BlinkMacSystemFont, "SF Pro Display", "Segoe UI", Roboto, sans-serif;
      overflow: hidden;
    }

    .app {
      display: grid;
      grid-template-columns: 260px 1fr 260px;
      grid-template-rows: 58px 1fr 84px;
      width: 100%;
      height: 100%;
      gap: 10px;
      padding: 10px;
    }

    .panel {
      background: var(--panel);
      border: 1px solid var(--border);
      border-radius: 16px;
      backdrop-filter: blur(14px);
      box-shadow: 0 0 30px rgba(2, 132, 199, 0.08);
    }

    header.panel {
      grid-column: 1 / -1;
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 0 18px;
    }

    .brand {
      display: flex;
      align-items: center;
      gap: 10px;
      letter-spacing: 0.18em;
      font-weight: 700;
      font-size: 15px;
      color: var(--cyan);
    }

    .pulse-dot {
      width: 10px;
      height: 10px;
      border-radius: 50%;
      background: var(--ok);
      box-shadow: 0 0 12px var(--ok);
    }

    .status-group {
      display: flex;
      align-items: center;
      gap: 14px;
      font-size: 12px;
      color: var(--muted);
    }

    .sidebar {
      padding: 14px;
      display: flex;
      flex-direction: column;
      gap: 12px;
      overflow-y: auto;
    }

    .section-title {
      font-size: 11px;
      letter-spacing: 0.14em;
      text-transform: uppercase;
      color: var(--cyan);
      margin-bottom: 6px;
    }

    #radarCanvas {
      width: 100%;
      aspect-ratio: 1 / 1;
      border-radius: 12px;
      background: rgba(3, 10, 22, 0.8);
      border: 1px solid rgba(56, 189, 248, 0.18);
    }

    .metric {
      display: flex;
      justify-content: space-between;
      font-size: 12px;
      padding: 6px 0;
      border-bottom: 1px solid rgba(148, 163, 184, 0.12);
    }

    .mail-item {
      padding: 8px 10px;
      border-radius: 10px;
      background: rgba(15, 33, 60, 0.65);
      border: 1px solid rgba(56, 189, 248, 0.14);
      font-size: 12px;
      margin-bottom: 7px;
    }

    .mail-from { font-weight: 600; color: var(--cyan); }
    .mail-subj { color: var(--text); margin-top: 2px; }

    .stage {
      position: relative;
      display: flex;
      flex-direction: column;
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

    .call-overlay {
      position: absolute;
      top: 16px;
      left: 50%;
      transform: translateX(-50%);
      padding: 6px 14px;
      border-radius: 999px;
      background: rgba(4, 15, 30, 0.82);
      border: 1px solid var(--border);
      font-size: 12px;
      letter-spacing: 0.08em;
      color: var(--cyan);
      pointer-events: none;
    }

    .transcript {
      position: absolute;
      bottom: 14px;
      left: 16px;
      right: 16px;
      max-height: 110px;
      overflow-y: auto;
      padding: 10px 14px;
      border-radius: 12px;
      background: rgba(4, 12, 24, 0.78);
      border: 1px solid rgba(56, 189, 248, 0.2);
      font-size: 13px;
      line-height: 1.45;
    }

    .dock.panel {
      grid-column: 1 / -1;
      display: flex;
      align-items: center;
      gap: 10px;
      padding: 12px 16px;
    }

    .ctrl-btn {
      border: 1px solid var(--border);
      background: var(--cyan-soft);
      color: var(--text);
      padding: 10px 14px;
      border-radius: 12px;
      font-size: 13px;
      font-weight: 600;
      cursor: pointer;
      white-space: nowrap;
    }

    .ctrl-btn.active {
      background: rgba(52, 211, 153, 0.22);
      border-color: var(--ok);
      color: #d1fae5;
    }

    .prompt-input {
      flex: 1;
      min-width: 120px;
      padding: 11px 14px;
      border-radius: 12px;
      border: 1px solid var(--border);
      background: rgba(3, 10, 22, 0.85);
      color: var(--text);
      font-size: 14px;
      outline: none;
    }

    .settings-modal {
      position: fixed;
      inset: 0;
      background: rgba(2, 6, 14, 0.75);
      display: none;
      align-items: center;
      justify-content: center;
      z-index: 50;
      padding: 16px;
    }

    .settings-modal.open { display: flex; }

    .settings-card {
      width: 100%;
      max-width: 440px;
      padding: 20px;
      display: flex;
      flex-direction: column;
      gap: 12px;
    }

    .settings-card label {
      font-size: 12px;
      color: var(--muted);
      display: flex;
      flex-direction: column;
      gap: 5px;
    }

    .settings-card input {
      padding: 9px 12px;
      border-radius: 10px;
      border: 1px solid var(--border);
      background: rgba(3, 10, 22, 0.9);
      color: var(--text);
    }

    @media (max-width: 980px) {
      .app {
        grid-template-columns: 1fr;
        grid-template-rows: 54px 1fr auto 76px;
      }
      .sidebar { display: none; }
      .sidebar.mobile-visible {
        display: flex;
        position: fixed;
        inset: 68px 12px 96px 12px;
        z-index: 30;
      }
    }
  </style>
</head>
<body>
  <div class="app">
    <header class="panel">
      <div class="brand">
        <span class="pulse-dot" id="statusDot"></span>
        <span>J.A.R.V.I.S.</span>
      </div>
      <div class="status-group">
        <span id="clockText">--:--:--</span>
        <span id="authState">Gmail: Offline</span>
        <button class="ctrl-btn" onclick="openSettings()">⚙️ Keys</button>
      </div>
    </header>

    <aside class="panel sidebar" id="leftSidebar">
      <div>
        <div class="section-title">Radar &amp; Telemetrie</div>
        <canvas id="radarCanvas" width="240" height="240"></canvas>
      </div>
      <div>
        <div class="section-title">Systemstatus</div>
        <div class="metric"><span>Audio-Kern</span><span id="audioMode">Idle</span></div>
        <div class="metric"><span>LLM-Engine</span><span id="llmMode">Auto</span></div>
        <div class="metric"><span>Ungelesen</span><span id="unreadCount">0</span></div>
      </div>
    </aside>

    <main class="panel stage">
      <div class="call-overlay" id="callOverlay">STANDBY · SPHÄRE INTERAKTIV</div>
      <canvas id="sphereCanvas"></canvas>
      <div class="transcript" id="transcript">System bereit. Verbinde Gmail oder starte einen Anruf.</div>
    </main>

    <aside class="panel sidebar" id="rightSidebar">
      <div class="section-title">Posteingang (Gmail)</div>
      <div id="mailList">
        <div class="mail-item">
          <div class="mail-from">Noch nicht verbunden</div>
          <div class="mail-subj">Tippe unten auf „✉️ Gmail“, um ungelesene Mails zu laden.</div>
        </div>
      </div>
    </aside>

    <footer class="panel dock">
      <button class="ctrl-btn" id="callBtn" onclick="toggleCallMode()">📞 Anruf starten</button>
      <button class="ctrl-btn" id="micBtn" onclick="toggleMic()">🎤 Sprechen</button>
      <button class="ctrl-btn" id="gmailBtn" onclick="connectGmail()">✉️ Gmail</button>
      <input class="prompt-input" id="promptInput" type="text" placeholder="Frag J.A.R.V.I.S. nach Mails, Terminen oder Aufgaben..." onkeydown="if(event.key==='Enter') sendPrompt()" />
      <button class="ctrl-btn" onclick="sendPrompt()">Senden</button>
    </footer>
  </div>

  <div class="settings-modal" id="settingsModal" onclick="if(event.target===this) closeSettings()">
    <div class="panel settings-card">
      <div class="section-title">API-Schlüssel (lokal im Browser)</div>
      <label>
        Groq API Key (optional)
        <input id="groqKeyInput" type="password" placeholder="gsk_..." />
      </label>
      <label>
        Gemini API Key (optional)
        <input id="geminiKeyInput" type="password" placeholder="AIza..." />
      </label>
      <label>
        Fish Audio API Key (optional)
        <input id="fishKeyInput" type="password" placeholder="fish_..." />
      </label>
      <div style="display:flex; gap:10px; justify-content:flex-end; margin-top:6px;">
        <button class="ctrl-btn" onclick="closeSettings()">Abbrechen</button>
        <button class="ctrl-btn active" onclick="saveSettings()">Speichern</button>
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
    let voiceAmplitude = 0;
    let targetAmplitude = 0;

    // --- 3D Partikel-Sphäre ---
    const sphereCanvas = document.getElementById("sphereCanvas");
    const sCtx = sphereCanvas.getContext("2d");
    const particles = [];
    const PARTICLE_COUNT = 520;
    let rotX = 0.25, rotY = 0;
    let dragging = false, lastX = 0, lastY = 0;

    for (let i = 0; i < PARTICLE_COUNT; i++) {
      const phi = Math.acos(1 - (2 * (i + 0.5)) / PARTICLE_COUNT);
      const theta = Math.PI * (1 + Math.sqrt(5)) * i;
      particles.push({
        x: Math.sin(phi) * Math.cos(theta),
        y: Math.cos(phi),
        z: Math.sin(phi) * Math.sin(theta),
        phase: Math.random() * Math.PI * 2
      });
    }

    sphereCanvas.addEventListener("pointerdown", (e) => {
      dragging = true;
      lastX = e.clientX;
      lastY = e.clientY;
    });
    window.addEventListener("pointermove", (e) => {
      if (!dragging) return;
      rotY += (e.clientX - lastX) * 0.008;
      rotX += (e.clientY - lastY) * 0.008;
      lastX = e.clientX;
      lastY = e.clientY;
    });
    window.addEventListener("pointerup", () => { dragging = false; });

    function resizeCanvases() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = sphereCanvas.getBoundingClientRect();
      sphereCanvas.width = Math.max(1, rect.width * dpr);
      sphereCanvas.height = Math.max(1, rect.height * dpr);
      sCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    window.addEventListener("resize", resizeCanvases);
    resizeCanvases();

    // --- Radar ---
    const radarCanvas = document.getElementById("radarCanvas");
    const rCtx = radarCanvas.getContext("2d");
    let radarAngle = 0;

    function drawRadar() {
      const w = radarCanvas.width, h = radarCanvas.height;
      const cx = w / 2, cy = h / 2, r = w * 0.44;
      rCtx.clearRect(0, 0, w, h);
      rCtx.strokeStyle = "rgba(56, 189, 248, 0.25)";
      [0.33, 0.66, 1].forEach(f => {
        rCtx.beginPath();
        rCtx.arc(cx, cy, r * f, 0, Math.PI * 2);
        rCtx.stroke();
      });
      radarAngle += 0.025;
      rCtx.beginPath();
      rCtx.moveTo(cx, cy);
      rCtx.lineTo(cx + Math.cos(radarAngle) * r, cy + Math.sin(radarAngle) * r);
      rCtx.strokeStyle = "rgba(56, 189, 248, 0.85)";
      rCtx.stroke();
    }

    function animate() {
      const w = sphereCanvas.clientWidth, h = sphereCanvas.clientHeight;
      const cx = w / 2, cy = h / 2;
      const baseRadius = Math.min(w, h) * 0.28;

      voiceAmplitude += (targetAmplitude - voiceAmplitude) * 0.14;
      if (targetAmplitude > 0.02) targetAmplitude *= 0.94;

      if (!dragging) rotY += callMode ? 0.014 : 0.005;

      sCtx.clearRect(0, 0, w, h);

      const cosX = Math.cos(rotX), sinX = Math.sin(rotX);
      const cosY = Math.cos(rotY), sinY = Math.sin(rotY);
      const pulse = 1 + voiceAmplitude * 0.28 + (callMode ? Math.sin(Date.now() * 0.004) * 0.02 : 0);

      const projected = particles.map(p => {
        const wave = 1 + Math.sin(Date.now() * 0.004 + p.phase) * 0.03 * (1 + voiceAmplitude * 4);
        let x = p.x * baseRadius * pulse * wave;
        let y = p.y * baseRadius * pulse * wave;
        let z = p.z * baseRadius * pulse * wave;

        const x1 = x * cosY - z * sinY;
        const z1 = z * cosY + x * sinY;
        const y2 = y * cosX - z1 * sinX;
        const z2 = z1 * cosX + y * sinX;

        const depth = (z2 + baseRadius * 1.6) / (baseRadius * 3.2);
        return { sx: cx + x1, sy: cy + y2, depth };
      }).sort((a, b) => a.depth - b.depth);

      for (const pt of projected) {
        const alpha = Math.max(0.15, Math.min(0.95, pt.depth));
        const size = 1.2 + pt.depth * 2.2 + voiceAmplitude * 1.6;
        sCtx.fillStyle = callMode
          ? `rgba(52, 211, 153, ${alpha})`
          : `rgba(56, 189, 248, ${alpha})`;
        sCtx.beginPath();
        sCtx.arc(pt.sx, pt.sy, size, 0, Math.PI * 2);
        sCtx.fill();
      }

      drawRadar();
      requestAnimationFrame(animate);
    }
    animate();

    // --- UI & Uhr ---
    function updateClock() {
      document.getElementById("clockText").textContent =
        new Date().toLocaleTimeString("de-DE", { hour12: false });
    }
    setInterval(updateClock, 1000);
    updateClock();

    function renderSideSummary() {
      const list = document.getElementById("mailList");
      document.getElementById("unreadCount").textContent = String(emails.length);
      if (!emails.length) {
        list.innerHTML = `<div class="mail-item"><div class="mail-from">Posteingang leer</div><div class="mail-subj">Keine ungelesenen E-Mails gefunden.</div></div>`;
        return;
      }
      list.innerHTML = emails.map(m => `
        <div class="mail-item">
          <div class="mail-from">${escapeHtml(m.from)}</div>
          <div class="mail-subj">${escapeHtml(m.subject)}</div>
        </div>
      `).join("");
    }
    renderSideSummary();

    function escapeHtml(s) {
      return String(s).replace(/[&<>"']/g, c => ({ "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;" }[c]));
    }

    function setTranscript(text) {
      document.getElementById("transcript").textContent = text;
    }

    function speakText(text) {
      targetAmplitude = 0.85;
      document.getElementById("audioMode").textContent = "TTS";
      if (!("speechSynthesis" in window)) return;
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = "de-DE";
      utter.onend = () => {
        targetAmplitude = 0;
        document.getElementById("audioMode").textContent = callMode ? "Call-Idle" : "Idle";
      };
      window.speechSynthesis.speak(utter);
    }

    function replyJarvis(text) {
      setTranscript("J.A.R.V.I.S.: " + text);
      speakText(text);
    }

    // --- Gmail OAuth & API ---
    function connectGmail() {
      if (!window.google?.accounts?.oauth2) {
        replyJarvis("Google-Login lädt noch. Versuche es in zwei Sekunden erneut.");
        return;
      }
      if (!gmailTokenClient) {
        gmailTokenClient = google.accounts.oauth2.initTokenClient({
          client_id: GMAIL_CLIENT_ID,
          scope: "https://www.googleapis.com/auth/gmail.readonly",
          callback: async (tokenResponse) => {
            if (tokenResponse.error) {
              replyJarvis("Gmail-Login fehlgeschlagen: " + tokenResponse.error);
              return;
            }
            gmailAccessToken = tokenResponse.access_token;
            document.getElementById("authState").textContent = "Gmail: Verbunden";
            document.getElementById("gmailBtn").textContent = "✉️ Gmail OK";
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
        const listRes = await fetch(
          "https://gmail.googleapis.com/gmail/v1/users/me/messages?maxResults=5&q=is:unread",
          { headers: { Authorization: `Bearer ${gmailAccessToken}` } }
        );
        const listData = await listRes.json();
        const ids = (listData.messages || []).map(m => m.id);

        if (!ids.length) {
          emails = [];
          localStorage.setItem(MAIL_KEY, JSON.stringify(emails));
          renderSideSummary();
          replyJarvis("Du hast aktuell keine ungelesenen E-Mails.");
          return;
        }

        const details = await Promise.all(
          ids.map(async (id) => {
            const r = await fetch(
              `https://gmail.googleapis.com/gmail/v1/users/me/messages/${id}?format=metadata&metadataHeaders=From&metadataHeaders=Subject`,
              { headers: { Authorization: `Bearer ${gmailAccessToken}` } }
            );
            const d = await r.json();
            const headers = d.payload?.headers || [];
            const fromRaw = headers.find(h => h.name === "From")?.value || "Unbekannt";
            const subject = headers.find(h => h.name === "Subject")?.value || "Ohne Betreff";
            const from = fromRaw.replace(/<.*>/, "").replace(/"/g, "").trim() || fromRaw;
            return { from, subject, unread: true };
          })
        );

        emails = details;
        localStorage.setItem(MAIL_KEY, JSON.stringify(emails));
        renderSideSummary();
        replyJarvis(`Ich habe ${emails.length} ungelesene E-Mails geladen. Zuletzt von ${emails[0].from}: ${emails[0].subject}.`);
      } catch (err) {
        replyJarvis("Konnte E-Mails nicht laden: " + err.message);
      }
    }

    // --- Call Mode & Spracheingabe ---
    function toggleCallMode() {
      callMode = !callMode;
      const btn = document.getElementById("callBtn");
      btn.classList.toggle("active", callMode);
      btn.textContent = callMode ? "📵 Beenden" : "📞 Anruf starten";
      document.getElementById("callOverlay").textContent = callMode
        ? "AKTIVER ANRUF · LIVE-MODUS"
        : "STANDBY · SPHÄRE INTERAKTIV";
      replyJarvis(callMode ? "Leitung steht. Wie kann ich helfen?" : "Anruf beendet.");
    }

    function toggleMic() {
      const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
      if (!SR) {
        replyJarvis("Spracherkennung wird in diesem Browser nicht unterstützt.");
        return;
      }
      if (listening) {
        recognition?.stop();
        return;
      }
      recognition = new SR();
      recognition.lang = "de-DE";
      recognition.onstart = () => {
        listening = true;
        document.getElementById("micBtn").classList.add("active");
        setTranscript("Ich höre zu...");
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
      recognition.start();
    }

    // --- LLM-Antwort mit Mail-Kontext ---
    function getKeys() {
      return JSON.parse(localStorage.getItem(KEYS_STORAGE) || "{}");
    }

    async function sendPrompt() {
      const input = document.getElementById("promptInput");
      const query = input.value.trim();
      if (!query) return;
      input.value = "";
      setTranscript("Du: " + query);

      const mailContext = emails.length
        ? emails.map((m, i) => `${i + 1}. ${m.from}: ${m.subject}`).join(" | ")
        : "Keine geladenen E-Mails.";

      const keys = getKeys();

      try {
        if (keys.gemini) {
          document.getElementById("llmMode").textContent = "Gemini";
          const res = await fetch(
            `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(keys.gemini)}`,
            {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                contents: [{
                  parts: [{
                    text: `Du bist J.A.R.V.I.S., antworte kurz und präzise auf Deutsch. Ungelesene Mails: ${mailContext}. Frage: ${query}`
                  }]
                }]
              })
            }
          );
          const data = await res.json();
          const answer = data.candidates?.[0]?.content?.parts?.[0]?.text;
          if (answer) return replyJarvis(answer);
        }

        if (keys.groq) {
          document.getElementById("llmMode").textContent = "Groq";
          const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "Authorization": `Bearer ${keys.groq}`
            },
            body: JSON.stringify({
              model: "llama-3.3-70b-versatile",
              messages: [
                { role: "system", content: `Du bist J.A.R.V.I.S. Ungelesene Mails: ${mailContext}` },
                { role: "user", content: query }
              ]
            })
          });
          const data = await res.json();
          const answer = data.choices?.[0]?.message?.content;
          if (answer) return replyJarvis(answer);
        }
      } catch (err) {
        replyJarvis("API-Fehler: " + err.message);
        return;
      }

      if (/mail|mails|e-mail|postfach|ungelesen/i.test(query)) {
        if (!emails.length) return replyJarvis("Es sind noch keine E-Mails geladen. Verbinde zuerst Gmail.");
        return replyJarvis(`Du hast ${emails.length} ungelesene Mails: ` + emails.map(m => `${m.from} (${m.subject})`).join(", "));
      }
      replyJarvis("Lokalmodus aktiv: Hinterlege unter Keys einen Gemini- oder Groq-Schlüssel für freie Antworten.");
    }

    // --- Keys-Modal ---
    function openSettings() {
      const k = getKeys();
      document.getElementById("groqKeyInput").value = k.groq || "";
      document.getElementById("geminiKeyInput").value = k.gemini || "";
      document.getElementById("fishKeyInput").value = k.fish || "";
      document.getElementById("settingsModal").classList.add("open");
    }
    function closeSettings() {
      document.getElementById("settingsModal").classList.remove("open");
    }
    function saveSettings() {
      localStorage.setItem(KEYS_STORAGE, JSON.stringify({
        groq: document.getElementById("groqKeyInput").value.trim(),
        gemini: document.getElementById("geminiKeyInput").value.trim(),
        fish: document.getElementById("fishKeyInput").value.trim()
      }));
      closeSettings();
      replyJarvis("Schlüssel lokal gespeichert.");
    }
  </script>
</body>
</html>
