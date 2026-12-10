import './loadEnv.js';
import crypto from 'crypto';
import express from 'express';
import { createClerkClient, verifyToken as verifyClerkToken } from '@clerk/backend';
import { createFirebaseCustomToken, hasFirebaseAdminServiceAccount } from './firebaseAuth.js';
import {
  hashPassword,
  isAdminEmail,
  isSafeHttpUrl,
  optionalAuth,
  requireAdmin,
  requireAuth,
  sanitizeUser,
  signToken,
  type AuthenticatedRequest,
} from './auth.js';
import {
  findNearestCountryByCoords,
  getAllCountries,
  getCountryDetails,
  getWorldCountriesGeoJson,
  getWorldDemographics,
} from './services/countryData.js';
import { getNaturalDisasters } from './services/disasterService.js';
import {
  classifyAndSummarizeArticle,
  generateFutureOutlookAnalysis,
  getCloudflareWorkersConfig,
  getGeminiApiKey,
  getGroqApiKey,
  getOpenRouterApiKey,
  runWatch24Chat,
  testAllAiProviders,
  transcribeAudioWithAI,
  translateTextsWithAI,
} from './services/geminiService.js';
import {
  executeMultilingualSearch,
  fetchCountrySpecificNews,
  getGlobalEvents,
  getNewsFeed,
  runNewsCollection,
  startNewsScheduler,
} from './services/newsService.js';
import { getCoverageTransparency, runSearchQualitySuite } from './services/searchTestSuite.js';
import {
  GEO_HIERARCHIES,
  getCountryGeoHierarchy,
  matchLocationToHierarchy,
  searchGeoLocalities,
} from './services/geoHierarchy.js';
import {
  discoverCandidatePublishers,
  runPublisherValidationSweep,
  validatePublisherFeed,
} from './services/sourceDiscovery.js';
import { getSocialFeed, runSocialCollection } from './services/socialService.js';
import { getWeatherByCoords, searchWeatherLocations } from './services/weatherService.js';
import { ALL_NEWS_CATEGORIES, store } from './store.js';
import type {
  NewsArticle,
  NewsCategory,
  PublisherLifecycleStatus,
  PublisherRecord,
  RankingWeightsConfig,
} from '../src/types/watch24.js';

// Simple in-memory rate limiter for AI and auth routes
const rateBucket = new Map<string, { count: number; resetAt: number }>();
function checkRateLimit(key: string, maxRequests = 40, windowMs = 60_000): boolean {
  const now = Date.now();
  const existing = rateBucket.get(key);
  if (!existing || existing.resetAt < now) {
    rateBucket.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (existing.count >= maxRequests) return false;
  existing.count += 1;
  return true;
}

export interface CreateApiAppOptions {
  startScheduler?: boolean;
}

export function createApiApp(options: CreateApiAppOptions = {}): express.Express {
  const app = express();
  app.set('trust proxy', 1);
  const defaultJsonParser = express.json({ limit: '1mb' });
  const audioJsonParser = express.json({ limit: '10mb' });
  app.use((req, res, next) =>
    req.path === '/api/ai/transcribe' ? audioJsonParser(req, res, next) : defaultJsonParser(req, res, next)
  );

  // Start periodic background news & social collection only in long-running Node servers
  if (options.startScheduler !== false) {
    startNewsScheduler();
    runSocialCollection(false).catch(() => {});
  }

  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      service: 'Watch24 API',
      timestamp: new Date().toISOString(),
    });
  });

  // ── NEWS & EVENTS ─────────────────────────────────────────────────────────────
  app.get('/api/news', async (req, res) => {
    try {
      const country = typeof req.query.country === 'string' ? req.query.country : undefined;
      const adminRegion = typeof req.query.adminRegion === 'string' ? req.query.adminRegion : undefined;
      const city = typeof req.query.city === 'string' ? req.query.city : undefined;
      const localOnly = req.query.localOnly === 'true' || req.query.localOnly === '1';
      const locationDisabled = req.query.locationDisabled === 'true' || req.query.locationDisabled === '1';
      const region = typeof req.query.region === 'string' ? req.query.region : undefined;
      const language = typeof req.query.language === 'string' ? req.query.language : undefined;
      const publisher = typeof req.query.publisher === 'string' ? req.query.publisher : undefined;
      const scope = typeof req.query.scope === 'string' ? req.query.scope : undefined;
      const category = typeof req.query.category === 'string' ? req.query.category : undefined;
      const homeCountry = typeof req.query.homeCountry === 'string' ? req.query.homeCountry : undefined;
      const hasHomeCountry = Boolean(homeCountry && homeCountry !== 'GLOBAL' && homeCountry !== 'ALL');
      const sortRaw =
        typeof req.query.sort === 'string'
          ? req.query.sort
          : hasHomeCountry && !locationDisabled
          ? 'local-first'
          : 'balanced';
      const sort = (
        ['local-first', 'balanced', 'latest', 'important', 'relevant', 'country', 'category'].includes(sortRaw)
          ? sortRaw
          : hasHomeCountry && !locationDisabled
          ? 'local-first'
          : 'balanced'
      ) as 'local-first' | 'balanced' | 'latest' | 'important' | 'relevant' | 'country' | 'category';
      const q = typeof req.query.q === 'string' ? req.query.q : undefined;
      const interests =
        typeof req.query.interests === 'string' && req.query.interests.length > 0
          ? req.query.interests.split(',').map((s) => s.trim())
          : undefined;

      const data = await getNewsFeed({
        country,
        adminRegion,
        city,
        localOnly,
        locationDisabled,
        region,
        language,
        publisher,
        scope,
        category,
        sort,
        q,
        interests,
        homeCountry,
      });
      res.json({
        ...data,
        categories: store.state.categories.filter((c) => c.enabled),
      });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to load news' });
    }
  });

  app.get('/api/news/search', async (req, res) => {
    try {
      const q = typeof req.query.q === 'string' ? req.query.q : '';
      const country = typeof req.query.country === 'string' ? req.query.country : undefined;
      const result = await executeMultilingualSearch(q, country);
      res.json(result);
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Multilingual search failed' });
    }
  });

  app.get('/api/social', async (req, res) => {
    try {
      const platform = typeof req.query.platform === 'string' ? req.query.platform : 'ALL';
      const homeCountry = typeof req.query.homeCountry === 'string' ? req.query.homeCountry : undefined;
      const adminRegion = typeof req.query.adminRegion === 'string' ? req.query.adminRegion : undefined;
      const city = typeof req.query.city === 'string' ? req.query.city : undefined;
      const locationDisabled = req.query.locationDisabled === 'true' || req.query.locationDisabled === '1';
      const q = typeof req.query.q === 'string' ? req.query.q : undefined;
      const sortRaw = typeof req.query.sort === 'string' ? req.query.sort : 'local-first';
      const sort = (
        ['local-first', 'latest', 'engagement'].includes(sortRaw) ? sortRaw : 'local-first'
      ) as 'local-first' | 'latest' | 'engagement';
      const force = req.query.force === '1' || req.query.force === 'true';

      const data = await getSocialFeed({
        platform,
        homeCountry,
        adminRegion,
        city,
        locationDisabled,
        q,
        sort,
        force,
      });
      res.json(data);
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to load social intelligence feed' });
    }
  });

  app.post('/api/social/refresh', async (_req, res) => {
    try {
      await runSocialCollection(true);
      res.json({ ok: true, refreshedAt: new Date().toISOString() });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Social refresh failed' });
    }
  });

  app.get('/api/geo/hierarchy', (req, res) => {
    const countryCode = typeof req.query.country === 'string' ? req.query.country.trim().toUpperCase() : '';
    if (countryCode) {
      const hierarchy = getCountryGeoHierarchy(countryCode);
      res.json({ hierarchy, supportedCountries: Object.keys(GEO_HIERARCHIES) });
      return;
    }
    res.json({
      hierarchies: Object.values(GEO_HIERARCHIES),
      supportedCountries: Object.keys(GEO_HIERARCHIES),
    });
  });

  app.get('/api/geo/search', (req, res) => {
    const q = typeof req.query.q === 'string' ? req.query.q : '';
    const country = typeof req.query.country === 'string' ? req.query.country : undefined;
    const results = searchGeoLocalities(q, country);
    res.json({ results });
  });

  app.get('/api/publishers', (req, res) => {
    const includeAll = req.query.includeAll === '1' || req.query.includeAll === 'true';
    const statusFilter = typeof req.query.status === 'string' ? req.query.status.toUpperCase() : '';
    const countryFilter = typeof req.query.country === 'string' ? req.query.country.toUpperCase() : '';
    const adminRegionFilter = typeof req.query.adminRegion === 'string' ? req.query.adminRegion.toLowerCase() : '';
    const categoryFilter = typeof req.query.category === 'string' ? req.query.category.toLowerCase() : '';
    const q = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';

    let pubs = store.state.publishers;
    if (!includeAll && !statusFilter) {
      pubs = pubs.filter((p) => p.enabled);
    } else if (statusFilter && statusFilter !== 'ALL') {
      pubs = pubs.filter((p) => (p.status || (p.enabled ? 'ACTIVE' : 'DISABLED')) === statusFilter);
    }
    if (countryFilter && countryFilter !== 'ALL' && countryFilter !== 'GLOBAL') {
      pubs = pubs.filter((p) => p.countryCode.toUpperCase() === countryFilter);
    }
    if (adminRegionFilter && adminRegionFilter !== 'all') {
      pubs = pubs.filter((p) => (p.adminRegion || '').toLowerCase().includes(adminRegionFilter));
    }
    if (categoryFilter && categoryFilter !== 'all') {
      pubs = pubs.filter((p) => (p.category || '').toLowerCase() === categoryFilter);
    }
    if (q) {
      pubs = pubs.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.countryName.toLowerCase().includes(q) ||
          (p.adminRegion || '').toLowerCase().includes(q) ||
          (p.city || '').toLowerCase().includes(q) ||
          p.languageName.toLowerCase().includes(q)
      );
    }

    const statusCounts: Record<string, number> = {};
    for (const p of store.state.publishers) {
      const st = p.status || (p.enabled ? 'ACTIVE' : 'DISABLED');
      statusCounts[st] = (statusCounts[st] || 0) + 1;
    }

    res.json({
      publishers: pubs,
      totalCount: store.state.publishers.length,
      statusCounts,
    });
  });

  app.get('/api/coverage', async (_req, res) => {
    try {
      const coverage = await getCoverageTransparency();
      res.json({ coverage });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Coverage metrics failed' });
    }
  });

  app.post('/api/search/run-suite', async (_req, res) => {
    try {
      const report = await runSearchQualitySuite();
      res.json(report);
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Search suite execution failed' });
    }
  });

  app.post('/api/news/refresh', requireAdmin, async (req: AuthenticatedRequest, res) => {
    try {
      await runNewsCollection(true);
      store.recordAdminLog(req.authUser!.email, 'MANUAL_COLLECTION', 'Triggered manual GDELT, RSS, and disaster collection');
      res.json({ ok: true, refreshedAt: new Date().toISOString() });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Refresh failed' });
    }
  });

  app.get('/api/events', async (req, res) => {
    try {
      const data = await getGlobalEvents(false);
      const region = typeof req.query.region === 'string' ? req.query.region : undefined;
      const severity = typeof req.query.severity === 'string' ? req.query.severity : undefined;
      const category = typeof req.query.category === 'string' ? req.query.category : undefined;
      const q = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : undefined;

      let events = data.events;
      if (region && region !== 'World') {
        events = events.filter((e) => e.region.toLowerCase() === region.toLowerCase());
      }
      if (severity && severity !== 'All') {
        events = events.filter((e) => e.severity.toLowerCase() === severity.toLowerCase());
      }
      if (category && category !== 'All') {
        events = events.filter((e) => e.category.toLowerCase() === category.toLowerCase());
      }
      if (q) {
        events = events.filter(
          (e) =>
            e.title.toLowerCase().includes(q) ||
            e.countryName.toLowerCase().includes(q) ||
            e.locationName.toLowerCase().includes(q) ||
            e.category.toLowerCase().includes(q)
        );
      }

      res.json({
        events,
        isFallbackSnapshot: data.isFallbackSnapshot,
        lastUpdatedAt: data.lastUpdatedAt,
      });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to load global events' });
    }
  });

  // ── NATURAL DISASTERS ─────────────────────────────────────────────────────────
  app.get('/api/disasters', async (req, res) => {
    try {
      const data = await getNaturalDisasters(false);
      const type = typeof req.query.type === 'string' ? req.query.type : undefined;
      const severity = typeof req.query.severity === 'string' ? req.query.severity : undefined;
      let disasters = data.disasters;
      if (type && type !== 'All') {
        disasters = disasters.filter((d) => d.type.toLowerCase() === type.toLowerCase());
      }
      if (severity && severity !== 'All') {
        disasters = disasters.filter((d) => d.severity.toLowerCase() === severity.toLowerCase());
      }
      res.json({ ...data, disasters });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to load disasters' });
    }
  });

  // ── COUNTRIES & GEOJSON ───────────────────────────────────────────────────────
  app.get('/api/countries', async (_req, res) => {
    try {
      const countries = await getAllCountries();
      res.json({ countries });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to load countries' });
    }
  });

  app.get('/api/countries/geojson', async (_req, res) => {
    try {
      const geojson = await getWorldCountriesGeoJson();
      res.json(geojson);
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to load GeoJSON' });
    }
  });

  app.get('/api/countries/locate', async (req, res) => {
    const lat = Number(req.query.lat);
    const lng = Number(req.query.lng);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
      res.status(400).json({ error: 'Valid lat and lng query parameters are required' });
      return;
    }
    try {
      interface NominatimAddress {
        country_code?: string;
        country?: string;
        city?: string;
        town?: string;
        village?: string;
        suburb?: string;
        neighbourhood?: string;
        county?: string;
        state_district?: string;
        state?: string;
      }
      let reverseAddress: NominatimAddress | null = null;

      try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 2600);
        const geoResp = await fetch(
          `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lng)}&zoom=13&accept-language=en`,
          {
            headers: { 'User-Agent': 'Watch24-Global-Intelligence/1.0' },
            signal: controller.signal,
          }
        );
        clearTimeout(timer);
        if (geoResp.ok) {
          const geoJson = (await geoResp.json()) as { address?: NominatimAddress };
          reverseAddress = geoJson.address ?? null;
        }
      } catch {
        // Fallback silently to coordinate centroid lookup
      }

      const isoHint = reverseAddress?.country_code?.trim().toUpperCase();
      let country = isoHint ? await getCountryDetails(isoHint) : null;
      if (!country) {
        const nearest = await findNearestCountryByCoords(lat, lng);
        country = (await getCountryDetails(nearest.code)) || nearest;
      }

      const rawCity =
        reverseAddress?.city ||
        reverseAddress?.town ||
        reverseAddress?.village ||
        reverseAddress?.suburb ||
        reverseAddress?.neighbourhood ||
        country.capital;
      const district = reverseAddress?.county || reverseAddress?.state_district || undefined;
      const rawState = reverseAddress?.state || undefined;
      const canonical = matchLocationToHierarchy(country.code, rawState, rawCity);
      const city = canonical.city || rawCity;
      const state = canonical.adminRegion || rawState;
      const labelParts = [city, district !== city ? district : undefined, state]
        .filter((v): v is string => Boolean(v && v.trim()))
        .slice(0, 2);

      res.json({
        country,
        localLocation: {
          lat,
          lng,
          countryCode: country.code,
          countryName: country.name,
          city,
          district,
          state,
          localAreaLabel: labelParts.length > 0 ? labelParts.join(', ') : `${country.capital}, ${country.name}`,
          detectedAt: new Date().toISOString(),
        },
      });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Location lookup failed' });
    }
  });

  // Privacy-safe automatic Geo-IP / forwarding-header fallback when GPS is pending or unavailable
  app.get('/api/location/auto', async (req, res) => {
    try {
      const headerCountry =
        (typeof req.headers['cf-ipcountry'] === 'string' && req.headers['cf-ipcountry']) ||
        (typeof req.headers['x-vercel-ip-country'] === 'string' && req.headers['x-vercel-ip-country']) ||
        (typeof req.headers['x-appengine-country'] === 'string' && req.headers['x-appengine-country']) ||
        '';
      const headerCity =
        (typeof req.headers['x-vercel-ip-city'] === 'string' && decodeURIComponent(req.headers['x-vercel-ip-city'])) ||
        (typeof req.headers['x-appengine-city'] === 'string' && req.headers['x-appengine-city']) ||
        '';
      const headerRegion =
        (typeof req.headers['x-vercel-ip-country-region'] === 'string' && req.headers['x-vercel-ip-country-region']) ||
        (typeof req.headers['x-appengine-region'] === 'string' && req.headers['x-appengine-region']) ||
        '';

      let detectedCode = headerCountry.trim().toUpperCase();
      let detectedState = headerRegion.trim();
      let detectedCity = headerCity.trim();
      let detectedLat: number | undefined;
      let detectedLng: number | undefined;

      const xff = typeof req.headers['x-forwarded-for'] === 'string' ? req.headers['x-forwarded-for'] : '';
      const rawIp = (xff.split(',')[0] || req.ip || '').replace(/^::ffff:/, '').trim();
      const isPrivateIp =
        !rawIp ||
        rawIp === '127.0.0.1' ||
        rawIp === '::1' ||
        rawIp.startsWith('10.') ||
        rawIp.startsWith('192.168.') ||
        /^172\.(1[6-9]|2\d|3[0-1])\./.test(rawIp);

      if ((!detectedCode || detectedCode === 'XX' || !detectedCity) && !isPrivateIp) {
        try {
          const controller = new AbortController();
          const timer = setTimeout(() => controller.abort(), 1800);
          const geoResp = await fetch(`https://ipwho.is/${encodeURIComponent(rawIp)}`, {
            signal: controller.signal,
          });
          clearTimeout(timer);
          if (geoResp.ok) {
            const g = (await geoResp.json()) as {
              success?: boolean;
              country_code?: string;
              region?: string;
              city?: string;
              latitude?: number;
              longitude?: number;
            };
            if (g.success !== false && g.country_code) {
              detectedCode = detectedCode || g.country_code.toUpperCase();
              detectedState = detectedState || g.region || '';
              detectedCity = detectedCity || g.city || '';
              if (typeof g.latitude === 'number') detectedLat = g.latitude;
              if (typeof g.longitude === 'number') detectedLng = g.longitude;
            }
          }
        } catch {
          // Non-fatal geo fallback timeout
        }
      }

      if (!detectedCode || detectedCode === 'XX' || detectedCode === 'T1') {
        res.json({ detected: false, country: null, localLocation: null });
        return;
      }

      const country = await getCountryDetails(detectedCode);
      if (!country) {
        res.json({ detected: false, country: null, localLocation: null });
        return;
      }

      const canonical = matchLocationToHierarchy(country.code, detectedState, detectedCity);
      const city = canonical.city || detectedCity || country.capital;
      const state = canonical.adminRegion || detectedState || undefined;

      res.json({
        detected: true,
        source: 'ip-fallback',
        country,
        localLocation: {
          lat: detectedLat ?? country.lat,
          lng: detectedLng ?? country.lng,
          countryCode: country.code,
          countryName: country.name,
          city,
          state,
          localAreaLabel: [city, state, country.name].filter(Boolean).slice(0, 2).join(', '),
          detectedAt: new Date().toISOString(),
        },
      });
    } catch {
      res.json({ detected: false, country: null, localLocation: null });
    }
  });

  app.get('/api/countries/:code', async (req, res) => {
    try {
      const country = await getCountryDetails(req.params.code);
      if (!country) {
        res.status(404).json({ error: 'Country not found' });
        return;
      }

      const [feed, countryGdelt, disasterBundle, weather] = await Promise.all([
        getNewsFeed({ country: country.code }),
        fetchCountrySpecificNews(country),
        getNaturalDisasters(false),
        getWeatherByCoords(country.lat, country.lng, country.capital || country.name, country.name).catch(() => null),
      ]);

      const mergedNewsMap = new Map<string, NewsArticle>();
      for (const a of [...countryGdelt, ...feed.articles]) {
        if (!mergedNewsMap.has(a.url)) mergedNewsMap.set(a.url, a);
      }

      const countryDisasters = disasterBundle.disasters.filter((d) =>
        d.countryName.toLowerCase().includes(country.name.toLowerCase())
      );

      const countryPublishers = store.state.publishers.filter(
        (p) => p.countryCode.toUpperCase() === country.code.toUpperCase()
      );

      res.json({
        country,
        headlines: Array.from(mergedNewsMap.values()).slice(0, 18),
        disasters: countryDisasters,
        publishers: countryPublishers,
        weather,
      });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Country intelligence fetch failed' });
    }
  });

  // ── WEATHER ───────────────────────────────────────────────────────────────────
  app.get('/api/weather/search', async (req, res) => {
    const q = typeof req.query.q === 'string' ? req.query.q : '';
    if (!q.trim()) {
      res.json({ results: [] });
      return;
    }
    const results = await searchWeatherLocations(q);
    res.json({ results });
  });

  app.get('/api/weather', async (req, res) => {
    const lat = Number(req.query.lat);
    const lng = Number(req.query.lng);
    const name = typeof req.query.name === 'string' ? req.query.name : 'Selected Location';
    const country = typeof req.query.country === 'string' ? req.query.country : '';
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
      res.status(400).json({ error: 'Valid latitude and longitude coordinates are required' });
      return;
    }
    try {
      const report = await getWeatherByCoords(lat, lng, name, country);
      res.json({ weather: report });
    } catch (err) {
      res.status(503).json({ error: err instanceof Error ? err.message : 'Weather service unavailable' });
    }
  });

  // ── GLOBAL STATISTICS ─────────────────────────────────────────────────────────
  app.get('/api/statistics', async (_req, res) => {
    try {
      const [demographics, newsBundle, eventBundle, disasterBundle] = await Promise.all([
        getWorldDemographics(),
        getNewsFeed(),
        getGlobalEvents(),
        getNaturalDisasters(),
      ]);

      const affectedCountries = new Set(
        eventBundle.events
          .map((e) => e.countryName)
          .filter((name) => name && name !== 'Global')
      );

      const categoryCounts: Record<string, number> = {};
      for (const a of newsBundle.articles) {
        categoryCounts[a.category] = (categoryCounts[a.category] || 0) + 1;
      }

      const disasterCounts: Record<string, number> = {};
      for (const d of disasterBundle.disasters) {
        disasterCounts[d.type] = (disasterCounts[d.type] || 0) + 1;
      }

      res.json({
        demographics,
        platformMetrics: {
          countriesWithEvents: affectedCountries.size,
          totalCollectedArticles: newsBundle.articles.length,
          majorActiveEvents: eventBundle.events.filter((e) => e.severity === 'Major').length,
          totalActiveEvents: eventBundle.events.length,
          earthquakeCount24h: disasterBundle.disasters.filter((d) => d.type === 'Earthquake').length,
          weatherAndDisasterAlerts: disasterBundle.disasters.length,
          categoryBreakdown: categoryCounts,
          disasterBreakdown: disasterCounts,
          lastUpdatedAt: newsBundle.lastUpdatedAt,
        },
      });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to load statistics' });
    }
  });

  // ── AI INTELLIGENCE ROUTES ────────────────────────────────────────────────────
  app.post('/api/ai/classify', async (req, res) => {
    const ip = req.ip || 'local';
    if (!checkRateLimit(`ai:${ip}`, 30, 60_000)) {
      res.status(429).json({ error: 'Rate limit exceeded for AI requests. Please wait a minute.' });
      return;
    }
    const { title, description, publisher, countryName, language } = req.body as {
      title?: string;
      description?: string;
      publisher?: string;
      countryName?: string;
      language?: string;
    };
    if (!title || typeof title !== 'string') {
      res.status(400).json({ error: 'Article title is required' });
      return;
    }
    try {
      const result = await classifyAndSummarizeArticle({
        title,
        description: description || title,
        publisher: publisher || 'External Source',
        countryName,
        targetLanguage: typeof language === 'string' ? language : undefined,
      });
      res.json(result);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'AI classification failed';
      const status = msg.includes('not configured') || msg.includes('GEMINI_API_KEY') ? 503 : 500;
      res.status(status).json({ error: msg });
    }
  });

  app.post('/api/ai/future-outlook', async (req, res) => {
    const ip = req.ip || 'local';
    if (!checkRateLimit(`ai:${ip}`, 20, 60_000)) {
      res.status(429).json({ error: 'Rate limit exceeded for AI requests. Please wait a minute.' });
      return;
    }
    const { topic, language } = req.body as { topic?: string; language?: string };
    if (!topic || typeof topic !== 'string') {
      res.status(400).json({ error: 'Topic is required' });
      return;
    }
    try {
      const [newsBundle, disasterBundle] = await Promise.all([getNewsFeed(), getNaturalDisasters()]);
      const analysis = await generateFutureOutlookAnalysis(
        topic.trim(),
        newsBundle.articles,
        disasterBundle.disasters,
        typeof language === 'string' && language.trim() ? language.trim() : 'English'
      );
      res.json({ analysis });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Future Outlook generation failed';
      const status = msg.includes('not configured') || msg.includes('GEMINI_API_KEY') ? 503 : 500;
      res.status(status).json({ error: msg });
    }
  });

  app.post('/api/ai/chat', async (req, res) => {
    const ip = req.ip || 'local';
    if (!checkRateLimit(`ai:${ip}`, 30, 60_000)) {
      res.status(429).json({ error: 'Rate limit exceeded for AI chat. Please wait a minute.' });
      return;
    }
    const { message, history, language } = req.body as {
      message?: string;
      history?: Array<{ role: 'user' | 'assistant'; text: string }>;
      language?: string;
    };
    if (!message || typeof message !== 'string' || !message.trim()) {
      res.status(400).json({ error: 'Question message is required' });
      return;
    }
    try {
      const [newsBundle, disasterBundle] = await Promise.all([getNewsFeed(), getNaturalDisasters()]);
      const response = await runWatch24Chat(
        message.trim(),
        Array.isArray(history) ? history : [],
        newsBundle.articles,
        disasterBundle.disasters,
        typeof language === 'string' && language.trim() ? language.trim() : 'English'
      );
      res.json(response);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'AI assistant error';
      const status = msg.includes('not configured') || msg.includes('GEMINI_API_KEY') ? 503 : 500;
      res.status(status).json({ error: msg });
    }
  });

  app.post('/api/ai/translate', async (req, res) => {
    const ip = req.ip || 'local';
    if (!checkRateLimit(`ai-translate:${ip}`, 40, 60_000)) {
      res.status(429).json({ error: 'Rate limit exceeded for translation requests. Please wait a minute.' });
      return;
    }
    const { texts, targetLanguage } = req.body as { texts?: unknown; targetLanguage?: unknown };
    if (!Array.isArray(texts) || texts.length === 0 || texts.length > 25) {
      res.status(400).json({ error: 'Provide between 1 and 25 text strings to translate.' });
      return;
    }
    const cleanTexts = texts.map((t) => (typeof t === 'string' ? t.slice(0, 3000) : ''));
    const cleanLang =
      typeof targetLanguage === 'string' && targetLanguage.trim()
        ? targetLanguage.trim().slice(0, 50)
        : 'English';
    try {
      const translations = await translateTextsWithAI(cleanTexts, cleanLang);
      res.json({ targetLanguage: cleanLang, translations });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Translation failed';
      const status = msg.includes('not configured') || msg.includes('GEMINI_API_KEY') ? 503 : 500;
      res.status(status).json({ error: msg });
    }
  });

  app.post('/api/ai/transcribe', async (req, res) => {
    const ip = req.ip || 'local';
    if (!checkRateLimit(`ai:${ip}`, 25, 60_000)) {
      res.status(429).json({ error: 'Rate limit exceeded for voice transcription. Please wait a minute.' });
      return;
    }
    const { audioBase64, mimeType } = req.body as { audioBase64?: string; mimeType?: string };
    if (!audioBase64 || typeof audioBase64 !== 'string' || audioBase64.length < 32) {
      res.status(400).json({ error: 'Valid audio recording data is required.' });
      return;
    }
    const safeMime =
      typeof mimeType === 'string' && /^audio\/[a-z0-9.+-]+/i.test(mimeType)
        ? mimeType
        : 'audio/webm';
    try {
      const result = await transcribeAudioWithAI(audioBase64, safeMime);
      res.json({ text: result.text });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Voice transcription failed';
      const status = msg.includes('not configured') || msg.includes('GEMINI_API_KEY') ? 503 : 500;
      res.status(status).json({ error: msg });
    }
  });

  // ── UNIFIED CLERK AUTHENTICATION & FIREBASE CUSTOM TOKEN SYNC ─────────────────
  app.get('/api/auth/status', (_req, res) => {
    res.json({
      clerkConfigured: Boolean(process.env.CLERK_SECRET_KEY?.trim()),
      firebaseAdminConfigured: hasFirebaseAdminServiceAccount(),
    });
  });

  app.post('/api/auth/firebase-token', async (req, res) => {
    const ip = req.ip || 'local';
    if (!checkRateLimit(`auth-clerk:${ip}`, 40, 60_000)) {
      res.status(429).json({ error: 'Too many authentication attempts. Please wait a minute.' });
      return;
    }

    const secretKey = process.env.CLERK_SECRET_KEY?.trim();
    if (!secretKey) {
      res.status(503).json({
        error: 'Authentication service is temporarily unavailable.',
      });
      return;
    }

    const authHeader = req.headers.authorization;
    const headerToken =
      authHeader && authHeader.startsWith('Bearer ') ? authHeader.slice('Bearer '.length).trim() : '';
    const bodyToken = typeof (req.body as { clerkToken?: unknown })?.clerkToken === 'string'
      ? (req.body as { clerkToken: string }).clerkToken.trim()
      : '';
    const clerkToken = headerToken || bodyToken;

    if (!clerkToken) {
      res.status(401).json({ error: 'Clerk session token is required' });
      return;
    }

    try {
      const verified = await verifyClerkToken(clerkToken, { secretKey });
      const clerkUserId = typeof verified.sub === 'string' ? verified.sub : '';
      if (!clerkUserId) {
        res.status(401).json({ error: 'Invalid Clerk session subject' });
        return;
      }

      const clerk = createClerkClient({ secretKey });
      const clerkUser = await clerk.users.getUser(clerkUserId);
      const primaryEmailObj =
        clerkUser.emailAddresses.find((e) => e.id === clerkUser.primaryEmailAddressId) ||
        clerkUser.emailAddresses[0];

      const cleanEmail = (primaryEmailObj?.emailAddress || '').trim().toLowerCase();
      if (!cleanEmail) {
        res.status(400).json({ error: 'Signed-in account does not have a primary email address' });
        return;
      }

      const emailVerified = primaryEmailObj?.verification?.status === 'verified';
      const role: 'user' | 'admin' = emailVerified && isAdminEmail(cleanEmail) ? 'admin' : 'user';
      const displayName =
        [clerkUser.firstName, clerkUser.lastName].filter(Boolean).join(' ').trim() ||
        clerkUser.username ||
        cleanEmail.split('@')[0] ||
        'Watch24 User';

      const reqBody = req.body as { countryCode?: unknown; adminRegion?: unknown; city?: unknown };
      const requestedCountryCode =
        typeof reqBody?.countryCode === 'string'
          ? reqBody.countryCode.trim().toUpperCase()
          : 'GLOBAL';
      const requestedAdminRegion =
        typeof reqBody?.adminRegion === 'string' ? reqBody.adminRegion.trim().slice(0, 80) : '';
      const requestedCity =
        typeof reqBody?.city === 'string' ? reqBody.city.trim().slice(0, 80) : '';

      const publicMeta = (clerkUser.publicMetadata || {}) as {
        watch24CountryCode?: unknown;
        watch24AdminRegion?: unknown;
        watch24City?: unknown;
        watch24LocationDetectionEnabled?: unknown;
        watch24Interests?: unknown;
      };
      const metaCountryCode =
        typeof publicMeta.watch24CountryCode === 'string' && publicMeta.watch24CountryCode.trim()
          ? publicMeta.watch24CountryCode.trim().toUpperCase()
          : null;
      const metaAdminRegion =
        typeof publicMeta.watch24AdminRegion === 'string' && publicMeta.watch24AdminRegion.trim()
          ? publicMeta.watch24AdminRegion.trim().slice(0, 80)
          : undefined;
      const metaCity =
        typeof publicMeta.watch24City === 'string' && publicMeta.watch24City.trim()
          ? publicMeta.watch24City.trim().slice(0, 80)
          : undefined;
      const metaLocationDetection =
        typeof publicMeta.watch24LocationDetectionEnabled === 'boolean'
          ? publicMeta.watch24LocationDetectionEnabled
          : undefined;
      const metaInterests = Array.isArray(publicMeta.watch24Interests)
        ? (publicMeta.watch24Interests.filter((item): item is NewsCategory => typeof item === 'string') as NewsCategory[])
        : null;

      let user =
        store.state.users.find((u) => u.id === clerkUserId) ||
        store.state.users.find((u) => u.email.toLowerCase() === cleanEmail);

      if (!user) {
        const initialCountry =
          metaCountryCode || (requestedCountryCode && requestedCountryCode !== 'GLOBAL' ? requestedCountryCode : 'GLOBAL');
        user = {
          id: clerkUserId,
          name: displayName,
          email: cleanEmail,
          passwordHash: hashPassword(crypto.randomBytes(32).toString('hex')),
          role,
          countryCode: initialCountry,
          adminRegion: metaAdminRegion || requestedAdminRegion || undefined,
          city: metaCity || requestedCity || undefined,
          locationDetectionEnabled: metaLocationDetection ?? true,
          interests:
            metaInterests && metaInterests.length > 0
              ? metaInterests
              : (['Technology', 'Politics', 'Natural disasters'] as NewsCategory[]),
          createdAt: new Date().toISOString(),
        };
        store.state.users.push(user);
      } else {
        const previousId = user.id;
        user.id = clerkUserId;
        user.email = cleanEmail;
        user.name = displayName;
        user.role = role;
        if ((!user.countryCode || user.countryCode === 'GLOBAL') && metaCountryCode && metaCountryCode !== 'GLOBAL') {
          user.countryCode = metaCountryCode;
        }
        if (!user.adminRegion && metaAdminRegion) {
          user.adminRegion = metaAdminRegion;
        }
        if (!user.city && metaCity) {
          user.city = metaCity;
        }
        if (typeof user.locationDetectionEnabled !== 'boolean' && typeof metaLocationDetection === 'boolean') {
          user.locationDetectionEnabled = metaLocationDetection;
        }
        if ((!user.interests || user.interests.length === 0) && metaInterests && metaInterests.length > 0) {
          user.interests = metaInterests;
        }
        if (previousId !== clerkUserId) {
          for (const item of store.state.savedNews) {
            if (item.userId === previousId) {
              item.userId = clerkUserId;
            }
          }
        }
      }

      if (role === 'admin') {
        store.recordAdminLog(cleanEmail, 'ADMIN_LOGIN', 'Administrator authenticated via unified Clerk sign-in');
      }
      store.persist();

      const token = signToken({
        sub: user.id,
        email: user.email,
        role: user.role,
        name: user.name,
      });

      let firebaseCustomToken: string | null = null;
      let firebaseSyncWarning: string | undefined;
      try {
        firebaseCustomToken = await createFirebaseCustomToken(user.id, {
          email: user.email,
          email_verified: emailVerified,
          role: user.role,
        });
      } catch (fbErr) {
        firebaseSyncWarning =
          fbErr instanceof Error
            ? fbErr.message
            : 'Firebase custom token could not be minted. Set FIREBASE_SERVICE_ACCOUNT_JSON to enable Firestore sync.';
        console.warn('[Firebase Token Sync Warning]:', firebaseSyncWarning);
      }

      res.json({
        token,
        user: sanitizeUser(user),
        firebaseCustomToken,
        ...(firebaseSyncWarning ? { firebaseSyncWarning } : {}),
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Clerk token verification failed';
      res.status(401).json({ error: msg });
    }
  });

  app.get('/api/auth/me', requireAuth, (req: AuthenticatedRequest, res) => {
    const user = store.state.users.find((u) => u.id === req.authUser!.sub);
    if (!user) {
      if (req.authUser!.role === 'admin') {
        res.json({
          user: {
            id: req.authUser!.sub,
            name: req.authUser!.name,
            email: req.authUser!.email,
            role: 'admin',
            countryCode: 'GLOBAL',
            interests: ALL_NEWS_CATEGORIES.slice(0, 4),
            createdAt: new Date().toISOString(),
          },
        });
        return;
      }
      res.status(404).json({ error: 'User not found' });
      return;
    }
    res.json({ user: sanitizeUser(user) });
  });

  // ── USER PREFERENCES, SAVED NEWS, REPORTS & ADS ───────────────────────────────
  app.put('/api/user/preferences', requireAuth, async (req: AuthenticatedRequest, res) => {
    const { countryCode, adminRegion, city, locationDetectionEnabled, interests } = req.body as {
      countryCode?: string;
      adminRegion?: string;
      city?: string;
      locationDetectionEnabled?: boolean;
      interests?: NewsCategory[];
    };
    const cleanCountry =
      typeof countryCode === 'string' && countryCode.trim()
        ? countryCode.trim().slice(0, 16).toUpperCase()
        : undefined;
    const cleanAdminRegion =
      typeof adminRegion === 'string' ? adminRegion.trim().slice(0, 80) || undefined : undefined;
    const cleanCity = typeof city === 'string' ? city.trim().slice(0, 80) || undefined : undefined;
    const cleanInterests = Array.isArray(interests)
      ? interests.filter((c): c is NewsCategory => typeof c === 'string')
      : undefined;

    let user = store.state.users.find((u) => u.id === req.authUser!.sub);
    if (!user) {
      user = {
        id: req.authUser!.sub,
        name: req.authUser!.name,
        email: req.authUser!.email,
        passwordHash: hashPassword(crypto.randomBytes(32).toString('hex')),
        role: req.authUser!.role,
        countryCode: cleanCountry || 'GLOBAL',
        adminRegion: cleanAdminRegion,
        city: cleanCity,
        locationDetectionEnabled: typeof locationDetectionEnabled === 'boolean' ? locationDetectionEnabled : true,
        interests: cleanInterests || (['Technology', 'Politics', 'Natural disasters'] as NewsCategory[]),
        createdAt: new Date().toISOString(),
      };
      store.state.users.push(user);
    } else {
      if (cleanCountry) user.countryCode = cleanCountry;
      if (adminRegion !== undefined) user.adminRegion = cleanAdminRegion;
      if (city !== undefined) user.city = cleanCity;
      if (typeof locationDetectionEnabled === 'boolean') {
        user.locationDetectionEnabled = locationDetectionEnabled;
      }
      if (cleanInterests) user.interests = cleanInterests;
    }
    store.persist();

    const secretKey = process.env.CLERK_SECRET_KEY?.trim();
    if (secretKey && req.authUser!.sub.startsWith('user_')) {
      try {
        const clerk = createClerkClient({ secretKey });
        await clerk.users.updateUserMetadata(req.authUser!.sub, {
          publicMetadata: {
            watch24CountryCode: user.countryCode,
            watch24AdminRegion: user.adminRegion || '',
            watch24City: user.city || '',
            watch24Interests: user.interests,
          },
        });
      } catch (metaErr) {
        console.warn('[Preferences Metadata Sync Warning]:', metaErr);
      }
    }

    res.json({ user: sanitizeUser(user) });
  });

  app.get('/api/user/saved', requireAuth, (req: AuthenticatedRequest, res) => {
    const items = store.state.savedNews.filter((s) => s.userId === req.authUser!.sub);
    res.json({ saved: items });
  });

  app.post('/api/user/saved', requireAuth, (req: AuthenticatedRequest, res) => {
    const { article } = req.body as { article?: NewsArticle };
    if (!article?.id || !article?.title) {
      res.status(400).json({ error: 'Valid article object required' });
      return;
    }
    const exists = store.state.savedNews.find(
      (s) => s.userId === req.authUser!.sub && s.article.id === article.id
    );
    if (exists) {
      res.json({ saved: exists });
      return;
    }
    const record = {
      id: `sav-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      userId: req.authUser!.sub,
      article,
      savedAt: new Date().toISOString(),
    };
    store.state.savedNews.unshift(record);
    store.persist();
    res.status(201).json({ saved: record });
  });

  app.delete('/api/user/saved/:articleId', requireAuth, (req: AuthenticatedRequest, res) => {
    store.state.savedNews = store.state.savedNews.filter(
      (s) => !(s.userId === req.authUser!.sub && s.article.id === req.params.articleId)
    );
    store.persist();
    res.json({ ok: true });
  });

  app.get('/api/ads/active', (_req, res) => {
    const activeAds = store.state.advertisements.filter((a) => a.active);
    res.json({ advertisements: activeAds });
  });

  app.post('/api/ads/:id/click', (req, res) => {
    const ad = store.state.advertisements.find((a) => a.id === req.params.id);
    if (ad) {
      ad.clicks += 1;
      store.persist();
    }
    res.json({ ok: true });
  });

  app.post('/api/reports', optionalAuth, (req: AuthenticatedRequest, res) => {
    const { targetType, targetId, targetTitle, reason } = req.body as {
      targetType?: 'article' | 'event';
      targetId?: string;
      targetTitle?: string;
      reason?: string;
    };
    if (!targetId || !reason?.trim()) {
      res.status(400).json({ error: 'Report targetId and reason are required' });
      return;
    }
    const report = {
      id: `rep-${Date.now()}`,
      targetType: targetType === 'event' ? ('event' as const) : ('article' as const),
      targetId,
      targetTitle: targetTitle || targetId,
      reason: reason.trim().slice(0, 400),
      reporterEmail: req.authUser?.email || 'anonymous-visitor',
      status: 'open' as const,
      createdAt: new Date().toISOString(),
    };
    store.state.reports.unshift(report);
    store.persist();
    res.status(201).json({ report });
  });

  // ── ADMIN ENDPOINTS (RBAC PROTECTED) ──────────────────────────────────────────
  app.get('/api/admin/overview', requireAdmin, (_req, res) => {
    res.json({
      users: store.state.users.map(sanitizeUser),
      categories: store.state.categories,
      newsSources: store.state.newsSources,
      publishers: store.state.publishers,
      advertisements: store.state.advertisements,
      reports: store.state.reports,
      apiLogs: store.state.apiLogs.slice(0, 50),
      failedApiLogs: store.state.apiLogs.filter((l) => !l.ok).slice(0, 30),
      adminLogs: store.state.adminLogs.slice(0, 50),
      settings: {
        ...store.state.settings,
        geminiConfigured: Boolean(getGeminiApiKey()),
        groqBackupConfigured: Boolean(getGroqApiKey()),
        openrouterBackupConfigured: Boolean(getOpenRouterApiKey()),
        cloudflareBackupConfigured: Boolean(getCloudflareWorkersConfig().apiToken),
        guardianKeyConfigured: Boolean(process.env.GUARDIAN_API_KEY),
      },
    });
  });

  app.post('/api/admin/ai-test', requireAdmin, async (_req, res) => {
    try {
      const results = await testAllAiProviders();
      res.json({ testedAt: new Date().toISOString(), results });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'AI provider test failed' });
    }
  });

  app.post('/api/admin/publishers', requireAdmin, (req: AuthenticatedRequest, res) => {
    const body = req.body as Partial<PublisherRecord>;
    if (!body.name?.trim() || !body.countryCode?.trim() || !body.feedUrl?.trim() || !isSafeHttpUrl(body.feedUrl.trim())) {
      res.status(400).json({ error: 'Valid publisher name, countryCode, and http(s) feedUrl are required' });
      return;
    }
    const status: PublisherLifecycleStatus = body.status || 'PENDING_REVIEW';
    const enabled = typeof body.enabled === 'boolean' ? body.enabled : status === 'ACTIVE';
    const pub: PublisherRecord = {
      id: `pub-${Date.now()}`,
      name: body.name.trim(),
      countryCode: body.countryCode.trim().toUpperCase(),
      countryName: body.countryName?.trim() || body.countryCode.trim().toUpperCase(),
      region: body.region || 'Global',
      scope: body.scope || 'national',
      adminRegion: body.adminRegion?.trim() || undefined,
      district: body.district?.trim() || undefined,
      city: body.city?.trim() || undefined,
      municipality: body.municipality?.trim() || undefined,
      category: body.category || 'digital_publisher',
      status: enabled ? 'ACTIVE' : status,
      websiteUrl: body.websiteUrl?.trim() || undefined,
      language: (body.language || 'en').trim().toLowerCase(),
      languageName: body.languageName?.trim() || 'English',
      feedType: body.feedType || 'rss',
      feedUrl: body.feedUrl.trim(),
      permittedMethods: body.permittedMethods || ['Public RSS'],
      reliabilityScore: typeof body.reliabilityScore === 'number' ? Math.min(100, Math.max(10, body.reliabilityScore)) : 80,
      accessRestrictions: body.accessRestrictions?.trim() || 'Public RSS',
      enabled,
      discoveredVia: body.discoveredVia || 'admin-manual',
      lastFetchedAt: null,
      lastStatus: 'pending',
      errorCount: 0,
      articleCount: 0,
    };
    store.state.publishers.unshift(pub);
    store.recordAdminLog(req.authUser!.email, 'ADD_PUBLISHER', `Added ${pub.name} (${pub.countryCode}/${pub.language})`);
    store.persist();
    res.status(201).json({ publisher: pub });
  });

  app.patch('/api/admin/publishers/:id', requireAdmin, (req: AuthenticatedRequest, res) => {
    const pub = store.state.publishers.find((p) => p.id === req.params.id);
    if (!pub) {
      res.status(404).json({ error: 'Publisher not found' });
      return;
    }
    const { enabled, reliabilityScore, status } = req.body as {
      enabled?: boolean;
      reliabilityScore?: number;
      status?: PublisherLifecycleStatus;
    };
    if (status) {
      pub.status = status;
      pub.enabled = status === 'ACTIVE';
    } else if (typeof enabled === 'boolean') {
      pub.enabled = enabled;
      pub.status = enabled ? 'ACTIVE' : 'DISABLED';
    }
    if (typeof reliabilityScore === 'number') pub.reliabilityScore = Math.min(100, Math.max(10, reliabilityScore));
    store.recordAdminLog(req.authUser!.email, 'UPDATE_PUBLISHER', `${pub.name} status=${pub.status} enabled=${pub.enabled}`);
    store.persist();
    res.json({ publisher: pub });
  });

  app.delete('/api/admin/publishers/:id', requireAdmin, (req: AuthenticatedRequest, res) => {
    store.state.publishers = store.state.publishers.filter((p) => p.id !== req.params.id);
    store.recordAdminLog(req.authUser!.email, 'DELETE_PUBLISHER', `Removed publisher ${req.params.id}`);
    store.persist();
    res.json({ ok: true });
  });

  // ── AUTOMATED SOURCE DISCOVERY, VALIDATION & RANKING WEIGHTS ─────────────────
  app.post('/api/admin/sources/discover', requireAdmin, async (req: AuthenticatedRequest, res) => {
    const { countryCode, adminRegion, city, language, autoValidate } = req.body as {
      countryCode?: string;
      adminRegion?: string;
      city?: string;
      language?: string;
      autoValidate?: boolean;
    };
    if (!countryCode?.trim()) {
      res.status(400).json({ error: 'countryCode is required for candidate discovery' });
      return;
    }
    try {
      const summary = await discoverCandidatePublishers({
        countryCode: countryCode.trim().toUpperCase(),
        adminRegion: adminRegion?.trim() || undefined,
        city: city?.trim() || undefined,
        language: language?.trim() || undefined,
        autoValidate: autoValidate !== false,
      });
      store.recordAdminLog(
        req.authUser!.email,
        'SOURCE_DISCOVERY',
        `Discovered ${summary.discoveredCount} candidates for ${countryCode} (verified=${summary.verifiedCount})`
      );
      res.json(summary);
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Discovery failed' });
    }
  });

  app.post('/api/admin/sources/validate-url', requireAdmin, async (req, res) => {
    const { feedUrl, websiteUrl } = req.body as { feedUrl?: string; websiteUrl?: string };
    const target = feedUrl?.trim() || websiteUrl?.trim();
    if (!target || !isSafeHttpUrl(target)) {
      res.status(400).json({ error: 'Valid http(s) feedUrl or websiteUrl is required' });
      return;
    }
    const result = await validatePublisherFeed(target, websiteUrl?.trim());
    res.json({ result });
  });

  app.post('/api/admin/sources/:id/validate', requireAdmin, async (req: AuthenticatedRequest, res) => {
    const pub = store.state.publishers.find((p) => p.id === req.params.id);
    if (!pub) {
      res.status(404).json({ error: 'Publisher not found' });
      return;
    }
    const result = await validatePublisherFeed(pub.feedUrl, pub.websiteUrl);
    const now = new Date().toISOString();
    pub.lastFetchedAt = now;
    if (result.ok) {
      pub.feedUrl = result.feedUrl;
      pub.feedType = result.feedType;
      pub.permittedMethods = result.permittedMethods;
      pub.lastSuccessfulAt = now;
      pub.lastStatus = 'ok';
      pub.status = pub.enabled ? 'ACTIVE' : 'VERIFIED';
      pub.discoveryNotes = result.notes;
    } else {
      pub.lastStatus = 'error';
      pub.errorCount += 1;
      pub.status = 'FAILED';
      pub.enabled = false;
      pub.discoveryNotes = result.notes;
    }
    store.recordAdminLog(req.authUser!.email, 'VALIDATE_SOURCE', `${pub.name}: ${pub.status}`);
    store.persist();
    res.json({ publisher: pub, result });
  });

  app.post('/api/admin/sources/validate-sweep', requireAdmin, async (req: AuthenticatedRequest, res) => {
    const { ids } = req.body as { ids?: string[] };
    const outcomes = await runPublisherValidationSweep(Array.isArray(ids) ? ids : undefined);
    store.recordAdminLog(req.authUser!.email, 'VALIDATE_SWEEP', `Validated ${outcomes.length} candidates`);
    res.json({ count: outcomes.length, outcomes });
  });

  app.patch('/api/admin/sources/:id/status', requireAdmin, (req: AuthenticatedRequest, res) => {
    const pub = store.state.publishers.find((p) => p.id === req.params.id);
    if (!pub) {
      res.status(404).json({ error: 'Publisher not found' });
      return;
    }
    const { status } = req.body as { status?: PublisherLifecycleStatus };
    const allowed: PublisherLifecycleStatus[] = [
      'DISCOVERED',
      'PENDING_REVIEW',
      'VERIFIED',
      'ACTIVE',
      'FAILED',
      'DISABLED',
    ];
    if (!status || !allowed.includes(status)) {
      res.status(400).json({ error: 'Invalid publisher lifecycle status' });
      return;
    }
    pub.status = status;
    pub.enabled = status === 'ACTIVE';
    store.recordAdminLog(req.authUser!.email, 'SOURCE_STATUS', `${pub.name} -> ${status}`);
    store.persist();
    res.json({ publisher: pub });
  });

  app.get('/api/admin/ranking-weights', requireAdmin, (_req, res) => {
    res.json({ weights: store.state.rankingWeights });
  });

  app.put('/api/admin/ranking-weights', requireAdmin, (req: AuthenticatedRequest, res) => {
    const body = req.body as Partial<RankingWeightsConfig>;
    const next: RankingWeightsConfig = {
      geographic: typeof body.geographic === 'number' ? Math.max(0, body.geographic) : store.state.rankingWeights.geographic,
      topic: typeof body.topic === 'number' ? Math.max(0, body.topic) : store.state.rankingWeights.topic,
      freshness: typeof body.freshness === 'number' ? Math.max(0, body.freshness) : store.state.rankingWeights.freshness,
      quality: typeof body.quality === 'number' ? Math.max(0, body.quality) : store.state.rankingWeights.quality,
      localImpact: typeof body.localImpact === 'number' ? Math.max(0, body.localImpact) : store.state.rankingWeights.localImpact,
      corroboration: typeof body.corroboration === 'number' ? Math.max(0, body.corroboration) : store.state.rankingWeights.corroboration,
    };
    const total = Object.values(next).reduce((a, b) => a + b, 0);
    if (total <= 0) {
      res.status(400).json({ error: 'Sum of ranking weights must be greater than zero' });
      return;
    }
    // Normalize cleanly to sum = 1.0
    store.state.rankingWeights = {
      geographic: Number((next.geographic / total).toFixed(4)),
      topic: Number((next.topic / total).toFixed(4)),
      freshness: Number((next.freshness / total).toFixed(4)),
      quality: Number((next.quality / total).toFixed(4)),
      localImpact: Number((next.localImpact / total).toFixed(4)),
      corroboration: Number((next.corroboration / total).toFixed(4)),
    };
    store.recordAdminLog(req.authUser!.email, 'UPDATE_RANKING_WEIGHTS', JSON.stringify(store.state.rankingWeights));
    store.persist();
    res.json({ weights: store.state.rankingWeights });
  });

  app.patch('/api/admin/categories/:id', requireAdmin, (req: AuthenticatedRequest, res) => {
    const cat = store.state.categories.find((c) => c.id === req.params.id);
    if (!cat) {
      res.status(404).json({ error: 'Category not found' });
      return;
    }
    const { enabled, description } = req.body as { enabled?: boolean; description?: string };
    if (typeof enabled === 'boolean') cat.enabled = enabled;
    if (typeof description === 'string') cat.description = description.trim();
    store.recordAdminLog(req.authUser!.email, 'UPDATE_CATEGORY', `${cat.name} enabled=${cat.enabled}`);
    store.persist();
    res.json({ category: cat });
  });

  app.patch('/api/admin/sources/:id', requireAdmin, (req: AuthenticatedRequest, res) => {
    const src = store.state.newsSources.find((s) => s.id === req.params.id);
    if (!src) {
      res.status(404).json({ error: 'Source not found' });
      return;
    }
    const { enabled } = req.body as { enabled?: boolean };
    if (typeof enabled === 'boolean') src.enabled = enabled;
    store.recordAdminLog(req.authUser!.email, 'UPDATE_SOURCE', `${src.name} enabled=${src.enabled}`);
    store.persist();
    res.json({ source: src });
  });

  app.post('/api/admin/ads', requireAdmin, (req: AuthenticatedRequest, res) => {
    const { title, sponsor, description, targetUrl, placement } = req.body as {
      title?: string;
      sponsor?: string;
      description?: string;
      targetUrl?: string;
      placement?: 'sidebar' | 'feed' | 'banner';
    };
    if (!title?.trim() || !sponsor?.trim() || !targetUrl?.trim() || !isSafeHttpUrl(targetUrl.trim())) {
      res.status(400).json({ error: 'Valid title, sponsor, and http(s) targetUrl are required' });
      return;
    }
    const ad = {
      id: `ad-${Date.now()}`,
      title: title.trim(),
      sponsor: sponsor.trim(),
      description: (description || '').trim(),
      targetUrl: targetUrl.trim(),
      placement: placement || 'sidebar',
      active: true,
      clicks: 0,
      impressions: 0,
      createdAt: new Date().toISOString(),
    };
    store.state.advertisements.unshift(ad);
    store.recordAdminLog(req.authUser!.email, 'CREATE_AD', `Created ad "${ad.title}"`);
    store.persist();
    res.status(201).json({ advertisement: ad });
  });

  app.patch('/api/admin/ads/:id', requireAdmin, (req: AuthenticatedRequest, res) => {
    const ad = store.state.advertisements.find((a) => a.id === req.params.id);
    if (!ad) {
      res.status(404).json({ error: 'Advertisement not found' });
      return;
    }
    const { active } = req.body as { active?: boolean };
    if (typeof active === 'boolean') ad.active = active;
    store.recordAdminLog(req.authUser!.email, 'TOGGLE_AD', `Ad "${ad.title}" active=${ad.active}`);
    store.persist();
    res.json({ advertisement: ad });
  });

  app.delete('/api/admin/ads/:id', requireAdmin, (req: AuthenticatedRequest, res) => {
    store.state.advertisements = store.state.advertisements.filter((a) => a.id !== req.params.id);
    store.recordAdminLog(req.authUser!.email, 'DELETE_AD', `Deleted ad ${req.params.id}`);
    store.persist();
    res.json({ ok: true });
  });

  app.patch('/api/admin/reports/:id', requireAdmin, (req: AuthenticatedRequest, res) => {
    const rep = store.state.reports.find((r) => r.id === req.params.id);
    if (!rep) {
      res.status(404).json({ error: 'Report not found' });
      return;
    }
    const { status } = req.body as { status?: 'open' | 'resolved' | 'dismissed' };
    if (status === 'open' || status === 'resolved' || status === 'dismissed') {
      rep.status = status;
    }
    store.recordAdminLog(req.authUser!.email, 'UPDATE_REPORT', `Report ${rep.id} -> ${rep.status}`);
    store.persist();
    res.json({ report: rep });
  });

  app.put('/api/admin/settings', requireAdmin, (req: AuthenticatedRequest, res) => {
    const { fetchIntervalMinutes, enableAiClassification, retentionDays } = req.body as {
      fetchIntervalMinutes?: number;
      enableAiClassification?: boolean;
      retentionDays?: number;
    };
    if (typeof fetchIntervalMinutes === 'number' && fetchIntervalMinutes >= 1 && fetchIntervalMinutes <= 120) {
      store.state.settings.fetchIntervalMinutes = fetchIntervalMinutes;
    }
    if (typeof enableAiClassification === 'boolean') {
      store.state.settings.enableAiClassification = enableAiClassification;
    }
    if (typeof retentionDays === 'number' && retentionDays >= 1 && retentionDays <= 365) {
      store.state.settings.retentionDays = retentionDays;
    }
    store.recordAdminLog(req.authUser!.email, 'UPDATE_SETTINGS', JSON.stringify(store.state.settings));
    store.persist();
    res.json({ settings: store.state.settings });
  });

  return app;
}
