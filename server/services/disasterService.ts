import { XMLParser } from 'fast-xml-parser';
import { store } from '../store.js';
import type { DisasterAlert, SeverityLevel } from '../../src/types/watch24.js';

const xmlParser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: '@_',
  removeNSPrefix: true,
});

let cachedDisasters: DisasterAlert[] = [];
let lastDisasterFetch = 0;

function mapUsgsSeverity(mag: number): { severity: SeverityLevel; alertColor: 'Red' | 'Orange' | 'Green' } {
  if (mag >= 6.0) return { severity: 'Major', alertColor: 'Red' };
  if (mag >= 4.5) return { severity: 'Moderate', alertColor: 'Orange' };
  return { severity: 'Minor', alertColor: 'Green' };
}

function mapGdacsType(title: string, eventType?: string): DisasterAlert['type'] {
  const text = `${eventType || ''} ${title}`.toLowerCase();
  if (text.includes('eq') || text.includes('earthquake')) return 'Earthquake';
  if (text.includes('fl') || text.includes('flood')) return 'Flood';
  if (text.includes('tc') || text.includes('cyclone') || text.includes('hurricane') || text.includes('typhoon')) return 'Cyclone';
  if (text.includes('vo') || text.includes('volcano')) return 'Volcano';
  if (text.includes('dr') || text.includes('drought')) return 'Drought';
  if (text.includes('ts') || text.includes('tsunami')) return 'Tsunami';
  if (text.includes('wf') || text.includes('fire')) return 'Wildfire';
  if (text.includes('ls') || text.includes('landslide')) return 'Landslide';
  return 'Flood';
}

function mapGdacsSeverity(levelRaw: string): { severity: SeverityLevel; alertColor: 'Red' | 'Orange' | 'Green' } {
  const l = levelRaw.toLowerCase();
  if (l.includes('red')) return { severity: 'Major', alertColor: 'Red' };
  if (l.includes('orange')) return { severity: 'Moderate', alertColor: 'Orange' };
  return { severity: 'Minor', alertColor: 'Green' };
}

async function fetchUsgsEarthquakes(): Promise<DisasterAlert[]> {
  const start = Date.now();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5500);
  try {
    const resp = await fetch('https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/2.5_day.geojson', {
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (!resp.ok) throw new Error(`USGS HTTP ${resp.status}`);
    const data = (await resp.json()) as {
      features: Array<{
        id: string;
        properties: {
          mag: number | null;
          place: string | null;
          time: number;
          url: string;
          tsunami: number;
          title: string;
        };
        geometry: {
          coordinates: [number, number, number];
        };
      }>;
    };

    store.updateSourceStatus('src-usgs', 'ok');
    store.recordApiLog({
      source: 'USGS Earthquake API',
      endpoint: 'earthquake.usgs.gov/earthquakes/feed/v1.0/summary/2.5_day.geojson',
      status: 200,
      ok: true,
      latencyMs: Date.now() - start,
    });

    return (data.features || []).slice(0, 35).map((f) => {
      const mag = Number((f.properties.mag ?? 0).toFixed(1));
      const { severity, alertColor } = mapUsgsSeverity(mag);
      const [lng, lat, depth] = f.geometry.coordinates;
      const place = f.properties.place || 'Unlisted Seismic Zone';
      const countryGuess = place.includes(',') ? place.split(',').pop()!.trim() : place;
      return {
        id: `usgs-${f.id}`,
        type: 'Earthquake',
        title: f.properties.title || `M ${mag} Earthquake — ${place}`,
        description: `Magnitude ${mag} seismic event recorded at a depth of ${depth?.toFixed(1) ?? 'N/A'} km near ${place}.`,
        severity,
        alertColor,
        agency: 'USGS',
        locationName: place,
        countryName: countryGuess,
        lat,
        lng,
        magnitude: mag,
        depthKm: Number((depth ?? 0).toFixed(1)),
        tsunamiWarning: f.properties.tsunami === 1,
        publishedAt: new Date(f.properties.time).toISOString(),
        sourceUrl: f.properties.url || 'https://earthquake.usgs.gov/',
      };
    });
  } catch (err) {
    clearTimeout(timer);
    store.updateSourceStatus('src-usgs', 'error');
    store.recordApiLog({
      source: 'USGS Earthquake API',
      endpoint: 'earthquake.usgs.gov/earthquakes/feed/v1.0/summary/2.5_day.geojson',
      status: 503,
      ok: false,
      latencyMs: Date.now() - start,
      errorMessage: err instanceof Error ? err.message : 'USGS fetch failed',
    });
    return [];
  }
}

async function fetchGdacsAlerts(): Promise<DisasterAlert[]> {
  const start = Date.now();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5500);
  try {
    const resp = await fetch('https://www.gdacs.org/xml/rss.xml', { signal: controller.signal });
    clearTimeout(timer);
    if (!resp.ok) throw new Error(`GDACS HTTP ${resp.status}`);
    const xml = await resp.text();
    const parsed = xmlParser.parse(xml) as {
      rss?: {
        channel?: {
          item?: Array<Record<string, unknown>> | Record<string, unknown>;
        };
      };
    };
    const rawItems = parsed?.rss?.channel?.item;
    const items = Array.isArray(rawItems) ? rawItems : rawItems ? [rawItems] : [];

    store.updateSourceStatus('src-gdacs', 'ok');
    store.recordApiLog({
      source: 'GDACS RSS',
      endpoint: 'www.gdacs.org/xml/rss.xml',
      status: 200,
      ok: true,
      latencyMs: Date.now() - start,
    });

    const alerts: DisasterAlert[] = [];
    for (const item of items.slice(0, 25)) {
      const title = String(item.title || '').trim();
      if (!title) continue;
      const lat = Number(item.lat ?? (item.Point as { pos?: string } | undefined)?.pos?.split(' ')?.[0] ?? NaN);
      const lng = Number(item.long ?? (item.Point as { pos?: string } | undefined)?.pos?.split(' ')?.[1] ?? NaN);
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;

      const alertLevel = String(item.alertlevel || 'Green');
      const { severity, alertColor } = mapGdacsSeverity(alertLevel);
      const eventType = String(item.eventtype || '');
      const country = String(item.country || 'International');
      const link = String(item.link || 'https://www.gdacs.org/');
      const pubDate = item.pubDate ? new Date(String(item.pubDate)).toISOString() : new Date().toISOString();
      const description = String(item.description || title)
        .replace(/<[^>]+>/g, ' ')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 280);

      alerts.push({
        id: `gdacs-${String(item.guid || title).slice(0, 40).replace(/[^a-zA-Z0-9_-]/g, '')}`,
        type: mapGdacsType(title, eventType),
        title,
        description,
        severity,
        alertColor,
        agency: 'GDACS',
        locationName: country,
        countryName: country,
        lat,
        lng,
        publishedAt: pubDate,
        sourceUrl: link,
      });
    }
    return alerts;
  } catch (err) {
    clearTimeout(timer);
    store.updateSourceStatus('src-gdacs', 'error');
    store.recordApiLog({
      source: 'GDACS RSS',
      endpoint: 'www.gdacs.org/xml/rss.xml',
      status: 503,
      ok: false,
      latencyMs: Date.now() - start,
      errorMessage: err instanceof Error ? err.message : 'GDACS fetch failed',
    });
    return [];
  }
}

const REFERENCE_DISASTER_SNAPSHOT: DisasterAlert[] = [
  {
    id: 'ref-eq-idn',
    type: 'Earthquake',
    title: 'M 5.8 Earthquake — Halmahera, Indonesia (Reference Snapshot)',
    description: 'Reference snapshot shown while live USGS/GDACS feeds are unreachable from this sandbox.',
    severity: 'Moderate',
    alertColor: 'Orange',
    agency: 'USGS',
    locationName: 'Halmahera, Indonesia',
    countryName: 'Indonesia',
    lat: 1.28,
    lng: 127.84,
    magnitude: 5.8,
    depthKm: 35.0,
    tsunamiWarning: false,
    publishedAt: new Date(Date.now() - 3600 * 1000 * 3).toISOString(),
    sourceUrl: 'https://earthquake.usgs.gov/',
    isReferenceSnapshot: true,
  },
  {
    id: 'ref-fl-ind',
    type: 'Flood',
    title: 'Brahmaputra Basin Flood Watch — Assam, India (Reference Snapshot)',
    description: 'Reference snapshot shown while live GDACS alerts are unreachable from this sandbox.',
    severity: 'Major',
    alertColor: 'Red',
    agency: 'GDACS',
    locationName: 'Assam, India',
    countryName: 'India',
    lat: 26.2006,
    lng: 92.9376,
    publishedAt: new Date(Date.now() - 3600 * 1000 * 5).toISOString(),
    sourceUrl: 'https://www.gdacs.org/',
    isReferenceSnapshot: true,
  },
];

export async function getNaturalDisasters(forceRefresh = false): Promise<{
  disasters: DisasterAlert[];
  isFallbackSnapshot: boolean;
  lastUpdatedAt: string;
}> {
  const now = Date.now();
  if (!forceRefresh && cachedDisasters.length > 0 && now - lastDisasterFetch < 1000 * 60 * 5) {
    return {
      disasters: cachedDisasters,
      isFallbackSnapshot: cachedDisasters.some((d) => d.isReferenceSnapshot),
      lastUpdatedAt: new Date(lastDisasterFetch).toISOString(),
    };
  }

  const usgsEnabled = store.state.newsSources.find((s) => s.id === 'src-usgs')?.enabled ?? true;
  const gdacsEnabled = store.state.newsSources.find((s) => s.id === 'src-gdacs')?.enabled ?? true;

  const [usgs, gdacs] = await Promise.all([
    usgsEnabled ? fetchUsgsEarthquakes() : Promise.resolve([]),
    gdacsEnabled ? fetchGdacsAlerts() : Promise.resolve([]),
  ]);

  const combined = [...gdacs, ...usgs].sort(
    (a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime()
  );

  if (combined.length > 0) {
    cachedDisasters = combined;
    lastDisasterFetch = now;
    return {
      disasters: combined,
      isFallbackSnapshot: false,
      lastUpdatedAt: new Date(now).toISOString(),
    };
  }

  if (cachedDisasters.length > 0) {
    return {
      disasters: cachedDisasters,
      isFallbackSnapshot: cachedDisasters.some((d) => d.isReferenceSnapshot),
      lastUpdatedAt: new Date(lastDisasterFetch).toISOString(),
    };
  }

  return {
    disasters: REFERENCE_DISASTER_SNAPSHOT,
    isFallbackSnapshot: true,
    lastUpdatedAt: new Date(now).toISOString(),
  };
}
