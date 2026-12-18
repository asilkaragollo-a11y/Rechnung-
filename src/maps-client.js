import { setOptions, importLibrary } from '@googlemaps/js-api-loader';

const ATTRIBUTION_ID = 'gmp_mcp_codeassist_v1_aistudio';

let configuredPromise = null;
let cachedApiKey = null;
let mapInstance = null;
let mapMarker = null;
let lastContainer = null;

export async function fetchMapsConfig() {
  const res = await fetch('/api/maps-config');
  if (!res.ok) return { configured: false, apiKey: '' };
  return res.json();
}

export function triggerQuotaWarning() {
  window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
}

export async function geocodePlace(query) {
  const clean = String(query || '').trim();
  if (!clean) throw new Error('Bitte gib einen Ort oder eine Stadt ein.');
  const res = await fetch(`/api/geocode?q=${encodeURIComponent(clean)}`);
  let data = null;
  try {
    data = await res.json();
  } catch {
    data = null;
  }
  if (
    res.status === 429 ||
    data?.code === 'QUOTA_EXCEEDED' ||
    data?.error?.status === 'RESOURCE_EXHAUSTED' ||
    data?.status === 'OVER_QUERY_LIMIT'
  ) {
    triggerQuotaWarning();
    const err = new Error('Google Maps Plattform-Limit vorübergehend erreicht.');
    err.code = 'QUOTA_EXCEEDED';
    throw err;
  }
  if (!res.ok) {
    throw new Error(data?.error || `Ortssuche fehlgeschlagen (HTTP ${res.status}).`);
  }
  if (!data?.result) {
    return null;
  }
  return data.result;
}

async function ensureMapsLoaded() {
  if (!configuredPromise) {
    configuredPromise = (async () => {
      const cfg = await fetchMapsConfig();
      if (!cfg?.configured || !cfg.apiKey) {
        configuredPromise = null;
        throw new Error('Google Maps API-Key ist noch nicht konfiguriert.');
      }
      cachedApiKey = cfg.apiKey;
      setOptions({
        key: cachedApiKey,
        v: 'weekly',
        language: 'de',
        region: 'DE',
      });
      const [{ Map }, { AdvancedMarkerElement }] = await Promise.all([
        importLibrary('maps'),
        importLibrary('marker'),
      ]);
      return { Map, AdvancedMarkerElement };
    })().catch((err) => {
      configuredPromise = null;
      throw err;
    });
  }
  return configuredPromise;
}

function createHoloMarkerElement(labelText) {
  const wrap = document.createElement('div');
  wrap.className = 'jarvis-map-pin';

  const pulse = document.createElement('span');
  pulse.className = 'jarvis-map-pin-pulse';
  wrap.appendChild(pulse);

  const core = document.createElement('span');
  core.className = 'jarvis-map-pin-core';
  wrap.appendChild(core);

  if (labelText) {
    const tag = document.createElement('div');
    tag.className = 'jarvis-map-pin-label';
    tag.textContent = labelText;
    wrap.appendChild(tag);
  }
  return wrap;
}

export async function mountOrUpdateHoloMap(container, target) {
  if (!container) return null;
  const { Map, AdvancedMarkerElement } = await ensureMapsLoaded();

  const lat = Number(target?.lat);
  const lng = Number(target?.lng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
    throw new Error('Ungültige Koordinaten für die Karte.');
  }
  const position = { lat, lng };
  const zoom = Number.isFinite(Number(target?.zoom)) ? Number(target.zoom) : 12;

  if (!mapInstance || lastContainer !== container) {
    lastContainer = container;
    container.replaceChildren();
    mapInstance = new Map(container, {
      center: position,
      zoom,
      mapId: 'DEMO_MAP_ID',
      gestureHandling: 'greedy',
      disableDefaultUI: true,
      zoomControl: true,
      mapTypeControl: false,
      streetViewControl: false,
      fullscreenControl: false,
      clickableIcons: false,
      colorScheme: 'DARK',
      internalUsageAttributionIds: [ATTRIBUTION_ID],
    });
  } else {
    mapInstance.panTo(position);
    mapInstance.setZoom(zoom);
  }

  if (target?.viewport?.low && target?.viewport?.high) {
    const { low, high } = target.viewport;
    if (
      Number.isFinite(low.latitude) &&
      Number.isFinite(low.longitude) &&
      Number.isFinite(high.latitude) &&
      Number.isFinite(high.longitude)
    ) {
      mapInstance.fitBounds(
        {
          south: low.latitude,
          west: low.longitude,
          north: high.latitude,
          east: high.longitude,
        },
        36
      );
    }
  }

  if (mapMarker) {
    mapMarker.map = null;
    mapMarker = null;
  }

  const label = target?.shortLabel || target?.formattedAddress || '';
  const pinEl = createHoloMarkerElement(label.split(',')[0].slice(0, 42));
  mapMarker = new AdvancedMarkerElement({
    map: mapInstance,
    position,
    title: target?.formattedAddress || 'Zielort',
  });
  mapMarker.append(pinEl);

  return mapInstance;
}

export function resetMapRef() {
  mapInstance = null;
  mapMarker = null;
  lastContainer = null;
}
