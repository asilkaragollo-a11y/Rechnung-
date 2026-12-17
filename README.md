<!DOCTYPE html>
<html lang="de">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>J.A.R.V.I.S. // HUD</title>
  <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
  <style>
    :root {
      --bg: #04070d;
      --cyan: #38e8ff;
      --blue: #0ea5e9;
      --bright: #eef7ff;
      --muted: #6e88a6;
      --panel: rgba(6, 12, 22, 0.88);
      --border: rgba(56, 232, 255, 0.25);
    }

    * { box-sizing: border-box; margin: 0; padding: 0; font-family: "Segoe UI", system-ui, sans-serif; }

    body {
      min-height: 100vh;
      background-color: var(--bg);
      background-image:
        radial-gradient(circle at 50% 50%, rgba(14, 165, 233, 0.14) 0%, transparent 55%),
        radial-gradient(rgba(120, 180, 255, 0.22) 1px, transparent 1px);
      background-size: 100% 100%, 24px 24px;
      color: var(--bright);
      overflow: hidden;
      position: relative;
    }

    .scan-beam {
      position: fixed;
      left: 0; right: 0; height: 2px;
      background: linear-gradient(90deg, transparent, rgba(56, 232, 255, 0.55), transparent);
      box-shadow: 0 0 18px rgba(56, 232, 255, 0.6);
      animation: scanMove 6.5s linear infinite;
      pointer-events: none; z-index: 4; opacity: 0.42;
    }
    @keyframes scanMove { 0% { top: -4px; } 100% { top: 102vh; } }

    .top-strip {
      position: fixed;
      top: 14px; left: 16px; right: 16px;
      display: flex; justify-content: space-between; align-items: center; gap: 8px;
      z-index: 30; pointer-events: none;
    }
    .top-strip > * { pointer-events: auto; }

    .icon-btn, input, select {
      background: rgba(7, 15, 28, 0.84);
      border: 1px solid var(--border);
      color: var(--bright);
      border-radius: 8px;
      padding: 7px 11px;
      font-size: 0.82rem;
      outline: none;
      backdrop-filter: blur(8px);
      transition: all 0.2s ease;
    }

    .icon-btn {
      display: inline-flex;
      align-items: center;
      gap: 7px;
      cursor: pointer;
      font-weight: 600;
    }
    .icon-btn:hover, input:focus, select:focus {
      border-color: var(--cyan);
      color: var(--cyan);
      box-shadow: 0 0 14px rgba(56, 232, 255, 0.25);
    }

    .svg-ico {
      width: 15px;
      height: 15px;
      stroke: currentColor;
      fill: none;
      stroke-width: 1.8;
      stroke-linecap: round;
      stroke-linejoin: round;
      flex-shrink: 0;
    }

    /* Zentraler Hologramm-Kern */
    .jarvis-stage {
      position: fixed;
      inset: 0;
      display: flex; flex-direction: column; align-items: center; justify-content: center;
      z-index: 15; pointer-events: none;
      transition: all 0.7s cubic-bezier(0.22, 1, 0.36, 1);
    }
    .jarvis-stage.docked { inset: auto; top: 54px; left: 50%; transform: translateX(-50%); }

    .core-wrapper {
      position: relative;
      width: 290px; height: 290px;
      display: flex; align-items: center; justify-content: center;
      cursor: pointer; pointer-events: auto;
      transition: width 0.6s ease, height 0.6s ease, transform 0.35s ease;
    }
    .jarvis-stage.docked .core-wrapper { width: 142px; height: 142px; }
    .core-wrapper:hover { transform: scale(1.03); }

    .ring-outer {
      position: absolute; inset: -14px; border-radius: 50%;
      border: 1px dashed rgba(56, 232, 255, 0.45);
      animation: spinCW 28s linear infinite;
    }
    .ring-inner {
      position: absolute; inset: 6px; border-radius: 50%;
      border: 2px solid transparent;
      border-top-color: var(--cyan);
      border-bottom-color: rgba(14, 165, 233, 0.65);
      animation: spinCCW 11s linear infinite;
      filter: drop-shadow(0 0 8px rgba(56, 232, 255, 0.65));
    }

    .core-img {
      width: 100%; height: 100%; object-fit: cover; border-radius: 50%;
      mix-blend-mode: screen; opacity: 0.94;
      animation: spinCW 42s linear infinite, breathe 3.8s ease-in-out infinite;
      filter: drop-shadow(0 0 28px rgba(56, 232, 255, 0.48));
    }
    .core-wrapper.speaking .core-img {
      animation: spinCW 10s linear infinite, speakPulse 0.45s ease-in-out infinite alternate;
      filter: drop-shadow(0 0 42px rgba(56, 232, 255, 0.95));
    }
    .core-wrapper.speaking .ring-inner { animation: spinCCW 2.4s linear infinite; }

    @keyframes spinCW { to { transform: rotate(360deg); } }
    @keyframes spinCCW { to { transform: rotate(-360deg); } }
    @keyframes breathe { 0%, 100% { opacity: 0.88; transform: scale(0.985); } 50% { opacity: 1; transform: scale(1.015); } }
    @keyframes speakPulse { from { transform: scale(0.98); } to { transform: scale(1.06); } }

    .core-overlay {
      position: absolute; inset: 0;
      display: flex; flex-direction: column; align-items: center; justify-content: center;
      text-shadow: 0 0 14px rgba(0, 0, 0, 0.95), 0 0 22px rgba(56, 232, 255, 0.8);
      pointer-events: none;
    }
    .j-label { font-size: 0.92rem; letter-spacing: 0.34em; font-weight: 700; }
    .jarvis-stage.docked .j-label { font-size: 0.64rem; letter-spacing: 0.2em; }
    .j-clock { font-size: 1.8rem; font-weight: 700; color: var(--cyan); margin-top: 2px; }
    .jarvis-stage.docked .j-clock { font-size: 0.98rem; }
    .j-hint {
      margin-top: 16px; font-size: 0.76rem; letter-spacing: 0.14em;
      text-transform: uppercase; color: rgba(165, 224, 255, 0.72);
      animation: fadeHint 2.6s ease-in-out infinite;
    }
    .jarvis-stage.docked .j-hint { display: none; }
    @keyframes fadeHint { 0%, 100% { opacity: 0.45; } 50% { opacity: 1; } }

    /* Geöffnete Ansicht */
    .opened-hud {
      position: fixed; inset: 0;
      opacity: 0; transform: scale(1.04); pointer-events: none;
      transition: opacity 0.55s ease, transform 0.55s ease;
      z-index: 10;
    }
    .opened-hud.open { opacity: 1; transform: scale(1); pointer-events: auto; }

    #mapWrap { position: fixed; inset: 0; z-index: 5; }
    #map { width: 100%; height: 100%; background: #050910; }
    .leaflet-tile-pane { filter: grayscale(100%) invert(94%) contrast(130%) brightness(58%); }

    /* Sprach-Status & optionales Textfeld (standardmäßig geschlossen!) */
    .hud-bottom {
      position: fixed;
      left: 50%; bottom: 20px; transform: translateX(-50%);
      width: min(560px, calc(100vw - 24px));
      z-index: 20;
      display: flex; flex-direction: column; align-items: center; gap: 8px;
      pointer-events: none;
    }
    .hud-bottom > * { pointer-events: auto; }

    .voice-pill {
      background: var(--panel);
      border: 1px solid var(--border);
      border-radius: 999px;
      padding: 7px 16px;
      font-size: 0.82rem;
      color: var(--cyan);
      backdrop-filter: blur(10px);
      max-width: 100%;
      white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
    }

    .text-drawer {
      width: 100%;
      background: var(--panel);
      border: 1px solid var(--cyan);
      border-radius: 12px;
      padding: 10px;
      backdrop-filter: blur(12px);
      box-shadow: 0 0 28px rgba(56, 232, 255, 0.2);
      display: none;
    }
    .text-drawer.open { display: block; }
    .cmd-form { display: flex; gap: 7px; }
    .cmd-form input { flex: 1; }

    .corner-ring {
      position: fixed; right: 22px; bottom: 88px;
      width: 76px; height: 76px; border-radius: 50%;
      border: 1px dashed rgba(56, 232, 255, 0.45);
      display: flex; align-items: center; justify-content: center;
      font-size: 0.64rem; letter-spacing: 0.16em; color: var(--cyan);
      pointer-events: none; animation: spinCW 18s linear infinite; z-index: 18;
    }

    .doc-popup {
      position: fixed; left: 20px; top: 64px;
      width: min(440px, calc(100vw - 32px));
      background: var(--panel); border: 1px solid var(--cyan); border-radius: 12px;
      padding: 12px; z-index: 25; display: none;
      box-shadow: 0 0 28px rgba(56, 232, 255, 0.22);
    }
    .doc-popup.open { display: block; }

    .modal-bg {
      position: fixed; inset: 0; background: rgba(0, 0, 0, 0.78);
      display: none; align-items: center; justify-content: center; padding: 16px; z-index: 50;
    }
    .modal-bg.open { display: flex; }
    .modal {
      width: 100%; max-width: 440px; background: #070e1b;
      border: 1px solid var(--cyan); border-radius: 14px; padding: 18px;
      display: flex; flex-direction: column; gap: 9px;
    }
    .modal label { font-size: 0.76rem; color: var(--muted); }
  </style>
</head>
<body>
  <div class="scan-beam"></div>

  <!-- Eigene SVG-Icons -->
  <svg style="display:none" xmlns="http://www.w3.org/2000/svg">
    <symbol id="ico-orbit" viewBox="0 0 24 24">
      <circle cx="12" cy="12" r="3"/>
      <ellipse cx="12" cy="12" rx="9.5" ry="4.5" transform="rotate(-28 12 12)"/>
    </symbol>
    <symbol id="ico-chip" viewBox="0 0 24 24">
      <rect x="7" y="7" width="10" height="10" rx="1.5"/>
      <path d="M9 3v4M15 3v4M9 17v4M15 17v4M3 9h4M3 15h4M17 9h4M17 15h4"/>
    </symbol>
    <symbol id="ico-cross" viewBox="0 0 24 24">
      <rect x="4" y="4" width="16" height="16" rx="2"/>
      <path d="M12 8v8M8 12h8"/>
    </symbol>
    <symbol id="ico-mic" viewBox="0 0 24 24">
      <rect x="9" y="3" width="6" height="11" rx="3"/>
      <path d="M5 11a7 7 0 0 0 14 0M12 18v3M8 21h8"/>
    </symbol>
    <symbol id="ico-terminal" viewBox="0 0 24 24">
      <path d="M4 17l5-5-5-5M12 19h8"/>
    </symbol>
    <symbol id="ico-speaker" viewBox="0 0 24 24">
      <path d="M11 5L6 9H3v6h3l5 4V5zM15.5 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12"/>
    </symbol>
    <symbol id="ico-key" viewBox="0 0 24 24">
      <circle cx="8" cy="15" r="4"/>
      <path d="M11.2 11.8L20 3M17 6l3 3"/>
    </symbol>
    <symbol id="ico-close" viewBox="0 0 24 24">
      <path d="M6 6l12 12M18 6L6 18"/>
    </symbol>
  </svg>

  <div class="top-strip">
    <div style="display:flex; gap:6px; flex-wrap:wrap;">
      <button class="icon-btn" onclick="toggleOpenState()">
        <svg class="svg-ico"><use href="#ico-orbit"/></svg>
        <span>HUD</span>
      </button>
      <button class="icon-btn" onclick="openDoc('esp32')">
        <svg class="svg-ico"><use href="#ico-chip"/></svg>
        <span>ESP32</span>
      </button>
      <button class="icon-btn" onclick="openDoc('hospital')">
        <svg class="svg-ico"><use href="#ico-cross"/></svg>
        <span>Klinik</span>
      </button>
      <button class="icon-btn" onclick="toggleMic()">
        <svg class="svg-ico"><use href="#ico-mic"/></svg>
        <span>Sprechen</span>
      </button>
      <button class="icon-btn" onclick="toggleTextDrawer()">
        <svg class="svg-ico"><use href="#ico-terminal"/></svg>
        <span>Textfeld</span>
      </button>
    </div>
    <div style="display:flex; gap:6px;">
      <button class="icon-btn" onclick="enableAudio()" title="Ton aktivieren">
        <svg class="svg-ico"><use href="#ico-speaker"/></svg>
      </button>
      <button class="icon-btn" onclick="openSettings()">
        <svg class="svg-ico"><use href="#ico-key"/></svg>
        <span>API</span>
      </button>
    </div>
  </div>

  <!-- Zentraler Hologramm-Kern -->
  <div class="jarvis-stage" id="jarvisStage">
    <div class="core-wrapper" id="jarvisRing" onclick="toggleOpenState()">
      <div class="ring-outer"></div>
      <div class="ring-inner"></div>
      <img src="jarvis-core.jpg" alt="JARVIS Core" class="core-img" onerror="this.style.opacity='0.2'" />
      <div class="core-overlay">
        <div class="j-label">J.A.R.V.I.S.</div>
        <div class="j-clock" id="clockText">--:--</div>
      </div>
    </div>
    <div class="j-hint">„Jarvis, öffne dich“</div>
  </div>

  <!-- Geöffnete Ansicht -->
  <div class="opened-hud" id="openedHud">
    <div id="mapWrap"><div id="map"></div></div>
    <div class="corner-ring">SCAN</div>

    <div class="doc-popup" id="docPopup">
      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
        <span id="docTitle" style="font-size:0.78rem; color:var(--cyan); font-weight:700;">PLAN</span>
        <button class="icon-btn" style="padding:3px 7px;" onclick="closeDoc()">
          <svg class="svg-ico"><use href="#ico-close"/></svg>
        </button>
      </div>
      <div id="docBody"></div>
    </div>
  </div>

  <!-- Unten: Sprachstatus + nur bei Bedarf geöffnetes Textfeld -->
  <div class="hud-bottom">
    <div class="voice-pill" id="voicePill">Bereit – sage „Jarvis, öffne dich“ oder „öffne das Textfeld“</div>

    <div class="text-drawer" id="textDrawer">
      <form class="cmd-form" onsubmit="handleSubmit(event)">
        <input type="text" id="cmdInput" placeholder="Befehl an Jarvis schreiben..." autocomplete="off" />
        <button type="submit" class="icon-btn">Senden</button>
        <button type="button" class="icon-btn" onclick="setTextDrawer(false)" title="Textfeld schließen">
          <svg class="svg-ico"><use href="#ico-close"/></svg>
        </button>
      </form>
    </div>
  </div>

  <!-- Settings Modal -->
  <div class="modal-bg" id="settingsModal">
    <div class="modal">
      <div style="font-weight:700; color:var(--cyan);">KI &amp; Fish Audio</div>
      <label>LLM-Anbieter</label>
      <select id="llmProvider">
        <option value="groq">Groq (Free Tier)</option>
        <option value="gemini">Google Gemini (Free Tier)</option>
      </select>
      <label>LLM API-Key</label>
      <input type="password" id="llmKey" placeholder="gsk_... oder AIza..." />

      <label>Fish Audio API-Key</label>
      <input type="password" id="fishKey" placeholder="Fish Audio API Key..." />
      <label>Fish Audio Voice-ID (optional)</label>
      <input type="text" id="fishVoiceId" placeholder="reference_id von fish.audio" />
      <label>Fish Audio Modell</label>
      <select id="fishModel">
        <option value="s3-pro-free">s3-pro-free</option>
        <option value="s2.1-pro-free">s2.1-pro-free</option>
        <option value="s3-pro">s3-pro</option>
      </select>

      <div style="display:flex; justify-content:flex-end; gap:8px; margin-top:6px;">
        <button class="icon-btn" onclick="closeSettings()">Abbrechen</button>
        <button class="icon-btn" onclick="saveSettings()">Speichern</button>
      </div>
    </div>
  </div>

  <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
  <script>
    const CFG_KEY = "jarvis_holo_cfg_v1";
    const EVT_KEY = "jarvis_holo_ev_v1";

    let cfg = JSON.parse(localStorage.getItem(CFG_KEY) || '{"llmProvider":"groq","llmKey":"","fishKey":"","fishVoiceId":"","fishModel":"s3-pro-free"}');
    let events = JSON.parse(localStorage.getItem(EVT_KEY) || "[]");
    let isOpen = false;
    let textOpen = false;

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
    const pin = L.circleMarker([51.5074, -0.1278], { radius: 6, color: "#38e8ff", fillColor: "#38e8ff", fillOpacity: 0.9 }).addTo(map);

    function setOpenState(open) {
      isOpen = open;
      document.getElementById("jarvisStage").classList.toggle("docked", isOpen);
      document.getElementById("openedHud").classList.toggle("open", isOpen);
      setTimeout(() => map.invalidateSize(), 300);
    }
    function toggleOpenState() { setOpenState(!isOpen); }

    function setTextDrawer(open) {
      textOpen = open;
      document.getElementById("textDrawer").classList.toggle("open", textOpen);
      if (textOpen) {
        setTimeout(() => document.getElementById("cmdInput").focus(), 80);
      }
    }
    function toggleTextDrawer() { setTextDrawer(!textOpen); }

    function focusCity(name) {
      const p = PLACES[(name || "").toLowerCase().trim()];
      if (!p) return false;
      map.flyTo([p[0], p[1]], p[2], { duration: 1.2 });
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
        body.innerHTML = `<svg viewBox="0 0 400 180" style="width:100%; background:#040810; border-radius:6px;">
          <rect x="15" y="15" width="175" height="68" fill="none" stroke="#38e8ff"/>
          <text x="24" y="34" fill="#38e8ff" font-size="10">NOTAUFNAHME</text>
          <rect x="210" y="15" width="175" height="68" fill="none" stroke="#94a3b8"/>
          <text x="219" y="34" fill="#eef7ff" font-size="10">INTENSIVSTATION</text>
          <rect x="15" y="96" width="175" height="68" fill="none" stroke="#94a3b8"/>
          <text x="24" y="115" fill="#eef7ff" font-size="10">OP-BEREICH</text>
          <rect x="210" y="96" width="175" height="68" fill="none" stroke="#38e8ff"/>
          <text x="219" y="115" fill="#38e8ff" font-size="10">NOTSTROM / O2</text>
        </svg>`;
      } else {
        title.textContent = "ESP32 SCHALTPLAN";
        body.innerHTML = `<svg viewBox="0 0 400 180" style="width:100%; background:#040810; border-radius:6px;">
          <rect x="135" y="25" width="130" height="130" rx="6" fill="none" stroke="#38e8ff"/>
          <text x="200" y="46" text-anchor="middle" fill="#38e8ff" font-size="11">ESP32</text>
          <line x1="50" y1="70" x2="135" y2="70" stroke="#38e8ff"/>
          <text x="12" y="74" fill="#eef7ff" font-size="9">3V3 / 5V</text>
          <line x1="50" y1="115" x2="135" y2="115" stroke="#94a3b8"/>
          <text x="12" y="119" fill="#94a3b8" font-size="9">SDA / SCL</text>
          <line x1="265" y1="92" x2="350" y2="92" stroke="#38e8ff"/>
          <text x="355" y="96" fill="#38e8ff" font-size="9">GND</text>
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
      if ("speechSynthesis" in window) {
        const u = new SpeechSynthesisUtterance("Ton aktiviert.");
        u.lang = "de-DE";
        window.speechSynthesis.speak(u);
      }
      document.getElementById("voicePill").textContent = "Ton aktiviert.";
    }

    async function speakWithFishOrFallback(text) {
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
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          const url = URL.createObjectURL(await res.blob());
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
      document.getElementById("voicePill").textContent = text;
      speakWithFishOrFallback(text);
    }

    async function processInput(raw) {
      const text = raw.trim();
      if (!text) return;
      const lower = text.toLowerCase();

      if ((lower.includes("textfeld") || lower.includes("eingabefeld") || lower.includes("schreiben")) &&
          (lower.includes("schließ") || lower.includes("schliess") || lower.includes("zu"))) {
        setTextDrawer(false);
        respond("Textfeld geschlossen.");
        return;
      }
      if (lower.includes("textfeld") || lower.includes("eingabefeld") ||
          (lower.includes("mach") && lower.includes("text")) ||
          (lower.includes("öffne") && lower.includes("schreib"))) {
        setTextDrawer(true);
        respond("Textfeld geöffnet, mein Herr.");
        return;
      }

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
      if (lower.includes("krankenhaus")) { openDoc("hospital"); respond("Krankenhausplan geöffnet."); return; }
      if (lower.includes("schaltplan") || lower.includes("esp32")) { openDoc("esp32"); respond("Schaltplan geöffnet."); return; }

      if (!cfg.llmKey) { respond("Bitte hinterlege oben rechts deinen kostenlosen LLM-API-Key."); return; }

      const sys = `Du bist J.A.R.V.I.S. Antworte kurz und präzise auf Deutsch. Uhrzeit: ${new Date().toLocaleTimeString("de-DE")}. Termine: ${JSON.stringify(events)}. Wenn ein Termin erstellt werden soll, hänge an: ACTION_EVENT:{"title":"...","time":"HH:MM"}`;
      try {
        let out = "";
        if (cfg.llmProvider === "groq") {
          const r = await fetch("https://api.groq.com/openai/v1/chat/completions", {
            method: "POST",
            headers: { "Content-Type": "application/json", "Authorization": `Bearer ${cfg.llmKey}` },
            body: JSON.stringify({ model: "openai/gpt-oss-120b", messages: [{ role: "system", content: sys }, { role: "user", content: text }], temperature: 0.6 })
          });
          const d = await r.json();
          if (d.error) throw new Error(d.error.message);
          out = d.choices[0].message.content;
        } else {
          const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(cfg.llmKey)}`, {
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
            events.push({ title: p.title || "Termin", time: p.time || "17:00" });
            localStorage.setItem(EVT_KEY, JSON.stringify(events));
          } catch {}
          out = out.replace(/ACTION_EVENT:\s*\{.*?\}/g, "").trim();
        }
        respond(out);
      } catch (e) { respond(`Fehler: ${e.message}`); }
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
      if (!SR) {
        setTextDrawer(true);
        return respond("Spracherkennung hier nicht verfügbar – Textfeld geöffnet.");
      }
      if (!rec) {
        rec = new SR();
        rec.lang = "de-DE";
        rec.onresult = e => processInput(e.results[0][0].transcript);
        rec.onend = () => { listening = false; };
      }
      if (!listening) {
        listening = true;
        document.getElementById("voicePill").textContent = "Höre zu...";
        rec.start();
      } else {
        rec.stop();
      }
    }

    const updateClock = () => document.getElementById("clockText").textContent = new Date().toLocaleTimeString("de-DE", { hour: "2-digit", minute: "2-digit" });
    updateClock();
    setInterval(updateClock, 1000);
  </script>
</body>
</html>
