<!DOCTYPE html>
<html lang="de">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>J.A.R.V.I.S. // Tactical HUD</title>
  <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
  <style>
    :root {
      --bg: #05080f;
      --panel: rgba(9, 16, 28, 0.84);
      --border: rgba(120, 180, 255, 0.24);
      --cyan: #67e8f9;
      --blue: #38bdf8;
      --text: #eef6ff;
      --muted: #7f95b0;
    }

    * { box-sizing: border-box; margin: 0; padding: 0; font-family: "Segoe UI", system-ui, sans-serif; }

    body {
      min-height: 100vh;
      background-color: var(--bg);
      background-image: radial-gradient(rgba(148, 184, 235, 0.22) 1px, transparent 1px);
      background-size: 22px 22px;
      color: var(--text);
      overflow-x: hidden;
      padding: 16px;
    }

    /* Top Bar */
    .top-bar {
      display: flex;
      flex-wrap: wrap;
      justify-content: space-between;
      align-items: center;
      gap: 10px;
      margin-bottom: 14px;
      position: relative;
      z-index: 5;
    }

    .brand-group { display: flex; align-items: center; gap: 12px; }
    .brand { font-size: 1.25rem; font-weight: 700; letter-spacing: 0.28em; color: var(--text); }
    .pill {
      font-size: 0.75rem;
      color: var(--cyan);
      background: rgba(103, 232, 249, 0.08);
      border: 1px solid rgba(103, 232, 249, 0.28);
      padding: 4px 10px;
      border-radius: 999px;
    }

    .top-actions { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }

    button, select, input {
      background: rgba(12, 22, 38, 0.9);
      border: 1px solid var(--border);
      color: var(--text);
      border-radius: 8px;
      padding: 8px 12px;
      font-size: 0.86rem;
      outline: none;
    }

    button { cursor: pointer; font-weight: 600; transition: 0.15s ease; }
    button:hover { border-color: var(--cyan); background: rgba(103, 232, 249, 0.14); }
    .btn-accent { border-color: var(--cyan); color: var(--cyan); }

    /* Center Hero like Video */
    .hero-center {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      margin: 8px auto 16px;
      position: relative;
      z-index: 4;
    }

    .jarvis-core {
      width: 148px;
      height: 148px;
      border-radius: 50%;
      border: 1px solid rgba(148, 196, 255, 0.35);
      background: radial-gradient(circle, rgba(30, 58, 95, 0.38) 0%, rgba(6, 11, 20, 0.92) 72%);
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      box-shadow: 0 0 36px rgba(56, 189, 248, 0.14);
      position: relative;
    }

    .jarvis-core.speaking {
      border-color: var(--cyan);
      box-shadow: 0 0 42px rgba(103, 232, 249, 0.45);
    }

    .jarvis-title { font-size: 0.95rem; letter-spacing: 0.24em; font-weight: 700; color: var(--text); }
    .jarvis-clock { font-size: 1.35rem; font-weight: 600; margin-top: 4px; color: var(--cyan); }
    .jarvis-sub { font-size: 0.72rem; color: var(--muted); margin-top: 3px; }

    /* Workspace Grid */
    .workspace {
      display: grid;
      grid-template-columns: 1.35fr 1fr;
      gap: 14px;
      max-width: 1380px;
      margin: 0 auto;
      position: relative;
      z-index: 4;
    }

    @media (max-width: 980px) { .workspace { grid-template-columns: 1fr; } }

    .panel {
      background: var(--panel);
      border: 1px solid var(--border);
      border-radius: 12px;
      padding: 14px;
      backdrop-filter: blur(8px);
    }

    .panel-head {
      display: flex;
      justify-content: space-between;
      align-items: center;
      font-size: 0.78rem;
      letter-spacing: 0.14em;
      text-transform: uppercase;
      color: var(--muted);
      margin-bottom: 10px;
      padding-bottom: 8px;
      border-bottom: 1px solid rgba(120, 180, 255, 0.14);
    }

    /* Map */
    #map {
      width: 100%;
      height: 330px;
      border-radius: 10px;
      overflow: hidden;
      border: 1px solid rgba(120, 180, 255, 0.2);
      background: #070d18;
    }

    .leaflet-tile-pane { filter: invert(100%) hue-rotate(180deg) brightness(86%) contrast(108%); }

    /* Chat */
    .chat-box {
      height: 215px;
      overflow-y: auto;
      background: rgba(4, 9, 17, 0.75);
      border: 1px solid rgba(120, 180, 255, 0.15);
      border-radius: 10px;
      padding: 10px;
      margin-bottom: 10px;
      font-size: 0.88rem;
      line-height: 1.45;
    }

    .msg-j { color: var(--cyan); margin-bottom: 8px; }
    .msg-u { color: #dbeafe; margin-bottom: 8px; }

    .input-row { display: flex; gap: 8px; }
    .input-row input { flex: 1; }

    /* Sub-cards inside right column */
    .sub-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 12px;
      margin-top: 12px;
    }
    @media (max-width: 600px) { .sub-grid { grid-template-columns: 1fr; } }

    .event-list { list-style: none; display: flex; flex-direction: column; gap: 7px; max-height: 135px; overflow-y: auto; }
    .event-item {
      display: flex; justify-content: space-between; align-items: center;
      background: rgba(103, 232, 249, 0.06); border-left: 2px solid var(--cyan);
      padding: 7px 9px; border-radius: 6px; font-size: 0.82rem;
    }

    /* Floating Viewer Window (like schematic window in video) */
    .viewer-window {
      position: fixed;
      right: 24px;
      bottom: 24px;
      width: min(540px, calc(100vw - 32px));
      background: rgba(8, 15, 27, 0.96);
      border: 1px solid rgba(103, 232, 249, 0.55);
      border-radius: 12px;
      box-shadow: 0 18px 50px rgba(0, 0, 0, 0.75);
      z-index: 30;
      display: none;
      flex-direction: column;
      overflow: hidden;
    }
    .viewer-window.open { display: flex; }

    .viewer-bar {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 9px 12px;
      background: rgba(16, 31, 52, 0.95);
      border-bottom: 1px solid rgba(103, 232, 249, 0.25);
      font-size: 0.8rem;
      color: var(--cyan);
      letter-spacing: 0.08em;
    }

    .viewer-body { padding: 12px; max-height: 62vh; overflow: auto; }

    /* Bottom-right rotating HUD ring like video */
    .hud-radar {
      position: fixed;
      right: 22px;
      bottom: 22px;
      width: 84px;
      height: 84px;
      border-radius: 50%;
      border: 1px dashed rgba(148, 196, 255, 0.35);
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 0.68rem;
      letter-spacing: 0.14em;
      color: var(--muted);
      pointer-events: none;
      animation: rot 20s linear infinite;
      z-index: 2;
    }
    @keyframes rot { to { transform: rotate(360deg); } }

    /* Modal */
    .modal-bg {
      position: fixed; inset: 0; background: rgba(0,0,0,0.72);
      display: none; align-items: center; justify-content: center; padding: 16px; z-index: 50;
    }
    .modal-bg.open { display: flex; }
    .modal {
      width: 100%; max-width: 430px; background: #091322;
      border: 1px solid var(--cyan); border-radius: 12px; padding: 18px;
      display: flex; flex-direction: column; gap: 10px;
    }
  </style>
</head>
<body>
  <header class="top-bar">
    <div class="brand-group">
      <div class="brand">J.A.R.V.I.S.</div>
      <div class="pill" id="weatherBadge">Gießen --°C</div>
      <div class="pill" id="voiceStatus">Sprache: Bereit</div>
    </div>
    <div class="top-actions">
      <button class="btn-accent" onclick="enableVoiceOutput()">🔊 Stimme aktivieren</button>
      <button onclick="openSchematic('esp32')">ESP32 Schaltplan</button>
      <button onclick="openSchematic('hospital')">Krankenhaus-Plan</button>
      <label class="btn-accent" style="padding:8px 12px; border-radius:8px; cursor:pointer; font-size:0.86rem; font-weight:600;">
        Datei öffnen
        <input type="file" id="fileUpload" accept="image/*,.pdf,.txt,.svg" style="display:none" onchange="handleFileOpen(event)" />
      </label>
      <button onclick="openSettings()">API-Key</button>
    </div>
  </header>

  <section class="hero-center">
    <div class="jarvis-core" id="jarvisCore">
      <div class="jarvis-title">JARVIS</div>
      <div class="jarvis-clock" id="heroClock">--:--</div>
      <div class="jarvis-sub" id="coreState">SYSTEM ONLINE</div>
    </div>
  </section>

  <main class="workspace">
    <!-- Karte -->
    <section class="panel">
      <div class="panel-head">
        <span>Taktische Karte</span>
        <span id="mapLocationLabel">LONDON</span>
      </div>
      <div id="map"></div>
      <div style="display:flex; flex-wrap:wrap; gap:8px; margin-top:10px;">
        <button onclick="setMapCity('London')">London</button>
        <button onclick="setMapCity('Paris')">Paris</button>
        <button onclick="setMapCity('Edinburgh')">Edinburgh</button>
        <button onclick="setMapCity('Gießen')">Gießen</button>
      </div>
    </section>

    <!-- Sprach-/Text-KI + Kalender/Wetter -->
    <section class="panel">
      <div class="panel-head">
        <span>Sprach- &amp; Befehlskern</span>
        <span id="aiModeLabel">KI BEREIT</span>
      </div>
      <div class="chat-box" id="chatBox">
        <div class="msg-j"><strong>J.A.R.V.I.S.:</strong> Ich bin wach, mein Herr. Sage z. B. „Zeig mir eine Karte von Edinburgh“, „Öffne den Schaltplan eines ESP32“ oder „Mach mir einen Termin um 17:00 Uhr“.</div>
      </div>
      <form class="input-row" onsubmit="onFormSubmit(event)">
        <input type="text" id="cmdInput" placeholder="Befehl sprechen oder eintippen..." autocomplete="off" />
        <button type="submit" class="btn-accent">Senden</button>
        <button type="button" id="micBtn" onclick="toggleMic()">🎤 Mikro</button>
      </form>

      <div class="sub-grid">
        <div class="panel" style="padding:10px;">
          <div class="panel-head" style="margin-bottom:8px;"><span>Kalender</span></div>
          <ul class="event-list" id="eventList"></ul>
        </div>
        <div class="panel" style="padding:10px;">
          <div class="panel-head" style="margin-bottom:8px;"><span>Umgebung</span></div>
          <div id="weatherDetail" style="font-size:0.84rem; color:var(--muted); line-height:1.5;">Lade Wetterdaten...</div>
        </div>
      </div>
    </section>
  </main>

  <!-- Viewer Window -->
  <aside class="viewer-window" id="viewerWindow">
    <div class="viewer-bar">
      <span id="viewerTitle">VIEWER</span>
      <button style="padding:3px 9px; font-size:0.75rem;" onclick="closeViewer()">Schließen ✕</button>
    </div>
    <div class="viewer-body" id="viewerBody"></div>
  </aside>

  <div class="hud-radar">HUD SCAN</div>

  <!-- Settings Modal -->
  <div class="modal-bg" id="settingsModal">
    <div class="modal">
      <h3 style="color:var(--cyan); font-size:1rem;">KI-API konfigurieren</h3>
      <p style="font-size:0.82rem; color:var(--muted);">Wird lokal im Browser gespeichert.</p>
      <select id="providerSelect">
        <option value="groq">Groq (Free Tier, schnell)</option>
        <option value="gemini">Google Gemini (Free Tier)</option>
      </select>
      <input type="password" id="apiKeyInput" placeholder="API-Key einfügen..." />
      <div style="display:flex; justify-content:flex-end; gap:8px; margin-top:6px;">
        <button onclick="closeSettings()">Abbrechen</button>
        <button class="btn-accent" onclick="saveSettings()">Speichern</button>
      </div>
    </div>
  </div>

  <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
  <script>
    const EVENTS_KEY = "jarvis_v3_events";
    const CFG_KEY = "jarvis_v3_cfg";

    let events = JSON.parse(localStorage.getItem(EVENTS_KEY) || "[]");
    let cfg = JSON.parse(localStorage.getItem(CFG_KEY) || '{"provider":"groq","apiKey":""}');
    let voiceEnabled = true;

    const CITIES = {
      "london": { name: "London", lat: 51.5074, lon: -0.1278, zoom: 11 },
      "paris": { name: "Paris", lat: 48.8566, lon: 2.3522, zoom: 11 },
      "edinburgh": { name: "Edinburgh", lat: 55.9533, lon: -3.1883, zoom: 11 },
      "gießen": { name: "Gießen", lat: 50.5841, lon: 8.6784, zoom: 12 },
      "giessen": { name: "Gießen", lat: 50.5841, lon: 8.6784, zoom: 12 }
    };

    const map = L.map("map", { zoomControl: true }).setView([51.5074, -0.1278], 11);
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", { attribution: "&copy; OpenStreetMap" }).addTo(map);
    let marker = L.marker([51.5074, -0.1278]).addTo(map);

    function setMapCity(cityKey) {
      const c = CITIES[cityKey.toLowerCase()];
      if (!c) return false;
      map.setView([c.lat, c.lon], c.zoom);
      marker.setLatLng([c.lat, c.lon]).bindPopup(c.name).openPopup();
      document.getElementById("mapLocationLabel").textContent = c.name.toUpperCase();
      return true;
    }

    function openSchematic(type) {
      const win = document.getElementById("viewerWindow");
      const title = document.getElementById("viewerTitle");
      const body = document.getElementById("viewerBody");

      if (type === "hospital") {
        title.textContent = "SCHALT- & VERSORGUNGSPLAN // KRANKENHAUS SEKTOR A";
        body.innerHTML = `
          <svg viewBox="0 0 520 280" style="width:100%; background:#060e1a; border:1px solid rgba(103,232,249,0.25); border-radius:8px;">
            <rect x="20" y="20" width="220" height="110" fill="none" stroke="#67e8f9" stroke-width="1.5"/>
            <text x="32" y="42" fill="#67e8f9" font-size="12">NOTAUFNAHME / TRIA</text>
            <rect x="270" y="20" width="230" height="110" fill="none" stroke="#38bdf8" stroke-width="1.5"/>
            <text x="282" y="42" fill="#38bdf8" font-size="12">INTENSIVSTATION (ICU-1)</text>
            <rect x="20" y="155" width="220" height="105" fill="none" stroke="#38bdf8" stroke-width="1.5"/>
            <text x="32" y="177" fill="#38bdf8" font-size="12">OP-TRAKT 1-3 (USV 400V)</text>
            <rect x="270" y="155" width="230" height="105" fill="none" stroke="#67e8f9" stroke-width="1.5"/>
            <text x="282" y="177" fill="#67e8f9" font-size="12">NETZERSATZ / TRAFO / O2</text>
            <line x1="240" y1="75" x2="270" y2="75" stroke="#67e8f9" stroke-width="2" stroke-dasharray="4 3"/>
            <line x1="130" y1="130" x2="130" y2="155" stroke="#38bdf8" stroke-width="2"/>
            <line x1="385" y1="130" x2="385" y2="155" stroke="#67e8f9" stroke-width="2"/>
          </svg>`;
      } else {
        title.textContent = "SCHALTPLAN // ESP32-WROOM-32 REFERENZ";
        body.innerHTML = `
          <svg viewBox="0 0 520 280" style="width:100%; background:#060e1a; border:1px solid rgba(103,232,249,0.25); border-radius:8px;">
            <rect x="175" y="45" width="170" height="190" rx="8" fill="rgba(56,189,248,0.08)" stroke="#67e8f9" stroke-width="2"/>
            <text x="260" y="72" text-anchor="middle" fill="#67e8f9" font-size="14" font-weight="bold">ESP32 DEVKIT</text>
            <text x="260" y="92" text-anchor="middle" fill="#94a3b8" font-size="11">Wi-Fi + BLE Dual-Core</text>
            <line x1="90" y1="105" x2="175" y2="105" stroke="#67e8f9" stroke-width="2"/>
            <text x="20" y="109" fill="#e2e8f0" font-size="11">3V3 / 5V VIN</text>
            <line x1="90" y1="145" x2="175" y2="145" stroke="#94a3b8" stroke-width="2"/>
            <text x="20" y="149" fill="#94a3b8" font-size="11">GPIO21 (SDA)</text>
            <line x1="90" y1="185" x2="175" y2="185" stroke="#94a3b8" stroke-width="2"/>
            <text x="20" y="189" fill="#94a3b8" font-size="11">GPIO22 (SCL)</text>
            <line x1="345" y1="125" x2="430" y2="125" stroke="#38bdf8" stroke-width="2"/>
            <text x="436" y="129" fill="#38bdf8" font-size="11">GPIO2 LED</text>
            <line x1="345" y1="175" x2="430" y2="175" stroke="#f87171" stroke-width="2"/>
            <text x="436" y="179" fill="#f87171" font-size="11">GND</text>
          </svg>`;
      }
      win.classList.add("open");
    }

    function closeViewer() { document.getElementById("viewerWindow").classList.remove("open"); }

    function handleFileOpen(e) {
      const file = e.target.files[0];
      if (!file) return;
      const win = document.getElementById("viewerWindow");
      const title = document.getElementById("viewerTitle");
      const body = document.getElementById("viewerBody");
      title.textContent = `DATEI // ${file.name.toUpperCase()}`;
      const url = URL.createObjectURL(file);

      if (file.type.startsWith("image/") || file.name.endsWith(".svg")) {
        body.innerHTML = `<img src="${url}" alt="${file.name}" style="max-width:100%; border-radius:8px; display:block;" />`;
      } else if (file.type === "application/pdf") {
        body.innerHTML = `<iframe src="${url}" style="width:100%; height:420px; border:0; border-radius:8px;"></iframe>`;
      } else {
        file.text().then(t => {
          body.innerHTML = `<pre style="white-space:pre-wrap; font-size:0.82rem; color:#dbeafe;">${escapeHtml(t.slice(0, 6000))}</pre>`;
        });
      }
      win.classList.add("open");
    }

    function openSettings() {
      document.getElementById("providerSelect").value = cfg.provider;
      document.getElementById("apiKeyInput").value = cfg.apiKey;
      document.getElementById("settingsModal").classList.add("open");
    }
    function closeSettings() { document.getElementById("settingsModal").classList.remove("open"); }
    function saveSettings() {
      cfg.provider = document.getElementById("providerSelect").value;
      cfg.apiKey = document.getElementById("apiKeyInput").value.trim();
      localStorage.setItem(CFG_KEY, JSON.stringify(cfg));
      closeSettings();
      say("KI-Verbindung gespeichert, mein Herr.");
    }

    function saveEvents() {
      events.sort((a, b) => a.time.localeCompare(b.time));
      localStorage.setItem(EVENTS_KEY, JSON.stringify(events));
      renderEvents();
    }
    function renderEvents() {
      const ul = document.getElementById("eventList");
      if (!events.length) {
        ul.innerHTML = '<li style="color:var(--muted); font-size:0.8rem;">Keine Termine.</li>';
        return;
      }
      ul.innerHTML = events.map((ev, i) => `
        <li class="event-item">
          <span><strong>${ev.time}</strong> ${escapeHtml(ev.title)}</span>
          <button style="padding:2px 6px; font-size:0.72rem;" onclick="deleteEv(${i})">✕</button>
        </li>`).join("");
    }
    function deleteEv(i) { events.splice(i, 1); saveEvents(); }

    function normalizeTime(raw) {
      const m = (raw || "").match(/(\d{1,2})(?::(\d{2}))?/);
      if (!m) return null;
      return `${String(Math.min(23, parseInt(m[1], 10))).padStart(2, "0")}:${String(Math.min(59, parseInt(m[2] || "0", 10))).padStart(2, "0")}`;
    }

    function escapeHtml(s) {
      return String(s).replace(/[&<>"']/g, c => ({ "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;" }[c]));
    }

    function appendMsg(who, text, isJ) {
      const box = document.getElementById("chatBox");
      const d = document.createElement("div");
      d.className = isJ ? "msg-j" : "msg-u";
      d.innerHTML = `<strong>${escapeHtml(who)}:</strong> ${escapeHtml(text)}`;
      box.appendChild(d);
      box.scrollTop = box.scrollHeight;
    }

    function enableVoiceOutput() {
      voiceEnabled = true;
      document.getElementById("voiceStatus").textContent = "Sprache: Aktiv";
      if ("speechSynthesis" in window) {
        window.speechSynthesis.cancel();
        const u = new SpeechSynthesisUtterance("Sprachausgabe aktiviert, mein Herr.");
        u.lang = "de-DE";
        window.speechSynthesis.speak(u);
      }
      appendMsg("J.A.R.V.I.S.", "Sprachausgabe ist jetzt freigeschaltet.", true);
    }

    function speakText(text) {
      if (!voiceEnabled || !("speechSynthesis" in window)) return;
      try {
        window.speechSynthesis.cancel();
        const u = new SpeechSynthesisUtterance(text);
        u.lang = "de-DE";
        u.rate = 1.03;
        const voices = window.speechSynthesis.getVoices().filter(v => v.lang.toLowerCase().startsWith("de"));
        if (voices.length) u.voice = voices[0];
        const core = document.getElementById("jarvisCore");
        u.onstart = () => core.classList.add("speaking");
        u.onend = () => core.classList.remove("speaking");
        window.speechSynthesis.speak(u);
      } catch {}
    }

    function say(text) {
      appendMsg("J.A.R.V.I.S.", text, true);
      speakText(text);
    }

    function applyLocalActions(lower) {
      for (const k of Object.keys(CITIES)) {
        if (lower.includes(k) && (lower.includes("karte") || lower.includes("wechsel") || lower.includes("zeig") || lower.includes("nach "))) {
          setMapCity(k);
          say(`Die Karte von ${CITIES[k].name} ist offen, mein Herr.`);
          return true;
        }
      }
      if (lower.includes("krankenhaus") || (lower.includes("schaltplan") && lower.includes("klinik"))) {
        openSchematic("hospital");
        say("Der Krankenhaus-Versorgungsplan ist im Viewer geöffnet, mein Herr.");
        return true;
      }
      if (lower.includes("esp32") || lower.includes("schaltplan")) {
        openSchematic("esp32");
        say("Der ESP32 Schaltplan ist im Viewer geöffnet, mein Herr.");
        return true;
      }
      return false;
    }

    async function runCommand(raw) {
      const text = raw.trim();
      if (!text) return;
      appendMsg("Du", text, false);

      const lower = text.toLowerCase();
      if (applyLocalActions(lower)) return;

      if (!cfg.apiKey) {
        say("Bitte hinterlege oben rechts deinen kostenlosen Groq- oder Gemini-API-Key, damit ich komplexe Fragen frei beantworten kann.");
        return;
      }

      document.getElementById("coreState").textContent = "ANALYSIERE...";
      try {
        const prompt = `Du bist J.A.R.V.I.S., höflicher und intelligenter KI-Assistent wie bei Iron Man. Antworte präzise auf Deutsch und sprich den Nutzer gelegentlich mit "mein Herr" an.
Aktuelle Uhrzeit: ${new Date().toLocaleTimeString("de-DE")}
Kalender: ${JSON.stringify(events)}

Wenn der Nutzer einen Termin anlegt, hänge am Ende exakt eine Zeile an:
ACTION_ADD_EVENT:{"title":"TITEL","time":"HH:MM"}
Wenn der Nutzer eine Stadt auf der Karte sehen will (z.B. London, Paris, Edinburgh, Gießen), hänge am Ende exakt an:
ACTION_MAP:{"city":"STADT"}
Wenn der Nutzer einen Schaltplan öffnet (esp32 oder hospital), hänge am Ende exakt an:
ACTION_VIEWER:{"type":"esp32"}`;

        let reply = "";
        if (cfg.provider === "groq") {
          const r = await fetch("https://api.groq.com/openai/v1/chat/completions", {
            method: "POST",
            headers: { "Content-Type": "application/json", "Authorization": `Bearer ${cfg.apiKey}` },
            body: JSON.stringify({
              model: "openai/gpt-oss-120b",
              messages: [{ role: "system", content: prompt }, { role: "user", content: text }],
              temperature: 0.6
            })
          });
          const d = await r.json();
          if (d.error) throw new Error(d.error.message);
          reply = d.choices[0].message.content;
        } else {
          const u = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(cfg.apiKey)}`;
          const r = await fetch(u, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ contents: [{ parts: [{ text: `${prompt}\n\nNutzer: ${text}` }] }] })
          });
          const d = await r.json();
          if (d.error) throw new Error(d.error.message);
          reply = d.candidates[0].content.parts[0].text;
        }

        const evMatch = reply.match(/ACTION_ADD_EVENT:\s*(\{.*?\})/);
        if (evMatch) {
          try {
            const p = JSON.parse(evMatch[1]);
            events.push({ title: (p.title || "Termin").trim(), time: normalizeTime(p.time) || "17:00" });
            saveEvents();
          } catch {}
          reply = reply.replace(/ACTION_ADD_EVENT:\s*\{.*?\}/g, "").trim();
        }

        const mapMatch = reply.match(/ACTION_MAP:\s*(\{.*?\})/);
        if (mapMatch) {
          try {
            const p = JSON.parse(mapMatch[1]);
            if (p.city) setMapCity(p.city);
          } catch {}
          reply = reply.replace(/ACTION_MAP:\s*\{.*?\}/g, "").trim();
        }

        const viewMatch = reply.match(/ACTION_VIEWER:\s*(\{.*?\})/);
        if (viewMatch) {
          try {
            const p = JSON.parse(viewMatch[1]);
            openSchematic(p.type === "hospital" ? "hospital" : "esp32");
          } catch {}
          reply = reply.replace(/ACTION_VIEWER:\s*\{.*?\}/g, "").trim();
        }

        say(reply);
      } catch (err) {
        say(`Es gab einen Fehler bei der KI-Verbindung: ${err.message}`);
      } finally {
        document.getElementById("coreState").textContent = "SYSTEM ONLINE";
      }
    }

    function onFormSubmit(e) {
      e.preventDefault();
      enableVoiceOutput();
      const inp = document.getElementById("cmdInput");
      runCommand(inp.value);
      inp.value = "";
    }

    let rec, listening = false;
    function toggleMic() {
      enableVoiceOutput();
      const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
      if (!SR) return say("Spracherkennung wird in diesem Browser leider nicht unterstützt. Bitte nutze das Textfeld.");
      if (!rec) {
        rec = new SR();
        rec.lang = "de-DE";
        rec.onresult = e => runCommand(e.results[0][0].transcript);
        rec.onend = () => { listening = false; document.getElementById("coreState").textContent = "SYSTEM ONLINE"; };
      }
      if (!listening) {
        listening = true;
        document.getElementById("coreState").textContent = "HÖRT ZU...";
        rec.start();
      } else {
        rec.stop();
      }
    }

    function tickClock() {
      const now = new Date();
      document.getElementById("heroClock").textContent = now.toLocaleTimeString("de-DE", { hour: "2-digit", minute: "2-digit" });
    }

    async function loadWeather() {
      try {
        const r = await fetch("https://api.open-meteo.com/v1/forecast?latitude=50.5841&longitude=8.6784&current=temperature_2m,wind_speed_10m");
        const c = (await r.json()).current;
        const temp = `${Math.round(c.temperature_2m)}°C`;
        document.getElementById("weatherBadge").textContent = `Gießen ${temp}`;
        document.getElementById("weatherDetail").innerHTML = `Standort: Gießen<br>Temperatur: <strong>${temp}</strong><br>Wind: ${Math.round(c.wind_speed_10m)} km/h`;
      } catch {
        document.getElementById("weatherDetail").textContent = "Wetter offline";
      }
    }

    if ("speechSynthesis" in window) {
      window.speechSynthesis.onvoiceschanged = () => {};
    }

    tickClock();
    setInterval(tickClock, 1000);
    loadWeather();
    renderEvents();
  </script>
</body>
</html>
