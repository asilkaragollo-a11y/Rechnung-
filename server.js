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

app.post('/api/chat', async (req, res) => {
  if (!process.env.GEMINI_API_KEY) {
    return res.status(503).json({
      error: 'GEMINI_API_KEY ist auf dem Server nicht konfiguriert. Bitte prüfe Settings > Secrets.',
    });
  }

  const { message, history, timezone, localTime, whatsappContacts, appleEvents } = req.body || {};
  if (!message || typeof message !== 'string' || !message.trim()) {
    return res.status(400).json({ error: 'Nachricht darf nicht leer sein.' });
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

  const systemInstruction = `Du bist J.A.R.V.I.S., ein hochintelligenter, charmanter, ruhiger und präziser persönlicher KI-Assistent in einem laufenden Sprachgespräch.
Antworte IMMER auf Deutsch, natürlich und gesprochen klingend — kurz, klar, direkt auf den Punkt (typisch 1 bis 4 flüssige Sätze, außer der Nutzer wünscht eine ausführliche Liste).
Verwende KEINE Markdown-Sterne (**), keine Rauten (#) und keine Aufzählungszeichen in deiner Antwort, damit sie beim Vorlesen völlig natürlich klingt.
Aktuelle Ortszeit: ${safeLocalTime} (Zeitzone: ${safeTz}).
Google Workspace verbunden: ${token ? 'JA (Gmail, Google Calendar und Google Tasks sind live verfügbar)' : 'NEIN (Nutzer ist noch nicht mit Google verbunden)'}.
Importierte Apple-Kalender-Termine: ${appleCalSummary || 'keine importiert'}.
Gespeicherte WhatsApp-Kontakte: ${contactsList || 'keine gespeichert'}.

Wichtige Regeln:
1. Wenn der Nutzer nach E-Mails, Terminen, Aufgaben oder "alles abchecken" fragt, rufe die entsprechenden Tools sofort auf (check_emails, check_calendar, check_tasks). Das Display öffnet automatisch den passenden Bereich.
2. Wenn der Nutzer eine Karte oder einen Ort öffnen möchte (z.B. "Öffne mir Berlin", "Zeig mir die Karte von München"), rufe IMMER das Tool open_map auf — erfinde niemals Koordinaten!
3. Wenn der Nutzer "Standby", "Schließen", "Zurück" oder "Öffne Fotos / WhatsApp / Stimme" sagt, rufe das Tool open_panel auf.
4. Wenn der Nutzer nach WhatsApp fragt: Erkläre ehrlich und kurz, dass du private WhatsApp-Chats aus Datenschutzgründen von Meta nicht direkt auslesen kannst — du kannst aber sofort eine Nachricht mit prepare_whatsapp_message vorbereiten oder kopierte Nachrichten vorlesen und Aufgaben daraus erstellen.
5. Mutationen (Termine anlegen, Aufgaben erstellen/erledigen) führe niemals stillschweigend aus, sondern rufe immer die entsprechenden propose_-Tools auf und sage dem Nutzer kurz, dass du es zur Bestätigung vorbereitet hast.
6. Wenn Google nicht verbunden ist und der Nutzer E-Mails/Kalender/Aufgaben abfragen will, öffne trotzdem das Panel (check_* oder open_panel) und bitte ihn freundlich, sich über den Google-Button im Fenster anzumelden.
7. Erfinde NIEMALS E-Mails, Termine, WhatsApp-Nachrichten, Wetterwerte, Koordinaten oder Aufgaben!`;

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
  conversationItems.push({ type: 'user_input', content: [{ type: 'text', text: message.trim().slice(0, 3000) }] });

  const pendingActions = [];
  const toolLogs = [];
  let workspaceNeedsAuth = false;
  let lastDataUpdated = { emails: false, calendar: false, tasks: false };
  let latestSources = [];
  let displayPanel = null;
  let mapTarget = null;
  let mapsQuotaExceeded = false;

  try {
    let runningInput = [...conversationItems];
    let finalText = '';
    const maxRounds = 4;

    for (let round = 0; round < maxRounds; round++) {
      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input: runningInput,
        system_instruction: systemInstruction,
        tools: JARVIS_TOOLS,
        generation_config: { thinking_level: 'low' },
        store: false,
      });

      const sources = extractCitations(interaction);
      if (sources.length > 0) latestSources = sources;

      const steps = interaction.steps ?? [];
      const functionCalls = steps.filter((s) => s.type === 'function_call');

      if (functionCalls.length === 0) {
        finalText = (interaction.output_text || '').trim();
        break;
      }

      const resultSteps = [];
      for (const call of functionCalls) {
        const args = call.arguments || {};
        let output = {};

        try {
          if (call.name === 'check_emails') {
            displayPanel = 'emails';
            if (!token) {
              workspaceNeedsAuth = true;
              output = { error: 'Google nicht verbunden. Nutzer muss sich zuerst mit Google anmelden.' };
            } else {
              const emails = await fetchEmails(token, args.maxResults || 8, args.query || '');
              lastDataUpdated.emails = true;
              toolLogs.push(`Gmail geprüft (${emails.length} Nachrichten)`);
              output = { emails };
            }
          } else if (call.name === 'read_email') {
            displayPanel = 'emails';
            if (!token) {
              workspaceNeedsAuth = true;
              output = { error: 'Google nicht verbunden.' };
            } else {
              const email = await fetchEmailDetail(token, args.id);
              toolLogs.push(`E-Mail gelesen: ${email.subject}`);
              output = { email };
            }
          } else if (call.name === 'check_calendar') {
            displayPanel = 'calendar';
            if (!token) {
              workspaceNeedsAuth = true;
              output = { error: 'Google nicht verbunden.' };
            } else {
              const events = await fetchCalendarEvents(token, args.daysAhead || 7);
              lastDataUpdated.calendar = true;
              toolLogs.push(`Kalender geprüft (${events.length} Termine)`);
              output = { events };
            }
          } else if (call.name === 'check_tasks') {
            displayPanel = 'tasks';
            if (!token) {
              workspaceNeedsAuth = true;
              output = { error: 'Google nicht verbunden.' };
            } else {
              const tasksData = await fetchTasks(token);
              lastDataUpdated.tasks = true;
              toolLogs.push(`Aufgaben geprüft (${tasksData.items.filter((t) => !t.completed).length} offen)`);
              output = tasksData;
            }
          } else if (call.name === 'propose_calendar_event') {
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
            output = { status: 'awaiting_user_confirmation', action };
          } else if (call.name === 'propose_create_task') {
            const action = {
              id: `task_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
              type: 'create_task',
              title: String(args.title || 'Aufgabe').slice(0, 250),
              notes: String(args.notes || '').slice(0, 800),
              due: args.due ? String(args.due) : '',
            };
            pendingActions.push(action);
            toolLogs.push(`Aufgabe vorbereitet: ${action.title}`);
            output = { status: 'awaiting_user_confirmation', action };
          } else if (call.name === 'propose_complete_task') {
            const action = {
              id: `done_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
              type: 'complete_task',
              taskId: String(args.taskId || ''),
              listId: String(args.listId || '@default'),
              title: String(args.title || 'Aufgabe').slice(0, 250),
            };
            pendingActions.push(action);
            toolLogs.push(`Erledigung vorbereitet: ${action.title}`);
            output = { status: 'awaiting_user_confirmation', action };
          } else if (call.name === 'prepare_whatsapp_message') {
            displayPanel = 'whatsapp';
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
            output = { status: 'draft_ready', recipientName, note: 'Nutzer kann den Entwurf direkt in WhatsApp öffnen.' };
          } else if (call.name === 'open_panel') {
            const allowedPanels = new Set(['standby', 'emails', 'calendar', 'tasks', 'whatsapp', 'photos', 'voice', 'map']);
            const p = String(args.panel || 'standby').toLowerCase();
            displayPanel = allowedPanels.has(p) ? p : 'standby';
            toolLogs.push(`Ansicht: ${displayPanel}`);
            output = { status: 'panel_opened', panel: displayPanel };
          } else if (call.name === 'open_map') {
            displayPanel = 'map';
            const q = String(args.query || '').trim();
            try {
              const found = await geocodeAddress(q);
              if (found) {
                if (Number.isFinite(Number(args.zoom))) {
                  found.zoom = Math.max(3, Math.min(19, Math.round(Number(args.zoom))));
                }
                mapTarget = found;
                toolLogs.push(`Karte geöffnet: ${found.formattedAddress}`);
                output = { status: 'map_ready', location: found.formattedAddress, lat: found.lat, lng: found.lng };
              } else {
                output = { status: 'not_found', message: `Kein Ort für „${q}“ gefunden.` };
              }
            } catch (geoErr) {
              if (geoErr?.code === 'QUOTA_EXCEEDED' || geoErr?.status === 429) {
                mapsQuotaExceeded = true;
                output = { error: 'Google Maps Plattform-Limit vorübergehend erreicht.' };
              } else {
                output = { error: geoErr?.message || 'Ortssuche fehlgeschlagen.' };
              }
            }
          } else {
            output = { error: `Unbekanntes Tool: ${call.name}` };
          }
        } catch (toolErr) {
          if (toolErr?.status === 401) {
            workspaceNeedsAuth = true;
            output = { error: 'Google-Sitzung abgelaufen (401). Bitte neu anmelden.' };
          } else {
            output = { error: toolErr?.message || 'Tool-Fehler' };
          }
        }

        resultSteps.push({
          type: 'function_result',
          call_id: call.id,
          name: call.name,
          result: JSON.stringify(output),
        });
      }

      runningInput = [...runningInput, ...steps, ...resultSteps];
    }

    if (!finalText) {
      finalText = 'Ich habe deine Anfrage bearbeitet.';
    }

    // Clean any accidental markdown artifacts for crisp speech output
    const cleanReply = finalText.replace(/\*\*/g, '').replace(/\*/g, '').replace(/^#+\s*/gm, '').trim();

    res.json({
      reply: cleanReply,
      pendingActions,
      toolLogs,
      sources: latestSources,
      workspaceNeedsAuth,
      lastDataUpdated,
      displayPanel,
      mapTarget,
      mapsQuotaExceeded,
    });
  } catch (err) {
    console.error('Chat error:', err?.message || err);
    const status = Number(err?.status) || 500;
    if (status === 429) {
      return res.status(429).json({
        error: 'Das KI-Anfragelimit wurde kurzzeitig erreicht. Bitte versuche es gleich erneut.',
      });
    }
    if (status === 403 || status === 400) {
      return res.status(status).json({
        error: 'Fehler bei der Gemini-API. Bitte prüfe den hinterlegten Schlüssel unter Settings > Secrets.',
      });
    }
    res.status(500).json({ error: err?.message || 'Interner Fehler bei der KI-Verarbeitung.' });
  }
});

// Gemini Natural German Text-to-Speech (WAV output)
app.post('/api/tts', async (req, res) => {
  if (!process.env.GEMINI_API_KEY) {
    return res.status(503).json({ error: 'GEMINI_API_KEY ist auf dem Server nicht konfiguriert.' });
  }
  const { text, voice, voiceStyle } = req.body || {};
  if (!text || typeof text !== 'string' || !text.trim()) {
    return res.status(400).json({ error: 'Text fehlt.' });
  }

  const selectedVoice = ALLOWED_VOICES.has(voice) ? voice : 'Charon';
  const customStyle = typeof voiceStyle === 'string' ? voiceStyle.trim().slice(0, 300) : '';
  const styleInstruction = customStyle
    || 'Ruhiger, natürlicher, professioneller deutscher Sprachassistent im Stil eines souveränen Butlers. Klare Aussprache, angenehmes Tempo.';
  const ttsModel = customStyle ? 'gemini-3.8-flash-tts' : 'gemini-3.8-flash-lite-tts';
  const cleanText = text.replace(/\*\*/g, '').replace(/\*/g, '').slice(0, 1200).trim();

  try {
    const interaction = await audioAi.interactions.create({
      model: ttsModel,
      input: [
        {
          type: 'text',
          text: cleanText,
          annotations: [
            {
              type: 'speech_metadata',
              style: styleInstruction,
            },
          ],
        },
      ],
      response_format: { type: 'audio' },
      generation_config: {
        speech_config: [
          {
            language: 'de-DE',
            voice: selectedVoice,
          },
        ],
      },
      store: false,
    });

    const audio = interaction.output_audio;
    if (!audio?.data) {
      return res.status(502).json({ error: 'Keine Audiodaten von Gemini TTS erhalten.' });
    }
    const wavBuffer = Buffer.from(audio.data, 'base64');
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

// Analyze iPhone Photo with Gemini Vision (server-side only)
const ALLOWED_IMAGE_MIMES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/heic', 'image/heif']);
app.post('/api/analyze-image', async (req, res) => {
  if (!process.env.GEMINI_API_KEY) {
    return res.status(503).json({ error: 'GEMINI_API_KEY ist auf dem Server nicht konfiguriert.' });
  }
  const { imageBase64, mimeType, question } = req.body || {};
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

  try {
    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      input: [
        { type: 'image', mime_type: safeMime, data: imageBase64 },
        { type: 'text', text: userQuestion },
      ],
      system_instruction: 'Du bist J.A.R.V.I.S. Antworte kurz, natürlich, auf Deutsch und ohne Markdown-Sterne oder Aufzählungszeichen, damit sich die Antwort perfekt vorlesen lässt.',
      store: false,
    });
    const cleanReply = (interaction.output_text || 'Ich konnte auf diesem Bild nichts Eindeutiges erkennen.')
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

// Gemini Audio Transcription (for iPad Safari & non-SpeechRecognition browsers)
app.post('/api/transcribe', async (req, res) => {
  if (!process.env.GEMINI_API_KEY) {
    return res.status(503).json({ error: 'GEMINI_API_KEY ist auf dem Server nicht konfiguriert.' });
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
