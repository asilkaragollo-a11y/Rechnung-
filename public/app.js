import {
  initAuth,
  googleSignIn,
  getAccessToken,
  clearAccessToken,
  logout,
} from './firebase-client.js';
import {
  geocodePlace,
  mountOrUpdateHoloMap,
  resetMapRef,
  triggerQuotaWarning,
} from './maps-client.js';

// ---------- Safe DOM Helper (Zero innerHTML injection) ----------
function el(tag, attrs = {}, children = []) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === null || v === undefined || v === false) continue;
    if (k === 'className') {
      node.className = String(v);
    } else if (k === 'textContent') {
      node.textContent = String(v);
    } else if (k.startsWith('on') && typeof v === 'function') {
      node.addEventListener(k.slice(2).toLowerCase(), v);
    } else if (k === 'href') {
      const safe = sanitizeUrl(v);
      if (safe) node.setAttribute('href', safe);
    } else if (v === true) {
      node.setAttribute(k, '');
    } else {
      node.setAttribute(k, String(v));
    }
  }
  const list = Array.isArray(children) ? children : [children];
  for (const child of list) {
    if (child === null || child === undefined || child === false) continue;
    if (typeof child === 'string' || typeof child === 'number') {
      node.appendChild(document.createTextNode(String(child)));
    } else {
      node.appendChild(child);
    }
  }
  return node;
}

function sanitizeUrl(raw) {
  if (typeof raw !== 'string') return '';
  try {
    const u = new URL(raw, window.location.origin);
    if (u.protocol === 'https:' || u.protocol === 'http:') return u.toString();
  } catch {
    return '';
  }
  return '';
}

function formatDateTime(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  if (iso.length <= 10) {
    return d.toLocaleDateString('de-DE', { weekday: 'short', day: '2-digit', month: '2-digit' });
  }
  return d.toLocaleString('de-DE', {
    weekday: 'short',
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

// ---------- State ----------
const WA_CONTACTS_KEY = 'jarvis_wa_contacts_v1';
const VOICE_PREF_KEY = 'jarvis_voice_pref_v1';
const VOICE_STYLE_KEY = 'jarvis_voice_style_v1';
const WAKE_WORD_KEY = 'jarvis_wake_word_v1';
const WATCHDOG_KEY = 'jarvis_watchdog_v1';
const WATCHDOG_ALL_KEY = 'jarvis_watchdog_all_v1';
const SEEN_MAIL_KEY = 'jarvis_seen_mail_ids_v1';
const APPLE_EVENTS_KEY = 'jarvis_apple_events_v1';

const state = {
  isCheckingAuth: true,
  needsAuth: true,
  user: null,
  activeTab: 'standby', // 'standby' | 'emails' | 'calendar' | 'tasks' | 'map' | 'whatsapp' | 'photos' | 'voice' | 'log'
  voice: localStorage.getItem(VOICE_PREF_KEY) || 'Charon',
  voiceStyle: localStorage.getItem(VOICE_STYLE_KEY) || '',
  wakeWordEnabled: localStorage.getItem(WAKE_WORD_KEY) === '1',
  callWatchdogEnabled: localStorage.getItem(WATCHDOG_KEY) !== '0',
  callOnEveryEmail: localStorage.getItem(WATCHDOG_ALL_KEY) === '1',
  muted: false,
  callActive: false,
  mode: 'ready', // 'ready' | 'listening' | 'thinking' | 'speaking'
  history: [],
  logs: [],
  emails: [],
  emailsLoading: false,
  emailsError: null,
  selectedEmail: null,
  events: [],
  eventsLoading: false,
  eventsError: null,
  appleEvents: loadAppleEvents(),
  taskListId: '@default',
  taskListTitle: 'Aufgaben',
  tasks: [],
  tasksLoading: false,
  tasksError: null,
  taskFilter: 'open',
  whatsappContacts: loadWaContacts(),
  pendingDrafts: [],
  photoPreviewUrl: '',
  photoBase64: '',
  photoMime: '',
  photoAnalysis: '',
  photoLoading: false,
  incomingCallData: null,
  // Map state
  mapTarget: null,
  mapLoading: false,
  mapError: null,
  mapLastQuery: '',
  // Audio visual state
  audioLevel: 0,
  freqBins: new Float32Array(48),
  speechSimPhase: 0,
  // Gemini availability flag from /api/health
  geminiConfigured: true,
};

function loadAppleEvents() {
  try {
    const parsed = JSON.parse(localStorage.getItem(APPLE_EVENTS_KEY) || '[]');
    return Array.isArray(parsed) ? parsed.slice(0, 100) : [];
  } catch {
    return [];
  }
}
function saveAppleEvents() {
  localStorage.setItem(APPLE_EVENTS_KEY, JSON.stringify(state.appleEvents.slice(0, 100)));
}
function loadSeenMailIds() {
  try {
    const parsed = JSON.parse(localStorage.getItem(SEEN_MAIL_KEY) || '[]');
    return new Set(Array.isArray(parsed) ? parsed : []);
  } catch {
    return new Set();
  }
}
function saveSeenMailIds(set) {
  localStorage.setItem(SEEN_MAIL_KEY, JSON.stringify(Array.from(set).slice(-120)));
}
function loadWaContacts() {
  try {
    const parsed = JSON.parse(localStorage.getItem(WA_CONTACTS_KEY) || '[]');
    if (Array.isArray(parsed)) {
      return parsed
        .filter((c) => c && typeof c.name === 'string')
        .map((c) => ({
          id: String(c.id || Date.now()),
          name: c.name.slice(0, 60),
          phone: String(c.phone || '').replace(/[^0-9+]/g, '').slice(0, 24),
        }));
    }
  } catch {
    // ignore
  }
  return [];
}
function saveWaContacts() {
  localStorage.setItem(WA_CONTACTS_KEY, JSON.stringify(state.whatsappContacts));
}

// ---------- DOM Refs ----------
const quotaBanner = document.getElementById('quotaBanner');
const quotaCloseBtn = document.getElementById('quotaCloseBtn');

const weatherWidget = document.getElementById('weatherWidget');
const weatherIcon = document.getElementById('weatherIcon');
const weatherTemp = document.getElementById('weatherTemp');
const weatherCond = document.getElementById('weatherCond');
const weatherHum = document.getElementById('weatherHum');
const weatherWind = document.getElementById('weatherWind');

const clockHM = document.getElementById('clockHM');
const clockSec = document.getElementById('clockSec');
const clockTz = document.getElementById('clockTz');
const clockDate = document.getElementById('clockDate');

const orbCanvas = document.getElementById('orbCanvas');
const orbCtx = orbCanvas.getContext('2d');
const liveCaption = document.getElementById('liveCaption');

const liveCallBtn = document.getElementById('liveCallBtn');
const menuToggleBtn = document.getElementById('menuToggleBtn');
const menuSheet = document.getElementById('menuSheet');
const menuCloseBtn = document.getElementById('menuCloseBtn');
const menuAuthBtn = document.getElementById('menuAuthBtn');
const menuWakeBtn = document.getElementById('menuWakeBtn');
const cmdForm = document.getElementById('cmdForm');
const cmdInput = document.getElementById('cmdInput');

const drawer = document.getElementById('drawer');
const drawerTitle = document.getElementById('drawerTitle');
const drawerBody = document.getElementById('drawerBody');
const drawerMicBtn = document.getElementById('drawerMicBtn');
const drawerCloseBtn = document.getElementById('drawerCloseBtn');
const draftTray = document.getElementById('draftTray');

const confirmOverlay = document.getElementById('confirmOverlay');
const confirmTitle = document.getElementById('confirmTitle');
const confirmDesc = document.getElementById('confirmDesc');
const confirmCancelBtn = document.getElementById('confirmCancelBtn');
const confirmOkBtn = document.getElementById('confirmOkBtn');

const incomingCallOverlay = document.getElementById('incomingCallOverlay');
const callTitle = document.getElementById('callTitle');
const callReason = document.getElementById('callReason');
const callDeclineBtn = document.getElementById('callDeclineBtn');
const callAcceptBtn = document.getElementById('callAcceptBtn');

// ---------- Case A Quota Banner Listener ----------
window.addEventListener('gmp-quota-exceeded', () => {
  quotaBanner.classList.add('open');
});
quotaCloseBtn.addEventListener('click', () => {
  quotaBanner.classList.remove('open');
});

// ---------- Live Caption Helper (Silent in pure Standby!) ----------
let captionTimer = null;
function showCaption(text, autoHideMs = 0, isError = false) {
  if (captionTimer) {
    clearTimeout(captionTimer);
    captionTimer = null;
  }
  if (!text) {
    liveCaption.classList.remove('visible', 'error');
    return;
  }
  liveCaption.textContent = String(text).slice(0, 180);
  liveCaption.classList.toggle('error', Boolean(isError));
  liveCaption.classList.add('visible');
  if (autoHideMs > 0) {
    captionTimer = setTimeout(() => {
      liveCaption.classList.remove('visible', 'error');
    }, autoHideMs);
  }
}

function setMode(mode, captionText) {
  state.mode = mode;
  drawerMicBtn.textContent = mode === 'listening' ? 'Stopp' : 'Sprechen';
  liveCallBtn.classList.toggle('live', state.callActive || mode === 'listening');
  if (captionText !== undefined) {
    showCaption(captionText);
  } else if (mode === 'listening') {
    showCaption('Ich höre zu...');
  } else if (mode === 'thinking') {
    showCaption('Verarbeite...');
  } else if (mode === 'speaking') {
    showCaption('J.A.R.V.I.S. spricht...');
  } else {
    showCaption('');
  }
}

function addLog(role, text, sources = []) {
  state.logs.push({
    role,
    text,
    sources: Array.isArray(sources) ? sources : [],
    time: new Date().toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
  });
  if (state.logs.length > 60) state.logs.shift();
  if (state.activeTab === 'log') renderDrawer();
}

// ---------- Clock & Date (Top-Right Standby Widget) ----------
function updateClock() {
  const n = new Date();
  const hh = String(n.getHours()).padStart(2, '0');
  const mm = String(n.getMinutes()).padStart(2, '0');
  const ss = String(n.getSeconds()).padStart(2, '0');
  clockHM.textContent = `${hh}:${mm}`;
  clockSec.textContent = `:${ss}`;
  const offsetMin = -n.getTimezoneOffset();
  const offsetHr = Math.round(offsetMin / 60);
  clockTz.textContent = `UTC${offsetHr >= 0 ? '+' : ''}${offsetHr}`;
  const dd = String(n.getDate()).padStart(2, '0');
  const mo = String(n.getMonth() + 1).padStart(2, '0');
  const yyyy = n.getFullYear();
  clockDate.textContent = `${dd}.${mo}.${yyyy}`;
}
setInterval(updateClock, 1000);
updateClock();

// ---------- Live Weather Widget (Real Open-Meteo API, Top-Left) ----------
function setWeatherIconSvg(kind) {
  const NS = 'http://www.w3.org/2000/svg';
  weatherIcon.replaceChildren();
  const add = (tag, attrs) => {
    const node = document.createElementNS(NS, tag);
    for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, String(v));
    weatherIcon.appendChild(node);
  };
  if (kind === 'sun') {
    add('circle', { cx: 32, cy: 32, r: 12 });
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      add('line', {
        x1: Math.round(32 + Math.cos(a) * 18),
        y1: Math.round(32 + Math.sin(a) * 18),
        x2: Math.round(32 + Math.cos(a) * 24),
        y2: Math.round(32 + Math.sin(a) * 24),
      });
    }
  } else if (kind === 'rain' || kind === 'storm') {
    add('circle', { cx: 42, cy: 20, r: 7, opacity: kind === 'storm' ? '0.4' : '0.85' });
    add('path', { d: 'M18 39h26a9 9 0 0 0 1.5-17.8A12 12 0 0 0 22 18a8 8 0 0 0-4 21Z' });
    add('line', { x1: 22, y1: 45, x2: 19, y2: 52 });
    add('line', { x1: 31, y1: 45, x2: 28, y2: 52 });
    add('line', { x1: 40, y1: 45, x2: 37, y2: 52 });
    if (kind === 'storm') add('path', { d: 'M33 41l-4 8h5l-3 7' });
  } else if (kind === 'snow') {
    add('path', { d: 'M18 39h26a9 9 0 0 0 1.5-17.8A12 12 0 0 0 22 18a8 8 0 0 0-4 21Z' });
    add('circle', { cx: 23, cy: 48, r: 2 });
    add('circle', { cx: 32, cy: 50, r: 2 });
    add('circle', { cx: 41, cy: 48, r: 2 });
  } else if (kind === 'fog') {
    add('line', { x1: 14, y1: 26, x2: 50, y2: 26 });
    add('line', { x1: 18, y1: 35, x2: 48, y2: 35 });
    add('line', { x1: 14, y1: 44, x2: 44, y2: 44 });
  } else if (kind === 'cloud') {
    add('path', { d: 'M18 42h27a10 10 0 0 0 2-19.8A13 13 0 0 0 22 18a9 9 0 0 0-4 24Z' });
  } else {
    // partly cloudy
    add('circle', { cx: 42, cy: 20, r: 7 });
    add('path', { d: 'M18 42h25a9 9 0 0 0 1.5-17.8A12 12 0 0 0 22 20a8 8 0 0 0-4 22Z' });
  }
}

async function loadWeather(useGeolocation = false) {
  let lat = 50.58;
  let lon = 8.68;
  if (useGeolocation && navigator.geolocation) {
    try {
      const pos = await new Promise((resolve, reject) => {
        navigator.geolocation.getCurrentPosition(resolve, reject, { timeout: 5000 });
      });
      lat = pos.coords.latitude;
      lon = pos.coords.longitude;
    } catch {
      // keep default coordinates
    }
  }
  try {
    const res = await fetch(`/api/weather?lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lon)}`);
    if (!res.ok) throw new Error('Wetterfehler');
    const data = await res.json();
    weatherTemp.textContent = `${data.tempC}°C`;
    weatherCond.textContent = data.condition || 'AKTUELL';
    weatherHum.textContent = `${data.humidity}%`;
    weatherWind.textContent = String(data.windKmh);
    setWeatherIconSvg(data.icon || 'partly');
  } catch {
    weatherCond.textContent = 'OFFLINE';
  }
}
weatherWidget.addEventListener('click', () => loadWeather(true));
loadWeather(false);
setInterval(() => loadWeather(false), 10 * 60 * 1000);

// ---------- Confirmation Dialog (MANDATORY for all Workspace Mutations) ----------
let confirmResolver = null;
function requestConfirmation(title, description, okLabel = 'Bestätigen') {
  return new Promise((resolve) => {
    confirmTitle.textContent = title;
    confirmDesc.textContent = description;
    confirmOkBtn.textContent = okLabel;
    confirmOverlay.classList.add('open');
    confirmResolver = resolve;
  });
}
confirmCancelBtn.addEventListener('click', () => {
  confirmOverlay.classList.remove('open');
  if (confirmResolver) {
    const r = confirmResolver;
    confirmResolver = null;
    r(false);
  }
});
confirmOkBtn.addEventListener('click', () => {
  confirmOverlay.classList.remove('open');
  if (confirmResolver) {
    const r = confirmResolver;
    confirmResolver = null;
    r(true);
  }
});

// ---------- Web Audio Engine (Real TTS Playback + Mic Reactivity) ----------
let audioCtx = null;
let ttsAnalyser = null;
let micAnalyser = null;
let micStream = null;
let currentAudioEl = null;
let currentAudioUrl = null;
let currentPlaybackSeq = 0;

function ensureAudioContext() {
  if (!audioCtx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC) audioCtx = new AC();
  }
  if (audioCtx && audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function stopSpeaking() {
  currentPlaybackSeq++;
  if (currentAudioEl) {
    try {
      currentAudioEl.pause();
      currentAudioEl.src = '';
    } catch {
      // ignore
    }
    currentAudioEl = null;
  }
  if (currentAudioUrl) {
    URL.revokeObjectURL(currentAudioUrl);
    currentAudioUrl = null;
  }
  if ('speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // ignore
    }
  }
  ttsAnalyser = null;
  if (state.mode === 'speaking') setMode('ready');
}

function fallbackBrowserSpeak(text, seq, onDone) {
  if (!('speechSynthesis' in window)) {
    onDone();
    return;
  }
  const voices = window.speechSynthesis.getVoices() || [];
  const deVoice = voices.find((v) => v.lang && v.lang.toLowerCase().startsWith('de'));
  const chunks = text.match(/[^.!?]+[.!?]?/g)?.map((s) => s.trim()).filter(Boolean) || [text];
  let idx = 0;
  const speakNext = () => {
    if (seq !== currentPlaybackSeq || idx >= chunks.length) {
      onDone();
      return;
    }
    const utter = new SpeechSynthesisUtterance(chunks[idx++]);
    utter.lang = 'de-DE';
    utter.rate = 1.02;
    if (deVoice) utter.voice = deVoice;
    utter.onend = speakNext;
    utter.onerror = speakNext;
    try {
      window.speechSynthesis.speak(utter);
    } catch {
      speakNext();
    }
  };
  speakNext();
}

async function speakText(text) {
  stopSpeaking();
  if (!text || state.muted) {
    if (state.callActive) setTimeout(() => startListening(true), 250);
    return;
  }
  const seq = currentPlaybackSeq;
  ensureAudioContext();
  setMode('speaking', text.length > 96 ? `${text.slice(0, 96)}…` : text);

  const finish = () => {
    if (seq !== currentPlaybackSeq) return;
    ttsAnalyser = null;
    if (currentAudioUrl) {
      URL.revokeObjectURL(currentAudioUrl);
      currentAudioUrl = null;
    }
    currentAudioEl = null;
    setMode('ready');
    if (state.callActive) {
      setTimeout(() => {
        if (state.callActive && state.mode === 'ready') startListening(true);
      }, 320);
    } else if (state.wakeWordEnabled) {
      setTimeout(() => {
        if (state.wakeWordEnabled && state.mode === 'ready') startWakeWordListener();
      }, 350);
    }
  };

  try {
    const res = await fetch('/api/tts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        text: text.slice(0, 1200),
        voice: state.voice,
        voiceStyle: state.voiceStyle,
      }),
    });
    if (!res.ok) throw new Error(`TTS HTTP ${res.status}`);
    if (seq !== currentPlaybackSeq) return;

    const blob = await res.blob();
    if (seq !== currentPlaybackSeq) return;
    const url = URL.createObjectURL(blob);
    currentAudioUrl = url;
    const audio = new Audio(url);
    currentAudioEl = audio;

    if (audioCtx) {
      try {
        const src = audioCtx.createMediaElementSource(audio);
        const analyser = audioCtx.createAnalyser();
        analyser.fftSize = 128;
        analyser.smoothingTimeConstant = 0.78;
        src.connect(analyser);
        analyser.connect(audioCtx.destination);
        ttsAnalyser = analyser;
      } catch {
        // fallback ok
      }
    }
    audio.onended = finish;
    audio.onerror = () => fallbackBrowserSpeak(text, seq, finish);
    await audio.play();
  } catch {
    if (seq !== currentPlaybackSeq) return;
    fallbackBrowserSpeak(text, seq, finish);
  }
}

// ---------- Voice Input (SpeechRecognition + MediaRecorder/Gemini Transcribe fallback) ----------
let recognition = null;
let mediaRecorder = null;
let recordedChunks = [];
let silenceTimer = null;
let isRecordingFallback = false;

function stopMic() {
  if (silenceTimer) {
    clearTimeout(silenceTimer);
    silenceTimer = null;
  }
  if (recognition) {
    try { recognition.stop(); } catch { /* ignore */ }
  }
  if (mediaRecorder && isRecordingFallback) {
    try { mediaRecorder.stop(); } catch { /* ignore */ }
  }
  if (micStream) {
    micStream.getTracks().forEach((t) => t.stop());
    micStream = null;
  }
  micAnalyser = null;
  if (state.mode === 'listening') setMode('ready');
}

async function attachMicAnalyser() {
  if (!navigator.mediaDevices?.getUserMedia) return null;
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    micStream = stream;
    const ctx = ensureAudioContext();
    if (ctx) {
      const src = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 128;
      analyser.smoothingTimeConstant = 0.72;
      src.connect(analyser);
      micAnalyser = analyser;
    }
    return stream;
  } catch {
    return null;
  }
}

function blobToBase64(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const str = String(reader.result || '');
      const comma = str.indexOf(',');
      resolve(comma >= 0 ? str.slice(comma + 1) : str);
    };
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

async function startRecorderFallback(fromCallAuto) {
  const stream = await attachMicAnalyser();
  if (!stream) {
    if (!fromCallAuto) showCaption('Mikrofonzugriff wurde nicht erlaubt.', 3500, true);
    return;
  }
  if (typeof MediaRecorder === 'undefined') {
    stopMic();
    showCaption('Sprachaufnahme in diesem Browser nicht verfügbar.', 3500, true);
    return;
  }
  recordedChunks = [];
  let mimeType = '';
  for (const candidate of ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg']) {
    if (MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(candidate)) {
      mimeType = candidate;
      break;
    }
  }
  try {
    mediaRecorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
  } catch {
    mediaRecorder = new MediaRecorder(stream);
  }
  isRecordingFallback = true;
  setMode('listening', 'Ich höre zu — sprich jetzt...');

  mediaRecorder.ondataavailable = (e) => {
    if (e.data && e.data.size > 0) recordedChunks.push(e.data);
  };
  mediaRecorder.onstop = async () => {
    isRecordingFallback = false;
    const finalMime = mediaRecorder?.mimeType || mimeType || 'audio/webm';
    const blob = new Blob(recordedChunks, { type: finalMime });
    if (micStream) {
      micStream.getTracks().forEach((t) => t.stop());
      micStream = null;
    }
    micAnalyser = null;
    if (blob.size < 1200) {
      setMode('ready');
      return;
    }
    setMode('thinking', 'Sprache wird erkannt...');
    try {
      const base64 = await blobToBase64(blob);
      const res = await fetch('/api/transcribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ audioBase64: base64, mimeType: finalMime }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || 'Transkription fehlgeschlagen');
      if (data.text) handleCommand(data.text);
      else setMode('ready');
    } catch (err) {
      showCaption(err.message, 4000, true);
      setMode('ready');
    }
  };

  mediaRecorder.start();

  // Automatic silence detection (hands-free on iPhone/iPad Safari)
  let heardSpeech = false;
  let silenceStart = null;
  const vadStart = performance.now();
  const vadTick = () => {
    if (!isRecordingFallback || !mediaRecorder || mediaRecorder.state !== 'recording') return;
    if (micAnalyser) {
      const buf = new Uint8Array(micAnalyser.fftSize);
      micAnalyser.getByteTimeDomainData(buf);
      let sumSq = 0;
      for (let i = 0; i < buf.length; i++) {
        const v = (buf[i] - 128) / 128;
        sumSq += v * v;
      }
      const rms = Math.sqrt(sumSq / buf.length);
      if (rms > 0.032) {
        heardSpeech = true;
        silenceStart = null;
      } else if (heardSpeech) {
        if (!silenceStart) silenceStart = performance.now();
        else if (performance.now() - silenceStart > 1400) {
          mediaRecorder.stop();
          return;
        }
      }
    }
    if (performance.now() - vadStart > 15000) {
      mediaRecorder.stop();
      return;
    }
    silenceTimer = setTimeout(vadTick, 120);
  };
  silenceTimer = setTimeout(vadTick, 400);
}

// ---------- Wake-Word ("Jarvis") Continuous Listener ----------
let wakeRec = null;
let wakeActive = false;

function stopWakeWordListener() {
  wakeActive = false;
  if (wakeRec) {
    try {
      wakeRec.onend = null;
      wakeRec.stop();
    } catch { /* ignore */ }
    wakeRec = null;
  }
}

function startWakeWordListener() {
  if (!state.wakeWordEnabled || state.mode !== 'ready' || state.callActive) return;
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR || wakeActive) return;
  try {
    wakeRec = new SR();
    wakeRec.lang = 'de-DE';
    wakeRec.continuous = true;
    wakeRec.interimResults = true;
    wakeActive = true;
    wakeRec.onresult = (event) => {
      if (state.mode !== 'ready' || state.callActive) return;
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const res = event.results[i];
        const transcript = (res[0]?.transcript || '').trim();
        const lower = transcript.toLowerCase();
        const idx = lower.indexOf('jarvis');
        if (idx >= 0 && res.isFinal) {
          stopWakeWordListener();
          const after = transcript.slice(idx + 6).replace(/^[\s,.:!?-]+/, '').trim();
          if (after.length > 1) {
            handleCommand(after);
          } else {
            state.callActive = true;
            speakText('Ja, ich höre zu.');
          }
          return;
        }
      }
    };
    wakeRec.onerror = () => { wakeActive = false; };
    wakeRec.onend = () => {
      wakeActive = false;
      if (state.wakeWordEnabled && state.mode === 'ready' && !state.callActive) {
        setTimeout(() => startWakeWordListener(), 500);
      }
    };
    wakeRec.start();
  } catch {
    wakeActive = false;
  }
}

async function startListening(fromCallAuto = false) {
  ensureAudioContext();
  stopWakeWordListener();
  if (state.mode === 'speaking') stopSpeaking();
  if (state.mode === 'listening') {
    stopMic();
    return;
  }
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  const isIOSOrSafari = /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (/^((?!chrome|android).)*safari/i.test(navigator.userAgent));

  if (!SR || isIOSOrSafari) {
    await startRecorderFallback(fromCallAuto);
    return;
  }
  attachMicAnalyser();
  if (!recognition) {
    recognition = new SR();
    recognition.lang = 'de-DE';
    recognition.interimResults = true;
    recognition.continuous = false;
    recognition.onresult = (event) => {
      let interim = '';
      let finalStr = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const res = event.results[i];
        if (res.isFinal) finalStr += res[0].transcript;
        else interim += res[0].transcript;
      }
      if (interim) showCaption(`„${interim.trim()}“`);
      if (finalStr.trim()) {
        stopMic();
        handleCommand(finalStr.trim());
      }
    };
    recognition.onerror = () => stopMic();
    recognition.onend = () => {
      if (micStream) {
        micStream.getTracks().forEach((t) => t.stop());
        micStream = null;
      }
      micAnalyser = null;
      if (state.mode === 'listening') setMode('ready');
    };
  }
  try {
    setMode('listening');
    recognition.start();
  } catch {
    await startRecorderFallback(fromCallAuto);
  }
}

// ---------- Deterministic Local Voice Intent Detection ----------
function detectLocalCommandIntent(text) {
  const clean = text.trim();
  const lower = clean.toLowerCase();

  // Return to clean Standby
  if (/^(standby|stand-?by|schließen|schliessen|zurück|zurueck|alles schließen|display aus|ruhemodus|home)$/i.test(lower)) {
    return { type: 'panel', panel: 'standby' };
  }
  // Map commands: "öffne mir Berlin", "Karte von München", "zeig mir Hamburg auf der Karte"
  const mapPatterns = [
    /(?:öffne|oeffne|zeig|zeige)\s+(?:mir\s+)?(?:die\s+)?karte\s+(?:von|für|fuer|über|ueber)?\s*(.+)/i,
    /karte\s+(?:von|für|fuer)\s+(.+)/i,
    /(?:öffne|oeffne|zeig|zeige)\s+(?:mir\s+)?(?:den\s+ort\s+|die\s+stadt\s+)?([a-zäöüß][a-zäöüß0-9\s,.-]{1,60})$/i,
  ];
  for (const re of mapPatterns) {
    const m = clean.match(re);
    if (m && m[1]) {
      const candidate = m[1].replace(/\s+(auf\s+der\s+karte|bitte|jetzt)$/i, '').trim();
      const nonPlaces = /^(e-?mails?|mails?|postfach|kalender|termine?|aufgaben?|tasks?|whatsapp|fotos?|bilder?|kamera|stimme|einstellungen|menü|menu|verlauf|log|standby)$/i;
      if (candidate.length >= 2 && !nonPlaces.test(candidate)) {
        return { type: 'map', query: candidate };
      }
    }
  }
  if (/(e-?mails?|postfach|gmail|nachrichten\s+abruf)/i.test(lower) && /(ruf|check|zeig|öffne|oeffne|prüf|pruef|hab)/i.test(lower)) {
    return { type: 'panel', panel: 'emails' };
  }
  if (/(kalender|termine?)/i.test(lower) && /(check|zeig|öffne|oeffne|prüf|pruef|was|hab|ruf)/i.test(lower)) {
    return { type: 'panel', panel: 'calendar' };
  }
  if (/(aufgaben?|to-?do|tasks?)/i.test(lower) && /(check|zeig|öffne|oeffne|prüf|pruef|was|hab)/i.test(lower)) {
    return { type: 'panel', panel: 'tasks' };
  }
  if (/(whatsapp)/i.test(lower)) {
    return { type: 'panel', panel: 'whatsapp' };
  }
  if (/(fotos?|bilder?|kamera)/i.test(lower) && /(öffne|oeffne|zeig|analys)/i.test(lower)) {
    return { type: 'panel', panel: 'photos' };
  }
  if (/(stimme|voice|einstellungen)/i.test(lower) && /(öffne|oeffne|zeig|änder|aender)/i.test(lower)) {
    return { type: 'panel', panel: 'voice' };
  }
  return null;
}

// ---------- Workspace API Helpers ----------
async function workspaceFetch(url, options = {}) {
  const token = getAccessToken();
  if (!token) {
    const err = new Error('Nicht angemeldet.');
    err.status = 401;
    throw err;
  }
  const res = await fetch(url, {
    ...options,
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
  });
  let data = null;
  try { data = await res.json(); } catch { data = null; }
  if (res.status === 401) {
    clearAccessToken();
    setSignedOut('Deine Google-Sitzung ist abgelaufen. Bitte melde dich erneut an.');
    const err = new Error('Google-Sitzung abgelaufen.');
    err.status = 401;
    throw err;
  }
  if (!res.ok) throw new Error(data?.error || `HTTP ${res.status}`);
  return data;
}

async function refreshEmails(query = '') {
  if (!getAccessToken()) return;
  state.emailsLoading = true;
  state.emailsError = null;
  if (state.activeTab === 'emails') renderDrawer();
  try {
    const params = query ? `?q=${encodeURIComponent(query)}` : '';
    const data = await workspaceFetch(`/api/workspace/emails${params}`);
    state.emails = Array.isArray(data.emails) ? data.emails : [];
  } catch (err) {
    state.emailsError = err.message;
  } finally {
    state.emailsLoading = false;
    if (state.activeTab === 'emails') renderDrawer();
  }
}

async function refreshCalendar() {
  if (!getAccessToken()) return;
  state.eventsLoading = true;
  state.eventsError = null;
  if (state.activeTab === 'calendar') renderDrawer();
  try {
    const data = await workspaceFetch('/api/workspace/calendar?days=14');
    state.events = Array.isArray(data.events) ? data.events : [];
  } catch (err) {
    state.eventsError = err.message;
  } finally {
    state.eventsLoading = false;
    if (state.activeTab === 'calendar') renderDrawer();
  }
}

async function refreshTasks() {
  if (!getAccessToken()) return;
  state.tasksLoading = true;
  state.tasksError = null;
  if (state.activeTab === 'tasks') renderDrawer();
  try {
    const data = await workspaceFetch('/api/workspace/tasks');
    state.taskListId = data.taskListId || '@default';
    state.taskListTitle = data.taskListTitle || 'Aufgaben';
    state.tasks = Array.isArray(data.items) ? data.items : [];
  } catch (err) {
    state.tasksError = err.message;
  } finally {
    state.tasksLoading = false;
    if (state.activeTab === 'tasks') renderDrawer();
  }
}

async function refreshAllWorkspace() {
  if (!getAccessToken()) return;
  await Promise.all([refreshEmails(), refreshCalendar(), refreshTasks()]);
}

// ---------- Confirmed Workspace Mutations ----------
async function confirmCreateEvent(action) {
  const startLabel = formatDateTime(action.startIso);
  const ok = await requestConfirmation(
    'Termin anlegen?',
    `„${action.title}“ am ${startLabel}${action.location ? ` (${action.location})` : ''} in deinen Google Calendar eintragen?`,
    'Termin erstellen'
  );
  if (!ok) {
    addLog('tool', `Termin abgebrochen: ${action.title}`);
    return;
  }
  try {
    await workspaceFetch('/api/workspace/calendar', {
      method: 'POST',
      body: JSON.stringify({
        title: action.title,
        startIso: action.startIso,
        endIso: action.endIso,
        location: action.location || '',
        description: action.description || '',
        timezone: action.timezone || Intl.DateTimeFormat().resolvedOptions().timeZone,
      }),
    });
    addLog('tool', `Termin angelegt: ${action.title}`);
    await refreshCalendar();
    speakText(`Alles klar, ich habe den Termin ${action.title} eingetragen.`);
  } catch (err) {
    addLog('tool', `Termin-Fehler: ${err.message}`);
  }
}

async function confirmCreateTask(action) {
  const ok = await requestConfirmation(
    'Aufgabe erstellen?',
    `Soll „${action.title}“ in deine Google-Tasks-Liste aufgenommen werden?`,
    'Aufgabe anlegen'
  );
  if (!ok) return;
  try {
    await workspaceFetch('/api/workspace/tasks', {
      method: 'POST',
      body: JSON.stringify({
        listId: state.taskListId,
        title: action.title,
        notes: action.notes || '',
        due: action.due || '',
      }),
    });
    addLog('tool', `Aufgabe erstellt: ${action.title}`);
    await refreshTasks();
    speakText(`Die Aufgabe ${action.title} wurde erstellt.`);
  } catch (err) {
    addLog('tool', `Aufgaben-Fehler: ${err.message}`);
  }
}

async function confirmToggleTask(task, nextCompleted) {
  const ok = await requestConfirmation(
    nextCompleted ? 'Aufgabe abhaken?' : 'Aufgabe wieder öffnen?',
    `Möchtest du „${task.title}“ als ${nextCompleted ? 'erledigt' : 'offen'} markieren?`,
    nextCompleted ? 'Erledigen' : 'Öffnen'
  );
  if (!ok) return;
  try {
    await workspaceFetch(`/api/workspace/tasks/${encodeURIComponent(task.id)}`, {
      method: 'PATCH',
      body: JSON.stringify({ listId: task.listId || state.taskListId, completed: nextCompleted }),
    });
    addLog('tool', `Aufgabe ${nextCompleted ? 'erledigt' : 'geöffnet'}: ${task.title}`);
    await refreshTasks();
  } catch (err) {
    addLog('tool', `Aufgaben-Fehler: ${err.message}`);
  }
}

async function confirmDeleteTask(task) {
  const ok = await requestConfirmation(
    'Aufgabe löschen?',
    `Möchtest du „${task.title}“ endgültig aus Google Tasks löschen?`,
    'Löschen'
  );
  if (!ok) return;
  try {
    await workspaceFetch(
      `/api/workspace/tasks/${encodeURIComponent(task.id)}?listId=${encodeURIComponent(task.listId || state.taskListId)}`,
      { method: 'DELETE' }
    );
    addLog('tool', `Aufgabe gelöscht: ${task.title}`);
    await refreshTasks();
  } catch (err) {
    addLog('tool', `Lösch-Fehler: ${err.message}`);
  }
}

// ---------- Map Search & Display ----------
async function searchAndOpenMap(query) {
  const clean = String(query || '').trim();
  if (!clean) {
    openTab('map');
    return;
  }
  state.mapLastQuery = clean;
  state.mapLoading = true;
  state.mapError = null;
  openTab('map');
  try {
    const found = await geocodePlace(clean);
    if (!found) {
      state.mapError = `Kein Ort für „${clean}“ gefunden.`;
      state.mapTarget = null;
    } else {
      state.mapTarget = found;
      addLog('tool', `Karte geöffnet: ${found.formattedAddress}`);
    }
  } catch (err) {
    state.mapError = err.message;
  } finally {
    state.mapLoading = false;
    if (state.activeTab === 'map') renderDrawer();
  }
}

// ---------- Draft Tray ----------
function renderDraftTray() {
  draftTray.replaceChildren();
  for (const draft of state.pendingDrafts) {
    const safeUrl = sanitizeUrl(draft.url);
    draftTray.appendChild(
      el('div', { className: 'draft-card' }, [
        el('div', { style: 'flex:1;min-width:180px;' }, [
          el('div', { className: 'card-title', textContent: `WhatsApp-Entwurf für ${draft.recipientName}` }),
          el('div', { className: 'card-body', textContent: draft.message }),
        ]),
        el('div', { style: 'display:flex;gap:8px;align-items:center;' }, [
          safeUrl
            ? el('a', {
                className: 'wa-link',
                href: safeUrl,
                target: '_blank',
                rel: 'noopener noreferrer',
                textContent: 'In WhatsApp öffnen',
              })
            : null,
          el('button', {
            type: 'button',
            className: 'ghost-btn',
            textContent: 'Schließen',
            onClick: () => {
              state.pendingDrafts = state.pendingDrafts.filter((d) => d.id !== draft.id);
              renderDraftTray();
            },
          }),
        ]),
      ])
    );
  }
}

// ---------- Main Command Handler ----------
async function handleCommand(rawText) {
  const text = String(rawText || '').trim();
  if (!text) return;
  menuSheet.classList.remove('open');
  addLog('user', text);
  state.history.push({ role: 'user', text });

  // Instant deterministic display switching (works immediately!)
  const local = detectLocalCommandIntent(text);
  if (local?.type === 'panel') {
    if (local.panel === 'standby') {
      openTab('standby');
      if (!state.geminiConfigured) {
        showCaption('Standby aktiv.', 1800);
        setMode('ready');
        return;
      }
    } else {
      openTab(local.panel);
    }
  } else if (local?.type === 'map') {
    await searchAndOpenMap(local.query);
    if (!state.geminiConfigured) {
      setMode('ready');
      showCaption(state.mapTarget ? `Karte: ${state.mapTarget.shortLabel}` : (state.mapError || 'Karte geöffnet'), 3000);
      return;
    }
  }

  setMode('thinking');

  try {
    const token = getAccessToken();
    const headers = { 'Content-Type': 'application/json' };
    if (token) headers.Authorization = `Bearer ${token}`;

    const res = await fetch('/api/chat', {
      method: 'POST',
      headers,
      body: JSON.stringify({
        message: text,
        history: state.history.slice(-8),
        timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'Europe/Berlin',
        localTime: new Date().toLocaleString('de-DE', {
          weekday: 'long',
          day: '2-digit',
          month: '2-digit',
          year: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
        }),
        whatsappContacts: state.whatsappContacts,
        appleEvents: state.appleEvents.slice(0, 20),
      }),
    });

    const data = await res.json();
    if (!res.ok) {
      throw new Error(data?.error || `HTTP ${res.status}`);
    }

    if (data.mapsQuotaExceeded) {
      triggerQuotaWarning();
    }
    if (Array.isArray(data.toolLogs)) {
      for (const l of data.toolLogs) addLog('tool', l);
    }
    if (data.mapTarget) {
      state.mapTarget = data.mapTarget;
      state.mapError = null;
      state.mapLastQuery = data.mapTarget.shortLabel || '';
    }
    if (data.displayPanel) {
      openTab(data.displayPanel);
    }
    if (data.lastDataUpdated?.emails) refreshEmails();
    if (data.lastDataUpdated?.calendar) refreshCalendar();
    if (data.lastDataUpdated?.tasks) refreshTasks();

    const reply = data.reply || 'Erledigt.';
    state.history.push({ role: 'assistant', text: reply });
    addLog('jarvis', reply, data.sources || []);

    await speakText(reply);

    if (Array.isArray(data.pendingActions)) {
      for (const action of data.pendingActions) {
        if (action.type === 'whatsapp_draft') {
          state.pendingDrafts.unshift(action);
          if (state.pendingDrafts.length > 3) state.pendingDrafts.pop();
          renderDraftTray();
        } else if (action.type === 'create_calendar_event') {
          await confirmCreateEvent(action);
        } else if (action.type === 'create_task') {
          await confirmCreateTask(action);
        } else if (action.type === 'complete_task') {
          await confirmToggleTask({ id: action.taskId, listId: action.listId, title: action.title }, true);
        }
      }
    }
  } catch (err) {
    addLog('tool', err.message);
    setMode('ready');
    showCaption(err.message, 4500, true);
  }
}

// ---------- Official Google Sign-In Button Builder ----------
function buildGoogleSignInButton() {
  const NS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '0 0 48 48');
  svg.style.width = '20px';
  svg.style.height = '20px';
  const paths = [
    ['#EA4335', 'M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z'],
    ['#4285F4', 'M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z'],
    ['#FBBC05', 'M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z'],
    ['#34A853', 'M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z'],
  ];
  for (const [fill, d] of paths) {
    const p = document.createElementNS(NS, 'path');
    p.setAttribute('fill', fill);
    p.setAttribute('d', d);
    svg.appendChild(p);
  }
  return el('button', { type: 'button', className: 'gsi-material-button', onClick: handleGoogleLogin }, [
    svg,
    el('span', { textContent: 'Sign in with Google' }),
  ]);
}

// ---------- Tabs & Holographic Display Card ----------
function openTab(tab) {
  const target = tab || 'standby';
  if (state.activeTab === 'map' && target !== 'map') {
    resetMapRef();
  }
  state.activeTab = target;
  menuSheet.classList.remove('open');
  if (target === 'standby') {
    drawer.classList.remove('open');
    return;
  }
  if (target === 'emails' && !state.needsAuth && state.emails.length === 0 && !state.emailsLoading) {
    refreshEmails();
  }
  if (target === 'calendar' && !state.needsAuth && state.events.length === 0 && !state.eventsLoading) {
    refreshCalendar();
  }
  if (target === 'tasks' && !state.needsAuth && state.tasks.length === 0 && !state.tasksLoading) {
    refreshTasks();
  }
  drawer.classList.add('open');
  renderDrawer();
}

function renderDrawer() {
  drawerBody.replaceChildren();

  if (state.activeTab === 'map') {
    drawerTitle.textContent = state.mapTarget?.shortLabel
      ? `KARTE // ${state.mapTarget.shortLabel.toUpperCase()}`
      : 'INTERAKTIVE KARTE';

    const searchIn = el('input', {
      type: 'text',
      className: 'field',
      placeholder: 'Stadt oder Adresse suchen (z.B. Berlin, Brandenburger Tor)...',
      value: state.mapLastQuery || '',
    });
    const form = el(
      'form',
      {
        className: 'toolbar-row',
        onSubmit: (e) => {
          e.preventDefault();
          const q = searchIn.value.trim();
          if (q) searchAndOpenMap(q);
        },
      },
      [
        searchIn,
        el('button', { type: 'submit', className: 'dock-btn primary', textContent: 'Suchen' }),
      ]
    );
    drawerBody.appendChild(form);

    if (state.mapError) {
      drawerBody.appendChild(el('div', { className: 'notice-box', textContent: state.mapError }));
    }

    const mapWrap = el('div', { className: 'holo-map-wrap' });
    const mapDiv = el('div', { id: 'holoMap' });
    mapWrap.appendChild(mapDiv);
    drawerBody.appendChild(mapWrap);

    if (state.mapLoading) {
      drawerBody.appendChild(el('div', { className: 'card-meta', textContent: 'Suche Koordinaten...' }));
    } else if (state.mapTarget) {
      drawerBody.appendChild(
        el('div', { className: 'stat-row' }, [
          el('span', { className: 'card-body', textContent: state.mapTarget.formattedAddress }),
          el('span', {
            className: 'holo-map-coords',
            textContent: `${state.mapTarget.lat.toFixed(4)}, ${state.mapTarget.lng.toFixed(4)}`,
          }),
        ])
      );
      mountOrUpdateHoloMap(mapDiv, state.mapTarget).catch((err) => {
        if (err?.code === 'QUOTA_EXCEEDED') triggerQuotaWarning();
        state.mapError = err.message;
        drawerBody.appendChild(el('div', { className: 'notice-box', textContent: err.message }));
      });
    } else {
      // Initial Berlin showcase via real geocoding when opened manually without query
      drawerBody.appendChild(
        el('div', {
          className: 'card-meta',
          textContent: 'Sage z.B. „Öffne mir Berlin“ oder gib oben einen Ort ein.',
        })
      );
      if (!state.mapLoading && !state.mapError && !state.mapLastQuery) {
        searchAndOpenMap('Berlin');
      }
    }
    return;
  }

  if (state.activeTab === 'emails') {
    drawerTitle.textContent = 'GMAIL-POSTFACH';
    if (state.needsAuth) {
      drawerBody.appendChild(
        el('div', { className: 'empty-state' }, [
          el('div', { textContent: 'Verbinde dich mit Google, um deine echten E-Mails hier abzurufen.' }),
          buildGoogleSignInButton(),
        ])
      );
      return;
    }
    const searchInput = el('input', {
      type: 'text',
      className: 'field',
      placeholder: 'E-Mails durchsuchen (z.B. is:unread)...',
    });
    drawerBody.appendChild(
      el('div', { className: 'toolbar-row' }, [
        searchInput,
        el('button', { type: 'button', className: 'action-btn', textContent: 'Suchen', onClick: () => refreshEmails(searchInput.value.trim()) }),
        el('button', { type: 'button', className: 'ghost-btn', textContent: 'Aktualisieren', onClick: () => refreshEmails() }),
      ])
    );

    if (state.selectedEmail) {
      const m = state.selectedEmail;
      drawerBody.appendChild(
        el('div', { className: 'list-card' }, [
          el('div', { className: 'card-top' }, [
            el('div', {}, [
              el('div', { className: 'card-title', textContent: m.subject }),
              el('div', { className: 'card-meta', textContent: `${m.from} · ${m.date}` }),
            ]),
            el('button', {
              type: 'button',
              className: 'ghost-btn',
              textContent: 'Zurück',
              onClick: () => { state.selectedEmail = null; renderDrawer(); },
            }),
          ]),
          el('div', { className: 'card-body', style: 'white-space:pre-wrap;', textContent: m.body || m.snippet || '' }),
          el('div', { className: 'toolbar-row', style: 'margin-top:6px;' }, [
            el('button', {
              type: 'button',
              className: 'action-btn',
              textContent: 'Vorlesen',
              onClick: () => speakText(`E-Mail von ${m.from}. Betreff: ${m.subject}. ${(m.snippet || m.body || '').slice(0, 550)}`),
            }),
          ]),
        ])
      );
      return;
    }

    if (state.emailsLoading) {
      drawerBody.appendChild(el('div', { className: 'skeleton', style: 'height:54px;' }));
      drawerBody.appendChild(el('div', { className: 'skeleton', style: 'height:54px;' }));
      return;
    }
    if (state.emailsError) {
      drawerBody.appendChild(el('div', { className: 'notice-box', textContent: state.emailsError }));
      return;
    }
    if (state.emails.length === 0) {
      drawerBody.appendChild(el('div', { className: 'empty-state', textContent: 'Keine E-Mails gefunden.' }));
      return;
    }
    for (const m of state.emails) {
      drawerBody.appendChild(
        el(
          'div',
          {
            className: `list-card${m.unread ? ' unread' : ''}`,
            style: 'cursor:pointer;',
            onClick: async () => {
              try {
                const detail = await workspaceFetch(`/api/workspace/emails/${encodeURIComponent(m.id)}`);
                state.selectedEmail = detail.email;
                renderDrawer();
              } catch (err) {
                showCaption(err.message, 3500, true);
              }
            },
          },
          [
            el('div', { className: 'card-top' }, [
              el('div', { className: 'card-title', textContent: m.subject }),
              el('span', { className: 'card-meta', textContent: m.unread ? 'Ungelesen' : 'Gelesen' }),
            ]),
            el('div', { className: 'card-meta', textContent: `${m.from} · ${m.date}` }),
            el('div', { className: 'card-body', textContent: m.snippet || '' }),
          ]
        )
      );
    }
    return;
  }

  if (state.activeTab === 'calendar') {
    drawerTitle.textContent = 'KALENDER & TERMINE';
    // Apple Calendar (.ics) works even before Google sign-in
    const icsInput = el('input', {
      type: 'file',
      accept: '.ics,text/calendar',
      style: 'display:none;',
      onChange: async (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        const txt = await file.text();
        state.appleEvents = parseIcsEvents(txt);
        saveAppleEvents();
        renderDrawer();
      },
    });
    drawerBody.appendChild(
      el('div', { className: 'list-card' }, [
        el('div', { className: 'card-top' }, [
          el('div', { className: 'card-title', textContent: 'Apple Kalender (.ics)' }),
          el('span', { className: 'card-meta', textContent: `${state.appleEvents.length} importiert` }),
        ]),
        el('div', { className: 'toolbar-row' }, [
          icsInput,
          el('button', { type: 'button', className: 'action-btn', textContent: '.ics importieren', onClick: () => icsInput.click() }),
          state.appleEvents.length > 0
            ? el('button', {
                type: 'button',
                className: 'ghost-btn',
                textContent: 'Import leeren',
                onClick: () => { state.appleEvents = []; saveAppleEvents(); renderDrawer(); },
              })
            : null,
        ]),
      ])
    );
    for (const aev of state.appleEvents.slice(0, 12)) {
      drawerBody.appendChild(
        el('div', { className: 'list-card' }, [
          el('div', { className: 'card-top' }, [
            el('div', { className: 'card-title', textContent: aev.title }),
            el('div', { className: 'card-meta', textContent: `Apple · ${formatDateTime(aev.start)}` }),
          ]),
          aev.location ? el('div', { className: 'card-meta', textContent: `Ort: ${aev.location}` }) : null,
        ])
      );
    }

    if (state.needsAuth) {
      drawerBody.appendChild(
        el('div', { className: 'empty-state' }, [
          el('div', { textContent: 'Verbinde dich mit Google, um auch deine Google-Calendar-Termine live anzuzeigen.' }),
          buildGoogleSignInButton(),
        ])
      );
      return;
    }

    const titleIn = el('input', { type: 'text', className: 'field', placeholder: 'Neuer Termin...' });
    const startIn = el('input', { type: 'datetime-local', className: 'field' });
    const locIn = el('input', { type: 'text', className: 'field', placeholder: 'Ort (optional)...' });
    drawerBody.appendChild(
      el(
        'form',
        {
          className: 'list-card',
          onSubmit: async (e) => {
            e.preventDefault();
            if (!titleIn.value.trim() || !startIn.value) return;
            const s = new Date(startIn.value);
            await confirmCreateEvent({
              title: titleIn.value.trim(),
              startIso: s.toISOString(),
              endIso: new Date(s.getTime() + 3600000).toISOString(),
              location: locIn.value.trim(),
            });
            titleIn.value = '';
            locIn.value = '';
          },
        },
        [
          el('div', { className: 'card-title', textContent: 'Termin planen' }),
          el('div', { className: 'toolbar-row' }, [titleIn, startIn]),
          el('div', { className: 'toolbar-row' }, [
            locIn,
            el('button', { type: 'submit', className: 'dock-btn primary', textContent: 'Hinzufügen' }),
            el('button', { type: 'button', className: 'ghost-btn', textContent: 'Aktualisieren', onClick: refreshCalendar }),
          ]),
        ]
      )
    );

    if (state.eventsLoading) {
      drawerBody.appendChild(el('div', { className: 'skeleton', style: 'height:52px;' }));
      return;
    }
    if (state.eventsError) {
      drawerBody.appendChild(el('div', { className: 'notice-box', textContent: state.eventsError }));
      return;
    }
    for (const ev of state.events) {
      drawerBody.appendChild(
        el('div', { className: 'list-card' }, [
          el('div', { className: 'card-top' }, [
            el('div', { className: 'card-title', textContent: ev.title }),
            el('div', { className: 'card-meta', textContent: formatDateTime(ev.start) }),
          ]),
          ev.location ? el('div', { className: 'card-meta', textContent: `Ort: ${ev.location}` }) : null,
          el('div', { className: 'toolbar-row', style: 'margin-top:4px;' }, [
            el('button', {
              type: 'button',
              className: 'ghost-btn',
              style: 'min-height:32px;padding:3px 9px;font-size:0.74rem;',
              textContent: 'In Apple Kalender',
              onClick: () => downloadEventIcs(ev),
            }),
          ]),
        ])
      );
    }
    return;
  }

  if (state.activeTab === 'tasks') {
    drawerTitle.textContent = `AUFGABEN // ${state.taskListTitle.toUpperCase()}`;
    if (state.needsAuth) {
      drawerBody.appendChild(
        el('div', { className: 'empty-state' }, [
          el('div', { textContent: 'Verbinde dich mit Google, um deine Aufgaben live zu verwalten.' }),
          buildGoogleSignInButton(),
        ])
      );
      return;
    }
    const newTaskIn = el('input', { type: 'text', className: 'field', placeholder: 'Neue Aufgabe...' });
    drawerBody.appendChild(
      el(
        'form',
        {
          className: 'toolbar-row',
          onSubmit: async (e) => {
            e.preventDefault();
            if (!newTaskIn.value.trim()) return;
            await confirmCreateTask({ title: newTaskIn.value.trim() });
            newTaskIn.value = '';
          },
        },
        [
          newTaskIn,
          el('button', { type: 'submit', className: 'dock-btn primary', textContent: 'Erstellen' }),
          el('button', { type: 'button', className: 'ghost-btn', textContent: 'Aktualisieren', onClick: refreshTasks }),
        ]
      )
    );
    drawerBody.appendChild(
      el('div', { className: 'toolbar-row' }, [
        ...['open', 'completed', 'all'].map((f) =>
          el('button', {
            type: 'button',
            className: `nav-tab${state.taskFilter === f ? ' active' : ''}`,
            textContent: f === 'open' ? 'Offen' : f === 'completed' ? 'Erledigt' : 'Alle',
            onClick: () => { state.taskFilter = f; renderDrawer(); },
          })
        ),
      ])
    );
    if (state.tasksLoading) {
      drawerBody.appendChild(el('div', { className: 'skeleton', style: 'height:46px;' }));
      return;
    }
    if (state.tasksError) {
      drawerBody.appendChild(el('div', { className: 'notice-box', textContent: state.tasksError }));
      return;
    }
    const filtered = state.tasks.filter((t) =>
      state.taskFilter === 'open' ? !t.completed : state.taskFilter === 'completed' ? t.completed : true
    );
    if (filtered.length === 0) {
      drawerBody.appendChild(el('div', { className: 'empty-state', textContent: 'Keine Aufgaben in dieser Ansicht.' }));
      return;
    }
    for (const task of filtered) {
      drawerBody.appendChild(
        el('div', { className: 'task-row' }, [
          el('div', { className: 'task-left' }, [
            el('button', {
              type: 'button',
              className: 'task-check',
              textContent: task.completed ? '✓' : '',
              onClick: () => confirmToggleTask(task, !task.completed),
            }),
            el('div', { style: 'min-width:0;' }, [
              el('div', { className: task.completed ? 'task-done' : '', textContent: task.title }),
              task.due ? el('div', { className: 'card-meta', textContent: `Fällig: ${formatDateTime(task.due)}` }) : null,
            ]),
          ]),
          el('button', {
            type: 'button',
            className: 'ghost-btn',
            style: 'min-height:32px;padding:3px 9px;',
            textContent: 'Löschen',
            onClick: () => confirmDeleteTask(task),
          }),
        ])
      );
    }
    return;
  }

  if (state.activeTab === 'whatsapp') {
    drawerTitle.textContent = 'WHATSAPP-ASSISTENT';
    drawerBody.appendChild(
      el('div', {
        className: 'notice-box',
        textContent:
          'Hinweis: Private WhatsApp-Chats können aus Datenschutzgründen von Meta nicht direkt im Hintergrund ausgelesen werden. Erstelle hier Entwürfe oder füge kopierte Nachrichten zur Analyse ein.',
      })
    );
    const recipientIn = el('input', { type: 'text', className: 'field', placeholder: 'Telefonnummer (z.B. 491701234567)...' });
    const messageIn = el('textarea', { className: 'textarea', placeholder: 'Nachricht für WhatsApp...' });
    const openLink = el('a', {
      className: 'wa-link',
      href: 'https://wa.me/',
      target: '_blank',
      rel: 'noopener noreferrer',
      textContent: 'In WhatsApp öffnen',
    });
    const syncWaHref = () => {
      const digits = recipientIn.value.replace(/[^0-9]/g, '');
      const txt = encodeURIComponent(messageIn.value.trim());
      openLink.setAttribute('href', digits ? `https://wa.me/${digits}?text=${txt}` : `https://wa.me/?text=${txt}`);
    };
    recipientIn.addEventListener('input', syncWaHref);
    messageIn.addEventListener('input', syncWaHref);
    drawerBody.appendChild(
      el('div', { className: 'list-card' }, [
        el('div', { className: 'card-title', textContent: 'Nachricht vorbereiten' }),
        recipientIn,
        messageIn,
        el('div', { className: 'toolbar-row' }, [openLink]),
      ])
    );

    const pasteIn = el('textarea', { className: 'textarea', placeholder: 'Kopierte WhatsApp-Nachricht hier einfügen...' });
    drawerBody.appendChild(
      el('div', { className: 'list-card' }, [
        el('div', { className: 'card-title', textContent: 'Nachricht vorlesen & auswerten' }),
        pasteIn,
        el('div', { className: 'toolbar-row' }, [
          el('button', {
            type: 'button',
            className: 'action-btn',
            textContent: 'Auswerten',
            onClick: () => {
              if (!pasteIn.value.trim()) return;
              handleCommand(`Fasse diese WhatsApp-Nachricht kurz zusammen: ${pasteIn.value.trim()}`);
            },
          }),
        ]),
      ])
    );

    const cName = el('input', { type: 'text', className: 'field', placeholder: 'Name...' });
    const cPhone = el('input', { type: 'text', className: 'field', placeholder: '49...' });
    const contactsCard = el('div', { className: 'list-card' }, [
      el('div', { className: 'card-title', textContent: 'Gespeicherte Kontakte' }),
      el(
        'form',
        {
          className: 'toolbar-row',
          onSubmit: (e) => {
            e.preventDefault();
            const phone = cPhone.value.replace(/[^0-9+]/g, '');
            if (!cName.value.trim() || !phone) return;
            state.whatsappContacts.push({ id: String(Date.now()), name: cName.value.trim(), phone });
            saveWaContacts();
            renderDrawer();
          },
        },
        [cName, cPhone, el('button', { type: 'submit', className: 'action-btn', textContent: 'Speichern' })]
      ),
    ]);
    for (const c of state.whatsappContacts) {
      contactsCard.appendChild(
        el('div', { className: 'stat-row', style: 'padding:5px 0;border-bottom:1px solid rgba(74,195,245,0.12);' }, [
          el('span', { textContent: `${c.name} (${c.phone})` }),
          el('div', { style: 'display:flex;gap:6px;' }, [
            el('button', {
              type: 'button',
              className: 'ghost-btn',
              style: 'min-height:30px;padding:2px 8px;',
              textContent: 'Wählen',
              onClick: () => { recipientIn.value = c.phone; syncWaHref(); },
            }),
            el('button', {
              type: 'button',
              className: 'ghost-btn',
              style: 'min-height:30px;padding:2px 8px;',
              textContent: 'Löschen',
              onClick: () => {
                state.whatsappContacts = state.whatsappContacts.filter((item) => item.id !== c.id);
                saveWaContacts();
                renderDrawer();
              },
            }),
          ]),
        ])
      );
    }
    drawerBody.appendChild(contactsCard);
    return;
  }

  if (state.activeTab === 'photos') {
    drawerTitle.textContent = 'IPHONE FOTOS & KAMERA';
    const fileInput = el('input', {
      type: 'file',
      accept: 'image/*',
      style: 'display:none;',
      onChange: async (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        try {
          const scaled = await compressImageForVision(file);
          state.photoPreviewUrl = scaled.dataUrl;
          state.photoBase64 = scaled.base64;
          state.photoMime = scaled.mimeType;
          state.photoAnalysis = '';
          renderDrawer();
        } catch (err) {
          showCaption(err.message, 3500, true);
        }
      },
    });
    const questionIn = el('input', { type: 'text', className: 'field', placeholder: 'Frage zum Bild (optional)...' });
    const pickerCard = el('div', { className: 'list-card' }, [
      el('div', { className: 'card-title', textContent: 'Foto auswählen oder aufnehmen' }),
      fileInput,
      el('div', { className: 'toolbar-row' }, [
        el('button', { type: 'button', className: 'dock-btn primary', textContent: 'Foto wählen / Kamera', onClick: () => fileInput.click() }),
      ]),
    ]);
    if (state.photoPreviewUrl) {
      pickerCard.appendChild(
        el('img', {
          src: state.photoPreviewUrl,
          alt: 'Ausgewähltes Foto',
          style: 'max-width:100%;max-height:220px;object-fit:contain;border-radius:4px;border:1px solid var(--holo-line);',
        })
      );
      pickerCard.appendChild(questionIn);
      pickerCard.appendChild(
        el('button', {
          type: 'button',
          className: 'action-btn',
          textContent: state.photoLoading ? 'Analysiere...' : 'Mit Jarvis analysieren',
          disabled: state.photoLoading,
          onClick: async () => {
            state.photoLoading = true;
            renderDrawer();
            try {
              const res = await fetch('/api/analyze-image', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  imageBase64: state.photoBase64,
                  mimeType: state.photoMime,
                  question: questionIn.value.trim(),
                }),
              });
              const data = await res.json();
              if (!res.ok) throw new Error(data?.error || 'Analyse fehlgeschlagen');
              state.photoAnalysis = data.reply;
              addLog('jarvis', data.reply);
              speakText(data.reply);
            } catch (err) {
              state.photoAnalysis = err.message;
            } finally {
              state.photoLoading = false;
              if (state.activeTab === 'photos') renderDrawer();
            }
          },
        })
      );
    }
    drawerBody.appendChild(pickerCard);
    if (state.photoAnalysis) {
      drawerBody.appendChild(
        el('div', { className: 'list-card' }, [
          el('div', { className: 'card-title', textContent: 'Ergebnis' }),
          el('div', { className: 'card-body', textContent: state.photoAnalysis }),
        ])
      );
    }
    return;
  }

  if (state.activeTab === 'voice') {
    drawerTitle.textContent = 'STIMME & SYSTEM';
    const voiceSel = el('select', { className: 'voice-select', 'aria-label': 'Grundstimme' }, [
      ['Charon', 'Charon (tief)'],
      ['Fenrir', 'Fenrir (markant)'],
      ['Puck', 'Puck (lebendig)'],
      ['Kore', 'Kore (klar)'],
      ['Zephyr', 'Zephyr (sanft)'],
    ].map(([val, label]) => el('option', { value: val, selected: state.voice === val, textContent: label })));
    voiceSel.addEventListener('change', () => {
      state.voice = voiceSel.value;
      localStorage.setItem(VOICE_PREF_KEY, state.voice);
      speakText(`Stimme auf ${state.voice} umgestellt.`);
    });

    const styleIn = el('textarea', {
      className: 'textarea',
      placeholder: 'Eigene Jarvis-Stimme beschreiben (z.B. Ruhige, tiefe Butler-Stimme auf Deutsch)...',
    });
    styleIn.value = state.voiceStyle;

    drawerBody.appendChild(
      el('div', { className: 'list-card' }, [
        el('div', { className: 'card-title', textContent: 'Eigene Jarvis-Stimme gestalten' }),
        el('div', { className: 'stat-row' }, [
          el('span', { textContent: 'Grundstimme' }),
          voiceSel,
        ]),
        styleIn,
        el('div', { className: 'toolbar-row' }, [
          el('button', {
            type: 'button',
            className: 'dock-btn primary',
            textContent: 'Speichern & testen',
            onClick: () => {
              state.voiceStyle = styleIn.value.trim().slice(0, 300);
              localStorage.setItem(VOICE_STYLE_KEY, state.voiceStyle);
              speakText('Guten Tag. Meine neue Stimme ist aktiv.');
            },
          }),
          el('button', {
            type: 'button',
            className: 'ghost-btn',
            textContent: 'Standard',
            onClick: () => {
              state.voiceStyle = '';
              styleIn.value = '';
              localStorage.removeItem(VOICE_STYLE_KEY);
              speakText('Standardstimme wiederhergestellt.');
            },
          }),
        ]),
      ])
    );

    drawerBody.appendChild(
      el('div', { className: 'list-card' }, [
        el('div', { className: 'card-title', textContent: 'Wake-Word & Anrufe' }),
        el('div', { className: 'toolbar-row' }, [
          el('button', {
            type: 'button',
            className: `dock-btn${state.wakeWordEnabled ? ' primary live' : ''}`,
            textContent: state.wakeWordEnabled ? 'Wake-Word „Jarvis“: AN' : 'Wake-Word „Jarvis“: AUS',
            onClick: () => toggleWakeWord(),
          }),
          el('button', {
            type: 'button',
            className: `dock-btn${state.callWatchdogEnabled ? ' primary live' : ''}`,
            textContent: state.callWatchdogEnabled ? 'Mail-Anrufe: AN' : 'Mail-Anrufe: AUS',
            onClick: () => {
              state.callWatchdogEnabled = !state.callWatchdogEnabled;
              localStorage.setItem(WATCHDOG_KEY, state.callWatchdogEnabled ? '1' : '0');
              renderDrawer();
            },
          }),
          el('button', {
            type: 'button',
            className: 'action-btn',
            textContent: 'Testanruf',
            onClick: () => {
              openTab('standby');
              triggerIncomingCall({
                title: 'Testanruf von Jarvis',
                reason: 'Annehmen, um das Live-Gespräch zu starten.',
                spokenSummary: 'Hallo. Der Anrufmodus funktioniert einwandfrei. Ich höre dir zu.',
              });
            },
          }),
        ]),
      ])
    );

    drawerBody.appendChild(
      el('div', { className: 'notice-box' }, [
        el('strong', { textContent: 'Wo gehören API-Keys hin? ' }),
        'Aus Sicherheitsgründen niemals in ein Eingabefeld in der App! Lege deinen GEMINI_API_KEY (oder spätere Server-Schlüssel) direkt in AI Studio unter Settings → Secrets ab.',
      ])
    );
    return;
  }

  if (state.activeTab === 'log') {
    drawerTitle.textContent = 'GESPRÄCHSVERLAUF';
    if (state.logs.length === 0) {
      drawerBody.appendChild(el('div', { className: 'empty-state', textContent: 'Noch keine Nachrichten in dieser Sitzung.' }));
      return;
    }
    for (const item of state.logs) {
      const roleClass = item.role === 'jarvis' ? 'role-jarvis' : item.role === 'tool' ? 'role-tool' : 'role-user';
      const entry = el('div', { className: 'log-entry' }, [
        el('div', { className: 'log-meta' }, [
          el('span', { className: roleClass, textContent: item.role.toUpperCase() }),
          el('span', { textContent: item.time }),
        ]),
        el('div', { textContent: item.text }),
      ]);
      if (item.sources?.length) {
        entry.appendChild(
          el('div', { className: 'source-links' },
            item.sources.map((s) =>
              el('a', { className: 'source-link', href: s.url, target: '_blank', rel: 'noopener noreferrer', textContent: s.title || 'Quelle' })
            )
          )
        );
      }
      drawerBody.appendChild(entry);
    }
  }
}

// ---------- Auth UI ----------
function syncMenuAuthState() {
  menuAuthBtn.textContent = state.needsAuth ? 'Google anmelden' : 'Google trennen';
  menuWakeBtn.textContent = state.wakeWordEnabled ? 'Wake-Word: AN' : 'Wake-Word: AUS';
  menuWakeBtn.classList.toggle('live', state.wakeWordEnabled);
}

function setSignedOut(noticeText = '') {
  state.needsAuth = true;
  state.user = null;
  state.emails = [];
  state.events = [];
  state.tasks = [];
  syncMenuAuthState();
  if (noticeText) showCaption(noticeText, 4500, true);
  if (state.activeTab !== 'standby') renderDrawer();
}

function setSignedIn(user) {
  state.needsAuth = false;
  state.user = user;
  syncMenuAuthState();
  refreshAllWorkspace();
  if (state.activeTab !== 'standby') renderDrawer();
}

async function handleGoogleLogin() {
  ensureAudioContext();
  try {
    const result = await googleSignIn();
    if (result) {
      addLog('tool', `Google verbunden: ${result.user.email || result.user.displayName || 'OK'}`);
      setSignedIn(result.user);
    }
  } catch (err) {
    const msg = err?.code === 'auth/popup-closed-by-user'
      ? 'Anmeldung abgebrochen.'
      : 'Pop-up wurde blockiert. Bitte erlaube Pop-ups und versuche es erneut.';
    showCaption(msg, 4000, true);
  }
}

function toggleWakeWord() {
  state.wakeWordEnabled = !state.wakeWordEnabled;
  localStorage.setItem(WAKE_WORD_KEY, state.wakeWordEnabled ? '1' : '0');
  syncMenuAuthState();
  if (state.wakeWordEnabled) {
    ensureAudioContext();
    startWakeWordListener();
    showCaption('Wake-Word „Jarvis“ aktiv', 2200);
  } else {
    stopWakeWordListener();
    setMode('ready');
  }
  if (state.activeTab === 'voice') renderDrawer();
}

// ---------- Event Bindings ----------
menuToggleBtn.addEventListener('click', () => {
  menuSheet.classList.toggle('open');
});
menuCloseBtn.addEventListener('click', () => {
  menuSheet.classList.remove('open');
  openTab('standby');
});
menuSheet.querySelectorAll('[data-open]').forEach((btn) => {
  btn.addEventListener('click', () => openTab(btn.dataset.open));
});
menuAuthBtn.addEventListener('click', async () => {
  menuSheet.classList.remove('open');
  if (state.needsAuth) {
    handleGoogleLogin();
  } else {
    await logout();
    setSignedOut();
  }
});
menuWakeBtn.addEventListener('click', toggleWakeWord);

drawerCloseBtn.addEventListener('click', () => openTab('standby'));
drawerMicBtn.addEventListener('click', () => startListening(false));

liveCallBtn.addEventListener('click', () => {
  ensureAudioContext();
  stopWakeWordListener();
  state.callActive = !state.callActive;
  liveCallBtn.classList.toggle('live', state.callActive);
  if (state.callActive) {
    startListening(false);
  } else {
    stopMic();
    stopSpeaking();
    setMode('ready');
    if (state.wakeWordEnabled) setTimeout(() => startWakeWordListener(), 400);
  }
});

cmdForm.addEventListener('submit', (e) => {
  e.preventDefault();
  ensureAudioContext();
  const val = cmdInput.value.trim();
  if (!val) return;
  cmdInput.value = '';
  handleCommand(val);
});

// Tapping the central neural orb directly toggles voice conversation!
orbCanvas.addEventListener('click', (e) => {
  if (menuSheet.classList.contains('open')) {
    menuSheet.classList.remove('open');
    return;
  }
  const cx = window.innerWidth / 2;
  const cy = window.innerHeight / 2;
  if (Math.hypot(e.clientX - cx, e.clientY - cy) < Math.min(window.innerWidth, window.innerHeight) * 0.34) {
    if (state.mode === 'speaking') {
      stopSpeaking();
    } else {
      startListening(false);
    }
  }
});

// ---------- Apple Calendar (.ics) Parser & Exporter ----------
function parseIcsDate(val) {
  if (!val) return '';
  const m = val.trim().match(/^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})(Z)?)?/);
  if (!m) return val.trim();
  return m[4] ? `${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}:${m[6]}${m[7] || ''}` : `${m[1]}-${m[2]}-${m[3]}`;
}
function parseIcsEvents(icsText) {
  const unfolded = String(icsText || '').replace(/\r?\n[ \t]/g, '');
  const out = [];
  for (const raw of unfolded.split('BEGIN:VEVENT').slice(1)) {
    const endIdx = raw.indexOf('END:VEVENT');
    const body = endIdx >= 0 ? raw.slice(0, endIdx) : raw;
    const get = (key) => {
      const m = body.match(new RegExp(`^${key}(?:;[^:]*)?:(.*)$`, 'mi'));
      return m ? m[1].trim().replace(/\\n/g, ' ').replace(/\\,/g, ',') : '';
    };
    const start = parseIcsDate(get('DTSTART'));
    if (start) out.push({ title: get('SUMMARY') || '(Termin)', start, end: parseIcsDate(get('DTEND')), location: get('LOCATION') });
  }
  return out.sort((a, b) => String(a.start).localeCompare(String(b.start)));
}
function toIcsStamp(iso) {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '' : d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
}
function downloadEventIcs(ev) {
  const start = toIcsStamp(ev.start) || toIcsStamp(new Date().toISOString());
  const end = toIcsStamp(ev.end || new Date(new Date(ev.start).getTime() + 3600000).toISOString()) || start;
  const esc = (s) => String(s || '').replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/,/g, '\\,').replace(/;/g, '\\;');
  const ics = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//JARVIS//DE', 'BEGIN:VEVENT',
    `UID:${Date.now()}@jarvis`, `DTSTAMP:${toIcsStamp(new Date().toISOString())}`,
    `DTSTART:${start}`, `DTEND:${end}`, `SUMMARY:${esc(ev.title)}`,
    ev.location ? `LOCATION:${esc(ev.location)}` : '',
    'END:VEVENT', 'END:VCALENDAR',
  ].filter(Boolean).join('\r\n');
  const url = URL.createObjectURL(new Blob([ics], { type: 'text/calendar;charset=utf-8' }));
  const a = el('a', { href: url, download: `${String(ev.title || 'termin').replace(/[^A-Za-z0-9_-]/g, '_')}.ics` });
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// ---------- iPhone Photo Compression ----------
function compressImageForVision(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Datei konnte nicht gelesen werden.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Bildformat nicht unterstützt.'));
      img.onload = () => {
        const maxDim = 1280;
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          const ratio = Math.min(maxDim / width, maxDim / height);
          width = Math.round(width * ratio);
          height = Math.round(height * ratio);
        }
        const c = document.createElement('canvas');
        c.width = width;
        c.height = height;
        c.getContext('2d').drawImage(img, 0, 0, width, height);
        const dataUrl = c.toDataURL('image/jpeg', 0.82);
        resolve({ dataUrl, base64: dataUrl.split(',')[1] || '', mimeType: 'image/jpeg' });
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  });
}

// ---------- Incoming Call Ringtone & Gmail Watchdog ----------
let ringTimer = null;
function playRingChime() {
  try {
    const ctx = ensureAudioContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    for (const [freq, offset] of [[587.33, 0], [880, 0.16], [1174.66, 0.32]]) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + offset);
      gain.gain.setValueAtTime(0.001, now + offset);
      gain.gain.exponentialRampToValueAtTime(0.14, now + offset + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.45);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + offset);
      osc.stop(now + offset + 0.48);
    }
    if (navigator.vibrate) navigator.vibrate([180, 120, 180]);
  } catch { /* ignore */ }
}
function stopRingtone() {
  if (ringTimer) { clearInterval(ringTimer); ringTimer = null; }
}
function triggerIncomingCall(callData) {
  state.incomingCallData = callData;
  callTitle.textContent = callData.title || 'J.A.R.V.I.S. ruft dich an';
  callReason.textContent = callData.reason || 'Du hast eine wichtige neue Nachricht erhalten.';
  incomingCallOverlay.classList.add('open');
  playRingChime();
  stopRingtone();
  ringTimer = setInterval(playRingChime, 2600);
}
callDeclineBtn.addEventListener('click', () => {
  stopRingtone();
  incomingCallOverlay.classList.remove('open');
  state.incomingCallData = null;
});
callAcceptBtn.addEventListener('click', () => {
  ensureAudioContext();
  stopRingtone();
  incomingCallOverlay.classList.remove('open');
  const data = state.incomingCallData;
  state.incomingCallData = null;
  state.callActive = true;
  const msg = data?.spokenSummary || data?.reason || 'Ich höre dir zu.';
  addLog('jarvis', msg);
  speakText(msg);
});

const PRIORITY_RE = /(dringend|wichtig|urgent|notfall|rechnung|mahnung|termin|klinik|frist|sofort|bestätigung)/i;
let seenMailIds = loadSeenMailIds();
let watchdogBooted = false;
async function pollImportantEmails() {
  if (!state.callWatchdogEnabled || state.needsAuth || !getAccessToken() || state.incomingCallData) return;
  try {
    const data = await workspaceFetch('/api/workspace/emails?q=is:unread&maxResults=8');
    const unread = Array.isArray(data.emails) ? data.emails : [];
    if (!watchdogBooted) {
      for (const m of unread) seenMailIds.add(m.id);
      saveSeenMailIds(seenMailIds);
      watchdogBooted = true;
      return;
    }
    for (const m of unread) {
      if (seenMailIds.has(m.id)) continue;
      seenMailIds.add(m.id);
      if (state.callOnEveryEmail || PRIORITY_RE.test(`${m.subject} ${m.snippet}`)) {
        saveSeenMailIds(seenMailIds);
        triggerIncomingCall({
          title: 'Wichtige neue E-Mail',
          reason: `Von: ${m.from} — ${m.subject}`,
          spokenSummary: `Es ist gerade eine wichtige E-Mail von ${m.from} eingegangen. Betreff: ${m.subject}.`,
        });
        break;
      }
    }
    saveSeenMailIds(seenMailIds);
  } catch { /* silent poll */ }
}
setInterval(pollImportantEmails, 60000);

// ---------- Centerpiece Neural Orb & Concentric Blueprint/Amber Rings ----------
const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const NODE_COUNT = 120;
const HALO_PARTICLES = 420;
const goldenAngle = Math.PI * (3 - Math.sqrt(5));
const sphereNodes = [];

for (let i = 0; i < NODE_COUNT; i++) {
  const y = 1 - (i / (NODE_COUNT - 1)) * 2;
  const rAtY = Math.sqrt(Math.max(0, 1 - y * y));
  const theta = goldenAngle * i + (Math.random() - 0.5) * 0.25;
  const shell = 0.88 + Math.random() * 0.14;
  sphereNodes.push({
    x: Math.cos(theta) * rAtY * shell,
    y: y * shell,
    z: Math.sin(theta) * rAtY * shell,
    phase: Math.random() * Math.PI * 2,
    bright: Math.random() > 0.58,
  });
}

const haloCloud = [];
for (let i = 0; i < HALO_PARTICLES; i++) {
  const ang = Math.random() * Math.PI * 2;
  const dist = 1.48 + Math.random() * 0.58;
  haloCloud.push({
    ang,
    dist,
    speed: (Math.random() - 0.5) * 0.0022,
    size: 0.7 + Math.random() * 1.5,
    alpha: 0.15 + Math.random() * 0.55,
    hue: Math.random() > 0.88 ? 'amber' : 'cyan',
  });
}

function resizeOrb() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  orbCanvas.width = Math.floor(window.innerWidth * dpr);
  orbCanvas.height = Math.floor(window.innerHeight * dpr);
  orbCanvas.style.width = `${window.innerWidth}px`;
  orbCanvas.style.height = `${window.innerHeight}px`;
  orbCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener('resize', resizeOrb);
resizeOrb();

const freqData = new Uint8Array(64);
function sampleAudioEnergy() {
  const activeAnalyser = state.mode === 'speaking' ? ttsAnalyser : state.mode === 'listening' ? micAnalyser : null;
  if (activeAnalyser) {
    activeAnalyser.getByteFrequencyData(freqData);
    let sum = 0;
    for (let i = 0; i < 48; i++) {
      const val = freqData[i] / 255;
      state.freqBins[i] = state.freqBins[i] * 0.55 + val * 0.45;
      sum += val;
    }
    const target = Math.min(1, (sum / 26) * 1.85);
    state.audioLevel = state.audioLevel * 0.68 + target * 0.32;
  } else if (state.mode === 'speaking') {
    state.speechSimPhase += 0.24;
    const sim = 0.26 + Math.abs(Math.sin(state.speechSimPhase)) * 0.48 + Math.abs(Math.cos(state.speechSimPhase * 1.8)) * 0.18;
    state.audioLevel = state.audioLevel * 0.7 + sim * 0.3;
    for (let i = 0; i < 48; i++) {
      state.freqBins[i] = Math.max(0.05, Math.abs(Math.sin(state.speechSimPhase + i * 0.35)) * state.audioLevel);
    }
  } else if (state.mode === 'thinking') {
    const t = performance.now() * 0.005;
    state.audioLevel = state.audioLevel * 0.8 + (0.2 + Math.sin(t) * 0.08) * 0.2;
    for (let i = 0; i < 48; i++) {
      state.freqBins[i] = 0.12 + 0.18 * Math.abs(Math.sin(t + i * 0.22));
    }
  } else {
    state.audioLevel *= 0.9;
    for (let i = 0; i < 48; i++) state.freqBins[i] *= 0.9;
  }
}

let orbRotY = 0;
function renderOrbFrame() {
  sampleAudioEnergy();
  const w = window.innerWidth;
  const h = window.innerHeight;
  const cx = w / 2;
  const cy = h / 2;
  const t = performance.now() * 0.001;
  const energy = state.audioLevel;
  const minDim = Math.min(w, h);
  const coreR = minDim * (w < 640 ? 0.17 : 0.145) * (1 + energy * 0.14);

  orbCtx.clearRect(0, 0, w, h);

  // Soft outer ambient shadow aura separating the deep sapphire disc from white blueprint
  const discR = coreR * 1.98;
  const outerAura = orbCtx.createRadialGradient(cx, cy, coreR * 0.9, cx, cy, discR * 1.24);
  outerAura.addColorStop(0, 'rgba(6, 36, 68, 0.22)');
  outerAura.addColorStop(0.55, 'rgba(20, 88, 138, 0.14)');
  outerAura.addColorStop(1, 'rgba(245, 250, 255, 0)');
  orbCtx.fillStyle = outerAura;
  orbCtx.beginPath();
  orbCtx.arc(cx, cy, discR * 1.24, 0, Math.PI * 2);
  orbCtx.fill();

  // Deep swirling blue energy wave cloud (organic outer lobes)
  orbCtx.save();
  for (let layer = 0; layer < 3; layer++) {
    orbCtx.beginPath();
    const steps = 96;
    const baseWaveR = discR * (0.94 + layer * 0.045);
    for (let i = 0; i <= steps; i++) {
      const a = (i / steps) * Math.PI * 2;
      const wobble =
        Math.sin(a * (5 + layer) + t * (0.45 + layer * 0.15) * (reducedMotion ? 0 : 1)) * 7 +
        Math.cos(a * (8 - layer) - t * 0.35 * (reducedMotion ? 0 : 1)) * 5 +
        (state.freqBins[i % 48] || 0) * (14 + layer * 8);
      const r = baseWaveR + wobble;
      const x = cx + Math.cos(a) * r;
      const y = cy + Math.sin(a) * r;
      if (i === 0) orbCtx.moveTo(x, y);
      else orbCtx.lineTo(x, y);
    }
    orbCtx.closePath();
    const waveGrad = orbCtx.createRadialGradient(cx, cy, coreR * 0.7, cx, cy, discR * 1.15);
    waveGrad.addColorStop(0, '#041a32');
    waveGrad.addColorStop(0.68, layer === 0 ? 'rgba(6, 44, 78, 0.94)' : 'rgba(14, 74, 118, 0.32)');
    waveGrad.addColorStop(1, layer === 0 ? 'rgba(14, 96, 148, 0.45)' : 'rgba(74, 195, 245, 0.06)');
    orbCtx.fillStyle = waveGrad;
    orbCtx.fill();
  }
  orbCtx.restore();

  // Outer blueprint dashed circle & cardinal crosshair lines with glowing cyan dots
  const bpR = discR * 1.24;
  orbCtx.save();
  orbCtx.strokeStyle = 'rgba(74, 162, 212, 0.48)';
  orbCtx.lineWidth = 1;
  orbCtx.setLineDash([4, 5]);
  orbCtx.beginPath();
  orbCtx.arc(cx, cy, bpR, 0, Math.PI * 2);
  orbCtx.stroke();
  orbCtx.setLineDash([]);

  // Outer left/right sleek cyan bracket arcs
  for (const side of [-1, 1]) {
    const startA = side === -1 ? Math.PI - 0.56 : -0.56;
    const endA = side === -1 ? Math.PI + 0.56 : 0.56;
    orbCtx.strokeStyle = 'rgba(72, 180, 228, 0.75)';
    orbCtx.lineWidth = 2;
    orbCtx.beginPath();
    orbCtx.arc(cx, cy, bpR * 1.15, startA, endA);
    orbCtx.stroke();
    orbCtx.lineWidth = 1;
    orbCtx.beginPath();
    orbCtx.arc(cx, cy, bpR * 1.19, startA * 0.9, endA * 0.9);
    orbCtx.stroke();

    // Glowing cyan node dot on left/right equator
    const nx = cx + side * bpR * 1.15;
    const ny = cy;
    const nGlow = orbCtx.createRadialGradient(nx, ny, 0, nx, ny, 14);
    nGlow.addColorStop(0, 'rgba(162, 234, 255, 1)');
    nGlow.addColorStop(0.35, 'rgba(74, 195, 245, 0.55)');
    nGlow.addColorStop(1, 'rgba(74, 195, 245, 0)');
    orbCtx.fillStyle = nGlow;
    orbCtx.beginPath();
    orbCtx.arc(nx, ny, 14, 0, Math.PI * 2);
    orbCtx.fill();
  }

  // Cardinal crosshair hairlines
  orbCtx.strokeStyle = 'rgba(94, 174, 218, 0.45)';
  orbCtx.lineWidth = 1;
  orbCtx.beginPath();
  orbCtx.moveTo(cx - bpR * 1.28, cy);
  orbCtx.lineTo(cx - coreR * 1.12, cy);
  orbCtx.moveTo(cx + coreR * 1.12, cy);
  orbCtx.lineTo(cx + bpR * 1.28, cy);
  orbCtx.moveTo(cx, cy - bpR * 1.14);
  orbCtx.lineTo(cx, cy - coreR * 1.12);
  orbCtx.moveTo(cx, cy + coreR * 1.12);
  orbCtx.lineTo(cx, cy + bpR * 1.14);
  orbCtx.stroke();
  orbCtx.restore();

  // Concentric glowing cyan & amber-orange segmented orbital rings
  const rotSlow = reducedMotion ? 0 : t * (state.mode === 'thinking' ? 0.55 : state.mode === 'speaking' ? 0.24 : 0.08);
  const rotRev = reducedMotion ? 0 : -t * (state.mode === 'listening' ? 0.35 : 0.11);

  orbCtx.save();
  // Cyan segmented outer technical arcs
  const cyanArcR = coreR * 1.84;
  orbCtx.strokeStyle = state.mode === 'listening' ? 'rgba(52, 211, 153, 0.85)' : 'rgba(98, 212, 255, 0.78)';
  orbCtx.lineWidth = 3.2 + energy * 1.6;
  orbCtx.shadowColor = state.mode === 'listening' ? '#34d399' : '#4ac3f5';
  orbCtx.shadowBlur = 12 + energy * 10;
  for (const [a0, a1] of [[0.35, 0.92], [1.95, 2.55], [3.55, 4.18], [5.05, 5.65]]) {
    orbCtx.beginPath();
    orbCtx.arc(cx, cy, cyanArcR, a0 + rotRev, a1 + rotRev);
    orbCtx.stroke();
  }

  // Thin crisp inner cyan track
  orbCtx.shadowBlur = 0;
  orbCtx.strokeStyle = 'rgba(130, 216, 255, 0.38)';
  orbCtx.lineWidth = 1;
  orbCtx.beginPath();
  orbCtx.arc(cx, cy, coreR * 1.62, 0, Math.PI * 2);
  orbCtx.stroke();

  // Precision AMBER-ORANGE segmented ring (signature reference accent!)
  const amberR = coreR * 1.48;
  orbCtx.strokeStyle = `rgba(245, 162, 48, ${0.78 + energy * 0.22})`;
  orbCtx.lineWidth = 2.2 + energy * 1.2;
  orbCtx.shadowColor = 'rgba(245, 162, 48, 0.85)';
  orbCtx.shadowBlur = 10 + energy * 10;
  for (const [a0, a1] of [[0.18, 0.72], [1.18, 1.78], [2.42, 3.05], [3.55, 4.28], [4.95, 5.58]]) {
    orbCtx.beginPath();
    orbCtx.arc(cx, cy, amberR, a0 + rotSlow, a1 + rotSlow);
    orbCtx.stroke();
  }
  orbCtx.shadowBlur = 0;

  // Fine dotted cyan tick ring
  orbCtx.strokeStyle = 'rgba(136, 224, 255, 0.52)';
  orbCtx.lineWidth = 1.6;
  orbCtx.setLineDash([2, 8]);
  orbCtx.beginPath();
  orbCtx.arc(cx, cy, coreR * 1.32, rotRev * 1.4, rotRev * 1.4 + Math.PI * 2);
  orbCtx.stroke();
  orbCtx.setLineDash([]);

  // Voice-reactive radial frequency spikes around the core
  if (energy > 0.025) {
    for (let i = 0; i < 48; i++) {
      const a = (i / 48) * Math.PI * 2 + rotSlow * 0.5;
      const amp = state.freqBins[i] || 0;
      const r0 = coreR * 1.12;
      const r1 = r0 + 5 + amp * 34;
      orbCtx.strokeStyle = state.mode === 'listening'
        ? `rgba(110, 231, 183, ${0.35 + amp * 0.65})`
        : `rgba(130, 220, 255, ${0.35 + amp * 0.65})`;
      orbCtx.lineWidth = 2;
      orbCtx.beginPath();
      orbCtx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
      orbCtx.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
      orbCtx.stroke();
    }
  }

  // 4 Glowing Amber Cardinal Flare Nodes
  for (let i = 0; i < 4; i++) {
    const a = i * (Math.PI / 2);
    const fr = amberR + (i % 2 === 0 ? 12 : 18);
    const fx = cx + Math.cos(a) * fr;
    const fy = cy + Math.sin(a) * fr;
    const fGlow = orbCtx.createRadialGradient(fx, fy, 0, fx, fy, 11 + energy * 6);
    fGlow.addColorStop(0, '#fff7dc');
    fGlow.addColorStop(0.28, 'rgba(245, 162, 48, 0.92)');
    fGlow.addColorStop(1, 'rgba(245, 162, 48, 0)');
    orbCtx.fillStyle = fGlow;
    orbCtx.beginPath();
    orbCtx.arc(fx, fy, 11 + energy * 6, 0, Math.PI * 2);
    orbCtx.fill();
  }
  orbCtx.restore();

  // Swirled ambient cloud dust
  for (const d of haloCloud) {
    if (!reducedMotion) d.ang += d.speed * (1 + energy * 2.2);
    const rr = coreR * d.dist + (energy * 12);
    const px = cx + Math.cos(d.ang) * rr;
    const py = cy + Math.sin(d.ang) * rr;
    orbCtx.fillStyle = d.hue === 'amber'
      ? `rgba(255, 200, 120, ${d.alpha * 0.7})`
      : `rgba(140, 224, 255, ${d.alpha * 0.7})`;
    orbCtx.beginPath();
    orbCtx.arc(px, py, d.size, 0, Math.PI * 2);
    orbCtx.fill();
  }

  // Inner Translucent Sapphire Core Sphere
  const sphereGrad = orbCtx.createRadialGradient(
    cx - coreR * 0.22,
    cy - coreR * 0.22,
    coreR * 0.08,
    cx,
    cy,
    coreR
  );
  sphereGrad.addColorStop(0, '#0a2d52');
  sphereGrad.addColorStop(0.62, '#061d36');
  sphereGrad.addColorStop(0.92, '#0d4675');
  sphereGrad.addColorStop(1, '#3cb5e8');
  orbCtx.fillStyle = sphereGrad;
  orbCtx.beginPath();
  orbCtx.arc(cx, cy, coreR, 0, Math.PI * 2);
  orbCtx.fill();

  // Rim light around the inner sphere
  orbCtx.strokeStyle = state.mode === 'listening'
    ? 'rgba(110, 231, 183, 0.85)'
    : 'rgba(155, 232, 255, 0.88)';
  orbCtx.lineWidth = 2 + energy * 1.4;
  orbCtx.shadowColor = state.mode === 'listening' ? '#34d399' : '#4ac3f5';
  orbCtx.shadowBlur = 16 + energy * 16;
  orbCtx.beginPath();
  orbCtx.arc(cx, cy, coreR, 0, Math.PI * 2);
  orbCtx.stroke();
  orbCtx.shadowBlur = 0;

  // Inner delicate latitude/longitude ellipse ribbons
  orbCtx.save();
  orbCtx.strokeStyle = 'rgba(130, 224, 255, 0.34)';
  orbCtx.lineWidth = 1;
  for (let i = 0; i < 3; i++) {
    orbCtx.beginPath();
    orbCtx.ellipse(
      cx,
      cy,
      coreR * 1.04,
      coreR * (0.28 + i * 0.24),
      rotSlow * 1.2 + i * 0.85,
      0,
      Math.PI * 2
    );
    orbCtx.stroke();
  }
  orbCtx.restore();

  // 3D Neural Constellation Lattice inside the Sphere
  if (!reducedMotion) {
    orbRotY += state.mode === 'speaking' ? 0.012 : state.mode === 'thinking' ? 0.018 : 0.0032;
  }
  const cosY = Math.cos(orbRotY);
  const sinY = Math.sin(orbRotY);
  const cosX = Math.cos(0.32);
  const sinX = Math.sin(0.32);
  const proj = [];

  for (let i = 0; i < sphereNodes.length; i++) {
    const p = sphereNodes[i];
    const ripple = 1 + Math.sin(t * 2.4 + p.phase) * 0.025 + Math.sin(t * 7 + p.phase * 1.6) * energy * 0.16;
    const x1 = p.x * ripple * cosY - p.z * ripple * sinY;
    const z1 = p.x * ripple * sinY + p.z * ripple * cosY;
    const y1 = p.y * ripple * cosX - z1 * sinX;
    const z2 = p.y * ripple * sinX + z1 * cosX;
    const persp = 380 / (380 + z2 * coreR);
    proj.push({
      sx: cx + x1 * coreR * 0.94 * persp,
      sy: cy + y1 * coreR * 0.94 * persp,
      z: z2,
      bright: p.bright,
    });
  }

  // Constellation edges
  const maxDistSq = (coreR * 0.44) ** 2;
  orbCtx.lineWidth = 0.75;
  for (let i = 0; i < proj.length; i++) {
    const a = proj[i];
    if (a.z > 0.35) continue;
    for (let j = i + 1; j < proj.length; j++) {
      const b = proj[j];
      if (b.z > 0.35) continue;
      const dSq = (a.sx - b.sx) ** 2 + (a.sy - b.sy) ** 2;
      if (dSq < maxDistSq) {
        const alpha = (1 - dSq / maxDistSq) * (0.34 + energy * 0.32);
        orbCtx.strokeStyle = state.mode === 'listening'
          ? `rgba(110, 231, 183, ${alpha})`
          : `rgba(150, 228, 255, ${alpha})`;
        orbCtx.beginPath();
        orbCtx.moveTo(a.sx, a.sy);
        orbCtx.lineTo(b.sx, b.sy);
        orbCtx.stroke();
      }
    }
  }

  // Constellation nodes
  for (const pt of proj) {
    const depth = (1 - pt.z) * 0.5;
    const alpha = Math.max(0.18, Math.min(1, depth * 0.95 + 0.12));
    orbCtx.fillStyle = pt.bright
      ? `rgba(232, 248, 255, ${alpha})`
      : state.mode === 'listening'
        ? `rgba(110, 231, 183, ${alpha * 0.85})`
        : `rgba(92, 206, 255, ${alpha * 0.85})`;
    orbCtx.beginPath();
    orbCtx.arc(pt.sx, pt.sy, (pt.bright ? 2.1 : 1.35) * (1 + energy * 0.25), 0, Math.PI * 2);
    orbCtx.fill();
  }

  requestAnimationFrame(renderOrbFrame);
}

// ---------- Boot ----------
fetch('/api/health')
  .then((r) => r.json())
  .then((h) => {
    state.geminiConfigured = Boolean(h?.geminiConfigured);
  })
  .catch(() => {});

syncMenuAuthState();
renderOrbFrame();

initAuth(
  (user) => {
    state.isCheckingAuth = false;
    setSignedIn(user);
    if (state.wakeWordEnabled) setTimeout(() => startWakeWordListener(), 800);
    setTimeout(pollImportantEmails, 4000);
  },
  () => {
    state.isCheckingAuth = false;
    setSignedOut();
  }
).catch(() => {
  state.isCheckingAuth = false;
  setSignedOut();
});
