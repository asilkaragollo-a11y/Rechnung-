<!DOCTYPE html>
<html lang="de">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>J.A.R.V.I.S. // AI HUD</title>
  <style>
    :root {
      --bg: #050a12;
      --panel: rgba(8, 22, 38, 0.8);
      --border: rgba(0, 229, 255, 0.34);
      --cyan: #00e5ff;
      --cyan-soft: rgba(0, 229, 255, 0.14);
      --text: #e6f7ff;
      --muted: #7aa6b8;
    }

    * { box-sizing: border-box; margin: 0; padding: 0; font-family: "Segoe UI", system-ui, sans-serif; }

    body {
      min-height: 100vh;
      background:
        radial-gradient(circle at 50% 18%, rgba(0, 229, 255, 0.12), transparent 46%),
        linear-gradient(180deg, #040810 0%, #071322 100%);
      color: var(--text);
      padding: 20px;
    }

    .top-bar {
      max-width: 1240px;
      margin: 0 auto 18px;
      display: flex;
      flex-wrap: wrap;
      justify-content: space-between;
      align-items: center;
      gap: 12px;
    }

    .brand {
      font-size: 1.5rem;
      font-weight: 700;
      letter-spacing: 0.25em;
      color: var(--cyan);
      text-shadow: 0 0 16px rgba(0, 229, 255, 0.55);
    }

    .top-right { display: flex; align-items: center; gap: 16px; }
    .clock-box { text-align: right; }
    .clock-time { font-size: 1.4rem; font-weight: 600; letter-spacing: 0.08em; }
    .clock-date { font-size: 0.82rem; color: var(--muted); }

    .hud-grid {
      max-width: 1240px;
      margin: 0 auto;
      display: grid;
      grid-template-columns: 1fr 1.35fr 1fr;
      gap: 18px;
    }

    @media (max-width: 960px) { .hud-grid { grid-template-columns: 1fr; } }

    .panel {
      background: var(--panel);
      border: 1px solid var(--border);
      border-radius: 14px;
      padding: 18px;
      backdrop-filter: blur(10px);
      box-shadow: 0 0 28px rgba(0, 229, 255, 0.06);
    }

    .panel-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      font-size: 0.78rem;
      letter-spacing: 0.14em;
      text-transform: uppercase;
      color: var(--cyan);
      margin-bottom: 14px;
      border-bottom: 1px solid rgba(0, 229, 255, 0.16);
      padding-bottom: 8px;
    }

    .weather-main { display: flex; align-items: center; justify-content: space-between; margin: 10px 0 14px; }
    .temp { font-size: 2.8rem; font-weight: 700; color: var(--cyan); line-height: 1; }
    .weather-meta { font-size: 0.92rem; }
    .weather-sub { font-size: 0.8rem; color: var(--muted); margin-top: 4px; }

    .core-wrap { display: flex; flex-direction: column; align-items: center; padding: 10px 0 14px; }
    .arc-ring {
      width: 132px; height: 132px; border-radius: 50%;
      border: 2px dashed rgba(0, 229, 255, 0.45);
      display: flex; align-items: center; justify-content: center;
      animation: spin 18s linear infinite;
    }
    .arc-ring.active {
      border-color: #22d3ee;
      box-shadow: 0 0 28px rgba(34, 211, 238, 0.6);
      animation: spin 2.8s linear infinite;
    }
    .arc-inner {
      width: 98px; height: 98px; border-radius: 50%;
      background: radial-gradient(circle, rgba(0, 229, 255, 0.25), rgba(0, 229, 255, 0.04));
      border: 1px solid var(--cyan);
      display: flex; align-items: center; justify-content: center;
      animation: counter-spin 18s linear infinite;
      font-weight: 700; letter-spacing: 0.12em; font-size: 0.78rem; color: var(--cyan);
    }
    .arc-ring.active .arc-inner { animation: none; }

    @keyframes spin { to { transform: rotate(360deg); } }
    @keyframes counter-spin { to { transform: rotate(-360deg); } }

    .log {
      width: 100%; min-height: 170px; max-height: 260px; overflow-y: auto;
      background: rgba(2, 10, 18, 0.72);
      border: 1px solid rgba(0, 229, 255, 0.18);
      border-radius: 10px; padding: 12px; margin-bottom: 12px;
      font-size: 0.9rem; line-height: 1.45;
    }
    .msg-jarvis { color: var(--cyan); margin-bottom: 8px; }
    .msg-user { color: #cbd5e1; margin-bottom: 8px; }

    .controls { display: flex; gap: 8px; }
    input[type="text"], input[type="password"], select {
      background: rgba(4, 15, 28, 0.92);
      border: 1px solid var(--border);
      border-radius: 8px;
      padding: 9px 11px;
      color: var(--text);
      outline: none;
    }
    input[type="text"] { flex: 1; }
    input:focus, select:focus { border-color: var(--cyan); }

    button {
      background: var(--cyan-soft);
      border: 1px solid var(--cyan);
      color: var(--cyan);
      padding: 9px 13px;
      border-radius: 8px;
      cursor: pointer;
      font-weight: 600;
      transition: 0.15s ease;
    }
    button:hover { background: rgba(0, 229, 255, 0.26); }
    .small-btn { padding: 5px 9px; font-size: 0.75rem; }

    .event-list { list-style: none; display: flex; flex-direction: column; gap: 10px; margin-bottom: 14px; }
    .event-item {
      background: rgba(0, 229, 255, 0.06);
      border-left: 3px solid var(--cyan);
      padding: 10px 12px; border-radius: 6px;
      display: flex; justify-content: space-between; align-items: center; gap: 8px;
    }
    .event-time { font-weight: 700; color: var(--cyan); font-size: 0.88rem; }
    .event-title { font-size: 0.92rem; }

    /* Modal für API Key */
    .modal-backdrop {
      position: fixed; inset: 0; background: rgba(0, 0, 0, 0.72);
      display: none; align-items: center; justify-content: center; padding: 16px; z-index: 20;
    }
    .modal-backdrop.open { display: flex; }
    .modal {
      width: 100%; max-width: 440px;
      background: #071322; border: 1px solid var(--cyan); border-radius: 14px; padding: 20px;
      display: flex; flex-direction: column; gap: 12px;
    }
    .modal h3 { color: var(--cyan); letter-spacing: 0.12em; font-size: 1rem; }
    .modal p { font-size: 0.84rem; color: var(--muted); line-height: 1.45; }
  </style>
</head>
<body>
  <header class="top-bar">
    <div class="brand">J.A.R.V.I.S.</div>
    <div class="top-right">
      <button class="small-btn" onclick="openSettings()">API-Key &amp; KI</button>
      <div class="clock-box">
        <div class="clock-time" id="clockTime">--:--:--</div>
        <div class="clock-date" id="clockDate">Lade Datum...</div>
      </div>
    </div>
  </header>

  <main class="hud-grid">
    <!-- Wetter -->
    <section class="panel">
      <div class="panel-header">
        <span>Wetter &amp; Umgebung</span>
        <span>Gießen</span>
      </div>
      <div class="weather-main">
        <div class="temp" id="tempValue">--°C</div>
        <div>
          <div class="weather-meta" id="weatherDesc">Lade Sensordaten...</div>
          <div class="weather-sub" id="weatherWind">Wind: -- km/h</div>
        </div>
      </div>
      <button class="small-btn" onclick="fetchWeather()">Aktualisieren</button>
    </section>

    <!-- KI-Kern -->
    <section class="panel">
      <div class="panel-header">
        <span>KI-Systemkern</span>
        <span id="statusLabel">BEREIT</span>
      </div>
      <div class="core-wrap">
        <div class="arc-ring" id="arcRing">
          <div class="arc-inner">J.A.R.V.I.S.</div>
        </div>
      </div>
      <div class="log" id="chatLog">
        <div class="msg-jarvis"><strong>J.A.R.V.I.S.:</strong> Willkommen zurück. Klicke oben auf „API-Key &amp; KI“ und trage deinen kostenlosen Groq- oder Gemini-Key ein, um die echte KI zu aktivieren.</div>
      </div>
      <form class="controls" onsubmit="handleSubmit(event)">
        <input type="text" id="cmdInput" placeholder="Frage Jarvis etwas oder plane einen Termin..." autocomplete="off" />
        <button type="submit">Senden</button>
        <button type="button" id="micBtn" onclick="toggleVoice()">Mikro</button>
      </form>
    </section>

    <!-- Kalender -->
    <section class="panel">
      <div class="panel-header">
        <span>Kalender</span>
        <button class="small-btn" onclick="exportICS()">.ICS Export</button>
      </div>
      <ul class="event-list" id="eventList"></ul>
      <div class="controls">
        <input type="text" id="quickTitle" placeholder="Termin (z. B. Training)" />
        <input type="text" id="quickTime" placeholder="17:00" style="max-width: 78px;" />
        <button type="button" onclick="addEventFromForm()">+</button>
      </div>
    </section>
  </main>

  <!-- API Settings Modal -->
  <div class="modal-backdrop" id="settingsModal">
    <div class="modal">
      <h3>KI-Schnittstelle konfigurieren</h3>
      <p>Dein API-Key wird ausschließlich lokal in deinem Browser gespeichert (localStorage).</p>
      <label style="font-size: 0.82rem; color: var(--muted);">Anbieter</label>
      <select id="providerSelect">
        <option value="groq">Groq (Free Tier, ultra-schnell)</option>
        <option value="gemini">Google AI Studio (Gemini Free Tier)</option>
      </select>
      <label style="font-size: 0.82rem; color: var(--muted);">API-Key</label>
      <input type="password" id="apiKeyInput" placeholder="gsk_... oder AIza..." />
      <div class="controls" style="justify-content: flex-end; margin-top: 6px;">
        <button type="button" onclick="closeSettings()">Abbrechen</button>
        <button type="button" onclick="saveSettings()">Speichern</button>
      </div>
    </div>
  </div>

  <script>
    const STORAGE_EVENTS = "jarvis_events_v2";
    const STORAGE_CFG = "jarvis_ai_cfg_v1";

    let events = JSON.parse(localStorage.getItem(STORAGE_EVENTS) || "[]");
    let config = JSON.parse(localStorage.getItem(STORAGE_CFG) || '{"provider":"groq","apiKey":""}');

    function openSettings() {
      document.getElementById("providerSelect").value = config.provider;
      document.getElementById("apiKeyInput").value = config.apiKey;
      document.getElementById("settingsModal").classList.add("open");
    }

    function closeSettings() {
      document.getElementById("settingsModal").classList.remove("open");
    }

    function saveSettings() {
      config.provider = document.getElementById("providerSelect").value;
      config.apiKey = document.getElementById("apiKeyInput").value.trim();
      localStorage.setItem(STORAGE_CFG, JSON.stringify(config));
      closeSettings();
      appendLog("J.A.R.V.I.S.", `KI-Verbindung auf ${config.provider.toUpperCase()} aktualisiert.`, true);
    }

    function saveEvents() {
      events.sort((a, b) => a.time.localeCompare(b.time));
      localStorage.setItem(STORAGE_EVENTS, JSON.stringify(events));
      renderEvents();
    }

    function renderEvents() {
      const list = document.getElementById("eventList");
      list.innerHTML = "";
      if (!events.length) {
        list.innerHTML = '<li style="color: var(--muted); font-size: 0.88rem;">Keine Termine für heute.</li>';
        return;
      }
      events.forEach((ev, idx) => {
        const li = document.createElement("li");
        li.className = "event-item";
        li.innerHTML = `
          <div>
            <div class="event-time">${ev.time} Uhr</div>
            <div class="event-title">${escapeHtml(ev.title)}</div>
          </div>
          <button class="small-btn" onclick="deleteEvent(${idx})">✕</button>
        `;
        list.appendChild(li);
      });
    }

    function deleteEvent(i) { events.splice(i, 1); saveEvents(); }

    function addEventFromForm() {
      const titleEl = document.getElementById("quickTitle");
      const timeEl = document.getElementById("quickTime");
      const title = titleEl.value.trim() || "Termin";
      const time = normalizeTime(timeEl.value.trim()) || "17:00";
      events.push({ title, time });
      saveEvents();
      titleEl.value = "";
      timeEl.value = "";
      replyJarvis(`Termin „${title}“ um ${time} Uhr eingetragen.`);
    }

    function normalizeTime(raw) {
      const m = (raw || "").match(/(\d{1,2})(?::(\d{2}))?/);
      if (!m) return null;
      return `${String(Math.min(23, parseInt(m[1], 10))).padStart(2, "0")}:${String(Math.min(59, parseInt(m[2] || "0", 10))).padStart(2, "0")}`;
    }

    function escapeHtml(s) {
      return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
    }

    function appendLog(sender, text, isJarvis) {
      const log = document.getElementById("chatLog");
      const div = document.createElement("div");
      div.className = isJarvis ? "msg-jarvis" : "msg-user";
      div.innerHTML = `<strong>${escapeHtml(sender)}:</strong> ${escapeHtml(text)}`;
      log.appendChild(div);
      log.scrollTop = log.scrollHeight;
    }

    function speak(text) {
      if ("speechSynthesis" in window) {
        window.speechSynthesis.cancel();
        const u = new SpeechSynthesisUtterance(text);
        u.lang = "de-DE";
        window.speechSynthesis.speak(u);
      }
    }

    function replyJarvis(text) {
      appendLog("J.A.R.V.I.S.", text, true);
      speak(text);
    }

    async function askAI(userText) {
      const arc = document.getElementById("arcRing");
      const status = document.getElementById("statusLabel");
      arc.classList.add("active");
      status.textContent = "DENKT...";

      const weather = `${document.getElementById("tempValue").textContent} (${document.getElementById("weatherDesc").textContent})`;
      const systemPrompt = `Du bist J.A.R.V.I.S., der höfliche, präzise KI-Assistent aus Iron Man. Antworte kurz auf Deutsch.
Aktuelle Daten:
- Ort: Gießen, Wetter: ${weather}
- Uhrzeit: ${new Date().toLocaleTimeString("de-DE")}
- Aktuelle Kalendereinträge: ${JSON.stringify(events)}

WENN der Nutzer einen Termin erstellen oder einplanen will, hänge am ENDE deiner Antwort exakt diese Zeile an:
ACTION_ADD_EVENT:{"title":"TITEL","time":"HH:MM"}`;

      try {
        let replyText = "";

        if (config.provider === "groq") {
          const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "Authorization": `Bearer ${config.apiKey}`
            },
            body: JSON.stringify({
              model: "openai/gpt-oss-120b",
              messages: [
                { role: "system", content: systemPrompt },
                { role: "user", content: userText }
              ],
              temperature: 0.6
            })
          });
          const data = await res.json();
          if (data.error) throw new Error(data.error.message);
          replyText = data.choices[0].message.content;
        } else {
          const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(config.apiKey)}`;
          const res = await fetch(url, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              contents: [{ parts: [{ text: `${systemPrompt}\n\nNutzer: ${userText}` }] }]
            })
          });
          const data = await res.json();
          if (data.error) throw new Error(data.error.message);
          replyText = data.candidates[0].content.parts[0].text;
        }

        // Prüfen, ob die KI einen Termin anlegen will
        const actionMatch = replyText.match(/ACTION_ADD_EVENT:\s*(\{.*?\})/);
        if (actionMatch) {
          try {
            const payload = JSON.parse(actionMatch[1]);
            const time = normalizeTime(payload.time) || "17:00";
            const title = (payload.title || "Termin").trim();
            events.push({ title, time });
            saveEvents();
          } catch {}
          replyText = replyText.replace(/ACTION_ADD_EVENT:\s*\{.*?\}/g, "").trim();
        }

        replyJarvis(replyText);
      } catch (err) {
        appendLog("SYSTEM", `Fehler bei der KI-Anfrage: ${err.message}`, true);
      } finally {
        arc.classList.remove("active");
        status.textContent = "BEREIT";
      }
    }

    function handleCommand(rawText) {
      const text = rawText.trim();
      if (!text) return;
      appendLog("Du", text, false);

      if (!config.apiKey) {
        replyJarvis("Bitte klicke oben rechts auf „API-Key & KI“ und trage zuerst deinen kostenlosen Groq- oder Gemini-Key ein.");
        openSettings();
        return;
      }
      askAI(text);
    }

    function handleSubmit(e) {
      e.preventDefault();
      const input = document.getElementById("cmdInput");
      handleCommand(input.value);
      input.value = "";
    }

    let recognition, listening = false;
    function toggleVoice() {
      const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
      if (!SpeechRec) return replyJarvis("Dein Browser unterstützt keine Spracheingabe.");
      if (!recognition) {
        recognition = new SpeechRec();
        recognition.lang = "de-DE";
        recognition.onresult = (e) => handleCommand(e.results[0][0].transcript);
        recognition.onend = () => {
          listening = false;
          document.getElementById("arcRing").classList.remove("active");
          document.getElementById("statusLabel").textContent = "BEREIT";
        };
      }
      if (!listening) {
        listening = true;
        document.getElementById("arcRing").classList.add("active");
        document.getElementById("statusLabel").textContent = "HÖRT ZU...";
        recognition.start();
      } else {
        recognition.stop();
      }
    }

    function updateClock() {
      const now = new Date();
      document.getElementById("clockTime").textContent = now.toLocaleTimeString("de-DE");
      document.getElementById("clockDate").textContent = now.toLocaleDateString("de-DE", {
        weekday: "long", day: "2-digit", month: "long", year: "numeric"
      });
    }

    async function fetchWeather() {
      try {
        const res = await fetch("https://api.open-meteo.com/v1/forecast?latitude=50.5841&longitude=8.6784&current=temperature_2m,wind_speed_10m,weather_code");
        const cur = (await res.json()).current;
        document.getElementById("tempValue").textContent = `${Math.round(cur.temperature_2m)}°C`;
        document.getElementById("weatherDesc").textContent = cur.weather_code === 0 ? "Klar" : cur.weather_code < 4 ? "Bewölkt" : cur.weather_code < 70 ? "Regen" : "Wechselhaft";
        document.getElementById("weatherWind").textContent = `Wind: ${Math.round(cur.wind_speed_10m)} km/h`;
      } catch {
        document.getElementById("weatherDesc").textContent = "Offline-Modus";
      }
    }

    function exportICS() {
      const today = new Date().toISOString().slice(0, 10).replace(/-/g, "");
      const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//JARVIS HUD//DE"];
      events.forEach((ev, i) => {
        const [hh, mm] = ev.time.split(":");
        lines.push("BEGIN:VEVENT", `UID:jarvis-${today}-${i}@local`, `DTSTART:${today}T${hh}${mm}00`, `SUMMARY:${ev.title}`, "END:VEVENT");
      });
      lines.push("END:VCALENDAR");
      const a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob([lines.join("\r\n")], { type: "text/calendar" }));
      a.download = "jarvis-kalender.ics";
      a.click();
    }

    updateClock();
    setInterval(updateClock, 1000);
    fetchWeather();
    renderEvents();
  </script>
</body>
</html>
