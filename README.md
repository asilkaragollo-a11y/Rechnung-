<!DOCTYPE html>
<html lang="de">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>J.A.R.V.I.S.</title>
  <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
  <style>
    :root {
      --bg: #05070c;
      --cyan: #7dd3fc;
      --bright: #e2e8f0;
      --muted: #64748b;
      --panel: rgba(7, 12, 20, 0.88);
      --border: rgba(148, 184, 235, 0.22);
    }

    * { box-sizing: border-box; margin: 0; padding: 0; font-family: "Segoe UI", system-ui, sans-serif; }

    body {
      min-height: 100vh;
      background-color: var(--bg);
      background-image: radial-gradient(rgba(148, 184, 235, 0.24) 1px, transparent 1px);
      background-size: 20px 20px;
      color: var(--bright);
      overflow: hidden;
      position: relative;
    }

    /* Minimal top controls */
    .top-strip {
      position: fixed;
      top: 14px;
      left: 16px;
      right: 16px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 8px;
      z-index: 30;
      pointer-events: none;
    }
    .top-strip > * { pointer-events: auto; }

    button, input, select {
      background: rgba(9, 15, 26, 0.82);
      border: 1px solid var(--border);
      color: var(--bright);
      border-radius: 8px;
      padding: 7px 11px;
      font-size: 0.82rem;
      outline: none;
      backdrop-filter: blur(6px);
    }
    button { cursor: pointer; font-weight: 600; }
    button:hover { border-color: var(--cyan); color: var(--cyan); }

    /* Center JARVIS Circle (starts centered, moves/scales cleanly when opened) */
    .jarvis-stage {
      position: fixed;
      inset: 0;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      z-index: 15;
      pointer-events: none;
      transition: all 0.55s cubic-bezier(0.22, 1, 0.36, 1);
    }
    .jarvis-stage.docked {
      inset: auto;
      top: 56px;
      left: 50%;
      transform: translateX(-50%);
    }

    .jarvis-ring {
      width: 154px;
      height: 154px;
      border-radius: 50%;
      border: 1px solid rgba(186, 214, 255, 0.35);
      background: radial-gradient(circle, rgba(30, 52, 82, 0.35) 0%, rgba(5, 8, 14, 0.92) 72%);
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      pointer-events: auto;
      cursor: pointer;
      position: relative;
      box-shadow: 0 0 35px rgba(125, 211, 252, 0.12);
      transition: transform 0.35s ease, border-color 0.3s ease, box-shadow 0.3s ease;
    }
    .jarvis-stage.docked .jarvis-ring {
      width: 108px;
      height: 108px;
    }

    .jarvis-ring::before {
      content: "";
      position: absolute;
      inset: -6px;
      border-radius: 50%;
      border: 1px dashed rgba(148, 184, 235, 0.28);
      animation: spinSlow 24s linear infinite;
    }
    .jarvis-ring.speaking {
      border-color: var(--cyan);
      box-shadow: 0 0 42px rgba(125, 211, 252, 0.45);
      transform: scale(1.05);
    }

    @keyframes spinSlow { to { transform: rotate(360deg); } }

    .j-label { font-size: 0.92rem; letter-spacing: 0.24em; font-weight: 700; }
    .jarvis-stage.docked .j-label { font-size: 0.72rem; letter-spacing: 0.18em; }
    .j-clock { font-size: 1.35rem; font-weight: 600; color: var(--cyan); margin-top: 3px; }
    .jarvis-stage.docked .j-clock { font-size: 0.95rem; }
    .j-hint { font-size: 0.68rem; color: var(--muted); margin-top: 4px; }
    .jarvis-stage.docked .j-hint { display: none; }

    /* Opened HUD (hidden until "Jarvis öffne dich" or click) */
    .opened-hud {
      position: fixed;
      inset: 0;
      opacity: 0;
      pointer-events: none;
      transition: opacity 0.45s ease;
      z-index: 10;
    }
    .opened-hud.open {
      opacity: 1;
      pointer-events: auto;
    }

    /* Custom Dark Map like video */
    #mapWrap {
      position: fixed;
      inset: 0;
      z-index: 5;
    }
    #map { width: 100%; height: 100%; background: #070b12; }

    /* Gives a clean dark slate + dot-grid aesthetic over tiles */
    .leaflet-tile-pane {
      filter: grayscale(100%) invert(94%) contrast(125%) brightness(62%);
    }

    /* Compact floating command bar at bottom when open */
    .cmd-dock {
      position: fixed;
      left: 50%;
      bottom: 18px;
      transform: translateX(-50%);
      width: min(560px, calc(100vw - 24px));
      background: var(--panel);
      border: 1px solid var(--border);
      border-radius: 12px;
      padding: 10px;
      z-index: 20;
      backdrop-filter: blur(10px);
    }
    .reply-line {
      font-size: 0.84rem;
      color: var(--cyan);
      margin-bottom: 8px;
      max-height: 68px;
      overflow-y: auto;
    }
    .cmd-form { display: flex; gap: 7px; }
    .cmd-form input { flex: 1; }

    /* Bottom-right rotating ring like video */
    .corner-ring {
      position: fixed;
      right: 20px;
      bottom: 86px;
      width: 78px;
      height: 78px;
      border-radius: 50%;
      border: 1px dashed rgba(148, 184, 235, 0.35);
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 0.65rem;
      letter-spacing: 0.14em;
      color: var(--muted);
      pointer-events: none;
      animation: spinSlow 20s linear infinite;
      z-index: 18;
    }

    /* Optional schematic popup */
    .doc-popup {
      position: fixed;
      left: 20px;
      top: 64px;
      width: min(440px, calc(100vw - 32px));
      background: var(--panel);
      border: 1px solid var(--cyan);
      border-radius: 10px;
      padding: 10px;
      z-index: 25;
      display: none;
    }
    .doc-popup.open { display: block; }

    /* Settings Modal */
    .modal-bg {
      position: fixed;
      inset: 0;
      background: rgba(0, 0, 0, 0.72);
      display: none;
      align-items: center;
      justify-content: center;
      padding: 16px;
      z-index: 50;
    }
    .modal-bg.open { display: flex; }
    .modal {
      width: 100%;
      max-width: 440px;
      background: #080f1c;
      border: 1px solid var(--cyan);
      border-radius: 12px;
      padding: 18px;
      display: flex;
      flex-direction: column;
      gap: 9px;
    }
    .modal label { font-size: 0.76rem; color: var(--muted); }
  </style>
</head>
<body>
  <div class="top-strip">
    <div style="display:flex; gap:6px; flex-wrap:wrap;">
      <button onclick="toggleOpenState()">Jarvis öffnen / schließen</button>
      <button onclick="openDoc('esp32')">ESP32 Plan</button>
      <button onclick="openDoc('hospital')">Krankenhaus</button>
    </div>
    <div style="display:flex; gap:6px;">
      <button onclick="enableAudio()">🔊 Ton</button>
      <button onclick="openSettings()">API-Key &amp; Stimme</button>
    </div>
  </div>

  <!-- Minimal Center JARVIS Circle -->
  <div class="jarvis-stage" id="jarvisStage">
    <div class="jarvis-ring" id="jarvisRing" onclick="toggleOpenState()">
      <div class="j-label">JARVIS</div>
      <div class="j-clock" id="clockText">--:--</div>
      <div class="j-hint">„Jarvis, öffne dich“</div>
    </div>
  </div>

  <!-- Opened View -->
  <div class="opened-hud" id="openedHud">
    <div id="mapWrap"><div id="map"></div></div>
    <div class="corner-ring">HUD</div>

    <div class="doc-popup" id="docPopup">
      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
        <span id="docTitle" style="font-size:0.78rem; color:var(--cyan); font-weight:700;">PLAN</span>
        <button style="padding:2px 8px; font-size:0.72rem;" onclick="closeDoc()">✕</button>
      </div>
      <div id="docBody"></div>
    </div>

    <div class="cmd-dock">
      <div class="reply-line" id="replyLine">Bereit. Sage „Jarvis, öffne dich“ oder nenne einen Ort / Termin.</div>
      <form class="cmd-form" onsubmit="handleSubmit(event)">
        <input type="text" id="cmdInput" placeholder="Befehl eingeben oder sprechen..." autocomplete="off" />
        <button type="submit">Senden</button>
        <button type="button" onclick="toggleMic()">🎤</button>
      </form>
    </div>
  </div>

  <!-- Settings Modal -->
  <div class="modal-bg" id="settingsModal">
    <div class="modal">
      <div style="font-weight:700; color:var(--cyan);">KI &amp; Fish Audio konfigurieren</div>
      <label>LLM-Anbieter</label>
      <select id="llmProvider">
        <option value="groq">Groq (Free Tier)</option>
        <option value="gemini">Google Gemini (Free Tier)</option>
      </select>
      <label>LLM API-Key</label>
      <input type="password" id="llmKey" placeholder="gsk_... oder AIza..." />

      <label>Fish Audio API-Key</label>
      <input type="password" id="fishKey" placeholder="Fish Audio API Key..." />
      <label>Fish Audio Voice-ID (reference_id, optional)</label>
      <input type="text" id="fishVoiceId" placeholder="z. B. Voice-ID von fish.audio" />
      <label>Fish Audio Modell</label>
      <select id="fishModel">
        <option value="s3-pro-free">s3-pro-free</option>
        <option value="s2.1-pro-free">s2.1-pro-free</option>
        <option value="s3-pro">s3-pro</option>
      </select>

      <div style="display:flex; justify-content:flex-end; gap:8px; margin-top:6px;">
        <button onclick="closeSettings()">Abbrechen</button>
        <button onclick="saveSettings()">Speichern</button>
      </div>
    </div>
  </div>

  <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
  <script>
    const CFG_KEY = "jarvis_clean_cfg_v1";
    const EVT_KEY = "jarvis_clean_ev_v1";

    let cfg = JSON.parse(localStorage.getItem(CFG_KEY) || '{"llmProvider":"groq","llmKey":"","fishKey":"","fishVoiceId":"","fishModel":"s3-pro-free"}');
    let events = JSON.parse(localStorage.getItem(EVT_KEY) || "[]");
    let isOpen = false;
    let audioUnlocked = false;

    const PLACES = {
      "london": [51.5074, -0.1278, 12],
      "paris": [48.8566, 2.3522, 12],
      "edinburgh": [55.9533, -3.1883, 12],
      "gießen": [50.5841, 8.6784, 13],
      "giessen": [50.5841, 8.6784, 13],
      "berlin": [52.52, 13.405, 12],
      "new york": [40.7128, -74.006, 12]
    };

    const map = L.map("map", { zoomControl: false, attributionControl: false }).setView([51.5074, -0.1278], 11);
    L.tileLayer("https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png").addTo(map);
    const pin = L.circleMarker([51.5074, -0.1278], { radius: 6, color: "#7dd3fc", fillColor: "#7dd3fc", fillOpacity: 0.85 }).addTo(map);

    function setOpenState(open) {
      isOpen = open;
      document.getElementById("jarvisStage").classList.toggle("docked", isOpen);
      document.getElementById("openedHud").classList.toggle("open", isOpen);
      setTimeout(() => map.invalidateSize(), 250);
    }
    function toggleOpenState() { setOpenState(!isOpen); }

    function focusCity(name) {
      const k = (name || "").toLowerCase().trim();
      const p = PLACES[k];
      if (!p) return false;
      map.flyTo([p[0], p[1]], p[2], { duration: 1.1 });
      pin.setLatLng([p[0], p[1]]);
      return true;
    }

    function openDoc(kind) {
      setOpenState(true);
      const pop = document.getElementById("docPopup");
      const title = document.getElementById("docTitle");
      const body = document.getElementById("docBody");
      if (kind === "hospital") {
        title.textContent = "KRANKENHAUS PLAN";
        body.innerHTML = `<svg viewBox="0 0 400 180" style="width:100%; background:#050911; border-radius:6px;">
          <rect x="15" y="15" width="175" height="68" fill="none" stroke="#7dd3fc"/>
          <text x="24" y="34" fill="#7dd3fc" font-size="10">NOTAUFNAHME</text>
          <rect x="210" y="15" width="175" height="68" fill="none" stroke="#94a3b8"/>
          <text x="219" y="34" fill="#e2e8f0" font-size="10">INTENSIVSTATION</text>
          <rect x="15" y="96" width="175" height="68" fill="none" stroke="#94a3b8"/>
          <text x="24" y="115" fill="#e2e8f0" font-size="10">OP-BEREICH</text>
          <rect x="210" y="96" width="175" height="68" fill="none" stroke="#7dd3fc"/>
          <text x="219" y="115" fill="#7dd3fc" font-size="10">NOTSTROM / O2</text>
        </svg>`;
      } else {
        title.textContent = "ESP32 SCHALTPLAN";
        body.innerHTML = `<svg viewBox="0 0 400 180" style="width:100%; background:#050911; border-radius:6px;">
          <rect x="135" y="25" width="130" height="130" rx="6" fill="none" stroke="#7dd3fc"/>
          <text x="200" y="46" text-anchor="middle" fill="#7dd3fc" font-size="11">ESP32</text>
          <line x1="50" y1="70" x2="135" y2="70" stroke="#7dd3fc"/>
          <text x="12" y="74" fill="#e2e8f0" font-size="9">3V3 / 5V</text>
          <line x1="50" y1="115" x2="135" y2="115" stroke="#94a3b8"/>
          <text x="12" y="119" fill="#94a3b8" font-size="9">SDA / SCL</text>
          <line x1="265" y1="92" x2="350" y2="92" stroke="#7dd3fc"/>
          <text x="355" y="96" fill="#7dd3fc" font-size="9">GND</text>
        </svg>`;
      }
      pop.classList.add("open");
    }
    function closeDoc() { document.getElementById("docPopup").classList.remove("open"); }

    function openSettings() {
      document.getElementById("llmProvider").value = cfg.llmProvider;
      document.getElementById("llmKey").value = cfg.llmKey;
      document.getElementById("fishKey").value = cfg.fishKey;
      document.getElementById("fishVoiceId").value = cfg.fishVoiceId;
      document.getElementById("fishModel").value = cfg.fishModel || "s3-pro-free";
      document.getElementById("settingsModal").classList.add("open");
    }
    function closeSettings() { document.getElementById("settingsModal").classList.remove("open"); }
    function saveSettings() {
      cfg = {
        llmProvider: document.getElementById("llmProvider").value,
        llmKey: document.getElementById("llmKey").value.trim(),
        fishKey: document.getElementById("fishKey").value.trim(),
        fishVoiceId: document.getElementById("fishVoiceId").value.trim(),
        fishModel: document.getElementById("fishModel").value
      };
      localStorage.setItem(CFG_KEY, JSON.stringify(cfg));
      closeSettings();
      respond("Einstellungen gespeichert.");
    }

    function enableAudio() {
      audioUnlocked = true;
      if ("speechSynthesis" in window) {
        const u = new SpeechSynthesisUtterance("Bereit.");
        u.lang = "de-DE";
        window.speechSynthesis.speak(u);
      }
      document.getElementById("replyLine").textContent = "Ton aktiviert.";
    }

    async function speakWithFishOrFallback(text) {
      audioUnlocked = true;
      const ring = document.getElementById("jarvisRing");
      ring.classList.add("speaking");
      const stopAnim = () => ring.classList.remove("speaking");

      if (cfg.fishKey) {
        try {
          const body = { text, format: "mp3" };
          if (cfg.fishVoiceId) body.reference_id = cfg.fishVoiceId;

          const res = await fetch("https://api.fish.audio/v1/tts", {
            method: "POST",
            headers: {
              "Authorization": `Bearer ${cfg.fishKey}`,
              "Content-Type": "application/json",
              "model": cfg.fishModel || "s3-pro-free"
            },
            body: JSON.stringify(body)
          });

          if (!res.ok) throw new Error(`Fish Audio HTTP ${res.status}`);
          const blob = await res.blob();
          const url = URL.createObjectURL(blob);
          const audio = new Audio(url);
          audio.onended = () => { URL.revokeObjectURL(url); stopAnim(); };
          audio.onerror = stopAnim;
          await audio.play();
          return;
        } catch (err) {
          console.warn("Fish Audio fallback:", err);
        }
      }

      if ("speechSynthesis" in window) {
        window.speechSynthesis.cancel();
        const u = new SpeechSynthesisUtterance(text);
        u.lang = "de-DE";
        u.onend = stopAnim;
        u.onerror = stopAnim;
        window.speechSynthesis.speak(u);
      } else {
        stopAnim();
      }
    }

    function respond(text) {
      document.getElementById("replyLine").textContent = text;
      speakWithFishOrFallback(text);
    }

    function addEventItem(title, time) {
      events.push({ title: title || "Termin", time: time || "17:00" });
      localStorage.setItem(EVT_KEY, JSON.stringify(events));
    }

    async function processInput(raw) {
      const text = raw.trim();
      if (!text) return;
      const lower = text.toLowerCase();

      if (lower.includes("öffne dich") || lower.includes("oeffne dich") || lower === "jarvis öffne") {
        setOpenState(true);
        respond("Selbstverständlich, mein Herr.");
        return;
      }
      if (lower.includes("schließe dich") || lower.includes("schliesse dich")) {
        setOpenState(false);
        respond("Ziehe mich zurück.");
        return;
      }
      for (const c of Object.keys(PLACES)) {
        if (lower.includes(c)) {
          setOpenState(true);
          focusCity(c);
          respond(`Karte auf ${c.charAt(0).toUpperCase() + c.slice(1)} ausgerichtet.`);
          return;
        }
      }
      if (lower.includes("krankenhaus")) {
        openDoc("hospital");
        respond("Krankenhausplan geöffnet.");
        return;
      }
      if (lower.includes("schaltplan") || lower.includes("esp32")) {
        openDoc("esp32");
        respond("Schaltplan geöffnet.");
        return;
      }

      if (!cfg.llmKey) {
        respond("Bitte hinterlege oben rechts deinen kostenlosen LLM-API-Key.");
        return;
      }

      const sys = `Du bist J.A.R.V.I.S. Antworte kurz und präzise auf Deutsch.
Aktuelle Uhrzeit: ${new Date().toLocaleTimeString("de-DE")}. Termine: ${JSON.stringify(events)}.
Wenn der Nutzer einen Termin anlegt, hänge exakt an: ACTION_EVENT:{"title":"...","time":"HH:MM"}`;

      try {
        let out = "";
        if (cfg.llmProvider === "groq") {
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
          out = d.choices[0].message.content;
        } else {
          const u = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(cfg.llmKey)}`;
          const r = await fetch(u, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ contents: [{ parts: [{ text: `${sys}\n\n${text}` }] }] })
          });
          const d = await r.json();
          if (d.error) throw new Error(d.error.message);
          out = d.candidates[0].content.parts[0].text;
        }

        const m = out.match(/ACTION_EVENT:\s*(\{.*?\})/);
        if (m) {
          try {
            const p = JSON.parse(m[1]);
            addEventItem(p.title, p.time);
          } catch {}
          out = out.replace(/ACTION_EVENT:\s*\{.*?\}/g, "").trim();
        }
        respond(out);
      } catch (e) {
        respond(`Fehler: ${e.message}`);
      }
    }

    function handleSubmit(e) {
      e.preventDefault();
      enableAudio();
      const inp = document.getElementById("cmdInput");
      processInput(inp.value);
      inp.value = "";
    }

    let rec, listening = false;
    function toggleMic() {
      enableAudio();
      const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
      if (!SR) return respond("Spracherkennung hier nicht verfügbar – bitte eintippen.");
      if (!rec) {
        rec = new SR();
        rec.lang = "de-DE";
        rec.onresult = e => processInput(e.results[0][0].transcript);
        rec.onend = () => { listening = false; };
      }
      if (!listening) { listening = true; rec.start(); } else { rec.stop(); }
    }

    setInterval(() => {
      document.getElementById("clockText").textContent = new Date().toLocaleTimeString("de-DE", { hour: "2-digit", minute: "2-digit" });
    }, 1000);
    document.getElementById("clockText").textContent = new Date().toLocaleTimeString("de-DE", { hour: "2-digit", minute: "2-digit" });
  </script>
</body>
</html>
