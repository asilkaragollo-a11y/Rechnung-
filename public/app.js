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

function clampNum(val, min, max, fallback) {
  const n = Number(val);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback;
}

// ---------- Storage Keys & State ----------
const WA_CONTACTS_KEY = 'jarvis_wa_contacts_v1';
const VOICE_PREF_KEY = 'jarvis_voice_pref_v1';
const VOICE_STYLE_KEY = 'jarvis_voice_style_v1';
const VOICE_PITCH_KEY = 'jarvis_voice_pitch_v1';
const VOICE_RATE_KEY = 'jarvis_voice_rate_v1';
const BROWSER_VOICE_KEY = 'jarvis_browser_voice_v1';
const AI_PROVIDER_KEY = 'jarvis_ai_provider_v1';
const FISH_VOICE_ID_KEY = 'jarvis_fish_voice_id_v1';
const WAKE_WORD_KEY = 'jarvis_wake_word_v1';
const WATCHDOG_KEY = 'jarvis_watchdog_v1';
const WATCHDOG_ALL_KEY = 'jarvis_watchdog_all_v1';
const SEEN_MAIL_KEY = 'jarvis_seen_mail_ids_v1';
const APPLE_EVENTS_KEY = 'jarvis_apple_events_v1';

const VOICE_PRESETS = [
  {
    id: 'jarvis_original',
    label: 'J.A.R.V.I.S. Original',
    voice: 'Charon',
    pitch: 0.9,
    rate: 0.98,
    style:
      'Souveräne, ruhige, leicht tiefe deutsche KI-Stimme wie J.A.R.V.I.S. — warm, klar artikuliert, charaktervoll und direkt wie in einem persönlichen Telefongespräch.',
  },
  {
    id: 'butler_deep',
    label: 'Tiefer Butler',
    voice: 'Fenrir',
    pitch: 0.82,
    rate: 0.95,
    style:
      'Sehr tiefe, vornehme und gelassene britisch-inspirierte deutsche Butler-Stimme mit ruhigem Tempo und souveräner Autorität.',
  },
  {
    id: 'crisp_fast',
    label: 'Präzise & Direkt',
    voice: 'Kore',
    pitch: 0.96,
    rate: 1.06,
    style:
      'Klare, moderne und fokussierte deutsche Assistenten-Stimme — wach, effizient und präzise wie ein Live-Telefonat.',
  },
  {
    id: 'warm_calm',
    label: 'Ruhig & Warm',
    voice: 'Zephyr',
    pitch: 0.92,
    rate: 0.96,
    style:
      'Sanfte, warme und entspannte deutsche Gesprächsstimme — freundlich, natürlich und unaufgeregt.',
  },
];

const state = {
  isCheckingAuth: true,
  needsAuth: true,
  user: null,
  activeTab: 'standby', // 'standby' | 'emails' | 'calendar' | 'tasks' | 'map' | 'whatsapp' | 'photos' | 'voice' | 'log'
  voice: localStorage.getItem(VOICE_PREF_KEY) || 'Charon',
  voiceStyle: localStorage.getItem(VOICE_STYLE_KEY) || '',
  voicePitch: clampNum(localStorage.getItem(VOICE_PITCH_KEY), 0.75, 1.25, 0.9),
  voiceRate: clampNum(localStorage.getItem(VOICE_RATE_KEY), 0.85, 1.2, 0.98),
  browserVoiceName: localStorage.getItem(BROWSER_VOICE_KEY) || '',
  browserVoices: [],
  aiProvider: localStorage.getItem(AI_PROVIDER_KEY) || 'auto',
  fishVoiceId: localStorage.getItem(FISH_VOICE_ID_KEY) || '',
  wakeWordEnabled: localStorage.getItem(WAKE_WORD_KEY) === '1',
  callWatchdogEnabled: localStorage.getItem(WATCHDOG_KEY) !== '0',
  callOnEveryEmail: localStorage.getItem(WATCHDOG_ALL_KEY) === '1',
  muted: false,
  micMuted: false,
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
  // Backend capability flags from /api/health
  geminiConfigured: false,
  groqConfigured: false,
  openRouterConfigured: false,
  localLlmConfigured: false,
  fishAudioConfigured: false,
  fishVoiceIdConfigured: false,
  // Live Video / Screen Call & Floating Window state
  visionMode: 'none', // 'none' | 'camera' | 'screen'
  cameraFacing: 'environment',
  visionAutoWatch: false,
  pipActive: false,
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

const mapStage = document.getElementById('mapStage');
const holoMap = document.getElementById('holoMap');
const mapOverlayBar = document.getElementById('mapOverlayBar');
const mapBackBtn = document.getElementById('mapBackBtn');
const mapSearchForm = document.getElementById('mapSearchForm');
const mapSearchInput = document.getElementById('mapSearchInput');

const visionPipWrap = document.getElementById('visionPipWrap');
const visionVideo = document.getElementById('visionVideo');
const visionFlipBtn = document.getElementById('visionFlipBtn');
const visionInspectBtn = document.getElementById('visionInspectBtn');
const visionAutoBtn = document.getElementById('visionAutoBtn');
const visionStopBtn = document.getElementById('visionStopBtn');

const liveCaption = document.getElementById('liveCaption');

const callBar = document.getElementById('callBar');
const callDot = document.getElementById('callDot');
const callTimer = document.getElementById('callTimer');
const callStateText = document.getElementById('callStateText');
const callCamBtn = document.getElementById('callCamBtn');
const callScreenBtn = document.getElementById('callScreenBtn');
const callPipBtn = document.getElementById('callPipBtn');
const callMuteBtn = document.getElementById('callMuteBtn');
const callHangupBtn = document.getElementById('callHangupBtn');

const liveCallBtn = document.getElementById('liveCallBtn');
const videoCallBtn = document.getElementById('videoCallBtn');
const screenCallBtn = document.getElementById('screenCallBtn');
const menuToggleBtn = document.getElementById('menuToggleBtn');
const menuSheet = document.getElementById('menuSheet');
const menuCloseBtn = document.getElementById('menuCloseBtn');
const menuVideoBtn = document.getElementById('menuVideoBtn');
const menuScreenBtn = document.getElementById('menuScreenBtn');
const menuPipBtn = document.getElementById('menuPipBtn');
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

// ---------- Live Caption & Phone Call HUD State ----------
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

function updateCallBar() {
  callBar.classList.toggle('open', state.callActive);
  liveCallBtn.classList.toggle('live', state.callActive);
  videoCallBtn.classList.toggle('live', state.visionMode === 'camera');
  screenCallBtn.classList.toggle('live', state.visionMode === 'screen');
  callCamBtn.classList.toggle('active', state.visionMode === 'camera');
  callScreenBtn.classList.toggle('active', state.visionMode === 'screen');
  callPipBtn.classList.toggle('active', state.pipActive);
  drawerMicBtn.textContent = state.callActive ? 'Auflegen' : 'Anruf';

  callMuteBtn.classList.toggle('muted', state.micMuted);
  callMuteBtn.textContent = state.micMuted ? 'Mikro an' : 'Stumm';

  callDot.classList.remove('speaking', 'thinking', 'muted');
  if (state.micMuted) {
    callDot.classList.add('muted');
    callStateText.textContent = 'Stumm';
  } else if (state.mode === 'speaking') {
    callDot.classList.add('speaking');
    callStateText.textContent = 'Spricht';
  } else if (state.mode === 'thinking') {
    callDot.classList.add('thinking');
    callStateText.textContent = 'Denkt nach';
  } else if (state.visionMode === 'screen') {
    callStateText.textContent = 'Sieht Bildschirm';
  } else if (state.visionMode === 'camera') {
    callStateText.textContent = 'Video aktiv';
  } else {
    callStateText.textContent = 'Hört zu';
  }
  if (typeof syncPipUi === 'function') syncPipUi();
}

function setMode(mode, captionText) {
  state.mode = mode;
  updateCallBar();
  if (captionText !== undefined) {
    showCaption(captionText);
  } else if (mode === 'listening') {
    showCaption(state.callActive ? 'Ich höre zu...' : 'Sprich jetzt...');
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

// ---------- Web Audio Engine (Gemini Voice Design TTS + Custom Browser Voice Fallback) ----------
let audioCtx = null;
let ttsAnalyser = null;
let micAnalyser = null;
let micStream = null;
let micSourceNode = null;
let currentAudioEl = null;
let currentAudioUrl = null;
let currentPlaybackSeq = 0;

function loadBrowserVoices() {
  if (!('speechSynthesis' in window)) return [];
  const all = window.speechSynthesis.getVoices() || [];
  const german = all.filter((v) => v.lang && v.lang.toLowerCase().startsWith('de'));
  state.browserVoices = german.length > 0 ? german : all;
  return state.browserVoices;
}
if ('speechSynthesis' in window) {
  loadBrowserVoices();
  window.speechSynthesis.onvoiceschanged = () => {
    loadBrowserVoices();
    if (state.activeTab === 'voice') renderDrawer();
  };
}

function pickBestGermanVoice() {
  const voices = state.browserVoices.length ? state.browserVoices : loadBrowserVoices();
  if (state.browserVoiceName) {
    const exact = voices.find((v) => v.name === state.browserVoiceName);
    if (exact) return exact;
  }
  const preferredOrder = [
    /conrad|killian|stefan|markus|martin|daniel|yannick|hans/i,
    /google deutsch/i,
    /anna|petra|katrin|marlene/i,
  ];
  for (const re of preferredOrder) {
    const found = voices.find((v) => re.test(v.name));
    if (found) return found;
  }
  return voices.find((v) => v.lang && v.lang.toLowerCase().startsWith('de')) || voices[0] || null;
}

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
  const voice = pickBestGermanVoice();
  const chunks = text.match(/[^.!?]+[.!?]?/g)?.map((s) => s.trim()).filter(Boolean) || [text];
  let idx = 0;
  const speakNext = () => {
    if (seq !== currentPlaybackSeq || idx >= chunks.length) {
      onDone();
      return;
    }
    const chunk = chunks[idx++];
    const utter = new SpeechSynthesisUtterance(chunk);
    utter.lang = voice?.lang || 'de-DE';
    utter.pitch = clampNum(state.voicePitch, 0.75, 1.25, 0.9);
    utter.rate = clampNum(state.voiceRate, 0.85, 1.2, 0.98);
    if (voice) utter.voice = voice;

    let settled = false;
    const watchdog = setTimeout(() => {
      if (!settled) {
        settled = true;
        speakNext();
      }
    }, Math.max(4500, chunk.length * 140));

    const advance = () => {
      if (settled) return;
      settled = true;
      clearTimeout(watchdog);
      speakNext();
    };
    utter.onend = advance;
    utter.onerror = advance;
    try {
      window.speechSynthesis.resume();
      window.speechSynthesis.speak(utter);
    } catch {
      advance();
    }
  };
  speakNext();
}

async function speakText(text) {
  stopSpeaking();
  if (!text || state.muted) {
    if (state.callActive && !state.micMuted) {
      setTimeout(() => startListeningCycle(), 200);
    }
    return;
  }
  const seq = currentPlaybackSeq;
  ensureAudioContext();
  // Temporarily pause speech recognition while Jarvis speaks so Jarvis doesn't transcribe himself
  stopListeningOnly();
  setMode('speaking', text.length > 105 ? `${text.slice(0, 105)}…` : text);

  const finish = () => {
    if (seq !== currentPlaybackSeq) return;
    ttsAnalyser = null;
    if (currentAudioUrl) {
      URL.revokeObjectURL(currentAudioUrl);
      currentAudioUrl = null;
    }
    currentAudioEl = null;
    setMode('ready');
    if (state.callActive && !state.micMuted) {
      setTimeout(() => {
        if (state.callActive && !state.micMuted && state.mode === 'ready') {
          startListeningCycle();
        }
      }, 220);
    } else if (state.wakeWordEnabled && !state.callActive) {
      setTimeout(() => {
        if (state.wakeWordEnabled && state.mode === 'ready' && !state.callActive) {
          startWakeWordListener();
        }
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
        fishVoiceId: state.fishVoiceId,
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
        // analyser optional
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

// ---------- Continuous Phone-Call Listening Engine ----------
let recognition = null;
let mediaRecorder = null;
let recordedChunks = [];
let silenceTimer = null;
let isRecordingFallback = false;
let listeningCycleActive = false;
let listenSessionId = 0;
let restartListenTimer = null;
let callTimerInterval = null;
let callWatchdogInterval = null;
let callStartTime = 0;

function hasLiveMicStream() {
  return Boolean(
    micStream &&
      micStream.getAudioTracks().some((track) => track.readyState === 'live')
  );
}

async function ensurePersistentMicStream() {
  if (hasLiveMicStream()) {
    micStream.getAudioTracks().forEach((t) => {
      t.enabled = !state.micMuted;
    });
    return micStream;
  }
  if (!navigator.mediaDevices?.getUserMedia) return null;
  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
      },
    });
    micStream = stream;
    stream.getAudioTracks().forEach((t) => {
      t.enabled = !state.micMuted;
    });
    const ctx = ensureAudioContext();
    if (ctx) {
      try {
        if (micSourceNode) micSourceNode.disconnect();
      } catch {
        // ignore
      }
      micSourceNode = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 128;
      analyser.smoothingTimeConstant = 0.72;
      micSourceNode.connect(analyser);
      micAnalyser = analyser;
    }
    return stream;
  } catch {
    return null;
  }
}

function stopListeningOnly() {
  listenSessionId++;
  listeningCycleActive = false;
  if (restartListenTimer) {
    clearTimeout(restartListenTimer);
    restartListenTimer = null;
  }
  if (silenceTimer) {
    clearTimeout(silenceTimer);
    silenceTimer = null;
  }
  if (recognition) {
    const r = recognition;
    recognition = null;
    try {
      r.onresult = null;
      r.onerror = null;
      r.onend = null;
      r.abort();
    } catch {
      // ignore
    }
  }
  if (mediaRecorder && isRecordingFallback) {
    const mr = mediaRecorder;
    isRecordingFallback = false;
    try {
      mr.onstop = null;
      mr.ondataavailable = null;
      mr.stop();
    } catch {
      // ignore
    }
  }
}

function stopMic(releaseHardware = true) {
  stopListeningOnly();
  if (releaseHardware) {
    if (micSourceNode) {
      try {
        micSourceNode.disconnect();
      } catch {
        // ignore
      }
      micSourceNode = null;
    }
    if (micStream) {
      micStream.getTracks().forEach((t) => t.stop());
      micStream = null;
    }
    micAnalyser = null;
  }
  if (state.mode === 'listening') setMode('ready');
}

function scheduleNextCallListen(delayMs = 180) {
  if (!state.callActive || state.micMuted) return;
  if (restartListenTimer) clearTimeout(restartListenTimer);
  restartListenTimer = setTimeout(() => {
    restartListenTimer = null;
    if (state.callActive && !state.micMuted && state.mode === 'ready' && !listeningCycleActive) {
      startListeningCycle();
    }
  }, delayMs);
}

function formatCallDuration(ms) {
  const sec = Math.max(0, Math.floor(ms / 1000));
  const mm = String(Math.floor(sec / 60)).padStart(2, '0');
  const ss = String(sec % 60).padStart(2, '0');
  return `${mm}:${ss}`;
}

async function startCall(options = {}) {
  const { spokenGreeting = '' } = options;
  ensureAudioContext();
  stopWakeWordListener();

  if (!state.callActive) {
    state.callActive = true;
    state.micMuted = false;
    callStartTime = Date.now();
    callTimer.textContent = '00:00';
    acquireCallKeepAlive();
    if (callTimerInterval) clearInterval(callTimerInterval);
    callTimerInterval = setInterval(() => {
      if (state.callActive) {
        callTimer.textContent = formatCallDuration(Date.now() - callStartTime);
        if (typeof syncPipUi === 'function') syncPipUi();
      }
    }, 1000);

    if (callWatchdogInterval) clearInterval(callWatchdogInterval);
    callWatchdogInterval = setInterval(() => {
      if (
        state.callActive &&
        !state.micMuted &&
        state.mode === 'ready' &&
        !listeningCycleActive &&
        !state.incomingCallData &&
        !confirmOverlay.classList.contains('open')
      ) {
        startListeningCycle();
      }
    }, 900);
  }

  updateCallBar();
  const stream = await ensurePersistentMicStream();
  if (!stream) {
    showCaption('Mikrofonzugriff wurde nicht erlaubt.', 3500, true);
    endCall();
    return;
  }

  if (spokenGreeting) {
    await speakText(spokenGreeting);
  } else {
    startListeningCycle();
  }
}

function endCall() {
  state.callActive = false;
  state.micMuted = false;
  if (callTimerInterval) {
    clearInterval(callTimerInterval);
    callTimerInterval = null;
  }
  if (callWatchdogInterval) {
    clearInterval(callWatchdogInterval);
    callWatchdogInterval = null;
  }
  stopVisionStream();
  closeFloatingPipWindow();
  releaseCallKeepAlive();
  stopMic(true);
  stopSpeaking();
  setMode('ready');
  updateCallBar();
  showCaption('Anruf beendet.', 1800);
  if (state.wakeWordEnabled) {
    setTimeout(() => startWakeWordListener(), 500);
  }
}

function toggleMuteInCall() {
  if (!state.callActive) return;
  state.micMuted = !state.micMuted;
  if (micStream) {
    micStream.getAudioTracks().forEach((t) => {
      t.enabled = !state.micMuted;
    });
  }
  if (state.micMuted) {
    stopListeningOnly();
    setMode('ready', 'Mikrofon stummgeschaltet');
  } else {
    updateCallBar();
    if (state.mode === 'ready') startListeningCycle();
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

async function startRecorderFallback(mySessionId) {
  const stream = await ensurePersistentMicStream();
  if (mySessionId !== listenSessionId) return;
  if (!stream) {
    listeningCycleActive = false;
    showCaption('Mikrofonzugriff wurde nicht erlaubt.', 3500, true);
    if (state.callActive) endCall();
    return;
  }
  if (typeof MediaRecorder === 'undefined') {
    listeningCycleActive = false;
    showCaption('Sprachaufnahme in diesem Browser nicht verfügbar.', 3500, true);
    if (state.callActive) endCall();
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
  setMode('listening');

  let heardSpeech = false;
  let silenceStart = null;
  const vadStart = performance.now();

  mediaRecorder.ondataavailable = (e) => {
    if (e.data && e.data.size > 0) recordedChunks.push(e.data);
  };

  mediaRecorder.onstop = async () => {
    isRecordingFallback = false;
    listeningCycleActive = false;
    if (silenceTimer) {
      clearTimeout(silenceTimer);
      silenceTimer = null;
    }
    if (mySessionId !== listenSessionId) return;

    const finalMime = mediaRecorder?.mimeType || mimeType || 'audio/webm';
    const blob = new Blob(recordedChunks, { type: finalMime });

    // Keep micStream open if callActive! Only release if single-shot ended.
    if (!state.callActive) {
      stopMic(true);
    }

    if (!heardSpeech || blob.size < 1200) {
      setMode('ready');
      scheduleNextCallListen(140);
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
      const text = String(data.text || '').trim();
      if (text) {
        await handleCommand(text);
      } else {
        setMode('ready');
        scheduleNextCallListen(200);
      }
    } catch (err) {
      showCaption(err.message, 3200, true);
      setMode('ready');
      scheduleNextCallListen(450);
    }
  };

  mediaRecorder.start();

  const vadTick = () => {
    if (
      mySessionId !== listenSessionId ||
      !isRecordingFallback ||
      !mediaRecorder ||
      mediaRecorder.state !== 'recording'
    ) {
      return;
    }
    if (state.micMuted) {
      mediaRecorder.stop();
      return;
    }
    if (micAnalyser) {
      const buf = new Uint8Array(micAnalyser.fftSize);
      micAnalyser.getByteTimeDomainData(buf);
      let sumSq = 0;
      for (let i = 0; i < buf.length; i++) {
        const v = (buf[i] - 128) / 128;
        sumSq += v * v;
      }
      const rms = Math.sqrt(sumSq / buf.length);
      if (rms > 0.028) {
        heardSpeech = true;
        silenceStart = null;
      } else if (heardSpeech) {
        if (!silenceStart) silenceStart = performance.now();
        else if (performance.now() - silenceStart > 1350) {
          mediaRecorder.stop();
          return;
        }
      }
    }
    const elapsed = performance.now() - vadStart;
    if ((!heardSpeech && elapsed > 7000) || elapsed > 15000) {
      mediaRecorder.stop();
      return;
    }
    silenceTimer = setTimeout(vadTick, 120);
  };
  silenceTimer = setTimeout(vadTick, 350);
}

async function startListeningCycle() {
  if (listeningCycleActive || state.micMuted) return;
  if (state.mode === 'thinking' || state.mode === 'speaking') return;

  ensureAudioContext();
  stopWakeWordListener();

  const mySessionId = ++listenSessionId;
  listeningCycleActive = true;

  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  const isIOSOrSafari =
    /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    /^((?!chrome|android).)*safari/i.test(navigator.userAgent);

  // When tab is hidden (user is outside website looking at another app), use MediaRecorder VAD
  // because browser SpeechRecognition pauses in background tabs while MediaRecorder keeps working!
  if (!SR || isIOSOrSafari || document.hidden) {
    await startRecorderFallback(mySessionId);
    return;
  }

  // Keep micAnalyser running across the call without recreating streams unnecessarily
  ensurePersistentMicStream();

  let handledResult = false;
  let sr;
  try {
    sr = new SR();
    recognition = sr;
    sr.lang = 'de-DE';
    sr.interimResults = true;
    sr.continuous = false;

    sr.onresult = (event) => {
      if (mySessionId !== listenSessionId) return;
      let interim = '';
      let finalStr = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const res = event.results[i];
        if (res.isFinal) finalStr += res[0].transcript;
        else interim += res[0].transcript;
      }
      if (interim.trim()) showCaption(`„${interim.trim()}“`);
      if (finalStr.trim()) {
        handledResult = true;
        stopListeningOnly();
        handleCommand(finalStr.trim());
      }
    };

    sr.onerror = (event) => {
      if (mySessionId !== listenSessionId) return;
      const errCode = event?.error || '';
      if (errCode === 'not-allowed' || errCode === 'service-not-allowed') {
        listeningCycleActive = false;
        showCaption('Mikrofonzugriff wurde nicht erlaubt.', 3500, true);
        if (state.callActive) endCall();
        return;
      }
      listeningCycleActive = false;
    };

    sr.onend = () => {
      if (mySessionId !== listenSessionId) return;
      listeningCycleActive = false;
      recognition = null;
      if (handledResult) return;

      if (state.callActive && !state.micMuted) {
        if (state.mode === 'listening') setMode('ready');
        scheduleNextCallListen(180);
      } else {
        stopMic(true);
      }
    };

    setMode('listening');
    sr.start();
  } catch {
    recognition = null;
    if (mySessionId === listenSessionId) {
      await startRecorderFallback(mySessionId);
    }
  }
}

// ---------- Wake-Word ("Jarvis") Listener (when idle and enabled) ----------
let wakeRec = null;
let wakeActive = false;

function stopWakeWordListener() {
  wakeActive = false;
  if (wakeRec) {
    try {
      wakeRec.onend = null;
      wakeRec.stop();
    } catch {
      // ignore
    }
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
            startCall().then(() => handleCommand(after));
          } else {
            startCall({ spokenGreeting: 'Ja, ich höre zu.' });
          }
          return;
        }
      }
    };
    wakeRec.onerror = () => {
      wakeActive = false;
    };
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

// ---------- Deterministic Local Voice Intent Detection ----------
function detectLocalCommandIntent(text) {
  const clean = text.trim();
  const lower = clean.toLowerCase();

  // Hang up call by voice
  if (/^(auflegen|anruf beenden|telefonat beenden|gespräch beenden|tschüss jarvis|bis später jarvis)$/i.test(lower)) {
    return { type: 'hangup' };
  }
  // Voice controls for Video Call, Screen Call, and Floating Window
  if (/(videoanruf|video\s+start|kamera\s+an|mach\s+kamera|schalte\s+kamera\s+ein)/i.test(lower)) {
    return { type: 'vision', action: 'camera' };
  }
  if (/(bildschirm\s*anruf|bildschirm\s+teilen|screen\s*share|zeig\s+dir\s+meinen\s+bildschirm|schau\s+auf\s+meinen\s+bildschirm)/i.test(lower)) {
    return { type: 'vision', action: 'screen' };
  }
  if (/(kamera\s+aus|bildschirm\s+aus|video\s+beenden|freigabe\s+beenden)/i.test(lower)) {
    return { type: 'vision', action: 'stop' };
  }
  if (/(schwebefenster|bild\s+in\s+bild|mini\s*fenster|außerhalb\s+bleiben)/i.test(lower)) {
    return { type: 'pip' };
  }
  // Return to Standby Orb
  if (/^(standby|stand-?by|schließen|schliessen|zurück|zurueck|alles schließen|display aus|ruhemodus|home)$/i.test(lower)) {
    return { type: 'panel', panel: 'standby' };
  }
  // Map commands: "öffne mir Berlin", "Karte von München", "zeig mir Hamburg"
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
  if (/^(karte|google maps|maps)$/i.test(lower)) {
    return { type: 'panel', panel: 'map' };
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
  try {
    data = await res.json();
  } catch {
    data = null;
  }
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

// ---------- Full-Screen Borderless Map Stage ----------
async function renderMapStage() {
  if (state.activeTab !== 'map') return;
  mapStage.classList.add('open');
  mapOverlayBar.classList.add('open');

  if (state.mapError) {
    showCaption(state.mapError, 4000, true);
  }
  if (state.mapTarget) {
    mapSearchInput.value = state.mapLastQuery || state.mapTarget.shortLabel || '';
    try {
      await mountOrUpdateHoloMap(holoMap, state.mapTarget);
    } catch (err) {
      if (err?.code === 'QUOTA_EXCEEDED') triggerQuotaWarning();
      state.mapError = err.message;
      showCaption(err.message, 4000, true);
    }
  } else if (!state.mapLoading && !state.mapError && !state.mapLastQuery) {
    searchAndOpenMap('Berlin');
  }
}

async function searchAndOpenMap(query) {
  const clean = String(query || '').trim();
  if (!clean) {
    openTab('map');
    return;
  }
  state.mapLastQuery = clean;
  mapSearchInput.value = clean;
  state.mapLoading = true;
  state.mapError = null;
  openTab('map');
  showCaption(`Lade Karte: ${clean}...`);
  try {
    const found = await geocodePlace(clean);
    if (!found) {
      state.mapError = `Kein Ort für „${clean}“ gefunden.`;
      showCaption(state.mapError, 3500, true);
    } else {
      state.mapTarget = found;
      addLog('tool', `Karte geöffnet: ${found.formattedAddress}`);
      showCaption(found.formattedAddress, 2400);
    }
  } catch (err) {
    state.mapError = err.message;
    showCaption(err.message, 4000, true);
  } finally {
    state.mapLoading = false;
    if (state.activeTab === 'map') renderMapStage();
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

  const local = detectLocalCommandIntent(text);
  const hasAiBackend =
    state.groqConfigured ||
    state.openRouterConfigured ||
    state.localLlmConfigured ||
    state.geminiConfigured;
  if (local?.type === 'hangup') {
    endCall();
    return;
  }
  if (local?.type === 'vision') {
    if (local.action === 'camera') await startVideoCall();
    else if (local.action === 'screen') await startScreenCall();
    else {
      stopVisionStream();
      await speakText('Kamera und Bildschirmübertragung wurden beendet.');
    }
    return;
  }
  if (local?.type === 'pip') {
    await openFloatingPipWindow();
    await speakText('Das schwebende Fenster ist aktiv.');
    return;
  }
  if (local?.type === 'panel') {
    openTab(local.panel);
    if (!hasAiBackend) {
      await speakText(local.panel === 'standby' ? 'Standby aktiv.' : 'Bereich geöffnet.');
      return;
    }
  } else if (local?.type === 'map') {
    await searchAndOpenMap(local.query);
    if (!hasAiBackend) {
      await speakText(state.mapTarget ? `Hier ist die Karte von ${state.mapTarget.shortLabel}.` : 'Karte geöffnet.');
      return;
    }
  }

  setMode('thinking');

  try {
    const token = getAccessToken();
    const headers = { 'Content-Type': 'application/json' };
    if (token) headers.Authorization = `Bearer ${token}`;

    // Automatically attach live camera or screen frame during Video/Screen calls
    const liveFrame = state.visionMode !== 'none' ? captureVisionFrame(1024) : null;

    const res = await fetch('/api/chat', {
      method: 'POST',
      headers,
      body: JSON.stringify({
        message: text,
        history: state.history.slice(-8),
        aiProvider: state.aiProvider,
        imageBase64: liveFrame?.base64 || undefined,
        imageMimeType: liveFrame?.mimeType || undefined,
        visionMode: liveFrame ? state.visionMode : undefined,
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
    showCaption(err.message, 4500, true);
    await speakText(err.message);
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

// ---------- Tabs, Full-Screen Map Stage & Holographic Cards ----------
function openTab(tab) {
  const target = tab || 'standby';
  state.activeTab = target;
  menuSheet.classList.remove('open');

  if (target === 'map') {
    drawer.classList.remove('open');
    renderMapStage();
    return;
  }

  mapStage.classList.remove('open');
  mapOverlayBar.classList.remove('open');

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
              onClick: () => {
                state.selectedEmail = null;
                renderDrawer();
              },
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
                onClick: () => {
                  state.appleEvents = [];
                  saveAppleEvents();
                  renderDrawer();
                },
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
            onClick: () => {
              state.taskFilter = f;
              renderDrawer();
            },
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
        el('div', { className: 'stat-row', style: 'padding:5px 0;' }, [
          el('span', { textContent: `${c.name} (${c.phone})` }),
          el('div', { style: 'display:flex;gap:6px;' }, [
            el('button', {
              type: 'button',
              className: 'ghost-btn',
              style: 'min-height:30px;padding:2px 8px;',
              textContent: 'Wählen',
              onClick: () => {
                recipientIn.value = c.phone;
                syncWaHref();
              },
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
          style: 'max-width:100%;max-height:220px;object-fit:contain;border-radius:6px;',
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
    drawerTitle.textContent = 'STIMME & KI-SYSTEM';

    const aiStatus = [];
    if (state.groqConfigured) aiStatus.push('Groq aktiv');
    if (state.openRouterConfigured) aiStatus.push('OpenRouter aktiv');
    if (state.localLlmConfigured) aiStatus.push('Lokale KI (ohne Limit) aktiv');
    if (state.geminiConfigured) aiStatus.push('Gemini aktiv');
    const ttsStatus = state.fishAudioConfigured
      ? 'Fish Audio aktiv'
      : state.geminiConfigured
        ? 'Gemini Voice-Design aktiv'
        : 'Browser-Stimme aktiv';

    drawerBody.appendChild(
      el('div', {
        className: 'notice-box',
        textContent: `KI: ${aiStatus.length ? aiStatus.join(' · ') : 'Noch kein KI-Schlüssel'} | Stimme: ${ttsStatus}. Geheime API-Keys (GROQ_API_KEY, OPENROUTER_API_KEY, FISH_AUDIO_API_KEY, GEMINI_API_KEY) oder LOCAL_LLM_URL hinterlegst du unter Settings → Secrets.`,
      })
    );

    const providerSel = el(
      'select',
      { className: 'voice-select', 'aria-label': 'KI-Modell' },
      [
        ['auto', 'Automatisch (Multi-Anbieter Fallback)'],
        ['groq', 'Groq (Llama 3.3 + Llama 4 Scout Vision)'],
        ['openrouter', 'OpenRouter (openrouter/free + Vision)'],
        ['local', 'Lokale KI (Ollama / LM Studio — kein Limit)'],
        ['gemini', 'Google Gemini'],
      ].map(([val, label]) => el('option', { value: val, selected: state.aiProvider === val, textContent: label }))
    );
    providerSel.addEventListener('change', () => {
      state.aiProvider = providerSel.value;
      localStorage.setItem(AI_PROVIDER_KEY, state.aiProvider);
    });

    const fishIdIn = el('input', {
      type: 'text',
      className: 'field',
      placeholder: 'Fish Audio Voice ID (z.B. 802e3bc2b27e49c2995d23ef70e6ac89)...',
      value: state.fishVoiceId,
    });

    drawerBody.appendChild(
      el('div', { className: 'list-card' }, [
        el('div', { className: 'card-title', textContent: 'KI-Anbieter & Fish Audio Stimme' }),
        el('div', { className: 'stat-row' }, [el('span', { textContent: 'KI-Engine' }), providerSel]),
        el('div', { className: 'stat-row' }, [
          el('span', { textContent: 'Fish Audio Voice ID' }),
          fishIdIn,
        ]),
        el('div', { className: 'toolbar-row' }, [
          el('button', {
            type: 'button',
            className: 'dock-btn primary',
            textContent: 'Voice ID speichern & testen',
            onClick: () => {
              state.fishVoiceId = fishIdIn.value.trim().replace(/[^A-Za-z0-9_-]/g, '').slice(0, 64);
              fishIdIn.value = state.fishVoiceId;
              localStorage.setItem(FISH_VOICE_ID_KEY, state.fishVoiceId);
              speakText('Guten Tag. Ich spreche jetzt mit deiner gewählten Jarvis-Stimme.');
            },
          }),
          el('button', {
            type: 'button',
            className: 'ghost-btn',
            textContent: 'Leeren',
            onClick: () => {
              state.fishVoiceId = '';
              fishIdIn.value = '';
              localStorage.removeItem(FISH_VOICE_ID_KEY);
            },
          }),
        ]),
      ])
    );

    const voiceSel = el(
      'select',
      { className: 'voice-select', 'aria-label': 'Grundstimme' },
      [
        ['Charon', 'Charon (tief & souverän)'],
        ['Fenrir', 'Fenrir (markant & kraftvoll)'],
        ['Puck', 'Puck (lebendig)'],
        ['Kore', 'Kore (klar & präzise)'],
        ['Zephyr', 'Zephyr (ruhig & warm)'],
      ].map(([val, label]) => el('option', { value: val, selected: state.voice === val, textContent: label }))
    );

    const styleIn = el('textarea', {
      className: 'textarea',
      placeholder: 'Eigene Jarvis-Stimme beschreiben (z.B. Souveräne, tiefe deutsche Butler-Stimme)...',
    });
    styleIn.value = state.voiceStyle;

    const pitchValLabel = el('span', { className: 'card-meta', textContent: `${state.voicePitch.toFixed(2)}` });
    const pitchRange = el('input', {
      type: 'range',
      className: 'range-input',
      min: '0.75',
      max: '1.25',
      step: '0.02',
      value: String(state.voicePitch),
    });
    pitchRange.addEventListener('input', () => {
      state.voicePitch = clampNum(pitchRange.value, 0.75, 1.25, 0.9);
      pitchValLabel.textContent = state.voicePitch.toFixed(2);
    });

    const rateValLabel = el('span', { className: 'card-meta', textContent: `${state.voiceRate.toFixed(2)}x` });
    const rateRange = el('input', {
      type: 'range',
      className: 'range-input',
      min: '0.85',
      max: '1.20',
      step: '0.02',
      value: String(state.voiceRate),
    });
    rateRange.addEventListener('input', () => {
      state.voiceRate = clampNum(rateRange.value, 0.85, 1.2, 0.98);
      rateValLabel.textContent = `${state.voiceRate.toFixed(2)}x`;
    });

    const browserVoices = state.browserVoices.length ? state.browserVoices : loadBrowserVoices();
    const browserSel = el(
      'select',
      { className: 'voice-select', 'aria-label': 'Systemstimme' },
      [
        el('option', { value: '', selected: !state.browserVoiceName, textContent: 'Automatisch (beste deutsche Stimme)' }),
        ...browserVoices.map((v) =>
          el('option', {
            value: v.name,
            selected: state.browserVoiceName === v.name,
            textContent: `${v.name} (${v.lang})`,
          })
        ),
      ]
    );
    browserSel.addEventListener('change', () => {
      state.browserVoiceName = browserSel.value;
      localStorage.setItem(BROWSER_VOICE_KEY, state.browserVoiceName);
    });

    const presetRow = el(
      'div',
      { className: 'toolbar-row' },
      VOICE_PRESETS.map((p) =>
        el('button', {
          type: 'button',
          className: 'ghost-btn',
          textContent: p.label,
          onClick: () => {
            state.voice = p.voice;
            state.voiceStyle = p.style;
            state.voicePitch = p.pitch;
            state.voiceRate = p.rate;
            voiceSel.value = p.voice;
            styleIn.value = p.style;
            pitchRange.value = String(p.pitch);
            pitchValLabel.textContent = p.pitch.toFixed(2);
            rateRange.value = String(p.rate);
            rateValLabel.textContent = `${p.rate.toFixed(2)}x`;
            localStorage.setItem(VOICE_PREF_KEY, state.voice);
            localStorage.setItem(VOICE_STYLE_KEY, state.voiceStyle);
            localStorage.setItem(VOICE_PITCH_KEY, String(state.voicePitch));
            localStorage.setItem(VOICE_RATE_KEY, String(state.voiceRate));
            speakText(`Hallo. Ich spreche jetzt mit dem Stil ${p.label}.`);
          },
        })
      )
    );

    drawerBody.appendChild(
      el('div', { className: 'list-card' }, [
        el('div', { className: 'card-title', textContent: 'Fallback & Stimmen-Feinanpassung' }),
        presetRow,
        el('div', { className: 'stat-row' }, [el('span', { textContent: 'Grundstimme (Gemini)' }), voiceSel]),
        styleIn,
        el('div', { className: 'stat-row' }, [el('span', { textContent: 'Tonhöhe' }), pitchRange, pitchValLabel]),
        el('div', { className: 'stat-row' }, [el('span', { textContent: 'Tempo' }), rateRange, rateValLabel]),
        el('div', { className: 'stat-row' }, [el('span', { textContent: 'Geräte-Stimme' }), browserSel]),
        el('div', { className: 'toolbar-row' }, [
          el('button', {
            type: 'button',
            className: 'dock-btn primary',
            textContent: 'Speichern & testen',
            onClick: () => {
              state.voice = voiceSel.value;
              state.voiceStyle = styleIn.value.trim().slice(0, 300);
              localStorage.setItem(VOICE_PREF_KEY, state.voice);
              localStorage.setItem(VOICE_STYLE_KEY, state.voiceStyle);
              localStorage.setItem(VOICE_PITCH_KEY, String(state.voicePitch));
              localStorage.setItem(VOICE_RATE_KEY, String(state.voiceRate));
              localStorage.setItem(BROWSER_VOICE_KEY, state.browserVoiceName);
              speakText('Guten Tag. Meine persönliche J.A.R.V.I.S. Stimme ist jetzt aktiv.');
            },
          }),
          el('button', {
            type: 'button',
            className: 'ghost-btn',
            textContent: 'Standard',
            onClick: () => {
              const def = VOICE_PRESETS[0];
              state.voice = def.voice;
              state.voiceStyle = '';
              state.voicePitch = def.pitch;
              state.voiceRate = def.rate;
              state.browserVoiceName = '';
              voiceSel.value = def.voice;
              styleIn.value = '';
              pitchRange.value = String(def.pitch);
              pitchValLabel.textContent = def.pitch.toFixed(2);
              rateRange.value = String(def.rate);
              rateValLabel.textContent = `${def.rate.toFixed(2)}x`;
              browserSel.value = '';
              localStorage.removeItem(VOICE_STYLE_KEY);
              localStorage.setItem(VOICE_PREF_KEY, state.voice);
              localStorage.setItem(VOICE_PITCH_KEY, String(state.voicePitch));
              localStorage.setItem(VOICE_RATE_KEY, String(state.voiceRate));
              localStorage.removeItem(BROWSER_VOICE_KEY);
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
                title: 'Testanruf von J.A.R.V.I.S.',
                reason: 'Annehmen, um das durchgehende Live-Telefonat zu starten.',
                spokenSummary: 'Hallo. Das Live-Telefonat ist aktiv. Ich höre dir durchgehend zu.',
              });
            },
          }),
        ]),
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
          el(
            'div',
            { className: 'source-links' },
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
  if (state.activeTab !== 'standby' && state.activeTab !== 'map') renderDrawer();
}

function setSignedIn(user) {
  state.needsAuth = false;
  state.user = user;
  syncMenuAuthState();
  refreshAllWorkspace();
  if (state.activeTab !== 'standby' && state.activeTab !== 'map') renderDrawer();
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
    const msg =
      err?.code === 'auth/popup-closed-by-user'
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
    if (!state.callActive) setMode('ready');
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

mapBackBtn.addEventListener('click', () => openTab('standby'));
mapSearchForm.addEventListener('submit', (e) => {
  e.preventDefault();
  const q = mapSearchInput.value.trim();
  if (q) searchAndOpenMap(q);
});

drawerCloseBtn.addEventListener('click', () => openTab('standby'));
drawerMicBtn.addEventListener('click', () => {
  if (state.callActive) endCall();
  else startCall();
});

liveCallBtn.addEventListener('click', () => {
  if (state.callActive) endCall();
  else startCall();
});
videoCallBtn.addEventListener('click', () => {
  if (state.visionMode === 'camera') stopVisionStream();
  else startVideoCall();
});
screenCallBtn.addEventListener('click', () => {
  if (state.visionMode === 'screen') stopVisionStream();
  else startScreenCall();
});

menuVideoBtn.addEventListener('click', () => {
  menuSheet.classList.remove('open');
  if (state.visionMode === 'camera') stopVisionStream();
  else startVideoCall();
});
menuScreenBtn.addEventListener('click', () => {
  menuSheet.classList.remove('open');
  if (state.visionMode === 'screen') stopVisionStream();
  else startScreenCall();
});
menuPipBtn.addEventListener('click', () => {
  menuSheet.classList.remove('open');
  openFloatingPipWindow();
});

callCamBtn.addEventListener('click', () => {
  if (state.visionMode === 'camera') stopVisionStream();
  else startVideoCall();
});
callScreenBtn.addEventListener('click', () => {
  if (state.visionMode === 'screen') stopVisionStream();
  else startScreenCall();
});
callPipBtn.addEventListener('click', () => openFloatingPipWindow());
callMuteBtn.addEventListener('click', toggleMuteInCall);
callHangupBtn.addEventListener('click', endCall);

visionFlipBtn.addEventListener('click', () => {
  state.cameraFacing = state.cameraFacing === 'environment' ? 'user' : 'environment';
  startVideoCall(state.cameraFacing);
});
visionInspectBtn.addEventListener('click', () => {
  if (state.visionMode === 'none') return;
  const prompt = state.visionMode === 'screen'
    ? 'Schau auf meinen aktuellen Bildschirm und sag mir kurz, was du siehst und ob du mir dabei helfen kannst.'
    : 'Schau durch meine Kamera und beschreibe kurz, was du gerade siehst.';
  handleCommand(prompt);
});
visionAutoBtn.addEventListener('click', () => toggleVisionAutoWatch());
visionStopBtn.addEventListener('click', () => stopVisionStream());

cmdForm.addEventListener('submit', (e) => {
  e.preventDefault();
  ensureAudioContext();
  const val = cmdInput.value.trim();
  if (!val) return;
  cmdInput.value = '';
  handleCommand(val);
});

// Tapping the central neural orb starts a continuous phone call (or interrupts speech if Jarvis is talking)
orbCanvas.addEventListener('click', (e) => {
  if (menuSheet.classList.contains('open')) {
    menuSheet.classList.remove('open');
    return;
  }
  const cx = window.innerWidth / 2;
  const cy = window.innerHeight / 2;
  if (Math.hypot(e.clientX - cx, e.clientY - cy) < Math.min(window.innerWidth, window.innerHeight) * 0.36) {
    if (state.mode === 'speaking') {
      stopSpeaking();
      if (state.callActive && !state.micMuted) scheduleNextCallListen(150);
    } else if (!state.callActive) {
      startCall();
    } else if (state.micMuted) {
      toggleMuteInCall();
    } else if (!listeningCycleActive && state.mode === 'ready') {
      startListeningCycle();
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
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//JARVIS//DE',
    'BEGIN:VEVENT',
    `UID:${Date.now()}@jarvis`,
    `DTSTAMP:${toIcsStamp(new Date().toISOString())}`,
    `DTSTART:${start}`,
    `DTEND:${end}`,
    `SUMMARY:${esc(ev.title)}`,
    ev.location ? `LOCATION:${esc(ev.location)}` : '',
    'END:VEVENT',
    'END:VCALENDAR',
  ]
    .filter(Boolean)
    .join('\r\n');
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
    for (const [freq, offset] of [
      [587.33, 0],
      [880, 0.16],
      [1174.66, 0.32],
    ]) {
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
  } catch {
    // ignore
  }
}
function stopRingtone() {
  if (ringTimer) {
    clearInterval(ringTimer);
    ringTimer = null;
  }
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
  stopRingtone();
  incomingCallOverlay.classList.remove('open');
  const data = state.incomingCallData;
  state.incomingCallData = null;
  const msg = data?.spokenSummary || data?.reason || 'Ich höre dir zu.';
  addLog('jarvis', msg);
  startCall({ spokenGreeting: msg });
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
  } catch {
    // silent poll
  }
}
setInterval(pollImportantEmails, 60000);

// ---------- Centerpiece Neural Orb & Concentric Holographic Rings ----------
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

  // Soft outer sapphire glow fading cleanly into #000000 void
  const discR = coreR * 1.98;
  const outerAura = orbCtx.createRadialGradient(cx, cy, coreR * 0.9, cx, cy, discR * 1.24);
  outerAura.addColorStop(0, 'rgba(6, 36, 68, 0.28)');
  outerAura.addColorStop(0.55, 'rgba(20, 88, 138, 0.14)');
  outerAura.addColorStop(1, 'rgba(0, 0, 0, 0)');
  orbCtx.fillStyle = outerAura;
  orbCtx.beginPath();
  orbCtx.arc(cx, cy, discR * 1.24, 0, Math.PI * 2);
  orbCtx.fill();

  // Deep swirling blue energy wave cloud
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

  // Concentric glowing cyan & amber-orange segmented orbital rings
  const rotSlow = reducedMotion ? 0 : t * (state.mode === 'thinking' ? 0.55 : state.mode === 'speaking' ? 0.24 : 0.08);
  const rotRev = reducedMotion ? 0 : -t * (state.mode === 'listening' ? 0.35 : 0.11);

  orbCtx.save();
  const cyanArcR = coreR * 1.84;
  orbCtx.strokeStyle = state.mode === 'listening' ? 'rgba(52, 211, 153, 0.85)' : 'rgba(98, 212, 255, 0.78)';
  orbCtx.lineWidth = 3.2 + energy * 1.6;
  orbCtx.shadowColor = state.mode === 'listening' ? '#34d399' : '#4ac3f5';
  orbCtx.shadowBlur = 12 + energy * 10;
  for (const [a0, a1] of [
    [0.35, 0.92],
    [1.95, 2.55],
    [3.55, 4.18],
    [5.05, 5.65],
  ]) {
    orbCtx.beginPath();
    orbCtx.arc(cx, cy, cyanArcR, a0 + rotRev, a1 + rotRev);
    orbCtx.stroke();
  }

  orbCtx.shadowBlur = 0;
  orbCtx.strokeStyle = 'rgba(130, 216, 255, 0.38)';
  orbCtx.lineWidth = 1;
  orbCtx.beginPath();
  orbCtx.arc(cx, cy, coreR * 1.62, 0, Math.PI * 2);
  orbCtx.stroke();

  const amberR = coreR * 1.48;
  orbCtx.strokeStyle = `rgba(245, 162, 48, ${0.78 + energy * 0.22})`;
  orbCtx.lineWidth = 2.2 + energy * 1.2;
  orbCtx.shadowColor = 'rgba(245, 162, 48, 0.85)';
  orbCtx.shadowBlur = 10 + energy * 10;
  for (const [a0, a1] of [
    [0.18, 0.72],
    [1.18, 1.78],
    [2.42, 3.05],
    [3.55, 4.28],
    [4.95, 5.58],
  ]) {
    orbCtx.beginPath();
    orbCtx.arc(cx, cy, amberR, a0 + rotSlow, a1 + rotSlow);
    orbCtx.stroke();
  }
  orbCtx.shadowBlur = 0;

  orbCtx.strokeStyle = 'rgba(136, 224, 255, 0.52)';
  orbCtx.lineWidth = 1.6;
  orbCtx.setLineDash([2, 8]);
  orbCtx.beginPath();
  orbCtx.arc(cx, cy, coreR * 1.32, rotRev * 1.4, rotRev * 1.4 + Math.PI * 2);
  orbCtx.stroke();
  orbCtx.setLineDash([]);

  if (energy > 0.025) {
    for (let i = 0; i < 48; i++) {
      const a = (i / 48) * Math.PI * 2 + rotSlow * 0.5;
      const amp = state.freqBins[i] || 0;
      const r0 = coreR * 1.12;
      const r1 = r0 + 5 + amp * 34;
      orbCtx.strokeStyle =
        state.mode === 'listening'
          ? `rgba(110, 231, 183, ${0.35 + amp * 0.65})`
          : `rgba(130, 220, 255, ${0.35 + amp * 0.65})`;
      orbCtx.lineWidth = 2;
      orbCtx.beginPath();
      orbCtx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
      orbCtx.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
      orbCtx.stroke();
    }
  }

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

  for (const d of haloCloud) {
    if (!reducedMotion) d.ang += d.speed * (1 + energy * 2.2);
    const rr = coreR * d.dist + energy * 12;
    const px = cx + Math.cos(d.ang) * rr;
    const py = cy + Math.sin(d.ang) * rr;
    orbCtx.fillStyle = d.hue === 'amber' ? `rgba(255, 200, 120, ${d.alpha * 0.7})` : `rgba(140, 224, 255, ${d.alpha * 0.7})`;
    orbCtx.beginPath();
    orbCtx.arc(px, py, d.size, 0, Math.PI * 2);
    orbCtx.fill();
  }

  const sphereGrad = orbCtx.createRadialGradient(cx - coreR * 0.22, cy - coreR * 0.22, coreR * 0.08, cx, cy, coreR);
  sphereGrad.addColorStop(0, '#0a2d52');
  sphereGrad.addColorStop(0.62, '#061d36');
  sphereGrad.addColorStop(0.92, '#0d4675');
  sphereGrad.addColorStop(1, '#3cb5e8');
  orbCtx.fillStyle = sphereGrad;
  orbCtx.beginPath();
  orbCtx.arc(cx, cy, coreR, 0, Math.PI * 2);
  orbCtx.fill();

  orbCtx.strokeStyle = state.mode === 'listening' ? 'rgba(110, 231, 183, 0.85)' : 'rgba(155, 232, 255, 0.88)';
  orbCtx.lineWidth = 2 + energy * 1.4;
  orbCtx.shadowColor = state.mode === 'listening' ? '#34d399' : '#4ac3f5';
  orbCtx.shadowBlur = 16 + energy * 16;
  orbCtx.beginPath();
  orbCtx.arc(cx, cy, coreR, 0, Math.PI * 2);
  orbCtx.stroke();
  orbCtx.shadowBlur = 0;

  orbCtx.save();
  orbCtx.strokeStyle = 'rgba(130, 224, 255, 0.34)';
  orbCtx.lineWidth = 1;
  for (let i = 0; i < 3; i++) {
    orbCtx.beginPath();
    orbCtx.ellipse(cx, cy, coreR * 1.04, coreR * (0.28 + i * 0.24), rotSlow * 1.2 + i * 0.85, 0, Math.PI * 2);
    orbCtx.stroke();
  }
  orbCtx.restore();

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
        orbCtx.strokeStyle =
          state.mode === 'listening' ? `rgba(110, 231, 183, ${alpha})` : `rgba(150, 228, 255, ${alpha})`;
        orbCtx.beginPath();
        orbCtx.moveTo(a.sx, a.sy);
        orbCtx.lineTo(b.sx, b.sy);
        orbCtx.stroke();
      }
    }
  }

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

// ---------- Video Call, Screen Call, Floating PiP & Background KeepAlive ----------
let visionStream = null;
let visionAutoTimer = null;
let lastAutoHash = null;
let wakeLockRef = null;
let keepAliveOsc = null;
let docPipWin = null;
let docPipEls = null;
let canvasPipVideo = null;
let canvasPipDrawTimer = null;

function stopVisionStream() {
  if (visionAutoTimer) {
    clearInterval(visionAutoTimer);
    visionAutoTimer = null;
  }
  state.visionAutoWatch = false;
  visionAutoBtn.textContent = 'Auto: AUS';
  visionAutoBtn.classList.remove('active');
  lastAutoHash = null;

  if (visionStream) {
    visionStream.getTracks().forEach((t) => {
      try {
        t.stop();
      } catch {
        // ignore
      }
    });
    visionStream = null;
  }
  visionVideo.srcObject = null;
  state.visionMode = 'none';
  visionPipWrap.classList.remove('open');
  visionFlipBtn.style.display = 'none';
  updateCallBar();
}

async function startVideoCall(facingOverride) {
  ensureAudioContext();
  if (!navigator.mediaDevices?.getUserMedia) {
    showCaption('Kamera wird von diesem Browser nicht unterstützt.', 3500, true);
    return;
  }
  const facing = facingOverride || state.cameraFacing;
  stopVisionStream();
  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: facing, width: { ideal: 1280 }, height: { ideal: 720 } },
      audio: false,
    });
    visionStream = stream;
    visionVideo.srcObject = stream;
    await visionVideo.play().catch(() => {});
    state.visionMode = 'camera';
    visionFlipBtn.style.display = 'inline-block';
    visionPipWrap.classList.add('open');
    stream.getVideoTracks().forEach((track) => {
      track.onended = () => stopVisionStream();
    });
    updateCallBar();
    if (!state.callActive) {
      await startCall({ spokenGreeting: 'Videoanruf verbunden. Ich sehe jetzt deine Kamera und höre dir zu.' });
    } else {
      showCaption('Kamera aktiv — frag mich einfach, was ich sehe.', 2600);
    }
  } catch {
    showCaption('Kamerazugriff wurde abgelehnt oder ist nicht verfügbar.', 3600, true);
  }
}

async function startScreenCall() {
  ensureAudioContext();
  if (!navigator.mediaDevices?.getDisplayMedia) {
    showCaption('Bildschirmfreigabe wird auf diesem Gerät/Browser nicht unterstützt.', 4000, true);
    return;
  }
  stopVisionStream();
  try {
    const stream = await navigator.mediaDevices.getDisplayMedia({
      video: { cursor: 'always' },
      audio: false,
    });
    visionStream = stream;
    visionVideo.srcObject = stream;
    await visionVideo.play().catch(() => {});
    state.visionMode = 'screen';
    visionFlipBtn.style.display = 'none';
    visionPipWrap.classList.add('open');
    stream.getVideoTracks().forEach((track) => {
      track.onended = () => stopVisionStream();
    });
    updateCallBar();
    if (!state.callActive) {
      await startCall({ spokenGreeting: 'Bildschirm-Anruf aktiv. Ich sehe jetzt deinen Bildschirm und bleibe auch im Hintergrund erreichbar.' });
    } else {
      showCaption('Bildschirm wird geteilt — ich kann sehen, was auf deinem Display passiert.', 2800);
    }
  } catch {
    showCaption('Bildschirmfreigabe abgebrochen.', 3000);
  }
}

function captureVisionFrame(maxDim = 1024) {
  if (state.visionMode === 'none' || !visionVideo || visionVideo.readyState < 2) return null;
  const vw = visionVideo.videoWidth;
  const vh = visionVideo.videoHeight;
  if (!vw || !vh) return null;
  const scale = Math.min(1, maxDim / Math.max(vw, vh));
  const w = Math.max(1, Math.round(vw * scale));
  const h = Math.max(1, Math.round(vh * scale));
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  ctx.drawImage(visionVideo, 0, 0, w, h);
  const dataUrl = c.toDataURL('image/jpeg', 0.8);
  return { base64: dataUrl.split(',')[1] || '', mimeType: 'image/jpeg' };
}

function computeFrameSignature() {
  if (!visionVideo || visionVideo.readyState < 2 || !visionVideo.videoWidth) return null;
  const c = document.createElement('canvas');
  c.width = 24;
  c.height = 16;
  const ctx = c.getContext('2d');
  ctx.drawImage(visionVideo, 0, 0, 24, 16);
  const data = ctx.getImageData(0, 0, 24, 16).data;
  const luma = new Uint8Array(24 * 16);
  for (let i = 0, p = 0; i < data.length; i += 4, p++) {
    luma[p] = (data[i] * 77 + data[i + 1] * 150 + data[i + 2] * 29) >> 8;
  }
  return luma;
}

function toggleVisionAutoWatch() {
  if (state.visionMode === 'none') return;
  state.visionAutoWatch = !state.visionAutoWatch;
  visionAutoBtn.textContent = state.visionAutoWatch ? 'Auto: AN' : 'Auto: AUS';
  visionAutoBtn.classList.toggle('active', state.visionAutoWatch);
  if (visionAutoTimer) {
    clearInterval(visionAutoTimer);
    visionAutoTimer = null;
  }
  if (state.visionAutoWatch) {
    lastAutoHash = computeFrameSignature();
    visionAutoTimer = setInterval(() => {
      if (!state.visionAutoWatch || state.visionMode === 'none' || state.mode !== 'ready') return;
      const sig = computeFrameSignature();
      if (!sig) return;
      if (lastAutoHash) {
        let diff = 0;
        for (let i = 0; i < sig.length; i++) diff += Math.abs(sig[i] - lastAutoHash[i]);
        const avgDiff = diff / sig.length;
        if (avgDiff < 14) return;
      }
      lastAutoHash = sig;
      const prompt = state.visionMode === 'screen'
        ? 'Auf dem Bildschirm hat sich etwas geändert. Fasse in einem kurzen Satz zusammen, was du neu siehst und ob du helfen kannst.'
        : 'In der Kamera hat sich etwas verändert. Nenne kurz in einem Satz, was du siehst.';
      handleCommand(prompt);
    }, 12000);
    showCaption('Automatische Erkennung aktiv.', 2200);
  }
}

async function acquireCallKeepAlive() {
  // 1. Screen Wake Lock (prevents mobile/desktop sleep during active call)
  if ('wakeLock' in navigator && !wakeLockRef) {
    try {
      wakeLockRef = await navigator.wakeLock.request('screen');
      wakeLockRef.addEventListener('release', () => {
        wakeLockRef = null;
      });
    } catch {
      // ignore if unsupported
    }
  }
  // 2. Sub-audible AudioContext keepalive so background tabs do not throttle mic/audio loop
  const ctx = ensureAudioContext();
  if (ctx && !keepAliveOsc) {
    try {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.frequency.value = 120;
      gain.gain.value = 0.00004;
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      keepAliveOsc = osc;
    } catch {
      // ignore
    }
  }
  // 3. OS MediaSession widget so controls remain accessible outside the website
  if ('mediaSession' in navigator) {
    try {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: 'J.A.R.V.I.S. Live-Anruf',
        artist: state.visionMode === 'screen' ? 'Bildschirm aktiv' : state.visionMode === 'camera' ? 'Video aktiv' : 'Sprachverbindung',
        album: 'J.A.R.V.I.S. // CALL LINK',
      });
      navigator.mediaSession.playbackState = 'playing';
      navigator.mediaSession.setActionHandler('pause', () => {
        if (state.callActive && !state.micMuted) toggleMuteInCall();
      });
      navigator.mediaSession.setActionHandler('play', () => {
        if (state.callActive && state.micMuted) toggleMuteInCall();
      });
      navigator.mediaSession.setActionHandler('stop', () => endCall());
    } catch {
      // ignore
    }
  }
}

function releaseCallKeepAlive() {
  if (wakeLockRef) {
    wakeLockRef.release().catch(() => {});
    wakeLockRef = null;
  }
  if (keepAliveOsc) {
    try {
      keepAliveOsc.stop();
      keepAliveOsc.disconnect();
    } catch {
      // ignore
    }
    keepAliveOsc = null;
  }
  if ('mediaSession' in navigator) {
    try {
      navigator.mediaSession.playbackState = 'none';
    } catch {
      // ignore
    }
  }
}

document.addEventListener('visibilitychange', () => {
  if (!document.hidden && state.callActive) {
    acquireCallKeepAlive();
  }
  if (document.hidden && state.callActive && !state.micMuted && state.mode === 'ready') {
    // Switch active SpeechRecognition over to MediaRecorder VAD so background listening continues seamlessly
    if (recognition) {
      stopListeningOnly();
      scheduleNextCallListen(150);
    }
  }
});

function syncPipUi() {
  if (docPipEls && docPipWin && !docPipWin.closed) {
    docPipEls.timer.textContent = callTimer.textContent;
    docPipEls.status.textContent = callStateText.textContent;
    docPipEls.muteBtn.textContent = state.micMuted ? 'Mikro an' : 'Stumm';
    docPipEls.dot.style.background = state.micMuted
      ? '#94a3b8'
      : state.mode === 'speaking'
        ? '#4ac3f5'
        : state.mode === 'thinking'
          ? '#f5a230'
          : '#34d399';
  }
}

function closeFloatingPipWindow() {
  state.pipActive = false;
  if (canvasPipDrawTimer) {
    clearInterval(canvasPipDrawTimer);
    canvasPipDrawTimer = null;
  }
  if (docPipWin && !docPipWin.closed) {
    try {
      docPipWin.close();
    } catch {
      // ignore
    }
  }
  docPipWin = null;
  docPipEls = null;
  if (document.pictureInPictureElement) {
    document.exitPictureInPicture().catch(() => {});
  }
  if (canvasPipVideo) {
    try {
      canvasPipVideo.pause();
      canvasPipVideo.srcObject = null;
      canvasPipVideo.remove();
    } catch {
      // ignore
    }
    canvasPipVideo = null;
  }
  updateCallBar();
}

async function openFloatingPipWindow() {
  if (state.pipActive) {
    closeFloatingPipWindow();
    return;
  }
  if (!state.callActive) {
    await startCall();
  }

  // Preferred: Chrome/Edge Document Picture-in-Picture (interactive Always-on-Top mini window)
  if ('documentPictureInPicture' in window) {
    try {
      const pipWin = await window.documentPictureInPicture.requestWindow({ width: 320, height: 224 });
      docPipWin = pipWin;
      state.pipActive = true;

      const doc = pipWin.document;
      doc.body.style.margin = '0';
      doc.body.style.padding = '12px';
      doc.body.style.background = '#000000';
      doc.body.style.color = '#eaf4ff';
      doc.body.style.fontFamily = "'IBM Plex Sans', system-ui, sans-serif";
      doc.body.style.display = 'flex';
      doc.body.style.flexDirection = 'column';
      doc.body.style.gap = '10px';
      doc.body.style.height = '100vh';
      doc.body.style.boxSizing = 'border-box';

      const dot = doc.createElement('span');
      dot.style.width = '10px';
      dot.style.height = '10px';
      dot.style.borderRadius = '50%';
      dot.style.background = '#34d399';
      dot.style.display = 'inline-block';

      const title = doc.createElement('span');
      title.textContent = 'J.A.R.V.I.S.';
      title.style.fontWeight = '700';
      title.style.letterSpacing = '0.1em';
      title.style.fontSize = '12px';
      title.style.color = '#7bc7ec';

      const timer = doc.createElement('span');
      timer.textContent = callTimer.textContent;
      timer.style.fontSize = '12px';
      timer.style.marginLeft = 'auto';
      timer.style.color = '#9bc0df';

      const header = doc.createElement('div');
      header.style.display = 'flex';
      header.style.alignItems = 'center';
      header.style.gap = '8px';
      header.append(dot, title, timer);

      const status = doc.createElement('div');
      status.textContent = callStateText.textContent;
      status.style.fontSize = '13px';
      status.style.color = '#dff3ff';

      const previewCanvas = doc.createElement('canvas');
      previewCanvas.width = 296;
      previewCanvas.height = 96;
      previewCanvas.style.width = '100%';
      previewCanvas.style.height = '96px';
      previewCanvas.style.borderRadius = '8px';
      previewCanvas.style.background = '#030d1a';
      const pCtx = previewCanvas.getContext('2d');

      const makeBtn = (label, bg, fn) => {
        const b = doc.createElement('button');
        b.textContent = label;
        b.style.flex = '1';
        b.style.minHeight = '32px';
        b.style.border = 'none';
        b.style.borderRadius = '8px';
        b.style.background = bg;
        b.style.color = '#ffffff';
        b.style.fontWeight = '600';
        b.style.fontSize = '12px';
        b.style.cursor = 'pointer';
        b.addEventListener('click', fn);
        return b;
      };

      const inspectBtn = makeBtn('Erkennen', 'rgba(20, 62, 108, 0.9)', () => {
        if (state.visionMode !== 'none') {
          handleCommand(state.visionMode === 'screen' ? 'Was siehst du auf meinem Bildschirm?' : 'Was siehst du in der Kamera?');
        } else {
          startScreenCall();
        }
      });
      const muteBtn = makeBtn(state.micMuted ? 'Mikro an' : 'Stumm', 'rgba(28, 52, 86, 0.9)', () => toggleMuteInCall());
      const hangupBtn = makeBtn('Auflegen', 'rgba(220, 38, 38, 0.9)', () => endCall());

      const btnRow = doc.createElement('div');
      btnRow.style.display = 'flex';
      btnRow.style.gap = '6px';
      btnRow.style.marginTop = 'auto';
      btnRow.append(inspectBtn, muteBtn, hangupBtn);

      doc.body.append(header, status, previewCanvas, btnRow);
      docPipEls = { dot, timer, status, muteBtn };

      canvasPipDrawTimer = setInterval(() => {
        if (!docPipWin || docPipWin.closed) return;
        pCtx.fillStyle = '#030d1a';
        pCtx.fillRect(0, 0, previewCanvas.width, previewCanvas.height);
        if (state.visionMode !== 'none' && visionVideo.readyState >= 2) {
          pCtx.drawImage(visionVideo, 0, 0, previewCanvas.width, previewCanvas.height);
        } else {
          const r = 18 + state.audioLevel * 18;
          const g = pCtx.createRadialGradient(148, 48, 2, 148, 48, r * 1.8);
          g.addColorStop(0, '#7bc7ec');
          g.addColorStop(0.6, 'rgba(74, 195, 245, 0.35)');
          g.addColorStop(1, 'rgba(0, 0, 0, 0)');
          pCtx.fillStyle = g;
          pCtx.beginPath();
          pCtx.arc(148, 48, r * 1.8, 0, Math.PI * 2);
          pCtx.fill();
        }
      }, 150);

      pipWin.addEventListener('pagehide', () => {
        if (canvasPipDrawTimer) {
          clearInterval(canvasPipDrawTimer);
          canvasPipDrawTimer = null;
        }
        docPipWin = null;
        docPipEls = null;
        state.pipActive = false;
        updateCallBar();
      });
      updateCallBar();
      return;
    } catch {
      // fall through to standard Video PiP
    }
  }

  // Standard Video Picture-in-Picture fallback (Safari / Firefox)
  try {
    const hudCanvas = document.createElement('canvas');
    hudCanvas.width = 400;
    hudCanvas.height = 240;
    const hCtx = hudCanvas.getContext('2d');
    const drawHud = () => {
      hCtx.fillStyle = '#000000';
      hCtx.fillRect(0, 0, 400, 240);
      if (state.visionMode !== 'none' && visionVideo.readyState >= 2) {
        hCtx.drawImage(visionVideo, 0, 0, 400, 196);
      } else {
        const r = 34 + state.audioLevel * 28;
        const g = hCtx.createRadialGradient(200, 102, 4, 200, 102, r * 2);
        g.addColorStop(0, '#7bc7ec');
        g.addColorStop(1, 'rgba(0,0,0,0)');
        hCtx.fillStyle = g;
        hCtx.beginPath();
        hCtx.arc(200, 102, r * 2, 0, Math.PI * 2);
        hCtx.fill();
      }
      hCtx.fillStyle = 'rgba(6, 18, 34, 0.9)';
      hCtx.fillRect(0, 196, 400, 44);
      hCtx.fillStyle = '#7bc7ec';
      hCtx.font = 'bold 16px sans-serif';
      hCtx.fillText(`J.A.R.V.I.S. · ${callTimer.textContent} · ${callStateText.textContent}`, 14, 224);
    };
    drawHud();
    canvasPipDrawTimer = setInterval(drawHud, 120);

    const stream = hudCanvas.captureStream(10);
    const vid = document.createElement('video');
    vid.muted = true;
    vid.playsInline = true;
    vid.srcObject = stream;
    vid.style.position = 'fixed';
    vid.style.opacity = '0';
    vid.style.pointerEvents = 'none';
    document.body.appendChild(vid);
    canvasPipVideo = vid;
    await vid.play();
    if (typeof vid.requestPictureInPicture === 'function') {
      await vid.requestPictureInPicture();
      state.pipActive = true;
      vid.addEventListener('leavepictureinpicture', () => closeFloatingPipWindow());
      updateCallBar();
      return;
    }
    throw new Error('PiP nicht unterstützt');
  } catch {
    closeFloatingPipWindow();
    showCaption('Schwebefenster wird von diesem Browser leider nicht unterstützt.', 3600, true);
  }
}

// ---------- Boot ----------
fetch('/api/health')
  .then((r) => r.json())
  .then((h) => {
    state.geminiConfigured = Boolean(h?.geminiConfigured);
    state.groqConfigured = Boolean(h?.groqConfigured);
    state.openRouterConfigured = Boolean(h?.openRouterConfigured);
    state.localLlmConfigured = Boolean(h?.localLlmConfigured);
    state.fishAudioConfigured = Boolean(h?.fishAudioConfigured);
    state.fishVoiceIdConfigured = Boolean(h?.fishVoiceIdConfigured);
    if (state.activeTab === 'voice') renderDrawer();
  })
  .catch(() => {});

syncMenuAuthState();
updateCallBar();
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

// Keep resetMapRef reference available for clean hot reloads if needed
void resetMapRef;
