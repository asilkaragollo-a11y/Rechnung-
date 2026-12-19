import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const HOST = '0.0.0.0';
const publicDir = path.join(__dirname, 'public');

app.use(express.json({ limit: '15mb' }));

// Module-scope Gemini clients (server-side only)
const geminiApiKey = process.env.GEMINI_API_KEY || '';
const ai = new GoogleGenAI({
  apiKey: geminiApiKey,
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

// Dedicated v1beta client for TTS & audio transcription
const audioAi = new GoogleGenAI({
  apiKey: geminiApiKey,
  apiVersion: 'v1beta',
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

const ALLOWED_VOICES = new Set(['Charon', 'Fenrir', 'Puck', 'Kore', 'Zephyr']);
const ALLOWED_AUDIO_MIMES = new Set([
  'audio/webm',
  'audio/mp4',
  'audio/ogg',
  'audio/wav',
  'audio/mp3',
  'audio/mpeg',
  'audio/m4a',
  'audio/x-m4a',
]);
const ALLOWED_IMAGE_MIMES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/heic',
  'image/heif',
]);

// Load public Firebase web configuration
function loadFirebaseConfig() {
  const cfgPath = path.resolve(__dirname, 'firebase-applet-config.json');
  const raw = JSON.parse(fs.readFileSync(cfgPath, 'utf-8'));
  return {
    projectId: raw.projectId,
    appId: raw.appId,
    apiKey: raw.apiKey,
    authDomain: raw.authDomain,
    storageBucket: raw.storageBucket,
    messagingSenderId: raw.messagingSenderId,
  };
}

function getBearerToken(req) {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) return null;
  const token = header.slice(7).trim();
  return token.length > 10 ? token : null;
}

function isValidGoogleId(id) {
  return typeof id === 'string' && /^[A-Za-z0-9._-]{1,160}$/.test(id);
}

function decodeBase64Url(str) {
  if (!str || typeof str !== 'string') return '';
  const padded = str.replace(/-/g, '+').replace(/_/g, '/');
  try {
    return Buffer.from(padded, 'base64').toString('utf-8');
  } catch {
    return '';
  }
}

function extractEmailBody(payload) {
  if (!payload) return '';
  if (payload.mimeType === 'text/plain' && payload.body?.data) {
    return decodeBase64Url(payload.body.data);
  }
  if (Array.isArray(payload.parts)) {
    for (const part of payload.parts) {
      if (part.mimeType === 'text/plain' && part.body?.data) {
        return decodeBase64Url(part.body.data);
      }
    }
    for (const part of payload.parts) {
      const nested = extractEmailBody(part);
      if (nested) return nested;
    }
  }
  if (payload.body?.data) {
    return decodeBase64Url(payload.body.data)
      .replace(/<style[\s\S]*?<\/style>/gi, ' ')
      .replace(/<script[\s\S]*?<\/script>/gi, ' ')
      .replace(/<[^>]+>/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }
  return '';
}

function getHeaderValue(headers, name) {
  if (!Array.isArray(headers)) return '';
  const match = headers.find((h) => h?.name?.toLowerCase() === name.toLowerCase());
  return match?.value || '';
}

async function googleFetch(url, token, options = {}) {
  const res = await fetch(url, {
    ...options,
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
  });
  if (res.status === 204) return { status: 204, data: null };
  let data = null;
  try {
    data = await res.json();
  } catch {
    data = null;
  }
  if (!res.ok) {
    const err = new Error(data?.error?.message || `Google API HTTP ${res.status}`);
    err.status = res.status;
    throw err;
  }
  return { status: res.status, data };
}

// Workspace helpers
async function fetchEmails(token, maxResults = 10, query = '') {
  const params = new URLSearchParams({
    maxResults: String(Math.min(Math.max(Number(maxResults) || 10, 1), 20)),
  });
  if (query && typeof query === 'string') {
    params.set('q', query.slice(0, 200));
  }
  const listRes = await googleFetch(
    `https://gmail.googleapis.com/gmail/v1/users/me/messages?${params.toString()}`,
    token
  );
  const messages = listRes.data?.messages || [];
  if (messages.length === 0) return [];

  const details = await Promise.all(
    messages.slice(0, 12).map(async (msg) => {
      if (!isValidGoogleId(msg.id)) return null;
      try {
        const d = await googleFetch(
          `https://gmail.googleapis.com/gmail/v1/users/me/messages/${encodeURIComponent(msg.id)}?format=metadata&metadataHeaders=From&metadataHeaders=Subject&metadataHeaders=Date`,
          token
        );
        const headers = d.data?.payload?.headers || [];
        const labels = d.data?.labelIds || [];
        return {
          id: msg.id,
          from: getHeaderValue(headers, 'From') || 'Unbekannt',
          subject: getHeaderValue(headers, 'Subject') || '(Kein Betreff)',
          date: getHeaderValue(headers, 'Date') || '',
          snippet: d.data?.snippet || '',
          unread: labels.includes('UNREAD'),
        };
      } catch {
        return null;
      }
    })
  );
  return details.filter(Boolean);
}

async function fetchEmailDetail(token, id) {
  if (!isValidGoogleId(id)) {
    const err = new Error('Ungültige E-Mail-ID');
    err.status = 400;
    throw err;
  }
  const d = await googleFetch(
    `https://gmail.googleapis.com/gmail/v1/users/me/messages/${encodeURIComponent(id)}?format=full`,
    token
  );
  const headers = d.data?.payload?.headers || [];
  const body = extractEmailBody(d.data?.payload) || d.data?.snippet || '';
  return {
    id: d.data?.id || id,
    from: getHeaderValue(headers, 'From') || 'Unbekannt',
    to: getHeaderValue(headers, 'To') || '',
    subject: getHeaderValue(headers, 'Subject') || '(Kein Betreff)',
    date: getHeaderValue(headers, 'Date') || '',
    snippet: d.data?.snippet || '',
    body: body.slice(0, 3500),
    unread: (d.data?.labelIds || []).includes('UNREAD'),
  };
}

async function fetchCalendarEvents(token, daysAhead = 7) {
  const now = new Date();
  const timeMin = new Date(now.getTime() - 60 * 60 * 1000).toISOString();
  const maxDays = Math.min(Math.max(Number(daysAhead) || 7, 1), 60);
  const timeMax = new Date(now.getTime() + maxDays * 24 * 60 * 60 * 1000).toISOString();
  const params = new URLSearchParams({
    singleEvents: 'true',
    orderBy: 'startTime',
    timeMin,
    timeMax,
    maxResults: '20',
  });
  const res = await googleFetch(
    `https://www.googleapis.com/calendar/v3/calendars/primary/events?${params.toString()}`,
    token
  );
  return (res.data?.items || []).map((ev) => ({
    id: ev.id,
    title: ev.summary || '(Ohne Titel)',
    start: ev.start?.dateTime || ev.start?.date || '',
    end: ev.end?.dateTime || ev.end?.date || '',
    location: ev.location || '',
    description: (ev.description || '').slice(0, 400),
    allDay: Boolean(ev.start?.date && !ev.start?.dateTime),
  }));
}

async function fetchTasks(token) {
  const listsRes = await googleFetch(
    'https://tasks.googleapis.com/tasks/v1/users/@me/lists?maxResults=10',
    token
  );
  const lists = listsRes.data?.items || [];
  if (lists.length === 0) {
    return { taskListId: '@default', taskListTitle: 'Aufgaben', items: [] };
  }
  const primary = lists[0];
  const tasksRes = await googleFetch(
    `https://tasks.googleapis.com/tasks/v1/lists/${encodeURIComponent(primary.id)}/tasks?showCompleted=true&showHidden=false&maxResults=40`,
    token
  );
  const items = (tasksRes.data?.items || [])
    .filter((t) => t.title)
    .map((t) => ({
      id: t.id,
      listId: primary.id,
      title: t.title,
      notes: (t.notes || '').slice(0, 400),
      due: t.due || '',
      completed: t.status === 'completed',
    }));
  return {
    taskListId: primary.id,
    taskListTitle: primary.title || 'Aufgaben',
    items,
  };
}

function handleApiError(res, err, fallbackMsg) {
  const status = Number(err?.status) || 500;
  if (status === 401) {
    return res.status(401).json({
      error: 'Deine Google-Sitzung ist abgelaufen. Bitte melde dich erneut an.',
      code: 'AUTH_EXPIRED',
    });
  }
  if (status === 403) {
    return res.status(403).json({
      error: err.message || 'Zugriff verweigert. Bitte prüfe die Berechtigungen.',
      code: 'FORBIDDEN',
    });
  }
  return res.status(status >= 400 && status < 600 ? status : 500).json({
    error: err?.message || fallbackMsg,
  });
}

// Config & Health endpoints
app.get('/api/firebase-config', (_req, res) => {
  try {
    res.json(loadFirebaseConfig());
  } catch (err) {
    handleApiError(res, err, 'Firebase-Konfiguration nicht gefunden.');
  }
});

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    geminiConfigured: Boolean(process.env.GEMINI_API_KEY),
    groqConfigured: Boolean(process.env.GROQ_API_KEY),
    openRouterConfigured: Boolean(process.env.OPENROUTER_API_KEY),
    localLlmConfigured: Boolean(process.env.LOCAL_LLM_URL),
    fishAudioConfigured: Boolean(process.env.FISH_AUDIO_API_KEY),
    fishVoiceIdConfigured: Boolean(process.env.FISH_AUDIO_VOICE_ID),
    mapsConfigured: Boolean(process.env.VITE_GOOGLE_MAPS_API_KEY),
  });
});

// Google Maps Platform client config (key provisioned as Applet Secret)
app.get('/api/maps-config', (_req, res) => {
  const apiKey = process.env.VITE_GOOGLE_MAPS_API_KEY || '';
  res.json({ configured: Boolean(apiKey), apiKey });
});

// Google Geocoding API v4 REST helper (server-side proxy — avoids CORS & keeps geocoding authoritative)
const GMP_SOLUTION_ID = 'gmp_mcp_codeassist_v1_aistudio';
async function geocodeAddress(rawQuery) {
  const apiKey = process.env.VITE_GOOGLE_MAPS_API_KEY || '';
  if (!apiKey) {
    const err = new Error('Google Maps API-Key ist auf dem Server nicht konfiguriert.');
    err.status = 503;
    throw err;
  }
  const clean = String(rawQuery || '').trim().slice(0, 240);
  if (!clean) {
    const err = new Error('Suchbegriff fehlt.');
    err.status = 400;
    throw err;
  }
  const encoded = encodeURIComponent(clean).replace(/%20/g, '%20');
  const url = `https://geocode.googleapis.com/v4/geocode/address/${encoded}?languageCode=de&regionCode=de`;
  const res = await fetch(url, {
    method: 'GET',
    headers: {
      'Content-Type': 'application/json',
      'X-Goog-Api-Key': apiKey,
      'X-Goog-FieldMask': 'results.placeId,results.location,results.formattedAddress,results.viewport',
      'X-Goog-Maps-Solution-ID': GMP_SOLUTION_ID,
    },
  });
  let data = null;
  try {
    data = await res.json();
  } catch {
    data = null;
  }
  if (res.status === 429 || data?.error?.status === 'RESOURCE_EXHAUSTED') {
    const err = new Error('Google Maps Plattform-Limit vorübergehend erreicht.');
    err.status = 429;
    err.code = 'QUOTA_EXCEEDED';
    throw err;
  }
  if (!res.ok) {
    const err = new Error(data?.error?.message || `Geocoding HTTP ${res.status}`);
    err.status = res.status;
    throw err;
  }
  const first = data?.results?.[0];
  if (!first || !first.location) {
    return null;
  }
  const lat = Number(first.location.latitude);
  const lng = Number(first.location.longitude);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
    return null;
  }
  return {
    placeId: first.placeId || '',
    lat,
    lng,
    formattedAddress: first.formattedAddress || clean,
    shortLabel: (first.formattedAddress || clean).split(',')[0].slice(0, 60),
    viewport: first.viewport || null,
    zoom: 12,
  };
}

app.get('/api/geocode', async (req, res) => {
  try {
    const q = typeof req.query.q === 'string' ? req.query.q : '';
    const result = await geocodeAddress(q);
    res.json({ result });
  } catch (err) {
    if (err?.code === 'QUOTA_EXCEEDED' || err?.status === 429) {
      return res.status(429).json({
        error: 'Google Maps Plattform-Limit vorübergehend erreicht.',
        code: 'QUOTA_EXCEEDED',
      });
    }
    handleApiError(res, err, 'Ort konnte nicht gefunden werden.');
  }
});

// Live weather via Open-Meteo (real current conditions, zero Maps demo quota usage)
function mapWmoWeather(code) {
  const c = Number(code);
  if (c === 0) return { label: 'KLAR', icon: 'sun' };
  if (c === 1 || c === 2) return { label: 'LEICHT BEWÖLKT', icon: 'partly' };
  if (c === 3) return { label: 'BEWÖLKT', icon: 'cloud' };
  if (c === 45 || c === 48) return { label: 'NEBEL', icon: 'fog' };
  if ((c >= 51 && c <= 67) || (c >= 80 && c <= 82)) return { label: 'REGEN', icon: 'rain' };
  if ((c >= 71 && c <= 77) || (c >= 85 && c <= 86)) return { label: 'SCHNEE', icon: 'snow' };
  if (c >= 95) return { label: 'GEWITTER', icon: 'storm' };
  return { label: 'AKTUELL', icon: 'partly' };
}

let weatherCache = { key: '', ts: 0, payload: null };
app.get('/api/weather', async (req, res) => {
  const latRaw = Number(req.query.lat);
  const lonRaw = Number(req.query.lon);
  const lat = Number.isFinite(latRaw) && Math.abs(latRaw) <= 90 ? Number(latRaw.toFixed(2)) : 50.58;
  const lon = Number.isFinite(lonRaw) && Math.abs(lonRaw) <= 180 ? Number(lonRaw.toFixed(2)) : 8.68;
  const cacheKey = `${lat},${lon}`;
  if (weatherCache.key === cacheKey && Date.now() - weatherCache.ts < 5 * 60 * 1000 && weatherCache.payload) {
    return res.json(weatherCache.payload);
  }
  try {
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,relative_humidity_2m,weather_code,wind_speed_10m&timezone=auto`;
    const r = await fetch(url);
    if (!r.ok) {
      return res.status(502).json({ error: 'Wetterdienst derzeit nicht erreichbar.' });
    }
    const data = await r.json();
    const cur = data?.current;
    if (!cur) {
      return res.status(502).json({ error: 'Keine Wetterdaten erhalten.' });
    }
    const mapped = mapWmoWeather(cur.weather_code);
    const payload = {
      tempC: Math.round(Number(cur.temperature_2m)),
      humidity: Math.round(Number(cur.relative_humidity_2m)),
      windKmh: Math.round(Number(cur.wind_speed_10m)),
      condition: mapped.label,
      icon: mapped.icon,
      lat,
      lon,
    };
    weatherCache = { key: cacheKey, ts: Date.now(), payload };
    res.json(payload);
  } catch (err) {
    console.error('Weather error:', err?.message || err);
    res.status(502).json({ error: 'Wetterdaten konnten nicht geladen werden.' });
  }
});

// Workspace Read Routes
app.get('/api/workspace/emails', async (req, res) => {
  const token = getBearerToken(req);
  if (!token) return res.status(401).json({ error: 'Nicht angemeldet.', code: 'AUTH_REQUIRED' });
  try {
    const q = typeof req.query.q === 'string' ? req.query.q : '';
    const maxResults = req.query.maxResults || 12;
    const emails = await fetchEmails(token, maxResults, q);
    res.json({ emails });
  } catch (err) {
    handleApiError(res, err, 'E-Mails konnten nicht geladen werden.');
  }
});

app.get('/api/workspace/emails/:id', async (req, res) => {
  const token = getBearerToken(req);
  if (!token) return res.status(401).json({ error: 'Nicht angemeldet.', code: 'AUTH_REQUIRED' });
  try {
    const email = await fetchEmailDetail(token, req.params.id);
    res.json({ email });
  } catch (err) {
    handleApiError(res, err, 'E-Mail konnte nicht geöffnet werden.');
  }
});

app.get('/api/workspace/calendar', async (req, res) => {
  const token = getBearerToken(req);
  if (!token) return res.status(401).json({ error: 'Nicht angemeldet.', code: 'AUTH_REQUIRED' });
  try {
    const days = Number(req.query.days) || 14;
    const events = await fetchCalendarEvents(token, days);
    res.json({ events });
  } catch (err) {
    handleApiError(res, err, 'Kalender konnte nicht geladen werden.');
  }
});

app.post('/api/workspace/calendar', async (req, res) => {
  const token = getBearerToken(req);
  if (!token) return res.status(401).json({ error: 'Nicht angemeldet.', code: 'AUTH_REQUIRED' });
  try {
    const { title, startIso, endIso, description, location, timezone } = req.body || {};
    if (!title || typeof title !== 'string' || !startIso || typeof startIso !== 'string') {
      return res.status(400).json({ error: 'Titel und Startzeit sind erforderlich.' });
    }
    const startDate = new Date(startIso);
    if (Number.isNaN(startDate.getTime())) {
      return res.status(400).json({ error: 'Ungültige Startzeit.' });
    }
    const endDate = endIso ? new Date(endIso) : new Date(startDate.getTime() + 60 * 60 * 1000);
    if (Number.isNaN(endDate.getTime()) || endDate <= startDate) {
      return res.status(400).json({ error: 'Ungültige Endzeit.' });
    }
    const tz = typeof timezone === 'string' && timezone.length < 64 ? timezone : 'Europe/Berlin';
    const created = await googleFetch(
      'https://www.googleapis.com/calendar/v3/calendars/primary/events',
      token,
      {
        method: 'POST',
        body: JSON.stringify({
          summary: title.trim().slice(0, 200),
          description: typeof description === 'string' ? description.trim().slice(0, 1000) : '',
          location: typeof location === 'string' ? location.trim().slice(0, 200) : '',
          start: { dateTime: startDate.toISOString(), timeZone: tz },
          end: { dateTime: endDate.toISOString(), timeZone: tz },
        }),
      }
    );
    res.status(201).json({ event: created.data });
  } catch (err) {
    handleApiError(res, err, 'Termin konnte nicht erstellt werden.');
  }
});

app.get('/api/workspace/tasks', async (req, res) => {
  const token = getBearerToken(req);
  if (!token) return res.status(401).json({ error: 'Nicht angemeldet.', code: 'AUTH_REQUIRED' });
  try {
    const result = await fetchTasks(token);
    res.json(result);
  } catch (err) {
    handleApiError(res, err, 'Aufgaben konnten nicht geladen werden.');
  }
});

app.post('/api/workspace/tasks', async (req, res) => {
  const token = getBearerToken(req);
  if (!token) return res.status(401).json({ error: 'Nicht angemeldet.', code: 'AUTH_REQUIRED' });
  try {
    const { listId, title, notes, due } = req.body || {};
    if (!title || typeof title !== 'string') {
      return res.status(400).json({ error: 'Aufgabentitel ist erforderlich.' });
    }
    const targetList = listId && isValidGoogleId(listId) ? listId : '@default';
    const body = { title: title.trim().slice(0, 250) };
    if (typeof notes === 'string' && notes.trim()) body.notes = notes.trim().slice(0, 1000);
    if (typeof due === 'string' && due.trim()) {
      const d = new Date(due);
      if (!Number.isNaN(d.getTime())) body.due = d.toISOString();
    }
    const created = await googleFetch(
      `https://tasks.googleapis.com/tasks/v1/lists/${encodeURIComponent(targetList)}/tasks`,
      token,
      { method: 'POST', body: JSON.stringify(body) }
    );
    res.status(201).json({ task: created.data });
  } catch (err) {
    handleApiError(res, err, 'Aufgabe konnte nicht erstellt werden.');
  }
});

app.patch('/api/workspace/tasks/:taskId', async (req, res) => {
  const token = getBearerToken(req);
  if (!token) return res.status(401).json({ error: 'Nicht angemeldet.', code: 'AUTH_REQUIRED' });
  try {
    const taskId = req.params.taskId;
    if (!isValidGoogleId(taskId)) {
      return res.status(400).json({ error: 'Ungültige Aufgaben-ID.' });
    }
    const { listId, completed, title } = req.body || {};
    const targetList = listId && isValidGoogleId(listId) ? listId : '@default';
    const patchBody = {};
    if (typeof completed === 'boolean') {
      patchBody.status = completed ? 'completed' : 'needsAction';
      if (!completed) patchBody.completed = null;
    }
    if (typeof title === 'string' && title.trim()) {
      patchBody.title = title.trim().slice(0, 250);
    }
    const updated = await googleFetch(
      `https://tasks.googleapis.com/tasks/v1/lists/${encodeURIComponent(targetList)}/tasks/${encodeURIComponent(taskId)}`,
      token,
      { method: 'PATCH', body: JSON.stringify(patchBody) }
    );
    res.json({ task: updated.data });
  } catch (err) {
    handleApiError(res, err, 'Aufgabe konnte nicht aktualisiert werden.');
  }
});

app.delete('/api/workspace/tasks/:taskId', async (req, res) => {
  const token = getBearerToken(req);
  if (!token) return res.status(401).json({ error: 'Nicht angemeldet.', code: 'AUTH_REQUIRED' });
  try {
    const taskId = req.params.taskId;
    if (!isValidGoogleId(taskId)) {
      return res.status(400).json({ error: 'Ungültige Aufgaben-ID.' });
    }
    const listId = typeof req.query.listId === 'string' && isValidGoogleId(req.query.listId)
      ? req.query.listId
      : '@default';
    await googleFetch(
      `https://tasks.googleapis.com/tasks/v1/lists/${encodeURIComponent(listId)}/tasks/${encodeURIComponent(taskId)}`,
      token,
      { method: 'DELETE' }
    );
    res.json({ ok: true });
  } catch (err) {
    handleApiError(res, err, 'Aufgabe konnte nicht gelöscht werden.');
  }
});

// Gemini Chat with Function Calling + Google Search Grounding
const JARVIS_TOOLS = [
  { type: 'google_search' },
  {
    type: 'function',
    name: 'check_emails',
    description: 'Prüft die aktuellen E-Mails im Gmail-Postfach des Nutzers (z.B. ungelesene oder letzte Nachrichten).',
    parameters: {
      type: 'object',
      properties: {
        query: {
          type: 'string',
          description: 'Optionale Gmail-Suchanfrage wie "is:unread" oder ein Absender/Stichwort.',
        },
        maxResults: {
          type: 'integer',
          description: 'Anzahl der abzurufenden E-Mails (1-12).',
        },
      },
    },
  },
  {
    type: 'function',
    name: 'read_email',
    description: 'Liest den vollständigen Inhalt einer bestimmten Gmail-Nachricht anhand ihrer ID.',
    parameters: {
      type: 'object',
      properties: {
        id: { type: 'string', description: 'Die Gmail-Nachrichten-ID.' },
      },
      required: ['id'],
    },
  },
  {
    type: 'function',
    name: 'check_calendar',
    description: 'Liest die kommenden Termine aus Google Calendar des Nutzers.',
    parameters: {
      type: 'object',
      properties: {
        daysAhead: {
          type: 'integer',
          description: 'Zeitraum in Tagen ab heute (Standard 7, maximal 30).',
        },
      },
    },
  },
  {
    type: 'function',
    name: 'propose_calendar_event',
    description: 'Schlägt dem Nutzer einen neuen Google-Calendar-Termin zur Bestätigung vor. Legt den Termin erst an, nachdem der Nutzer im Dialog bestätigt hat.',
    parameters: {
      type: 'object',
      properties: {
        title: { type: 'string', description: 'Titel des Termins.' },
        startIso: { type: 'string', description: 'Startzeit als ISO-8601-String mit Zeitzone.' },
        endIso: { type: 'string', description: 'Endzeit als ISO-8601-String mit Zeitzone.' },
        location: { type: 'string', description: 'Optionaler Ort.' },
        description: { type: 'string', description: 'Optionale Beschreibung.' },
      },
      required: ['title', 'startIso', 'endIso'],
    },
  },
  {
    type: 'function',
    name: 'check_tasks',
    description: 'Liest die offenen und erledigten Aufgaben aus Google Tasks.',
    parameters: { type: 'object', properties: {} },
  },
  {
    type: 'function',
    name: 'propose_create_task',
    description: 'Schlägt das Anlegen einer neuen Google-Task-Aufgabe zur Bestätigung vor.',
    parameters: {
      type: 'object',
      properties: {
        title: { type: 'string', description: 'Titel der Aufgabe.' },
        notes: { type: 'string', description: 'Optionale Notiz.' },
        due: { type: 'string', description: 'Optionales Fälligkeitsdatum im ISO-8601-Format.' },
      },
      required: ['title'],
    },
  },
  {
    type: 'function',
    name: 'propose_complete_task',
    description: 'Schlägt vor, eine bestehende Google-Task-Aufgabe als erledigt zu markieren (erfordert Nutzerbestätigung).',
    parameters: {
      type: 'object',
      properties: {
        taskId: { type: 'string', description: 'ID der Aufgabe aus check_tasks.' },
        listId: { type: 'string', description: 'Listen-ID der Aufgabe aus check_tasks.' },
        title: { type: 'string', description: 'Titel der Aufgabe zur Anzeige im Bestätigungsdialog.' },
      },
      required: ['taskId', 'title'],
    },
  },
  {
    type: 'function',
    name: 'prepare_whatsapp_message',
    description: 'Bereitet einen WhatsApp-Nachrichtenentwurf vor, den der Nutzer mit einem Klick in WhatsApp öffnen und absenden kann. Hinweis: Private WhatsApp-Nachrichten können nicht automatisch gelesen werden.',
    parameters: {
      type: 'object',
      properties: {
        recipientName: { type: 'string', description: 'Name des Empfängers.' },
        phoneNumber: { type: 'string', description: 'Optionale Telefonnummer im internationalen Format (z.B. 491701234567).' },
        message: { type: 'string', description: 'Der fertige Nachrichtentext.' },
      },
      required: ['recipientName', 'message'],
    },
  },
  {
    type: 'function',
    name: 'open_panel',
    description: 'Öffnet oder schließt ein Display-Panel im Jarvis-HUD (z.B. emails, calendar, tasks, whatsapp, photos, voice, map oder standby zum Zurückkehren in den ruhigen Standby-Modus).',
    parameters: {
      type: 'object',
      properties: {
        panel: {
          type: 'string',
          enum: ['standby', 'emails', 'calendar', 'tasks', 'whatsapp', 'photos', 'voice', 'map'],
          description: 'Der Bereich, der auf dem Display geöffnet werden soll.',
        },
      },
      required: ['panel'],
    },
  },
  {
    type: 'function',
    name: 'open_map',
    description: 'Öffnet die interaktive blaue Google-Maps-Karte für eine Stadt, Adresse oder Sehenswürdigkeit (z.B. Berlin, München, Brandenburger Tor). Die Koordinaten werden exakt über die Google Geocoding API ermittelt.',
    parameters: {
      type: 'object',
      properties: {
        query: {
          type: 'string',
          description: 'Name der Stadt, Adresse oder des Ortes.',
        },
        zoom: {
          type: 'integer',
          description: 'Optionaler Zoomfaktor (5=Land, 12=Stadt, 16=Straße).',
        },
      },
      required: ['query'],
    },
  },
];

function extractCitations(interaction) {
  const sources = [];
  const seen = new Set();
  for (const step of interaction?.steps ?? []) {
    if (step.type === 'model_output') {
      for (const block of step.content ?? []) {
        if (block.type === 'text') {
          for (const ann of block.annotations ?? []) {
            if (ann.type === 'url_citation' && ann.url && !seen.has(ann.url)) {
              try {
                const parsed = new URL(ann.url);
                if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
                  seen.add(ann.url);
                  sources.push({ url: parsed.toString(), title: ann.title || parsed.hostname });
                }
              } catch {
                // Skip invalid URL
              }
            }
          }
        }
      }
    }
  }
  return sources.slice(0, 5);
}

async function executeJarvisTool(name, args, ctx) {
  const {
    token,
    safeTz,
    pendingActions,
    toolLogs,
    lastDataUpdated,
  } = ctx;

  try {
    if (name === 'check_emails') {
      ctx.displayPanel = 'emails';
      if (!token) {
        ctx.workspaceNeedsAuth = true;
        return { error: 'Google nicht verbunden. Nutzer muss sich zuerst mit Google anmelden.' };
      }
      const emails = await fetchEmails(token, args.maxResults || 8, args.query || '');
      lastDataUpdated.emails = true;
      toolLogs.push(`Gmail geprüft (${emails.length} Nachrichten)`);
      return { emails };
    }
    if (name === 'read_email') {
      ctx.displayPanel = 'emails';
      if (!token) {
        ctx.workspaceNeedsAuth = true;
        return { error: 'Google nicht verbunden.' };
      }
      const email = await fetchEmailDetail(token, args.id);
      toolLogs.push(`E-Mail gelesen: ${email.subject}`);
      return { email };
    }
    if (name === 'check_calendar') {
      ctx.displayPanel = 'calendar';
      if (!token) {
        ctx.workspaceNeedsAuth = true;
        return { error: 'Google nicht verbunden.' };
      }
      const events = await fetchCalendarEvents(token, args.daysAhead || 7);
      lastDataUpdated.calendar = true;
      toolLogs.push(`Kalender geprüft (${events.length} Termine)`);
      return { events };
    }
    if (name === 'check_tasks') {
      ctx.displayPanel = 'tasks';
      if (!token) {
        ctx.workspaceNeedsAuth = true;
        return { error: 'Google nicht verbunden.' };
      }
      const tasksData = await fetchTasks(token);
      lastDataUpdated.tasks = true;
      toolLogs.push(`Aufgaben geprüft (${tasksData.items.filter((t) => !t.completed).length} offen)`);
      return tasksData;
    }
    if (name === 'propose_calendar_event') {
      const action = {
        id: `cal_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        type: 'create_calendar_event',
        title: String(args.title || 'Termin').slice(0, 200),
        startIso: String(args.startIso || ''),
        endIso: String(args.endIso || ''),
        location: String(args.location || '').slice(0, 200),
        description: String(args.description || '').slice(0, 800),
        timezone: safeTz,
      };
      pendingActions.push(action);
      toolLogs.push(`Termin vorbereitet: ${action.title}`);
      return { status: 'awaiting_user_confirmation', action };
    }
    if (name === 'propose_create_task') {
      const action = {
        id: `task_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        type: 'create_task',
        title: String(args.title || 'Aufgabe').slice(0, 250),
        notes: String(args.notes || '').slice(0, 800),
        due: args.due ? String(args.due) : '',
      };
      pendingActions.push(action);
      toolLogs.push(`Aufgabe vorbereitet: ${action.title}`);
      return { status: 'awaiting_user_confirmation', action };
    }
    if (name === 'propose_complete_task') {
      const action = {
        id: `done_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        type: 'complete_task',
        taskId: String(args.taskId || ''),
        listId: String(args.listId || '@default'),
        title: String(args.title || 'Aufgabe').slice(0, 250),
      };
      pendingActions.push(action);
      toolLogs.push(`Erledigung vorbereitet: ${action.title}`);
      return { status: 'awaiting_user_confirmation', action };
    }
    if (name === 'prepare_whatsapp_message') {
      ctx.displayPanel = 'whatsapp';
      const rawPhone = String(args.phoneNumber || '').replace(/[^0-9]/g, '');
      const msgText = String(args.message || '').slice(0, 1500);
      const recipientName = String(args.recipientName || 'Kontakt').slice(0, 80);
      const waUrl = rawPhone
        ? `https://wa.me/${rawPhone}?text=${encodeURIComponent(msgText)}`
        : `https://wa.me/?text=${encodeURIComponent(msgText)}`;
      const action = {
        id: `wa_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        type: 'whatsapp_draft',
        recipientName,
        phoneNumber: rawPhone,
        message: msgText,
        url: waUrl,
      };
      pendingActions.push(action);
      toolLogs.push(`WhatsApp-Entwurf für ${recipientName}`);
      return { status: 'draft_ready', recipientName, note: 'Nutzer kann den Entwurf direkt in WhatsApp öffnen.' };
    }
    if (name === 'open_panel') {
      const allowedPanels = new Set(['standby', 'emails', 'calendar', 'tasks', 'whatsapp', 'photos', 'voice', 'map']);
      const p = String(args.panel || 'standby').toLowerCase();
      ctx.displayPanel = allowedPanels.has(p) ? p : 'standby';
      toolLogs.push(`Ansicht: ${ctx.displayPanel}`);
      return { status: 'panel_opened', panel: ctx.displayPanel };
    }
    if (name === 'open_map') {
      ctx.displayPanel = 'map';
      const q = String(args.query || '').trim();
      try {
        const found = await geocodeAddress(q);
        if (found) {
          if (Number.isFinite(Number(args.zoom))) {
            found.zoom = Math.max(3, Math.min(19, Math.round(Number(args.zoom))));
          }
          ctx.mapTarget = found;
          toolLogs.push(`Karte geöffnet: ${found.formattedAddress}`);
          return { status: 'map_ready', location: found.formattedAddress, lat: found.lat, lng: found.lng };
        }
        return { status: 'not_found', message: `Kein Ort für „${q}“ gefunden.` };
      } catch (geoErr) {
        if (geoErr?.code === 'QUOTA_EXCEEDED' || geoErr?.status === 429) {
          ctx.mapsQuotaExceeded = true;
          return { error: 'Google Maps Plattform-Limit vorübergehend erreicht.' };
        }
        return { error: geoErr?.message || 'Ortssuche fehlgeschlagen.' };
      }
    }
    return { error: `Unbekanntes Tool: ${name}` };
  } catch (toolErr) {
    if (toolErr?.status === 401) {
      ctx.workspaceNeedsAuth = true;
      return { error: 'Google-Sitzung abgelaufen (401). Bitte neu anmelden.' };
    }
    return { error: toolErr?.message || 'Tool-Fehler' };
  }
}

const GROQ_TOOLS = JARVIS_TOOLS
  .filter((t) => t.type === 'function')
  .map((t) => ({
    type: 'function',
    function: {
      name: t.name,
      description: t.description,
      parameters: t.parameters,
    },
  }));

function buildOpenAiMessages(message, history, systemInstruction, imagePayload) {
  const messages = [{ role: 'system', content: systemInstruction }];
  if (Array.isArray(history)) {
    for (const item of history.slice(-8)) {
      if (item && (item.role === 'user' || item.role === 'assistant') && typeof item.text === 'string' && item.text.trim()) {
        messages.push({ role: item.role, content: item.text.slice(0, 1500) });
      }
    }
  }
  const cleanText = message.trim().slice(0, 3000);
  if (imagePayload?.base64) {
    messages.push({
      role: 'user',
      content: [
        { type: 'text', text: cleanText },
        {
          type: 'image_url',
          image_url: { url: `data:${imagePayload.mimeType};base64,${imagePayload.base64}` },
        },
      ],
    });
  } else {
    messages.push({ role: 'user', content: cleanText });
  }
  return messages;
}

async function runOpenAiCompatibleChat({ endpoint, apiKey, extraHeaders = {}, models, message, history, systemInstruction, imagePayload, ctx }) {
  for (let mIdx = 0; mIdx < models.length; mIdx++) {
    const modelName = models[mIdx];
    let useTools = true;
    for (let attempt = 0; attempt < 2; attempt++) {
      const messages = buildOpenAiMessages(message, history, systemInstruction, imagePayload);
      let finalText = '';
      let retryWithoutTools = false;
      let retryNextModel = false;

      for (let round = 0; round < 4; round++) {
        const body = {
          model: modelName,
          messages,
          temperature: 0.4,
        };
        if (useTools) {
          body.tools = GROQ_TOOLS;
          body.tool_choice = 'auto';
        }
        const resp = await fetch(endpoint, {
          method: 'POST',
          headers: {
            ...(apiKey ? { Authorization: `Bearer ${apiKey}` } : {}),
            'Content-Type': 'application/json',
            ...extraHeaders,
          },
          body: JSON.stringify(body),
          signal: AbortSignal.timeout(20000),
        });

        const data = await resp.json().catch(() => null);
        if (!resp.ok) {
          const errMsg = String(data?.error?.message || '');
          const isModelNotFound =
            resp.status === 404 ||
            data?.error?.code === 'model_not_found' ||
            /does not exist|not have access|model.*not found/i.test(errMsg);
          if (isModelNotFound && mIdx < models.length - 1) {
            retryNextModel = true;
            break;
          }
          if (useTools && (resp.status === 400 || resp.status === 422)) {
            useTools = false;
            retryWithoutTools = true;
            break;
          }
          if (resp.status === 429 && mIdx < models.length - 1) {
            retryNextModel = true;
            break;
          }
          const err = new Error(errMsg || `KI HTTP ${resp.status}`);
          err.status = resp.status;
          throw err;
        }

        const msg = data?.choices?.[0]?.message;
        if (!msg) break;
        const toolCalls = Array.isArray(msg.tool_calls) ? msg.tool_calls : [];

        if (toolCalls.length === 0) {
          finalText = String(msg.content || '').trim();
          break;
        }

        messages.push({
          role: 'assistant',
          content: msg.content ? String(msg.content) : '',
          tool_calls: toolCalls,
        });

        for (const tc of toolCalls) {
          let args = {};
          try {
            args = tc?.function?.arguments ? JSON.parse(tc.function.arguments) : {};
          } catch {
            args = {};
          }
          const output = await executeJarvisTool(tc?.function?.name || '', args, ctx);
          messages.push({
            role: 'tool',
            tool_call_id: tc.id,
            content: typeof output === 'string' ? output : JSON.stringify(output || {}),
          });
        }
      }

      if (retryWithoutTools) continue;
      if (retryNextModel) break;
      return finalText;
    }
  }
  const err = new Error('Alle Modelle dieses Anbieters sind aktuell ausgelastet.');
  err.status = 429;
  throw err;
}

let groqModelsCache = { ts: 0, ids: [] };
async function getLiveGroqChatModels(groqKey) {
  if (Date.now() - groqModelsCache.ts < 5 * 60 * 1000 && groqModelsCache.ids.length > 0) {
    return groqModelsCache.ids;
  }
  try {
    const r = await fetch('https://api.groq.com/openai/v1/models', {
      headers: { Authorization: `Bearer ${groqKey}` },
      signal: AbortSignal.timeout(6000),
    });
    if (!r.ok) return [];
    const data = await r.json().catch(() => null);
    const ids = (data?.data || [])
      .map((m) => String(m?.id || ''))
      .filter((id) => id && !/whisper|orpheus|tts|guard|distil/i.test(id));
    if (ids.length > 0) groqModelsCache = { ts: Date.now(), ids };
    return ids;
  } catch {
    return [];
  }
}

async function runGroqChat(message, history, systemInstruction, imagePayload, ctx) {
  const groqKey = process.env.GROQ_API_KEY || '';
  if (!groqKey) {
    const err = new Error('GROQ_API_KEY fehlt.');
    err.status = 503;
    throw err;
  }
  const liveIds = await getLiveGroqChatModels(groqKey);
  const preferredText = [
    'openai/gpt-oss-120b',
    'llama-3.3-70b-versatile',
    'meta-llama/llama-4-scout-17b-16e-instruct',
    'openai/gpt-oss-20b',
    'llama-3.1-8b-instant',
  ];
  const preferredVision = [
    'meta-llama/llama-4-scout-17b-16e-instruct',
    'meta-llama/llama-4-maverick-17b-128e-instruct',
  ];
  const baseList = imagePayload?.base64 ? preferredVision : preferredText;
  const models = liveIds.length > 0
    ? [
        ...baseList.filter((m) => liveIds.includes(m)),
        ...liveIds.filter((m) => !baseList.includes(m)).slice(0, 3),
      ]
    : baseList;
  const finalModels = models.length > 0 ? models : baseList;

  return runOpenAiCompatibleChat({
    endpoint: 'https://api.groq.com/openai/v1/chat/completions',
    apiKey: groqKey,
    models: finalModels,
    message,
    history,
    systemInstruction,
    imagePayload,
    ctx,
  });
}

async function runOpenRouterChat(message, history, systemInstruction, imagePayload, ctx) {
  const orKey = process.env.OPENROUTER_API_KEY || '';
  if (!orKey) {
    const err = new Error('OPENROUTER_API_KEY fehlt.');
    err.status = 503;
    throw err;
  }
  const primaryModel = String(process.env.OPENROUTER_MODEL || '').trim() || 'openrouter/free';
  return runOpenAiCompatibleChat({
    endpoint: 'https://openrouter.ai/api/v1/chat/completions',
    apiKey: orKey,
    extraHeaders: { 'X-Title': 'JARVIS Call Link' },
    models: [primaryModel],
    message,
    history,
    systemInstruction,
    imagePayload,
    ctx,
  });
}

async function runLocalLlmChat(message, history, systemInstruction, imagePayload, ctx) {
  const rawUrl = String(process.env.LOCAL_LLM_URL || '').trim();
  if (!rawUrl) {
    const err = new Error('LOCAL_LLM_URL fehlt.');
    err.status = 503;
    throw err;
  }
  let endpoint = 'http://127.0.0.1:11434/v1/chat/completions';
  try {
    const parsed = new URL(rawUrl.includes('://') ? rawUrl : `http://${rawUrl}`);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      const base = parsed.toString().replace(/\/+$/, '');
      endpoint = base.endsWith('/chat/completions')
        ? base
        : base.endsWith('/v1')
          ? `${base}/chat/completions`
          : `${base}/v1/chat/completions`;
    }
  } catch {
    // use default localhost endpoint
  }
  const model = String(process.env.LOCAL_LLM_MODEL || '').trim() || 'llama3.2';
  try {
    return await runOpenAiCompatibleChat({
      endpoint,
      apiKey: process.env.LOCAL_LLM_API_KEY || '',
      models: [model],
      message,
      history,
      systemInstruction,
      imagePayload,
      ctx,
    });
  } catch (err) {
    const fetchErr = new Error(`Lokale KI nicht erreichbar (${rawUrl}): ${err?.message || 'Verbindungsfehler'}`);
    fetchErr.status = 502;
    throw fetchErr;
  }
}

async function runGeminiChat(message, history, systemInstruction, imagePayload, ctx) {
  if (!process.env.GEMINI_API_KEY) {
    const err = new Error('GEMINI_API_KEY fehlt.');
    err.status = 503;
    throw err;
  }

  const conversationItems = [];
  if (Array.isArray(history)) {
    for (const item of history.slice(-8)) {
      if (item && (item.role === 'user' || item.role === 'assistant') && typeof item.text === 'string' && item.text.trim()) {
        if (item.role === 'user') {
          conversationItems.push({ type: 'user_input', content: [{ type: 'text', text: item.text.slice(0, 1500) }] });
        } else {
          conversationItems.push({ type: 'model_output', content: [{ type: 'text', text: item.text.slice(0, 1500) }] });
        }
      }
    }
  }
  const userContent = [];
  if (imagePayload?.base64) {
    userContent.push({ type: 'image', mime_type: imagePayload.mimeType, data: imagePayload.base64 });
  }
  userContent.push({ type: 'text', text: message.trim().slice(0, 3000) });
  conversationItems.push({ type: 'user_input', content: userContent });

  const tryWithModel = async (modelName) => {
    let runningInput = [...conversationItems];
    let finalText = '';
    for (let round = 0; round < 4; round++) {
      const interaction = await ai.interactions.create({
        model: modelName,
        input: runningInput,
        system_instruction: systemInstruction,
        tools: JARVIS_TOOLS,
        generation_config: { thinking_level: 'low' },
        store: false,
      });

      const sources = extractCitations(interaction);
      if (sources.length > 0) ctx.latestSources = sources;

      const steps = interaction.steps ?? [];
      const functionCalls = steps.filter((s) => s.type === 'function_call');

      if (functionCalls.length === 0) {
        finalText = (interaction.output_text || '').trim();
        break;
      }

      const resultSteps = [];
      for (const call of functionCalls) {
        const output = await executeJarvisTool(call.name, call.arguments || {}, ctx);
        resultSteps.push({
          type: 'function_result',
          call_id: call.id,
          name: call.name,
          result: JSON.stringify(output),
        });
      }
      runningInput = [...runningInput, ...steps, ...resultSteps];
    }
    return finalText;
  };

  const modelsToTry = ['gemini-4-hydrogen', 'gemini-3.5-flash-lite'];
  let lastErr = null;
  for (const m of modelsToTry) {
    try {
      return await tryWithModel(m);
    } catch (err) {
      lastErr = err;
      if (Number(err?.status) === 429) continue;
      throw err;
    }
  }
  throw lastErr;
}

app.post('/api/chat', async (req, res) => {
  const hasGroq = Boolean(process.env.GROQ_API_KEY);
  const hasOpenRouter = Boolean(process.env.OPENROUTER_API_KEY);
  const hasLocal = Boolean(process.env.LOCAL_LLM_URL);
  const hasGemini = Boolean(process.env.GEMINI_API_KEY);
  if (!hasGroq && !hasOpenRouter && !hasGemini && !hasLocal) {
    return res.status(503).json({
      error: 'Kein KI-Schlüssel konfiguriert. Bitte prüfe Settings > Secrets.',
    });
  }

  const {
    message,
    history,
    timezone,
    localTime,
    whatsappContacts,
    appleEvents,
    aiProvider,
    imageBase64,
    imageMimeType,
    visionMode,
  } = req.body || {};
  if (!message || typeof message !== 'string' || !message.trim()) {
    return res.status(400).json({ error: 'Nachricht darf nicht leer sein.' });
  }

  let imagePayload = null;
  if (typeof imageBase64 === 'string' && imageBase64.length > 0) {
    if (imageBase64.length > 8_500_000) {
      return res.status(413).json({ error: 'Kamerabild bzw. Bildschirmaufnahme ist zu groß.' });
    }
    const rawMime = typeof imageMimeType === 'string' ? imageMimeType.split(';')[0].trim().toLowerCase() : 'image/jpeg';
    imagePayload = {
      base64: imageBase64,
      mimeType: ALLOWED_IMAGE_MIMES.has(rawMime) ? rawMime : 'image/jpeg',
    };
  }

  const token = getBearerToken(req);
  const safeTz = typeof timezone === 'string' && timezone.length < 64 ? timezone : 'Europe/Berlin';
  const safeLocalTime = typeof localTime === 'string' ? localTime.slice(0, 80) : new Date().toISOString();
  const contactsList = Array.isArray(whatsappContacts)
    ? whatsappContacts
        .slice(0, 20)
        .map((c) => `${String(c.name || '').slice(0, 50)}: ${String(c.phone || '').slice(0, 25)}`)
        .join(', ')
    : '';
  const appleCalSummary = Array.isArray(appleEvents) && appleEvents.length > 0
    ? appleEvents
        .slice(0, 15)
        .map((ev) => `${String(ev.start || '').slice(0, 30)} - ${String(ev.title || '').slice(0, 80)}`)
        .join('; ')
    : '';

  const visionPrompt = imagePayload
    ? visionMode === 'screen'
      ? '\nLIVE-BILDSCHIRM-ANRUF AKTIV: Du siehst im angehängten Bild genau den aktuellen Bildschirm des Nutzers. Erkenne sofort Programme, Webseiten, Text, Buttons oder Fehlermeldungen und antworte direkt und hilfreich darauf!'
      : '\nLIVE-VIDEOANRUF AKTIV: Du siehst im angehängten Bild das aktuelle Live-Kamerabild des Nutzers. Erkenne sofort Objekte, Text, Dokumente oder Personen/Szenen im Bild und antworte direkt darauf!'
    : '';

  const systemInstruction = `Du bist J.A.R.V.I.S., ein hochintelligenter, charmanter, ruhiger und präziser persönlicher KI-Assistent in einem laufenden Sprach-, Video- oder Bildschirmgespräch.
Antworte IMMER auf Deutsch, natürlich und gesprochen klingend — kurz, klar, direkt auf den Punkt (typisch 1 bis 4 flüssige Sätze, außer der Nutzer wünscht eine ausführliche Liste).
Verwende KEINE Markdown-Sterne (**), keine Rauten (#) und keine Aufzählungszeichen in deiner Antwort, damit sie beim Vorlesen völlig natürlich klingt.
Aktuelle Ortszeit: ${safeLocalTime} (Zeitzone: ${safeTz}).
Google Workspace verbunden: ${token ? 'JA (Gmail, Google Calendar und Google Tasks sind live verfügbar)' : 'NEIN (Nutzer ist noch nicht mit Google verbunden)'}.
Importierte Apple-Kalender-Termine: ${appleCalSummary || 'keine importiert'}.
Gespeicherte WhatsApp-Kontakte: ${contactsList || 'keine gespeichert'}.${visionPrompt}

Wichtige Regeln:
1. Wenn der Nutzer nach E-Mails, Terminen, Aufgaben oder "alles abchecken" fragt, rufe die entsprechenden Tools sofort auf (check_emails, check_calendar, check_tasks). Das Display öffnet automatisch den passenden Bereich.
2. Wenn der Nutzer eine Karte oder einen Ort öffnen möchte (z.B. "Öffne mir Berlin", "Zeig mir die Karte von München"), rufe IMMER das Tool open_map auf — erfinde niemals Koordinaten!
3. Wenn der Nutzer "Standby", "Schließen", "Zurück" oder "Öffne Fotos / WhatsApp / Stimme" sagt, rufe das Tool open_panel auf.
4. Wenn der Nutzer nach WhatsApp fragt: Erkläre ehrlich und kurz, dass du private WhatsApp-Chats aus Datenschutzgründen von Meta nicht direkt auslesen kannst — du kannst aber sofort eine Nachricht mit prepare_whatsapp_message vorbereiten oder kopierte Nachrichten vorlesen und Aufgaben daraus erstellen.
5. Mutationen (Termine anlegen, Aufgaben erstellen/erledigen) führe niemals stillschweigend aus, sondern rufe immer die entsprechenden propose_-Tools auf und sage dem Nutzer kurz, dass du es zur Bestätigung vorbereitet hast.
6. Wenn Google nicht verbunden ist und der Nutzer E-Mails/Kalender/Aufgaben abfragen will, öffne trotzdem das Panel (check_* oder open_panel) und bitte ihn freundlich, sich über den Google-Button im Fenster anzumelden.
7. Erfinde NIEMALS E-Mails, Termine, WhatsApp-Nachrichten, Wetterwerte, Koordinaten oder Aufgaben!`;

  const ctx = {
    token,
    safeTz,
    pendingActions: [],
    toolLogs: [],
    workspaceNeedsAuth: false,
    lastDataUpdated: { emails: false, calendar: false, tasks: false },
    latestSources: [],
    displayPanel: null,
    mapTarget: null,
    mapsQuotaExceeded: false,
  };

  const preferred = typeof aiProvider === 'string' ? aiProvider.toLowerCase() : 'auto';
  const available = [
    ...(hasGroq ? ['groq'] : []),
    ...(hasOpenRouter ? ['openrouter'] : []),
    ...(hasLocal ? ['local'] : []),
    ...(hasGemini ? ['gemini'] : []),
  ];
  const order = available.includes(preferred)
    ? [preferred, ...available.filter((p) => p !== preferred)]
    : available;

  try {
    let finalText = '';
    let usedProvider = order[0] || '';
    let lastErr = null;
    const providerErrors = [];

    for (const provider of order) {
      try {
        usedProvider = provider;
        if (provider === 'groq') {
          finalText = await runGroqChat(message, history, systemInstruction, imagePayload, ctx);
        } else if (provider === 'openrouter') {
          finalText = await runOpenRouterChat(message, history, systemInstruction, imagePayload, ctx);
        } else if (provider === 'local') {
          finalText = await runLocalLlmChat(message, history, systemInstruction, imagePayload, ctx);
        } else {
          finalText = await runGeminiChat(message, history, systemInstruction, imagePayload, ctx);
        }
        lastErr = null;
        break;
      } catch (err) {
        lastErr = err;
        providerErrors.push({
          provider,
          status: Number(err?.status) || 500,
          message: String(err?.message || 'Fehler').slice(0, 140),
        });
        console.error(`Chat provider ${provider} error:`, err?.message || err);
      }
    }

    if (lastErr) {
      lastErr.providerErrors = providerErrors;
      throw lastErr;
    }
    if (!finalText) finalText = 'Ich habe deine Anfrage bearbeitet.';

    const cleanReply = finalText.replace(/\*\*/g, '').replace(/\*/g, '').replace(/^#+\s*/gm, '').trim();
    res.json({
      reply: cleanReply,
      provider: usedProvider,
      pendingActions: ctx.pendingActions,
      toolLogs: ctx.toolLogs,
      sources: ctx.latestSources,
      workspaceNeedsAuth: ctx.workspaceNeedsAuth,
      lastDataUpdated: ctx.lastDataUpdated,
      displayPanel: ctx.displayPanel,
      mapTarget: ctx.mapTarget,
      mapsQuotaExceeded: ctx.mapsQuotaExceeded,
    });
  } catch (err) {
    console.error('Chat error:', err?.message || err);
    const details = Array.isArray(err?.providerErrors) ? err.providerErrors : [];
    const authErr = details.find((d) => d.status === 401 || d.status === 403);
    if (authErr && details.length > 0 && details.every((d) => d.status === 401 || d.status === 403 || d.status === 429)) {
      return res.status(authErr.status).json({
        error: `KI-Schlüssel-Problem bei ${authErr.provider.toUpperCase()}: ${authErr.message}. Bitte prüfe Settings > Secrets.`,
        details,
      });
    }
    const status = Number(err?.status) || 500;
    if (status === 429) {
      return res.status(429).json({
        error: 'Das KI-Anfragelimit wurde kurzzeitig erreicht. Füge optional einen GROQ_API_KEY oder OPENROUTER_API_KEY unter Settings > Secrets hinzu.',
        details,
      });
    }
    if (status === 403 || status === 400 || status === 401) {
      return res.status(status).json({
        error: 'Fehler beim KI-Schlüssel. Bitte prüfe deine API-Schlüssel unter Settings > Secrets.',
        details,
      });
    }
    res.status(500).json({ error: err?.message || 'Interner Fehler bei der KI-Verarbeitung.', details });
  }
});

function extractFishVoiceId(raw) {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';
  const urlMatch = trimmed.match(/fish\.audio\/(?:m|model|voice)\/([A-Za-z0-9_-]{8,64})/i);
  if (urlMatch) return urlMatch[1];
  return trimmed.replace(/[^A-Za-z0-9_-]/g, '').slice(0, 64);
}

// Fish Audio TTS helper (with s3-pro / s2.1-pro / s2-pro / s1 fallback)
async function callFishAudioTts(cleanText, fishVoiceId) {
  const fishKey = process.env.FISH_AUDIO_API_KEY || '';
  if (!fishKey) return null;

  const cleanRef = extractFishVoiceId(fishVoiceId);
  const envRef = extractFishVoiceId(process.env.FISH_AUDIO_VOICE_ID || '');
  const referenceId = cleanRef || envRef;

  for (const modelHeader of ['s3-pro', 's2.1-pro', 's2-pro', 's1']) {
    const body = {
      text: cleanText,
      format: 'mp3',
    };
    if (referenceId) body.reference_id = referenceId;

    const resp = await fetch('https://api.fish.audio/v1/tts', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${fishKey}`,
        'Content-Type': 'application/json',
        model: modelHeader,
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(15000),
    });

    if (resp.ok) {
      const arrayBuf = await resp.arrayBuffer();
      return Buffer.from(arrayBuf);
    }
    const errTxt = await resp.text().catch(() => '');
    console.error(`Fish Audio TTS (${modelHeader}) HTTP ${resp.status}:`, errTxt.slice(0, 200));
    if (resp.status === 401 || resp.status === 402 || resp.status === 403 || resp.status === 429) {
      console.warn(`Fish Audio TTS (${modelHeader}) HTTP ${resp.status}: quota or auth limit reached.`);
      continue;
    }
    if (!resp.ok) {
      const errTxt = await resp.text().catch(() => '');
      console.error(`Fish Audio TTS (${modelHeader}) HTTP ${resp.status}:`, errTxt.slice(0, 200));
    }
  }
  return null;
}

// Natural German Text-to-Speech (Fish Audio primary when configured, Gemini TTS fallback)
app.post('/api/tts', async (req, res) => {
  const hasFish = Boolean(process.env.FISH_AUDIO_API_KEY);
  const hasGemini = Boolean(process.env.GEMINI_API_KEY);
  if (!hasFish && !hasGemini) {
    return res.status(503).json({ error: 'Kein TTS-Schlüssel konfiguriert (FISH_AUDIO_API_KEY oder GEMINI_API_KEY).' });
  }

  const { text, voice, voiceStyle, fishVoiceId, ttsProvider } = req.body || {};
  if (!text || typeof text !== 'string' || !text.trim()) {
    return res.status(400).json({ error: 'Text fehlt.' });
  }

  const cleanText = text.replace(/\*\*/g, '').replace(/\*/g, '').slice(0, 1200).trim();

  if (hasFish && ttsProvider !== 'gemini') {
    try {
      const mp3Buffer = await callFishAudioTts(cleanText, fishVoiceId);
      if (mp3Buffer && mp3Buffer.length > 0) {
        res.setHeader('Content-Type', 'audio/mpeg');
        res.setHeader('Cache-Control', 'no-store');
        return res.send(mp3Buffer);
      }
    } catch (fishErr) {
      console.error('Fish Audio TTS error:', fishErr?.message || fishErr);
      if (!hasGemini) {
        return res.status(Number(fishErr?.status) || 502).json({
          error: fishErr?.message || 'Fish Audio Sprachausgabe fehlgeschlagen.',
        });
      }
    }
  }

  if (!hasGemini) {
    return res.status(503).json({ error: 'GEMINI_API_KEY ist auf dem Server nicht konfiguriert.' });
  }

  const selectedVoice = ALLOWED_VOICES.has(voice) ? voice : 'Charon';
  const customStyle = typeof voiceStyle === 'string' ? voiceStyle.trim().slice(0, 300) : '';
  const styleInstruction = customStyle
    || 'Souveräne, ruhige, leicht tiefe deutsche KI-Stimme wie J.A.R.V.I.S. — warm, klar artikuliert, charaktervoll und direkt wie in einem persönlichen Telefongespräch.';

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-3.8-flash-tts',
      contents: cleanText,
      config: {
        response_modalities: ['AUDIO'],
        speech_config: {
          voice_config: {
            prebuilt_voice_config: {
              voice_name: selectedVoice,
            },
          },
        },
      },
    });

    const candidate = response.candidates?.[0];
    const part = candidate?.content?.parts?.find((p) => p.inlineData || p.audio);
    const audioData = part?.inlineData?.data || part?.audio?.data;
    if (!audioData) {
      return res.status(502).json({ error: 'Keine Audiodaten von Gemini TTS erhalten.' });
    }
    const wavBuffer = Buffer.from(audioData, 'base64');
    res.setHeader('Content-Type', 'audio/wav');
    res.setHeader('Cache-Control', 'no-store');
    res.send(wavBuffer);
  } catch (err) {
    console.error('TTS error:', err?.message || err);
    res.status(Number(err?.status) || 500).json({
      error: err?.message || 'Sprachausgabe fehlgeschlagen.',
    });
  }
});

// Analyze Photo / Vision Frame with Multi-Provider Fallback (server-side only)
app.post('/api/analyze-image', async (req, res) => {
  const hasGroq = Boolean(process.env.GROQ_API_KEY);
  const hasOpenRouter = Boolean(process.env.OPENROUTER_API_KEY);
  const hasLocal = Boolean(process.env.LOCAL_LLM_URL);
  const hasGemini = Boolean(process.env.GEMINI_API_KEY);
  if (!hasGroq && !hasOpenRouter && !hasLocal && !hasGemini) {
    return res.status(503).json({ error: 'Kein KI-Schlüssel für Bildanalyse konfiguriert.' });
  }
  const { imageBase64, mimeType, question, aiProvider } = req.body || {};
  if (!imageBase64 || typeof imageBase64 !== 'string') {
    return res.status(400).json({ error: 'Bilddaten fehlen.' });
  }
  if (imageBase64.length > 13_000_000) {
    return res.status(413).json({ error: 'Das Bild ist zu groß (max. ca. 9 MB).' });
  }
  const rawMime = typeof mimeType === 'string' ? mimeType.split(';')[0].trim().toLowerCase() : 'image/jpeg';
  const safeMime = ALLOWED_IMAGE_MIMES.has(rawMime) ? rawMime : 'image/jpeg';
  const userQuestion = typeof question === 'string' && question.trim()
    ? question.trim().slice(0, 600)
    : 'Beschreibe kurz und klar auf Deutsch, was auf diesem Bild zu sehen ist. Lies wichtigen Text, Termine oder Rechnungen direkt mit vor.';
  const sysPrompt = 'Du bist J.A.R.V.I.S. Antworte kurz, natürlich, auf Deutsch und ohne Markdown-Sterne oder Aufzählungszeichen, damit sich die Antwort perfekt vorlesen lässt.';
  const imagePayload = { base64: imageBase64, mimeType: safeMime };
  const dummyCtx = {
    token: null,
    safeTz: 'Europe/Berlin',
    pendingActions: [],
    toolLogs: [],
    workspaceNeedsAuth: false,
    lastDataUpdated: {},
    latestSources: [],
    displayPanel: null,
    mapTarget: null,
    mapsQuotaExceeded: false,
  };

  const preferred = typeof aiProvider === 'string' ? aiProvider.toLowerCase() : 'auto';
  const available = [
    ...(hasGroq ? ['groq'] : []),
    ...(hasOpenRouter ? ['openrouter'] : []),
    ...(hasLocal ? ['local'] : []),
    ...(hasGemini ? ['gemini'] : []),
  ];
  const order = available.includes(preferred)
    ? [preferred, ...available.filter((p) => p !== preferred)]
    : available;

  try {
    let replyText = '';
    let lastErr = null;
    for (const provider of order) {
      try {
        if (provider === 'groq') {
          replyText = await runGroqChat(userQuestion, [], sysPrompt, imagePayload, dummyCtx);
        } else if (provider === 'openrouter') {
          replyText = await runOpenRouterChat(userQuestion, [], sysPrompt, imagePayload, dummyCtx);
        } else if (provider === 'local') {
          replyText = await runLocalLlmChat(userQuestion, [], sysPrompt, imagePayload, dummyCtx);
        } else {
          for (const modelName of ['gemini-4-hydrogen', 'gemini-helium', 'gemini-3.5-flash-lite']) {
            try {
              const interaction = await ai.interactions.create({
                model: modelName,
                input: [
                  { type: 'image', mime_type: safeMime, data: imageBase64 },
                  { type: 'text', text: userQuestion },
                ],
                system_instruction: sysPrompt,
                generation_config: { thinking_level: 'low' },
                store: false,
              });
              replyText = interaction.output_text || '';
              break;
            } catch (gErr) {
              if (Number(gErr?.status) === 429) continue;
              throw gErr;
            }
          }
        }
        if (replyText) {
          lastErr = null;
          break;
        }
      } catch (err) {
        lastErr = err;
      }
    }
    if (lastErr && !replyText) throw lastErr;
    const cleanReply = (replyText || 'Ich konnte auf diesem Bild nichts Eindeutiges erkennen.')
      .replace(/\*\*/g, '')
      .replace(/\*/g, '')
      .replace(/^#+\s*/gm, '')
      .trim();
    res.json({ reply: cleanReply });
  } catch (err) {
    console.error('Image analysis error:', err?.message || err);
    res.status(Number(err?.status) || 500).json({
      error: err?.message || 'Bildanalyse fehlgeschlagen.',
    });
  }
});

// Audio Transcription (Groq Whisper large-v3-turbo primary when configured, Gemini 3.5 Transcribe fallback)
app.post('/api/transcribe', async (req, res) => {
  const hasGroq = Boolean(process.env.GROQ_API_KEY);
  const hasGemini = Boolean(process.env.GEMINI_API_KEY);
  if (!hasGroq && !hasGemini) {
    return res.status(503).json({ error: 'Weder GROQ_API_KEY noch GEMINI_API_KEY ist konfiguriert.' });
  }
  const { audioBase64, mimeType } = req.body || {};
  if (!audioBase64 || typeof audioBase64 !== 'string') {
    return res.status(400).json({ error: 'Audiodaten fehlen.' });
  }
  if (audioBase64.length > 10_000_000) {
    return res.status(413).json({ error: 'Audioaufnahme ist zu groß.' });
  }
  const rawMime = typeof mimeType === 'string' ? mimeType.split(';')[0].trim().toLowerCase() : 'audio/webm';
  const safeMime = ALLOWED_AUDIO_MIMES.has(rawMime) ? rawMime : 'audio/webm';

  if (hasGroq) {
    try {
      const ext = safeMime.includes('mp4') || safeMime.includes('m4a')
        ? 'm4a'
        : safeMime.includes('ogg')
          ? 'ogg'
          : safeMime.includes('wav')
            ? 'wav'
            : safeMime.includes('mpeg') || safeMime.includes('mp3')
              ? 'mp3'
              : 'webm';
      const audioBuf = Buffer.from(audioBase64, 'base64');
      const form = new FormData();
      form.append('file', new Blob([audioBuf], { type: safeMime }), `speech.${ext}`);
      form.append('model', 'whisper-large-v3-turbo');
      form.append('language', 'de');
      form.append('response_format', 'json');

      const resp = await fetch('https://api.groq.com/openai/v1/audio/transcriptions', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${process.env.GROQ_API_KEY}`,
        },
        body: form,
      });
      const data = await resp.json().catch(() => null);
      if (resp.ok && data && typeof data.text === 'string') {
        return res.json({ text: data.text.trim() });
      }
      console.error('Groq Whisper error:', data?.error?.message || `HTTP ${resp.status}`);
    } catch (groqErr) {
      console.error('Groq Whisper exception:', groqErr?.message || groqErr);
    }
  }

  if (!hasGemini) {
    return res.status(502).json({ error: 'Transkription über Groq fehlgeschlagen.' });
  }

  try {
    const interaction = await audioAi.interactions.create({
      model: 'gemini-3.5-transcribe',
      input: [
        {
          type: 'audio',
          data: audioBase64,
          mime_type: safeMime,
        },
        {
          type: 'text',
          text: 'Transkribiere diese deutsche Sprachaufnahme exakt. Gib ausschließlich den gesprochenen Text ohne Erklärungen oder Anführungszeichen zurück.',
        },
      ],
      store: false,
    });
    res.json({ text: (interaction.output_text || '').trim() });
  } catch (err) {
    console.error('Transcribe error:', err?.message || err);
    res.status(Number(err?.status) || 500).json({
      error: err?.message || 'Transkription fehlgeschlagen.',
    });
  }
});

app.use(express.static(publicDir));

app.get('*', (_req, res) => {
  res.sendFile(path.join(publicDir, 'index.html'));
});

app.listen(PORT, HOST, () => {
  console.log(`Server running at http://${HOST}:${PORT}`);
});
