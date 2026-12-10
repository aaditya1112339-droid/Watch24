import crypto from 'crypto';
import { XMLParser } from 'fast-xml-parser';
import { store } from '../store.js';
import { getAllCountries } from './countryData.js';
import type {
  PublisherCategory,
  PublisherLifecycleStatus,
  PublisherRecord,
} from '../../src/types/watch24.js';

const xmlParser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: '@_',
  removeNSPrefix: true,
});

// Shared serialized GDELT request throttler (GDELT DOC 2.0 enforces max 1 request / 5 seconds)
const GDELT_MIN_INTERVAL_MS = 5200;
let lastGdeltCallAt = 0;
let gdeltQueueTail: Promise<unknown> = Promise.resolve();

export async function scheduleGdeltFetch<T = unknown>(
  url: string,
  timeoutMs = 6500
): Promise<{ ok: boolean; status: number; data: T | null; error?: string }> {
  const task = gdeltQueueTail.then(async () => {
    const elapsed = Date.now() - lastGdeltCallAt;
    if (elapsed < GDELT_MIN_INTERVAL_MS) {
      await new Promise((resolve) => setTimeout(resolve, GDELT_MIN_INTERVAL_MS - elapsed));
    }
    lastGdeltCallAt = Date.now();

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const resp = await fetch(url, {
        signal: controller.signal,
        headers: { 'User-Agent': 'Watch24-Global-Intelligence/2.0' },
      });
      clearTimeout(timer);
      const text = await resp.text();
      if (!resp.ok) {
        return { ok: false, status: resp.status, data: null, error: `GDELT HTTP ${resp.status}` };
      }
      const trimmed = text.trim();
      if (!trimmed.startsWith('{') && !trimmed.startsWith('[')) {
        return {
          ok: false,
          status: 429,
          data: null,
          error: trimmed.slice(0, 140) || 'GDELT non-JSON response',
        };
      }
      return { ok: true, status: 200, data: JSON.parse(trimmed) as T };
    } catch (err) {
      clearTimeout(timer);
      return {
        ok: false,
        status: 503,
        data: null,
        error: err instanceof Error ? err.message : 'GDELT request failed',
      };
    }
  });

  gdeltQueueTail = task.catch(() => {});
  return task;
}

export interface FeedValidationResult {
  ok: boolean;
  status: PublisherLifecycleStatus;
  feedUrl: string;
  websiteUrl?: string;
  feedType: 'rss' | 'atom' | 'sitemap';
  detectedTitle?: string;
  detectedLanguage?: string;
  itemCount: number;
  latestArticleDate: string | null;
  isRecent: boolean;
  httpStatus: number;
  permittedMethods: string[];
  notes: string;
}

function stripTags(raw: string): string {
  return raw
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

async function probeSingleFeedXml(
  feedUrl: string,
  timeoutMs = 5500
): Promise<{
  ok: boolean;
  httpStatus: number;
  feedType: 'rss' | 'atom' | 'sitemap';
  title?: string;
  language?: string;
  itemCount: number;
  latestArticleDate: string | null;
  error?: string;
}> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const resp = await fetch(feedUrl, {
      signal: controller.signal,
      headers: { 'User-Agent': 'Watch24-Source-Validator/2.0' },
    });
    clearTimeout(timer);
    if (!resp.ok) {
      return {
        ok: false,
        httpStatus: resp.status,
        feedType: 'rss',
        itemCount: 0,
        latestArticleDate: null,
        error: `HTTP ${resp.status}`,
      };
    }
    const body = await resp.text();
    const trimmed = body.trim();
    if (!trimmed.startsWith('<') || (!trimmed.includes('<rss') && !trimmed.includes('<feed') && !trimmed.includes('<RDF') && !trimmed.includes('<urlset'))) {
      return {
        ok: false,
        httpStatus: resp.status,
        feedType: 'rss',
        itemCount: 0,
        latestArticleDate: null,
        error: 'Response is not valid RSS, Atom, or XML sitemap',
      };
    }

    const parsed = xmlParser.parse(body) as {
      rss?: { channel?: { title?: string; language?: string; item?: unknown } };
      RDF?: { channel?: { title?: string }; item?: unknown };
      feed?: { title?: string; '@_xml:lang'?: string; entry?: unknown };
      urlset?: { url?: unknown };
    };

    let feedType: 'rss' | 'atom' | 'sitemap' = 'rss';
    let title: string | undefined;
    let language: string | undefined;
    let rawItems: unknown = null;

    if (parsed?.rss?.channel) {
      feedType = 'rss';
      title = parsed.rss.channel.title ? stripTags(String(parsed.rss.channel.title)) : undefined;
      language = parsed.rss.channel.language ? String(parsed.rss.channel.language).trim() : undefined;
      rawItems = parsed.rss.channel.item;
    } else if (parsed?.RDF) {
      feedType = 'rss';
      title = parsed.RDF.channel?.title ? stripTags(String(parsed.RDF.channel.title)) : undefined;
      rawItems = parsed.RDF.item;
    } else if (parsed?.feed) {
      feedType = 'atom';
      title = parsed.feed.title ? stripTags(String(parsed.feed.title)) : undefined;
      language = parsed.feed['@_xml:lang'];
      rawItems = parsed.feed.entry;
    } else if (parsed?.urlset) {
      feedType = 'sitemap';
      rawItems = parsed.urlset.url;
    }

    const items = Array.isArray(rawItems) ? rawItems : rawItems ? [rawItems] : [];
    let latestMs = 0;
    for (const item of items.slice(0, 15) as Array<Record<string, unknown>>) {
      const rawDate =
        item.pubDate ||
        item.updated ||
        item.published ||
        item.date ||
        (item.news as { publication_date?: string } | undefined)?.publication_date ||
        item.lastmod;
      if (rawDate) {
        const ms = new Date(String(rawDate)).getTime();
        if (!Number.isNaN(ms) && ms > latestMs) latestMs = ms;
      }
    }

    return {
      ok: items.length > 0,
      httpStatus: resp.status,
      feedType,
      title,
      language,
      itemCount: items.length,
      latestArticleDate: latestMs > 0 ? new Date(latestMs).toISOString() : null,
      error: items.length === 0 ? 'Feed XML returned 0 items' : undefined,
    };
  } catch (err) {
    clearTimeout(timer);
    return {
      ok: false,
      httpStatus: 0,
      feedType: 'rss',
      itemCount: 0,
      latestArticleDate: null,
      error: err instanceof Error ? err.message : 'Network error',
    };
  }
}

async function discoverFeedLinksFromHomepage(homepageUrl: string): Promise<string[]> {
  const candidates = new Set<string>();
  const normalizedBase = homepageUrl.replace(/\/+$/, '');
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);
  try {
    const resp = await fetch(normalizedBase, {
      signal: controller.signal,
      headers: { 'User-Agent': 'Watch24-Source-Discovery/2.0' },
    });
    clearTimeout(timer);
    if (resp.ok) {
      const html = await resp.text();
      const linkRegex = /<link[^>]+rel=["'][^"']*alternate[^"']*["'][^>]*>/gi;
      let match: RegExpExecArray | null;
      while ((match = linkRegex.exec(html)) !== null) {
        const tag = match[0];
        if (!/rss|atom|xml/i.test(tag)) continue;
        const hrefMatch = /href=["']([^"']+)["']/i.exec(tag);
        if (hrefMatch?.[1]) {
          try {
            const abs = new URL(hrefMatch[1], normalizedBase).toString();
            candidates.add(abs);
          } catch {
            // ignore invalid href
          }
        }
      }
    }
  } catch {
    clearTimeout(timer);
  }

  for (const suffix of ['/feed', '/feed/', '/rss', '/rss.xml', '/feeds', '/atom.xml']) {
    candidates.add(`${normalizedBase}${suffix}`);
  }
  return Array.from(candidates).slice(0, 8);
}

async function checkNewsSitemap(homepageUrl: string): Promise<string | null> {
  const normalizedBase = homepageUrl.replace(/\/+$/, '');
  for (const path of ['/news-sitemap.xml', '/sitemap_news.xml', '/sitemap-news.xml']) {
    const probe = await probeSingleFeedXml(`${normalizedBase}${path}`, 4000);
    if (probe.ok) return `${normalizedBase}${path}`;
  }
  return null;
}

export async function validatePublisherFeed(
  feedOrSiteUrl: string,
  explicitWebsiteUrl?: string
): Promise<FeedValidationResult> {
  const cleanUrl = feedOrSiteUrl.trim();
  let baseOrigin = explicitWebsiteUrl;
  try {
    if (!baseOrigin) baseOrigin = new URL(cleanUrl).origin;
  } catch {
    return {
      ok: false,
      status: 'FAILED',
      feedUrl: cleanUrl,
      feedType: 'rss',
      itemCount: 0,
      latestArticleDate: null,
      isRecent: false,
      httpStatus: 0,
      permittedMethods: [],
      notes: 'Invalid URL format.',
    };
  }

  // 1. Direct probe if URL looks like a feed or test explicit URL first
  const direct = await probeSingleFeedXml(cleanUrl);
  if (direct.ok) {
    const isRecent = direct.latestArticleDate
      ? Date.now() - new Date(direct.latestArticleDate).getTime() <= 1000 * 60 * 60 * 24 * 30
      : true;
    const permittedMethods = [direct.feedType === 'atom' ? 'Public Atom' : 'Public RSS'];
    return {
      ok: true,
      status: 'VERIFIED',
      feedUrl: cleanUrl,
      websiteUrl: baseOrigin,
      feedType: direct.feedType,
      detectedTitle: direct.title,
      detectedLanguage: direct.language,
      itemCount: direct.itemCount,
      latestArticleDate: direct.latestArticleDate,
      isRecent,
      httpStatus: direct.httpStatus,
      permittedMethods,
      notes: `Verified ${direct.feedType.toUpperCase()} (${direct.itemCount} items).${
        direct.latestArticleDate ? ` Latest item: ${direct.latestArticleDate.slice(0, 10)}.` : ''
      }`,
    };
  }

  // 2. HTML <link rel="alternate"> + common feed endpoint autodiscovery from website origin
  const discoveredFeeds = await discoverFeedLinksFromHomepage(baseOrigin);
  for (const candidateUrl of discoveredFeeds) {
    if (candidateUrl === cleanUrl) continue;
    const probe = await probeSingleFeedXml(candidateUrl);
    if (probe.ok) {
      const isRecent = probe.latestArticleDate
        ? Date.now() - new Date(probe.latestArticleDate).getTime() <= 1000 * 60 * 60 * 24 * 30
        : true;
      return {
        ok: true,
        status: 'VERIFIED',
        feedUrl: candidateUrl,
        websiteUrl: baseOrigin,
        feedType: probe.feedType,
        detectedTitle: probe.title,
        detectedLanguage: probe.language,
        itemCount: probe.itemCount,
        latestArticleDate: probe.latestArticleDate,
        isRecent,
        httpStatus: probe.httpStatus,
        permittedMethods: [probe.feedType === 'atom' ? 'Public Atom' : 'Public RSS'],
        notes: `Autodiscovered ${probe.feedType.toUpperCase()} at ${candidateUrl} (${probe.itemCount} items).`,
      };
    }
  }

  // 3. Check permitted news sitemap
  const sitemapUrl = await checkNewsSitemap(baseOrigin);
  if (sitemapUrl) {
    return {
      ok: true,
      status: 'VERIFIED',
      feedUrl: sitemapUrl,
      websiteUrl: baseOrigin,
      feedType: 'sitemap',
      itemCount: 1,
      latestArticleDate: null,
      isRecent: true,
      httpStatus: 200,
      permittedMethods: ['News Sitemap'],
      notes: `No public RSS/Atom found, but verified permitted XML news sitemap at ${sitemapUrl}.`,
    };
  }

  return {
    ok: false,
    status: 'FAILED',
    feedUrl: cleanUrl,
    websiteUrl: baseOrigin,
    feedType: 'rss',
    itemCount: 0,
    latestArticleDate: null,
    isRecent: false,
    httpStatus: direct.httpStatus,
    permittedMethods: [],
    notes: `Validation failed (${direct.error || 'no reachable RSS/Atom/news sitemap'}).`,
  };
}

function inferPublisherCategory(name: string, domain: string): PublisherCategory {
  const t = `${name} ${domain}`.toLowerCase();
  if (/gov\.|.gov|radio nepal|gorkhapatra|rising nepal|pib\.gov|press information/.test(t)) return 'official_government';
  if (/tv|television|cnn|bbc|ndtv|geo\.tv|amu\.tv|imagekhabar|kantipur tv|bbs\.bt|nhk/.test(t)) return 'tv_news';
  if (/radio|fm|ujyaalo|npr/.test(t)) return 'radio_newsroom';
  if (/biz|finance|economy|economynext|mint|abhiyan|lankabusiness|tbsnews|financial/.test(t)) return 'business_financial';
  if (/times|post|hindu|dawn|tribune|star|patrika|annapurna|nagarik|daily/.test(t)) return 'national_newspaper';
  if (/pokhara|biratnagar|birgunj|hetauda|jhapa|butwal|sudur|mumbai|delhi|chennai/.test(t)) return 'local_newspaper';
  return 'digital_publisher';
}

// Curated authentic regional directories (used ONLY as discovery candidates requiring validation — NEVER blindly activated)
const DIRECTORY_CANDIDATES: Array<{
  name: string;
  websiteUrl: string;
  countryCode: string;
  countryName: string;
  adminRegion?: string;
  city?: string;
  language: string;
  languageName: string;
  category: PublisherCategory;
}> = [
  {
    name: 'Khabarhub Nepali',
    websiteUrl: 'https://www.khabarhub.com',
    countryCode: 'NP',
    countryName: 'Nepal',
    adminRegion: 'Bagmati',
    city: 'Kathmandu',
    language: 'ne',
    languageName: 'Nepali',
    category: 'digital_publisher',
  },
  {
    name: 'Makalu Khabar English',
    websiteUrl: 'https://english.makalukhabar.com',
    countryCode: 'NP',
    countryName: 'Nepal',
    adminRegion: 'Bagmati',
    city: 'Kathmandu',
    language: 'en',
    languageName: 'English',
    category: 'digital_publisher',
  },
  {
    name: 'Pardafas English',
    websiteUrl: 'https://english.pardafas.com',
    countryCode: 'NP',
    countryName: 'Nepal',
    adminRegion: 'Bagmati',
    city: 'Kathmandu',
    language: 'en',
    languageName: 'English',
    category: 'digital_publisher',
  },
  {
    name: 'NepalNews',
    websiteUrl: 'https://nepalnews.com',
    countryCode: 'NP',
    countryName: 'Nepal',
    adminRegion: 'Bagmati',
    city: 'Kathmandu',
    language: 'en',
    languageName: 'English',
    category: 'digital_publisher',
  },
  {
    name: 'Shilapatra',
    websiteUrl: 'https://shilapatra.com',
    countryCode: 'NP',
    countryName: 'Nepal',
    adminRegion: 'Bagmati',
    city: 'Kathmandu',
    language: 'ne',
    languageName: 'Nepali',
    category: 'digital_publisher',
  },
  {
    name: 'Thaha Khabar',
    websiteUrl: 'https://thahakhabar.com',
    countryCode: 'NP',
    countryName: 'Nepal',
    adminRegion: 'Bagmati',
    city: 'Kathmandu',
    language: 'ne',
    languageName: 'Nepali',
    category: 'digital_publisher',
  },
  {
    name: 'The Indian Express',
    websiteUrl: 'https://indianexpress.com',
    countryCode: 'IN',
    countryName: 'India',
    adminRegion: 'Delhi',
    city: 'New Delhi',
    language: 'en',
    languageName: 'English',
    category: 'national_newspaper',
  },
  {
    name: 'Dhaka Tribune',
    websiteUrl: 'https://www.dhakatribune.com',
    countryCode: 'BD',
    countryName: 'Bangladesh',
    adminRegion: 'Dhaka',
    city: 'Dhaka',
    language: 'en',
    languageName: 'English',
    category: 'national_newspaper',
  },
  {
    name: 'Daily Mirror Sri Lanka',
    websiteUrl: 'https://www.dailymirror.lk',
    countryCode: 'LK',
    countryName: 'Sri Lanka',
    adminRegion: 'Western Province',
    city: 'Colombo',
    language: 'en',
    languageName: 'English',
    category: 'national_newspaper',
  },
];

export interface DiscoveryRunSummary {
  discoveredCount: number;
  verifiedCount: number;
  failedCount: number;
  skippedExistingCount: number;
  candidates: PublisherRecord[];
  providersUsed: string[];
}

export async function discoverCandidatePublishers(options: {
  countryCode: string;
  adminRegion?: string;
  city?: string;
  language?: string;
  autoValidate?: boolean;
}): Promise<DiscoveryRunSummary> {
  const countries = await getAllCountries();
  const country = countries.find((c) => c.code.toUpperCase() === options.countryCode.toUpperCase());
  const countryName = country?.name || options.countryCode.toUpperCase();
  const region = country?.region === 'Oceania' ? 'Oceania' : country?.region || 'Asia';

  const existingHosts = new Set<string>();
  for (const p of store.state.publishers) {
    try {
      existingHosts.add(new URL(p.websiteUrl || p.feedUrl).hostname.replace(/^www\./, '').toLowerCase());
    } catch {
      // ignore
    }
  }

  const providersUsed: string[] = [];
  const rawCandidates: Array<{
    name: string;
    websiteUrl: string;
    adminRegion?: string;
    city?: string;
    language: string;
    languageName: string;
    category: PublisherCategory;
    discoveredVia: string;
  }> = [];

  // Provider 1: Curated authentic directory candidates matching requested country/city
  const dirMatches = DIRECTORY_CANDIDATES.filter(
    (d) =>
      d.countryCode.toUpperCase() === options.countryCode.toUpperCase() &&
      (!options.city || !d.city || d.city.toLowerCase().includes(options.city.toLowerCase()) || d.category === 'national_newspaper' || d.category === 'digital_publisher')
  );
  if (dirMatches.length > 0) {
    providersUsed.push('Regional Publisher Directory');
    for (const d of dirMatches) {
      rawCandidates.push({
        name: d.name,
        websiteUrl: d.websiteUrl,
        adminRegion: options.adminRegion || d.adminRegion,
        city: options.city || d.city,
        language: d.language,
        languageName: d.languageName,
        category: d.category,
        discoveredVia: 'regional-directory',
      });
    }
  }

  // Provider 2: Live GDELT DOC 2.0 domain discovery for target country / province / city
  const searchTerms = [
    options.city ? `"${options.city}"` : null,
    options.adminRegion ? `"${options.adminRegion}"` : null,
    `"${countryName}"`,
  ].filter(Boolean);
  const query = searchTerms.length > 0 ? searchTerms.slice(0, 2).join(' AND ') : `"${countryName}"`;
  const gdeltUrl = `https://api.gdeltproject.org/api/v2/doc/doc?query=${encodeURIComponent(query)}&mode=ArtList&maxrecords=35&format=json&sort=DateDesc`;

  const gdeltRes = await scheduleGdeltFetch<{
    articles?: Array<{ domain?: string; language?: string; sourcecountry?: string }>;
  }>(gdeltUrl);

  if (gdeltRes.ok && gdeltRes.data?.articles) {
    providersUsed.push('GDELT DOC 2.0 Domain Discovery');
    const seenDomains = new Set<string>();
    for (const a of gdeltRes.data.articles) {
      const domain = a.domain?.trim().replace(/^www\./, '').toLowerCase();
      if (!domain || seenDomains.has(domain) || existingHosts.has(domain)) continue;
      if (domain.includes('youtube.com') || domain.includes('facebook.com') || domain.includes('twitter.com') || domain.includes('msn.com')) continue;
      seenDomains.add(domain);

      const prettyName = domain
        .split('.')[0]
        .replace(/[-_]/g, ' ')
        .replace(/\b\w/g, (c) => c.toUpperCase());

      rawCandidates.push({
        name: `${prettyName} (${domain})`,
        websiteUrl: `https://${domain}`,
        adminRegion: options.adminRegion,
        city: options.city || country?.capital,
        language: (options.language || a.language || 'en').slice(0, 2).toLowerCase(),
        languageName: a.language || 'English',
        category: inferPublisherCategory(prettyName, domain),
        discoveredVia: 'gdelt-doc-2',
      });
      if (seenDomains.size >= 6) break;
    }
  }

  let skippedExistingCount = 0;
  let verifiedCount = 0;
  let failedCount = 0;
  const addedCandidates: PublisherRecord[] = [];

  for (const cand of rawCandidates) {
    let host = '';
    try {
      host = new URL(cand.websiteUrl).hostname.replace(/^www\./, '').toLowerCase();
    } catch {
      continue;
    }
    if (existingHosts.has(host)) {
      skippedExistingCount++;
      continue;
    }
    existingHosts.add(host);

    let status: PublisherLifecycleStatus = 'DISCOVERED';
    let feedUrl = cand.websiteUrl;
    let feedType: PublisherRecord['feedType'] = 'rss';
    let permittedMethods = ['Website Discovery'];
    let discoveryNotes = `Candidate identified via ${cand.discoveredVia}; pending feed validation.`;
    let lastStatus: 'ok' | 'error' | 'pending' = 'pending';

    if (options.autoValidate !== false) {
      const val = await validatePublisherFeed(cand.websiteUrl, cand.websiteUrl);
      if (val.ok) {
        status = 'VERIFIED'; // Never auto-ACTIVE until human/admin review confirms
        feedUrl = val.feedUrl;
        feedType = val.feedType;
        permittedMethods = val.permittedMethods;
        discoveryNotes = `${val.notes} Awaiting Admin activation to ACTIVE.`;
        lastStatus = 'ok';
        verifiedCount++;
      } else {
        status = 'PENDING_REVIEW';
        discoveryNotes = `${val.notes} Kept in PENDING_REVIEW for manual feed URL or GDELT/sitemap routing.`;
        lastStatus = 'error';
        failedCount++;
      }
    }

    const idHash = crypto.createHash('sha1').update(host).digest('hex').slice(0, 8);
    const record: PublisherRecord = {
      id: `pub-disc-${options.countryCode.toLowerCase()}-${idHash}`,
      name: cand.name,
      countryCode: options.countryCode.toUpperCase(),
      countryName,
      region,
      scope: options.city ? 'local' : options.adminRegion ? 'regional' : 'national',
      adminRegion: cand.adminRegion,
      city: cand.city,
      category: cand.category,
      status,
      websiteUrl: cand.websiteUrl,
      language: cand.language,
      languageName: cand.languageName,
      feedType,
      feedUrl,
      permittedMethods,
      reliabilityScore: status === 'VERIFIED' ? 80 : 72,
      accessRestrictions:
        status === 'VERIFIED'
          ? `${permittedMethods.join(', ')} verified; awaiting Admin approval`
          : 'Candidate discovered; needs feed verification',
      enabled: false, // Directory discovery NEVER auto-activates
      discoveredVia: cand.discoveredVia,
      discoveryNotes,
      lastFetchedAt: new Date().toISOString(),
      lastSuccessfulAt: status === 'VERIFIED' ? new Date().toISOString() : null,
      lastStatus,
      errorCount: status === 'VERIFIED' ? 0 : 1,
      articleCount: 0,
    };

    store.state.publishers.push(record);
    addedCandidates.push(record);
  }

  if (addedCandidates.length > 0) {
    store.persist();
  }

  return {
    discoveredCount: addedCandidates.length,
    verifiedCount,
    failedCount,
    skippedExistingCount,
    candidates: addedCandidates,
    providersUsed,
  };
}

export async function runPublisherValidationSweep(
  targetIds?: string[]
): Promise<Array<{ id: string; name: string; previousStatus?: PublisherLifecycleStatus; result: FeedValidationResult }>> {
  const candidates = store.state.publishers.filter((p) => {
    if (targetIds && targetIds.length > 0) return targetIds.includes(p.id);
    return p.status === 'DISCOVERED' || p.status === 'PENDING_REVIEW';
  });

  const outcomes: Array<{
    id: string;
    name: string;
    previousStatus?: PublisherLifecycleStatus;
    result: FeedValidationResult;
  }> = [];

  for (const pub of candidates.slice(0, 12)) {
    const previousStatus = pub.status;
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
    outcomes.push({ id: pub.id, name: pub.name, previousStatus, result });
  }

  if (outcomes.length > 0) {
    store.persist();
  }
  return outcomes;
}
