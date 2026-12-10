import crypto from 'crypto';
import { XMLParser } from 'fast-xml-parser';
import { store } from '../store.js';
import { BASELINE_COUNTRIES, getAllCountries } from './countryData.js';
import { getNaturalDisasters } from './disasterService.js';
import { detectSubnationalImpact } from './geoHierarchy.js';
import { expandMultilingualQuery, scoreArticleAgainstQuery } from './multilingualSearch.js';
import { scheduleGdeltFetch } from './sourceDiscovery.js';
import type {
  CountryProfile,
  GlobalEvent,
  NewsArticle,
  NewsCategory,
  NewsScope,
  PublisherRecord,
  ReportingOriginType,
  SeverityLevel,
} from '../../src/types/watch24.js';

const xmlParser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: '@_',
  removeNSPrefix: true,
});

let cachedArticles: NewsArticle[] = [];
let cachedEvents: GlobalEvent[] = [];
let lastNewsFetch = 0;
let collectionInProgress: Promise<void> | null = null;
const locationHydrationCache = new Map<string, number>();

function stripHtml(text: string): string {
  return text
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

function classifyArticleHeuristic(
  title: string,
  desc: string,
  scopeHint?: NewsScope
): { category: NewsCategory; severity: SeverityLevel } {
  const t = `${title} ${desc}`.toLowerCase();
  let category: NewsCategory =
    scopeHint === 'local'
      ? 'Local city news'
      : scopeHint === 'regional'
      ? 'Regional news'
      : 'National headlines';

  if (/(earthquake|flood|cyclone|hurricane|typhoon|tsunami|wildfire|landslide|volcano|terremoto|gempa|banjir|भूकम्प|बाढी|पहिरो|地震)/.test(t)) {
    category = 'Natural disasters';
  } else if (/(police|crime|arrest|fire brigade|rescue|accident|security alert|curfew|प्रहरी|सुरक्षा|दुर्घटना)/.test(t)) {
    category = 'Public safety';
  } else if (/(highway|airport|airline|railway|train|metro|traffic|bus service|flight|यातायात|विमानस्थल|सडक)/.test(t)) {
    category = 'Transportation';
  } else if (/(hydropower|bridge|dam|water supply|power grid|transmission line|tunnel|infrastructure|जलविद्युत|पूर्वाधार|खानेपानी)/.test(t)) {
    category = 'Infrastructure';
  } else if (/(climate change|glacier|monsoon pattern|emissions|carbon|heatwave|जलवायु|हिमनदी)/.test(t)) {
    category = 'Climate';
  } else if (/(ai |artificial intelligence|software|cyber|chip|semiconductor|robot|quantum|tecnologia|प्रविधि|技術)/.test(t)) {
    category = 'Technology';
  } else if (/(nasa|space|rocket|orbit|physics|biology|astronomy|scientific|researchers|genome)/.test(t)) {
    category = 'Science';
  } else if (/(wildlife|deforestation|environment|pollution|river conservation|medio ambiente|वातावरण)/.test(t)) {
    category = 'Environment';
  } else if (/(diplomacy|treaty|nato|united nations|sanctions|border|summit|ceasefire|foreign minister|conflict|war)/.test(t)) {
    category = 'International relations';
  } else if (/(gdp|inflation|central bank|interest rate|recession|imf|world bank|tariff|currency|budget|economy|अर्थतन्त्र|बजेट|economia|経済)/.test(t)) {
    category = 'Economy';
  } else if (/(market|stock|nepse|sensex|merger|startup|company|earnings|corporate|trade|oil price|retail|business)/.test(t)) {
    category = 'Business';
  } else if (/(vaccine|hospital|who |disease|health|medical|cancer|outbreak|dengue|clinic|स्वास्थ्य|अस्पताल|salud|saude)/.test(t)) {
    category = 'Health';
  } else if (/(school|university|students|education|literacy|curriculum|campus|exam|शिक्षा|विश्वविद्यालय|educacion|教育)/.test(t)) {
    category = 'Education';
  } else if (/(world cup|olympic|football|soccer|cricket|tennis|championship|nba|f1|athlete|खेलकुद|क्रिकेट|deportes)/.test(t)) {
    category = 'Sports';
  } else if (/(heritage|temple|festival|jatra|dashain|tihar|literature|museum|culture|संस्कृति|चाडपर्व|जात्रा)/.test(t)) {
    category = 'Culture';
  } else if (/(municipality notice|ward office|civic drive|community event|town hall|local fair|समुदाय|वडा)/.test(t)) {
    category = 'Community events';
  } else if (/(film|movie|oscar|grammy|celebrity|music|actor|cinema|album)/.test(t)) {
    category = 'Entertainment';
  } else if (/(election|parliament|president|prime minister|senate|congress|protest|government|minister|mayor|संसद|सरकार|निर्वाचन)/.test(t)) {
    category = 'Politics';
  }

  let severity: SeverityLevel = 'Minor';
  if (/(evacuate|killed|dead|emergency|magnitude [6-9]|catastrophic|war|missile|airstrike|massive protest|tsunami warning|red alert)/.test(t)) {
    severity = 'Major';
  } else if (/(protest|strike|flood|earthquake|landslide|sanction|tension|crisis|outbreak|wildfire|cyclone|warning|terremoto|बाढी|पहिरो)/.test(t)) {
    severity = 'Moderate';
  }

  return { category, severity };
}

function inferGeoFromCountries(
  text: string,
  allCountries: CountryProfile[],
  fallback?: { code: string; name: string; region: GlobalEvent['region']; lat: number; lng: number }
): {
  countryCode: string;
  countryName: string;
  region: GlobalEvent['region'];
  lat: number;
  lng: number;
} {
  const lower = text.toLowerCase();
  for (const c of BASELINE_COUNTRIES) {
    if (lower.includes(c.name.toLowerCase()) || (c.capital && lower.includes(c.capital.toLowerCase()))) {
      return {
        countryCode: c.code,
        countryName: c.name,
        region: c.region === 'Oceania' ? 'Oceania' : c.region,
        lat: c.lat,
        lng: c.lng,
      };
    }
  }

  for (const c of allCountries) {
    if (c.name.length >= 4 && lower.includes(c.name.toLowerCase())) {
      return {
        countryCode: c.code,
        countryName: c.name,
        region: c.region === 'Oceania' ? 'Oceania' : c.region,
        lat: c.lat,
        lng: c.lng,
      };
    }
  }

  if (fallback && fallback.code !== 'GLOBAL') {
    return {
      countryCode: fallback.code,
      countryName: fallback.name,
      region: fallback.region,
      lat: fallback.lat,
      lng: fallback.lng,
    };
  }

  return {
    countryCode: 'GL',
    countryName: 'International',
    region: 'Europe',
    lat: 20,
    lng: 10,
  };
}

function makeArticleId(url: string, title: string): string {
  return crypto.createHash('sha1').update(`${url}|${title}`).digest('hex').slice(0, 14);
}

function parseGdeltDate(seendate?: string): string {
  if (!seendate) return new Date().toISOString();
  const m = /^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})Z?$/.exec(seendate.trim());
  if (m) {
    return new Date(`${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}:${m[6]}Z`).toISOString();
  }
  const d = new Date(seendate);
  return Number.isNaN(d.getTime()) ? new Date().toISOString() : d.toISOString();
}

function inferReportingType(
  title: string,
  desc: string,
  pub?: PublisherRecord
): ReportingOriginType {
  if (pub?.category === 'official_government' || pub?.category === 'public_broadcaster') {
    return 'official';
  }
  const combined = `${title} ${desc}`.toLowerCase();
  if (/(reuters|associated press|\(ap\)|afp|pti|ani news|rss nepal|xinhua|syndicated|wire report)/.test(combined)) {
    return 'syndicated';
  }
  return 'original';
}

function calculateImportance(article: {
  publishedAt: string;
  severity: SeverityLevel;
  reliabilityScore?: number;
  sourceCount: number;
  countryCode?: string;
  localImpactScore?: number;
}): number {
  const ageHours = Math.max(0, (Date.now() - new Date(article.publishedAt).getTime()) / 3600000);
  const recencyScore = Math.max(5, 32 - ageHours * 1.25);
  const severityScore = article.severity === 'Major' ? 28 : article.severity === 'Moderate' ? 18 : 9;
  const reliabilityScore = ((article.reliabilityScore ?? 78) / 100) * 18;
  const clusterScore = Math.min(12, article.sourceCount * 3);
  const impactBonus = Math.min(5, Math.round((article.localImpactScore ?? 0) / 20));
  const geoScore = article.countryCode && article.countryCode !== 'GL' ? 4 : 2;
  return Math.min(99, Math.round(recencyScore + severityScore + reliabilityScore + clusterScore + impactBonus + geoScore));
}

function extractImageFromRssItem(item: Record<string, unknown>): string | undefined {
  const thumb = item.thumbnail as { '@_url'?: string } | Array<{ '@_url'?: string }> | undefined;
  const mediaContent = item.content as { '@_url'?: string } | Array<{ '@_url'?: string }> | undefined;
  const enclosure = item.enclosure as { '@_url'?: string } | undefined;

  const firstThumb = Array.isArray(thumb) ? thumb[0]?.['@_url'] : thumb?.['@_url'];
  const firstMedia = Array.isArray(mediaContent) ? mediaContent[0]?.['@_url'] : mediaContent?.['@_url'];
  const candidate = firstThumb || firstMedia || enclosure?.['@_url'];
  if (candidate && candidate.startsWith('http')) return candidate;

  const descRaw = String(item.description || '');
  const imgMatch = /<img[^>]+src=["'](https?:\/\/[^"']+)["']/i.exec(descRaw);
  return imgMatch?.[1];
}

async function fetchPublisherRss(pub: PublisherRecord, allCountries: CountryProfile[]): Promise<NewsArticle[]> {
  const start = Date.now();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);
  try {
    const resp = await fetch(pub.feedUrl, {
      signal: controller.signal,
      headers: { 'User-Agent': 'Watch24-Global-Intelligence/2.0' },
    });
    clearTimeout(timer);
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
    const xml = await resp.text();
    const parsed = xmlParser.parse(xml) as {
      rss?: { channel?: { item?: Array<Record<string, unknown>> | Record<string, unknown> } };
      RDF?: { item?: Array<Record<string, unknown>> | Record<string, unknown> };
      feed?: { entry?: Array<Record<string, unknown>> | Record<string, unknown> };
    };

    const rawItems =
      parsed?.rss?.channel?.item ||
      parsed?.RDF?.item ||
      parsed?.feed?.entry;
    const items = Array.isArray(rawItems) ? rawItems : rawItems ? [rawItems] : [];

    const countryMatch = allCountries.find((c) => c.code === pub.countryCode);
    const fallbackGeo =
      pub.countryCode !== 'GLOBAL'
        ? {
            code: pub.countryCode,
            name: pub.countryName,
            region: (pub.region === 'Global' ? 'Asia' : pub.region) as GlobalEvent['region'],
            lat: countryMatch?.lat ?? 20,
            lng: countryMatch?.lng ?? 0,
          }
        : undefined;

    const articles: NewsArticle[] = [];
    for (const item of items.slice(0, 8)) {
      const title = stripHtml(String(item.title || ''));
      const linkObj = item.link as string | { '@_href'?: string } | undefined;
      const url = typeof linkObj === 'string' ? linkObj.trim() : String(linkObj?.['@_href'] || '').trim();
      const desc = stripHtml(String(item.description || item.summary || ''));
      if (!title || !url.startsWith('http')) continue;

      const pubDateRaw = item.pubDate || item.updated || item.published || item.date;
      const pubDate = pubDateRaw ? new Date(String(pubDateRaw)) : new Date();
      const publishedAt = Number.isNaN(pubDate.getTime()) ? new Date().toISOString() : pubDate.toISOString();

      const geo =
        pub.scope === 'national' || pub.scope === 'local'
          ? fallbackGeo
            ? {
                countryCode: fallbackGeo.code,
                countryName: fallbackGeo.name,
                region: fallbackGeo.region,
                lat: fallbackGeo.lat,
                lng: fallbackGeo.lng,
              }
            : inferGeoFromCountries(`${title} ${desc}`, allCountries)
          : inferGeoFromCountries(`${title} ${desc}`, allCountries, fallbackGeo);

      const subGeo = detectSubnationalImpact(title, desc, geo.countryCode, {
        adminRegion: pub.adminRegion,
        city: pub.city,
        scope: pub.scope,
      });

      const resolvedScope: NewsScope =
        subGeo.scopeHint ||
        (pub.scope === 'local' && subGeo.affectedCities.length > 0 ? 'local' : pub.scope);

      const classified = classifyArticleHeuristic(title, desc, resolvedScope);
      const reportingType = inferReportingType(title, desc, pub);

      const art: NewsArticle = {
        id: makeArticleId(url, title),
        title,
        url,
        publisher: pub.name,
        publisherId: pub.id,
        publishedAt,
        language: pub.languageName,
        languageCode: pub.language,
        description: desc || `${pub.name} (${pub.countryName}) reporting.`,
        imageUrl: extractImageFromRssItem(item),
        countryCode: geo.countryCode,
        countryName: geo.countryName,
        adminRegion: subGeo.adminRegion || pub.adminRegion,
        district: pub.district,
        city: subGeo.city || pub.city,
        municipality: pub.municipality,
        affectedRegions: subGeo.affectedRegions,
        affectedCities: subGeo.affectedCities,
        localImpactScore: subGeo.localImpactScore,
        scope: resolvedScope,
        region: geo.region,
        category: classified.category,
        severity: classified.severity,
        importanceScore: 0,
        reliabilityScore: pub.reliabilityScore,
        sourceCount: 1,
        corroborationCount: 1,
        reportingType,
        lat: subGeo.lat ?? geo.lat,
        lng: subGeo.lng ?? geo.lng,
        sourceFeed: `${pub.name} RSS`,
      };
      art.importanceScore = calculateImportance(art);
      articles.push(art);
    }

    store.updateSourceStatus(pub.id, 'ok');
    store.updatePublisherArticleCount(pub.id, articles.length);
    store.recordApiLog({
      source: pub.name,
      endpoint: new URL(pub.feedUrl).hostname,
      status: 200,
      ok: true,
      latencyMs: Date.now() - start,
    });
    return articles;
  } catch (err) {
    clearTimeout(timer);
    store.updateSourceStatus(pub.id, 'error');
    store.recordApiLog({
      source: pub.name,
      endpoint: pub.feedUrl,
      status: 503,
      ok: false,
      latencyMs: Date.now() - start,
      errorMessage: err instanceof Error ? err.message : 'Publisher RSS failed',
    });
    return [];
  }
}

async function fetchGdeltGlobalBalanced(allCountries: CountryProfile[]): Promise<NewsArticle[]> {
  // Use serialized GDELT queue to respect GDELT's 1-request-per-5s rate limit:
  // Query 1: Global balanced events across continents; Query 2: South Asia & Nepal regional coverage (including Karnali/Surkhet)
  const queries = [
    '(economy OR election OR earthquake OR technology OR health OR flood OR summit)',
    '(Nepal OR Karnali OR Surkhet OR Pokhara OR Kathmandu OR Bhutan OR Maldives OR Bangladesh OR "Sri Lanka" OR Mumbai)',
  ];

  const results: NewsArticle[] = [];
  for (const rawQ of queries) {
    const start = Date.now();
    const url = `https://api.gdeltproject.org/api/v2/doc/doc?query=${encodeURIComponent(rawQ)}&mode=ArtList&maxrecords=30&format=json&sort=DateDesc`;
    const gdeltRes = await scheduleGdeltFetch<{
      articles?: Array<{
        url: string;
        title: string;
        seendate: string;
        socialimage?: string;
        domain?: string;
        language?: string;
        sourcecountry?: string;
      }>;
    }>(url, 6500);

    if (!gdeltRes.ok || !gdeltRes.data) {
      store.updateSourceStatus('src-gdelt', 'error');
      store.recordApiLog({
        source: 'GDELT Project DOC 2.0',
        endpoint: 'api.gdeltproject.org/api/v2/doc/doc',
        status: gdeltRes.status,
        ok: false,
        latencyMs: Date.now() - start,
        errorMessage: gdeltRes.error || 'GDELT fetch failed',
      });
      continue;
    }

    store.updateSourceStatus('src-gdelt', 'ok');
    store.recordApiLog({
      source: 'GDELT Project DOC 2.0',
      endpoint: 'api.gdeltproject.org/api/v2/doc/doc',
      status: 200,
      ok: true,
      latencyMs: Date.now() - start,
    });

    for (const a of gdeltRes.data.articles || []) {
      if (!a.title || !a.url) continue;
      const title = stripHtml(a.title);
      const sourceCountry = a.sourcecountry || '';
      const matchedSourceCountry = allCountries.find(
        (c) => c.name.toLowerCase() === sourceCountry.toLowerCase()
      );
      const geo = inferGeoFromCountries(
        `${title} ${sourceCountry}`,
        allCountries,
        matchedSourceCountry
          ? {
              code: matchedSourceCountry.code,
              name: matchedSourceCountry.name,
              region: matchedSourceCountry.region === 'Oceania' ? 'Oceania' : matchedSourceCountry.region,
              lat: matchedSourceCountry.lat,
              lng: matchedSourceCountry.lng,
            }
          : undefined
      );
      const subGeo = detectSubnationalImpact(title, sourceCountry, geo.countryCode);
      const resolvedScope: NewsScope = subGeo.scopeHint || 'global';
      const { category, severity } = classifyArticleHeuristic(title, '', resolvedScope);
      const publisher = a.domain ? a.domain.replace(/^www\./, '') : 'GDELT Source';
      const publishedAt = parseGdeltDate(a.seendate);
      const langName = a.language || 'English';

      const item: NewsArticle = {
        id: makeArticleId(a.url, title),
        title,
        url: a.url,
        publisher,
        publishedAt,
        language: langName,
        languageCode: langName.slice(0, 2).toLowerCase(),
        description: `${publisher} coverage (${sourceCountry || geo.countryName}). Click source link for full article.`,
        imageUrl: a.socialimage && a.socialimage.startsWith('http') ? a.socialimage : undefined,
        countryCode: geo.countryCode,
        countryName: geo.countryName,
        adminRegion: subGeo.adminRegion,
        city: subGeo.city,
        affectedRegions: subGeo.affectedRegions,
        affectedCities: subGeo.affectedCities,
        localImpactScore: subGeo.localImpactScore,
        scope: resolvedScope,
        region: geo.region,
        category,
        severity,
        importanceScore: 0,
        reliabilityScore: 82,
        sourceCount: 1,
        corroborationCount: 1,
        reportingType: inferReportingType(title, ''),
        lat: subGeo.lat ?? geo.lat,
        lng: subGeo.lng ?? geo.lng,
        sourceFeed: 'GDELT Multilingual Index',
      };
      item.importanceScore = calculateImportance(item);
      results.push(item);
    }
  }
  return results;
}

async function fetchGuardianArticles(allCountries: CountryProfile[]): Promise<NewsArticle[]> {
  const start = Date.now();
  const apiKey = process.env.GUARDIAN_API_KEY?.trim() || 'test';
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);
  try {
    const url = `https://content.guardianapis.com/search?api-key=${encodeURIComponent(apiKey)}&show-fields=thumbnail,trailText&page-size=12&order-by=newest`;
    const resp = await fetch(url, { signal: controller.signal });
    clearTimeout(timer);
    if (!resp.ok) throw new Error(`Guardian HTTP ${resp.status}`);
    const data = (await resp.json()) as {
      response?: {
        results?: Array<{
          webTitle: string;
          webUrl: string;
          webPublicationDate: string;
          sectionName: string;
          fields?: { thumbnail?: string; trailText?: string };
        }>;
      };
    };

    store.updateSourceStatus('src-guardian', 'ok');
    store.recordApiLog({
      source: 'The Guardian Open Platform',
      endpoint: 'content.guardianapis.com/search',
      status: 200,
      ok: true,
      latencyMs: Date.now() - start,
    });

    return (data.response?.results || []).map((r) => {
      const title = stripHtml(r.webTitle);
      const desc = stripHtml(r.fields?.trailText || '');
      const geo = inferGeoFromCountries(`${title} ${desc}`, allCountries);
      const subGeo = detectSubnationalImpact(title, desc, geo.countryCode);
      const classified = classifyArticleHeuristic(`${r.sectionName} ${title}`, desc, subGeo.scopeHint || 'global');
      const art: NewsArticle = {
        id: makeArticleId(r.webUrl, title),
        title,
        url: r.webUrl,
        publisher: 'The Guardian',
        publishedAt: r.webPublicationDate || new Date().toISOString(),
        language: 'English',
        languageCode: 'en',
        description: desc || `${r.sectionName} reporting from The Guardian.`,
        imageUrl: r.fields?.thumbnail,
        countryCode: geo.countryCode,
        countryName: geo.countryName,
        adminRegion: subGeo.adminRegion,
        city: subGeo.city,
        affectedRegions: subGeo.affectedRegions,
        affectedCities: subGeo.affectedCities,
        localImpactScore: subGeo.localImpactScore,
        scope: subGeo.scopeHint || 'global',
        region: geo.region,
        category: classified.category,
        severity: classified.severity,
        importanceScore: 0,
        reliabilityScore: 92,
        sourceCount: 1,
        corroborationCount: 1,
        reportingType: 'original',
        lat: subGeo.lat ?? geo.lat,
        lng: subGeo.lng ?? geo.lng,
        sourceFeed: 'The Guardian Open Platform',
      };
      art.importanceScore = calculateImportance(art);
      return art;
    });
  } catch (err) {
    clearTimeout(timer);
    store.updateSourceStatus('src-guardian', 'error');
    store.recordApiLog({
      source: 'The Guardian Open Platform',
      endpoint: 'content.guardianapis.com/search',
      status: 503,
      ok: false,
      latencyMs: Date.now() - start,
      errorMessage: err instanceof Error ? err.message : 'Guardian fetch failed',
    });
    return [];
  }
}

function deduplicateArticles(raw: NewsArticle[]): NewsArticle[] {
  const byUrl = new Map<string, NewsArticle>();
  const tokenClusters: Array<{
    tokens: Set<string>;
    article: NewsArticle;
    publishers: Set<string>;
  }> = [];

  const tokenize = (s: string) =>
    new Set(
      s
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .replace(/[^\p{L}\p{N}\s]/gu, ' ')
        .split(/\s+/)
        .filter((w) => w.length >= 3)
    );

  for (const art of raw) {
    const normUrl = art.url.split('?')[0].toLowerCase();
    if (byUrl.has(normUrl)) continue;

    const tokens = tokenize(art.title);
    let duplicateCluster: { tokens: Set<string>; article: NewsArticle; publishers: Set<string> } | null = null;

    for (const cluster of tokenClusters) {
      let overlap = 0;
      for (const tok of tokens) {
        if (cluster.tokens.has(tok)) overlap++;
      }
      const minSize = Math.min(tokens.size, cluster.tokens.size);
      if (minSize >= 3 && overlap / minSize >= 0.65) {
        duplicateCluster = cluster;
        break;
      }
    }

    if (duplicateCluster) {
      const lead = duplicateCluster.article;
      lead.sourceCount += 1;
      duplicateCluster.publishers.add(art.publisher);
      lead.corroborationCount = duplicateCluster.publishers.size;
      if (lead.reportingType !== 'official' && duplicateCluster.publishers.size >= 2) {
        lead.reportingType = art.reportingType === 'syndicated' ? 'syndicated' : 'corroborated';
      }
      lead.importanceScore = calculateImportance(lead);
      if (!lead.imageUrl && art.imageUrl) lead.imageUrl = art.imageUrl;
      continue;
    }

    const clusterId = `cl-${art.id}`;
    art.clusterId = clusterId;
    byUrl.set(normUrl, art);
    tokenClusters.push({
      tokens,
      article: art,
      publishers: new Set([art.publisher]),
    });
  }

  return Array.from(byUrl.values());
}

/**
 * Configurable Location-Aware & Balanced News Ranking Engine:
 * Combines configurable weights (35% geographic relevance, 20% topic, 15% freshness,
 * 15% publisher quality, 10% local impact, 5% independent corroboration)
 * with anti-dominance country/publisher diversity.
 */
function applyBalancedGlobalRanking(articles: NewsArticle[]): NewsArticle[] {
  const countryFrequency = new Map<string, number>();
  const publisherFrequency = new Map<string, number>();

  for (const a of articles) {
    const cc = a.countryCode || 'GL';
    countryFrequency.set(cc, (countryFrequency.get(cc) || 0) + 1);
    publisherFrequency.set(a.publisher, (publisherFrequency.get(a.publisher) || 0) + 1);
  }

  return articles.map((a) => {
    const cc = a.countryCode || 'GL';
    const cCount = countryFrequency.get(cc) || 1;
    const pCount = publisherFrequency.get(a.publisher) || 1;

    const diversityBonus = cc === 'GL' ? -4 : Math.max(-10, 14 - Math.log2(cCount + 1) * 4.5);
    const publisherBalance = Math.max(-8, 8 - Math.log2(pCount + 1) * 3.5);
    const corroborationBonus = Math.min(8, ((a.corroborationCount || 1) - 1) * 3);
    const balancedScore = Math.max(
      10,
      Math.min(99, Math.round(a.importanceScore + diversityBonus + publisherBalance + corroborationBonus))
    );

    return { ...a, balancedScore };
  });
}

function scorePersonalizedRanking(
  article: NewsArticle,
  options: {
    homeCountry?: string;
    adminRegion?: string;
    city?: string;
    interestsSet: Set<string>;
    locationDisabled?: boolean;
  }
): number {
  const w = store.state.rankingWeights || {
    geographic: 0.35,
    topic: 0.20,
    freshness: 0.15,
    quality: 0.15,
    localImpact: 0.10,
    corroboration: 0.05,
  };

  const homeCode = (options.homeCountry || '').toUpperCase();
  const targetRegion = (options.adminRegion || '').toLowerCase();
  const targetCity = (options.city || '').toLowerCase();

  // 1. Geographic relevance (0..100)
  let geoScore = 25;
  if (!options.locationDisabled && homeCode && homeCode !== 'GLOBAL' && homeCode !== 'ALL') {
    const cityMatch =
      targetCity &&
      ((article.city || '').toLowerCase().includes(targetCity) ||
        (article.affectedCities || []).some((c) => c.toLowerCase().includes(targetCity)));
    const regionMatch =
      targetRegion &&
      ((article.adminRegion || '').toLowerCase().includes(targetRegion) ||
        (article.affectedRegions || []).some((r) => r.toLowerCase().includes(targetRegion)));
    const countryMatch = article.countryCode?.toUpperCase() === homeCode;

    if (cityMatch) geoScore = 100;
    else if (regionMatch) geoScore = 84;
    else if (countryMatch) geoScore = 66;
    else if (article.region === 'Asia' && ['NP', 'IN', 'BD', 'PK', 'LK', 'BT', 'MV', 'AF'].includes(homeCode)) {
      geoScore = 40;
    }
  } else {
    geoScore = (article.balancedScore || article.importanceScore) * 0.7;
  }

  // 2. Topic relevance (0..100)
  let topicScore = 40;
  if (options.interestsSet.size > 0) {
    topicScore = options.interestsSet.has(article.category.toLowerCase()) ? 100 : 25;
  }
  if (article.severity === 'Major') topicScore = Math.max(topicScore, 90); // Don't hide breaking major events

  // 3. Freshness (0..100)
  const ageHours = Math.max(0, (Date.now() - new Date(article.publishedAt).getTime()) / 3600000);
  const freshnessScore = Math.max(10, 100 - ageHours * 2.5);

  // 4. Publisher quality (0..100)
  const qualityScore = article.reliabilityScore ?? 78;

  // 5. Local impact (0..100)
  const localImpactScore = article.localImpactScore ?? (article.scope === 'local' ? 75 : 35);

  // 6. Independent corroboration (0..100)
  const corrobCount = article.corroborationCount || article.sourceCount || 1;
  const corroborationScore = Math.min(100, corrobCount * 28);

  return (
    geoScore * w.geographic +
    topicScore * w.topic +
    freshnessScore * w.freshness +
    qualityScore * w.quality +
    localImpactScore * w.localImpact +
    corroborationScore * w.corroboration
  );
}

const SOUTH_ASIA_SET = new Set(['NP', 'IN', 'BD', 'PK', 'LK', 'BT', 'MV', 'AF']);

function normalizeAdminName(name?: string): string {
  return (name || '')
    .toLowerCase()
    .replace(/\s+(province|state|division|territory|region)$/i, '')
    .trim();
}

/**
 * Local-First Priority Cascade Algorithm:
 * Fulfils feed in strict geographic priority order:
 *   1st: Local City / Municipality
 *   2nd: Regional / State / Province
 *   3rd: National / Country (incl. policies affecting localities)
 *   4th: Neighboring / Macro-Region
 *   5th: Worldwide Major Events
 *   6th: General Global Coverage
 * Inside each tier, ranks by configurable 6-factor score + gentle publisher diversity.
 */
function applyLocalFirstCascade(
  articles: NewsArticle[],
  options: {
    homeCountry?: string;
    homeRegionMacro?: string;
    adminRegion?: string;
    city?: string;
    interestsSet: Set<string>;
    locationDisabled?: boolean;
  }
): NewsArticle[] {
  const homeCode = (options.homeCountry || '').trim().toUpperCase();
  const hasLocation = Boolean(!options.locationDisabled && homeCode && homeCode !== 'GLOBAL' && homeCode !== 'ALL');
  const normCity = (options.city || '').trim().toLowerCase();
  const normRegion = normalizeAdminName(options.adminRegion);

  type BucketItem = { article: NewsArticle; score: number };
  const tiers: Record<number, BucketItem[]> = { 5: [], 4: [], 3: [], 2: [], 1: [], 0: [] };

  for (const a of articles) {
    const score = scorePersonalizedRanking(a, options);
    const artCode = (a.countryCode || '').toUpperCase();
    const isSameCountry = hasLocation && artCode === homeCode;
    const isMajorWorld =
      a.severity === 'Major' || a.importanceScore >= 76 || (a.corroborationCount || 1) >= 2;

    let tierRank = 0;
    let feedTier: NewsArticle['feedTier'] = 'global';
    let feedTierLabel = 'Global';

    if (hasLocation) {
      const artCity = (a.city || '').toLowerCase();
      const artCities = (a.affectedCities || []).map((c) => c.toLowerCase());
      const artTitleDesc = `${a.title} ${a.description}`.toLowerCase();

      const cityHit =
        Boolean(normCity) &&
        (isSameCountry || !artCode || artCode === 'UN') &&
        (artCity === normCity ||
          artCity.includes(normCity) ||
          artCities.some((c) => c === normCity || c.includes(normCity)) ||
          (artTitleDesc.includes(normCity) && (a.localImpactScore ?? 60) >= 45));

      const artReg = normalizeAdminName(a.adminRegion);
      const artRegs = (a.affectedRegions || []).map((r) => normalizeAdminName(r));
      const regionHit =
        Boolean(normRegion) &&
        (isSameCountry || !artCode || artCode === 'UN') &&
        (artReg === normRegion ||
          artRegs.some((r) => r === normRegion) ||
          artTitleDesc.includes(normRegion));

      const macroRegionMatch =
        (SOUTH_ASIA_SET.has(homeCode) && SOUTH_ASIA_SET.has(artCode)) ||
        (Boolean(options.homeRegionMacro) &&
          (a.region || '').toLowerCase() === options.homeRegionMacro!.toLowerCase());

      if (cityHit && (a.localImpactScore ?? 60) >= 45) {
        tierRank = 5;
        feedTier = 'local';
        feedTierLabel = `Local · ${options.city}`;
      } else if (regionHit) {
        tierRank = 4;
        feedTier = 'regional';
        feedTierLabel = `Regional · ${options.adminRegion}`;
      } else if (isSameCountry) {
        tierRank = 3;
        feedTier = 'national';
        feedTierLabel = `Country · ${a.countryName || homeCode}`;
      } else if (macroRegionMatch) {
        tierRank = 2;
        feedTier = 'continental';
        feedTierLabel = `Region · ${a.region || 'Neighboring'}`;
      } else if (isMajorWorld) {
        tierRank = 1;
        feedTier = 'world-major';
        feedTierLabel = 'World Major';
      } else {
        tierRank = 0;
        feedTier = 'global';
        feedTierLabel = 'Global';
      }
    } else {
      if (isMajorWorld) {
        tierRank = 1;
        feedTier = 'world-major';
        feedTierLabel = 'World Major';
      } else {
        tierRank = 0;
        feedTier = 'global';
        feedTierLabel = 'Global';
      }
    }

    tiers[tierRank].push({
      article: { ...a, feedTier, feedTierLabel },
      score,
    });
  }

  // Sort each tier by multi-factor score with gentle intra-tier publisher diversity
  const ordered: NewsArticle[] = [];
  for (const rank of [5, 4, 3, 2, 1, 0]) {
    const bucket = tiers[rank].sort((x, y) => y.score - x.score);
    const pubSeen = new Map<string, number>();
    const diversified = bucket
      .map((entry) => {
        const count = (pubSeen.get(entry.article.publisher) || 0) + 1;
        pubSeen.set(entry.article.publisher, count);
        const diversityPenalty = count > 2 ? (count - 2) * 14 : 0;
        return { ...entry, adjusted: entry.score - diversityPenalty };
      })
      .sort((x, y) => y.adjusted - x.adjusted)
      .map((x) => x.article);

    ordered.push(...diversified);
  }

  return ordered;
}

function buildClusteredEvents(
  articles: NewsArticle[],
  disasters: Awaited<ReturnType<typeof getNaturalDisasters>>['disasters'],
  allCountries: CountryProfile[] = BASELINE_COUNTRIES
): GlobalEvent[] {
  const events: GlobalEvent[] = [];

  for (const d of disasters.slice(0, 22)) {
    const matchedCountry =
      allCountries.find((c) => d.countryName.toLowerCase().includes(c.name.toLowerCase())) ||
      BASELINE_COUNTRIES.find((c) => d.countryName.toLowerCase().includes(c.name.toLowerCase()));
    const related = articles
      .filter(
        (a) =>
          a.countryName?.toLowerCase() === (matchedCountry?.name || d.countryName).toLowerCase() ||
          a.title.toLowerCase().includes(d.type.toLowerCase())
      )
      .slice(0, 4);

    const ageHours = (Date.now() - new Date(d.publishedAt).getTime()) / 3600000;
    events.push({
      id: d.id,
      title: d.title,
      description: d.description,
      category: d.type,
      severity: d.severity,
      locationName: d.locationName,
      countryCode: matchedCountry?.code || 'GL',
      countryName: matchedCountry?.name || d.countryName,
      region: matchedCountry?.region === 'Oceania' ? 'Oceania' : matchedCountry?.region || 'Asia',
      lat: d.lat,
      lng: d.lng,
      publishedAt: d.publishedAt,
      firstReportedAt: d.publishedAt,
      updatedAt: d.publishedAt,
      latestUpdateAt: d.publishedAt,
      status: ageHours > 48 ? 'resolved' : related.length >= 2 ? 'active' : 'developing',
      importanceScore: d.severity === 'Major' ? 94 : d.severity === 'Moderate' ? 78 : 60,
      sourceCount: 1 + related.length,
      corroborationCount: 1 + new Set(related.map((r) => r.publisher)).size,
      reportingBreakdown: {
        original: related.filter((r) => r.reportingType === 'original' || r.reportingType === 'corroborated').length,
        syndicated: related.filter((r) => r.reportingType === 'syndicated').length,
        official: 1 + related.filter((r) => r.reportingType === 'official').length,
      },
      agency: d.agency,
      sourceUrl: d.sourceUrl,
      relatedArticles: related,
      isReferenceSnapshot: d.isReferenceSnapshot,
    });
  }

  const newsByGeo = new Map<string, NewsArticle[]>();
  for (const art of articles) {
    if (!art.countryCode || art.countryCode === 'GL' || !art.lat || !art.lng) continue;
    const subKey = art.city || art.adminRegion || art.countryCode;
    const key = `${art.countryCode}-${subKey}-${art.category}`;
    const list = newsByGeo.get(key) || [];
    list.push(art);
    newsByGeo.set(key, list);
  }

  for (const [key, group] of newsByGeo.entries()) {
    const lead = [...group].sort((a, b) => (b.balancedScore || b.importanceScore) - (a.balancedScore || a.importanceScore))[0];
    if (!lead) continue;
    const severity: SeverityLevel =
      group.some((g) => g.severity === 'Major') ? 'Major' : group.some((g) => g.severity === 'Moderate') ? 'Moderate' : 'Minor';
    const jitter = ((key.charCodeAt(key.length - 1) % 5) - 2) * 0.25;

    const times = group.map((g) => new Date(g.publishedAt).getTime()).filter((t) => !Number.isNaN(t));
    const firstReportedAt = times.length ? new Date(Math.min(...times)).toISOString() : lead.publishedAt;
    const latestUpdateAt = times.length ? new Date(Math.max(...times)).toISOString() : lead.publishedAt;
    const distinctPublishers = new Set(group.map((g) => g.publisher)).size;
    const ageHours = (Date.now() - new Date(latestUpdateAt).getTime()) / 3600000;
    const status: GlobalEvent['status'] =
      ageHours > 48 ? 'resolved' : distinctPublishers >= 2 ? 'active' : 'developing';

    events.push({
      id: `evt-${key.toLowerCase().replace(/[^a-z0-9-]/g, '').slice(0, 32)}`,
      title: lead.title,
      description: lead.aiSummary || lead.description,
      category: lead.category,
      severity,
      locationName: lead.city
        ? `${lead.city}${lead.adminRegion ? `, ${lead.adminRegion}` : ''}, ${lead.countryName}`
        : lead.adminRegion
        ? `${lead.adminRegion}, ${lead.countryName}`
        : lead.countryName || 'Global',
      countryCode: lead.countryCode || 'GL',
      countryName: lead.countryName || 'Global',
      adminRegion: lead.adminRegion,
      city: lead.city,
      region: lead.region && lead.region !== 'Global' ? lead.region : 'Europe',
      lat: (lead.lat ?? 20) + jitter,
      lng: (lead.lng ?? 0) + jitter,
      publishedAt: lead.publishedAt,
      firstReportedAt,
      updatedAt: latestUpdateAt,
      latestUpdateAt,
      status,
      importanceScore: Math.min(98, (lead.balancedScore || lead.importanceScore) + group.length * 2),
      sourceCount: group.reduce((sum, g) => sum + (g.sourceCount || 1), 0),
      corroborationCount: distinctPublishers,
      reportingBreakdown: {
        original: group.filter((g) => !g.reportingType || g.reportingType === 'original' || g.reportingType === 'corroborated').length,
        syndicated: group.filter((g) => g.reportingType === 'syndicated').length,
        official: group.filter((g) => g.reportingType === 'official').length,
      },
      agency: lead.publisher,
      sourceUrl: lead.url,
      imageUrl: lead.imageUrl,
      relatedArticles: group.slice(0, 5),
      isReferenceSnapshot: lead.isReferenceSnapshot,
    });
  }

  return events.sort((a, b) => b.importanceScore - a.importanceScore).slice(0, 120);
}

const REFERENCE_FALLBACK_ARTICLES: NewsArticle[] = [
  {
    id: 'ref-global-1',
    title: 'Global Multilingual Feed Snapshot — Connect to Live GDELT & Regional RSS Feeds',
    url: 'https://www.gdeltproject.org/',
    publisher: 'GDELT Project (Reference Snapshot)',
    publishedAt: new Date(Date.now() - 1800 * 1000).toISOString(),
    language: 'English',
    languageCode: 'en',
    description: 'Reference snapshot shown when outbound access to external RSS/GDELT endpoints is unavailable in this sandbox.',
    countryCode: 'CH',
    countryName: 'Switzerland',
    scope: 'global',
    region: 'Europe',
    category: 'International relations',
    severity: 'Moderate',
    importanceScore: 76,
    balancedScore: 76,
    reliabilityScore: 84,
    sourceCount: 1,
    corroborationCount: 1,
    reportingType: 'official',
    lat: 46.8182,
    lng: 8.2275,
    sourceFeed: 'Reference Snapshot',
    isReferenceSnapshot: true,
  },
];

export async function runNewsCollection(force = false): Promise<void> {
  const now = Date.now();
  const ttlMs = (store.state.settings.fetchIntervalMinutes || 5) * 60 * 1000;
  if (!force && cachedArticles.length > 0 && now - lastNewsFetch < ttlMs) {
    return;
  }
  if (collectionInProgress) {
    return collectionInProgress;
  }

  collectionInProgress = (async () => {
    try {
      const allCountries = await getAllCountries();
      const enabledGlobalSources = new Set(store.state.newsSources.filter((s) => s.enabled).map((s) => s.id));
      const enabledPublishers = store.state.publishers.filter(
        (p) => p.enabled && (p.feedType === 'rss' || p.feedType === 'atom')
      );

      const tasks: Array<Promise<NewsArticle[]>> = [];
      if (enabledGlobalSources.has('src-gdelt')) tasks.push(fetchGdeltGlobalBalanced(allCountries));
      if (enabledGlobalSources.has('src-guardian')) tasks.push(fetchGuardianArticles(allCountries));
      for (const pub of enabledPublishers) {
        tasks.push(fetchPublisherRss(pub, allCountries));
      }

      const [results, disasterBundle] = await Promise.all([Promise.all(tasks), getNaturalDisasters(force)]);

      const deduped = deduplicateArticles(results.flat());
      if (deduped.length > 0) {
        const balanced = applyBalancedGlobalRanking(deduped).sort(
          (a, b) => (b.balancedScore || b.importanceScore) - (a.balancedScore || a.importanceScore)
        );
        cachedArticles = balanced;
        cachedEvents = buildClusteredEvents(balanced, disasterBundle.disasters, allCountries);
        lastNewsFetch = Date.now();
      } else if (cachedArticles.length === 0) {
        cachedArticles = REFERENCE_FALLBACK_ARTICLES;
        cachedEvents = buildClusteredEvents(REFERENCE_FALLBACK_ARTICLES, disasterBundle.disasters, allCountries);
        lastNewsFetch = Date.now();
      }
    } finally {
      collectionInProgress = null;
    }
  })();

  return collectionInProgress;
}

async function ensureLocationCoverage(
  countryCode: string,
  city: string | undefined,
  allCountries: CountryProfile[]
): Promise<void> {
  const code = countryCode.trim().toUpperCase();
  if (!code || code === 'GLOBAL' || code === 'ALL') return;

  const cleanCity = (city || '').trim();
  const cacheKey = `${code}:${cleanCity.toLowerCase()}`;
  const now = Date.now();
  const lastRun = locationHydrationCache.get(cacheKey) || 0;
  if (now - lastRun < 10 * 60 * 1000) return;

  const countryMatches = cachedArticles.filter((a) => a.countryCode?.toUpperCase() === code).length;
  const cityMatches = cleanCity
    ? cachedArticles.filter(
        (a) =>
          (a.city || '').toLowerCase().includes(cleanCity.toLowerCase()) ||
          (a.affectedCities || []).some((c) => c.toLowerCase().includes(cleanCity.toLowerCase()))
      ).length
    : 999;

  if (countryMatches >= 10 && cityMatches >= 3) {
    locationHydrationCache.set(cacheKey, now);
    return;
  }

  const countryProfile = allCountries.find((c) => c.code.toUpperCase() === code);
  if (!countryProfile) return;

  locationHydrationCache.set(cacheKey, now);

  try {
    const tasks: Array<Promise<NewsArticle[]>> = [];
    if (countryMatches < 10) {
      tasks.push(fetchCountrySpecificNews(countryProfile));
    }

    if (cleanCity && cityMatches < 3) {
      tasks.push(
        (async () => {
          const url = `https://api.gdeltproject.org/api/v2/doc/doc?query=${encodeURIComponent(
            `"${cleanCity}" "${countryProfile.name}"`
          )}&mode=ArtList&maxrecords=12&format=json&sort=DateDesc`;
          const gRes = await scheduleGdeltFetch<{
            articles?: Array<{
              url: string;
              title: string;
              seendate: string;
              socialimage?: string;
              domain?: string;
              language?: string;
            }>;
          }>(url, 4800);
          if (!gRes.ok || !gRes.data) return [];
          return (gRes.data.articles || [])
            .filter((a) => a.title && a.url)
            .map((a) => {
              const title = stripHtml(a.title);
              const subGeo = detectSubnationalImpact(title, '', countryProfile.code, {
                city: cleanCity,
                scope: 'local',
              });
              const { category, severity } = classifyArticleHeuristic(title, '', 'local');
              const publisher = a.domain ? a.domain.replace(/^www\./, '') : 'GDELT Local Index';
              const art: NewsArticle = {
                id: makeArticleId(a.url, title),
                title,
                url: a.url,
                publisher,
                publishedAt: parseGdeltDate(a.seendate),
                language: a.language || 'English',
                languageCode: (a.language || 'en').slice(0, 2).toLowerCase(),
                description: `${publisher} local reporting for ${cleanCity}, ${countryProfile.name}.`,
                imageUrl: a.socialimage && a.socialimage.startsWith('http') ? a.socialimage : undefined,
                countryCode: countryProfile.code,
                countryName: countryProfile.name,
                adminRegion: subGeo.adminRegion,
                city: subGeo.city || cleanCity,
                affectedRegions: subGeo.affectedRegions,
                affectedCities: Array.from(new Set([cleanCity, ...subGeo.affectedCities])),
                localImpactScore: Math.max(72, subGeo.localImpactScore),
                scope: 'local',
                region: countryProfile.region === 'Oceania' ? 'Oceania' : countryProfile.region,
                category,
                severity,
                importanceScore: 78,
                reliabilityScore: 80,
                sourceCount: 1,
                corroborationCount: 1,
                reportingType: inferReportingType(title, ''),
                lat: subGeo.lat ?? countryProfile.lat,
                lng: subGeo.lng ?? countryProfile.lng,
                sourceFeed: `GDELT Local Index (${cleanCity})`,
              };
              art.importanceScore = calculateImportance(art);
              return art;
            });
        })()
      );
    }

    const hydratedGroups = await Promise.all(tasks);
    const additions = hydratedGroups.flat();
    if (additions.length > 0) {
      cachedArticles = applyBalancedGlobalRanking(deduplicateArticles([...cachedArticles, ...additions]));
    }
  } catch {
    // Non-fatal hydration miss
  }
}

export async function getNewsFeed(options?: {
  country?: string;
  adminRegion?: string;
  city?: string;
  localOnly?: boolean;
  locationDisabled?: boolean;
  region?: string;
  language?: string;
  publisher?: string;
  scope?: string;
  category?: string;
  sort?: 'local-first' | 'balanced' | 'latest' | 'important' | 'relevant' | 'country' | 'category';
  q?: string;
  interests?: string[];
  homeCountry?: string;
}): Promise<{
  articles: NewsArticle[];
  isFallbackSnapshot: boolean;
  lastUpdatedAt: string;
}> {
  await runNewsCollection(false);
  const allCountries = await getAllCountries();

  const effectiveHomeCountry = (options?.homeCountry || options?.country || '').trim().toUpperCase();
  if (
    !options?.locationDisabled &&
    effectiveHomeCountry &&
    effectiveHomeCountry !== 'GLOBAL' &&
    effectiveHomeCountry !== 'ALL'
  ) {
    await ensureLocationCoverage(effectiveHomeCountry, options?.city, allCountries);
  }

  const enabledCatNames = new Set(store.state.categories.filter((c) => c.enabled).map((c) => c.name.toLowerCase()));

  let items = cachedArticles.filter((a) => enabledCatNames.has(a.category.toLowerCase()));

  if (options?.country && options.country !== 'ALL' && options.country !== 'GLOBAL') {
    const cQuery = options.country.trim().toLowerCase();
    items = items.filter(
      (a) =>
        a.countryCode?.toLowerCase() === cQuery ||
        a.countryName?.toLowerCase() === cQuery ||
        a.title.toLowerCase().includes(cQuery)
    );
  }

  if (options?.adminRegion && options.adminRegion !== 'All') {
    const rQ = options.adminRegion.trim().toLowerCase();
    items = items.filter(
      (a) =>
        (a.adminRegion || '').toLowerCase().includes(rQ) ||
        (a.affectedRegions || []).some((ar) => ar.toLowerCase().includes(rQ)) ||
        a.title.toLowerCase().includes(rQ) ||
        a.description.toLowerCase().includes(rQ) ||
        // National policy stories explicitly marked as affecting localities/regions remain eligible
        (a.scope === 'national' && (a.localImpactScore || 0) >= 45 && !options?.localOnly)
    );
  }

  if (options?.city && options.city !== 'All') {
    const cityQ = options.city.trim().toLowerCase();
    items = items.filter(
      (a) =>
        (a.city || '').toLowerCase().includes(cityQ) ||
        (a.affectedCities || []).some((ac) => ac.toLowerCase().includes(cityQ)) ||
        a.title.toLowerCase().includes(cityQ) ||
        a.description.toLowerCase().includes(cityQ) ||
        (!options?.localOnly && (a.localImpactScore || 0) >= 50)
    );
  }

  if (options?.region && options.region !== 'All' && options.region !== 'World') {
    const rQ = options.region.toLowerCase();
    items = items.filter((a) => (a.region || '').toLowerCase() === rQ);
  }

  if (options?.language && options.language !== 'All') {
    const lQ = options.language.toLowerCase();
    items = items.filter(
      (a) => a.language.toLowerCase() === lQ || (a.languageCode || '').toLowerCase() === lQ
    );
  }

  if (options?.publisher && options.publisher !== 'All') {
    const pQ = options.publisher.toLowerCase();
    items = items.filter((a) => a.publisher.toLowerCase() === pQ || a.publisherId === options.publisher);
  }

  if (options?.scope && options.scope !== 'All') {
    const sQ = options.scope.toLowerCase();
    items = items.filter((a) => (a.scope || 'global').toLowerCase() === sQ);
  }

  if (options?.category && options.category !== 'All') {
    const catQ = options.category.toLowerCase();
    items = items.filter((a) => a.category.toLowerCase() === catQ);
  }

  if (options?.q && options.q.trim()) {
    const expanded = expandMultilingualQuery(options.q, allCountries, options.homeCountry);
    items = items
      .map((a) => ({ article: a, matchScore: scoreArticleAgainstQuery(a, expanded) }))
      .filter((x) => x.matchScore > 0)
      .sort((a, b) => b.matchScore - a.matchScore)
      .map((x) => x.article);
  } else {
    const interestsSet = new Set((options?.interests || []).map((i) => i.toLowerCase()));
    const homeCountryObj =
      effectiveHomeCountry && effectiveHomeCountry !== 'GLOBAL'
        ? allCountries.find((c) => c.code.toUpperCase() === effectiveHomeCountry)
        : undefined;
    const effectiveSort =
      options?.sort ||
      (effectiveHomeCountry && effectiveHomeCountry !== 'GLOBAL' && !options?.locationDisabled
        ? 'local-first'
        : 'balanced');

    switch (effectiveSort) {
      case 'local-first':
      case 'relevant':
        items = applyLocalFirstCascade(items, {
          homeCountry: effectiveHomeCountry,
          homeRegionMacro: homeCountryObj?.region,
          adminRegion: options?.adminRegion,
          city: options?.city,
          interestsSet,
          locationDisabled: options?.locationDisabled,
        });
        break;
      case 'latest':
        items = [...items].sort((a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime());
        break;
      case 'important':
        items = [...items].sort((a, b) => b.importanceScore - a.importanceScore);
        break;
      case 'country':
        items = [...items].sort((a, b) => (a.countryName || 'ZZZ').localeCompare(b.countryName || 'ZZZ'));
        break;
      case 'category':
        items = [...items].sort((a, b) => a.category.localeCompare(b.category));
        break;
      case 'balanced':
      default:
        items = [...items].sort(
          (a, b) => (b.balancedScore || b.importanceScore) - (a.balancedScore || a.importanceScore)
        );
        break;
    }
  }

  return {
    articles: items,
    isFallbackSnapshot: items.some((i) => i.isReferenceSnapshot),
    lastUpdatedAt: new Date(lastNewsFetch || Date.now()).toISOString(),
  };
}

export async function getGlobalEvents(force = false): Promise<{
  events: GlobalEvent[];
  isFallbackSnapshot: boolean;
  lastUpdatedAt: string;
}> {
  await runNewsCollection(force);
  return {
    events: cachedEvents,
    isFallbackSnapshot: cachedEvents.some((e) => e.isReferenceSnapshot),
    lastUpdatedAt: new Date(lastNewsFetch || Date.now()).toISOString(),
  };
}

export async function fetchCountrySpecificNews(country: CountryProfile): Promise<NewsArticle[]> {
  const allCountries = await getAllCountries();
  const matchingPubs = store.state.publishers.filter(
    (p) => p.enabled && p.countryCode.toUpperCase() === country.code.toUpperCase() && (p.feedType === 'rss' || p.feedType === 'atom')
  );

  const pubArticlesPromise = Promise.all(matchingPubs.map((p) => fetchPublisherRss(p, allCountries)));

  const gdeltPromise = (async (): Promise<NewsArticle[]> => {
    const start = Date.now();
    const terms = [country.name, country.capital, ...(country.nativeNames || []).slice(0, 2)]
      .filter((t) => t && t !== 'N/A' && t.length >= 2)
      .map((t) => `"${t}"`);
    const q = encodeURIComponent(`(${terms.join(' OR ')})`);
    const url = `https://api.gdeltproject.org/api/v2/doc/doc?query=${q}&mode=ArtList&maxrecords=18&format=json&sort=DateDesc`;
    const gdeltRes = await scheduleGdeltFetch<{
      articles?: Array<{
        url: string;
        title: string;
        seendate: string;
        socialimage?: string;
        domain?: string;
        language?: string;
      }>;
    }>(url, 6000);

    if (!gdeltRes.ok || !gdeltRes.data) return [];

    store.recordApiLog({
      source: 'GDELT Universal Country Query',
      endpoint: `api.gdeltproject.org (${country.code})`,
      status: 200,
      ok: true,
      latencyMs: Date.now() - start,
    });

    return (gdeltRes.data.articles || [])
      .filter((a) => a.title && a.url)
      .map((a) => {
        const title = stripHtml(a.title);
        const subGeo = detectSubnationalImpact(title, '', country.code);
        const isCityMatch = Boolean(subGeo.city || (country.capital && title.toLowerCase().includes(country.capital.toLowerCase())));
        const scope: NewsScope = subGeo.scopeHint || (isCityMatch ? 'local' : 'national');
        const { category, severity } = classifyArticleHeuristic(title, '', scope);
        const publisher = a.domain ? a.domain.replace(/^www\./, '') : 'GDELT Source';
        const publishedAt = parseGdeltDate(a.seendate);
        const art: NewsArticle = {
          id: makeArticleId(a.url, title),
          title,
          url: a.url,
          publisher,
          publishedAt,
          language: a.language || 'English',
          languageCode: (a.language || 'en').slice(0, 2).toLowerCase(),
          description: `${publisher} coverage on ${country.name}.`,
          imageUrl: a.socialimage && a.socialimage.startsWith('http') ? a.socialimage : undefined,
          countryCode: country.code,
          countryName: country.name,
          adminRegion: subGeo.adminRegion,
          city: subGeo.city || (isCityMatch ? country.capital : undefined),
          affectedRegions: subGeo.affectedRegions,
          affectedCities: subGeo.affectedCities,
          localImpactScore: subGeo.localImpactScore,
          scope,
          region: country.region === 'Oceania' ? 'Oceania' : country.region,
          category,
          severity,
          importanceScore: 76,
          reliabilityScore: 80,
          sourceCount: 1,
          corroborationCount: 1,
          reportingType: inferReportingType(title, ''),
          lat: subGeo.lat ?? country.lat,
          lng: subGeo.lng ?? country.lng,
          sourceFeed: 'GDELT Multilingual Country Feed',
        };
        art.importanceScore = calculateImportance(art);
        return art;
      });
  })();

  const [pubLists, gdeltList] = await Promise.all([pubArticlesPromise, gdeltPromise]);
  return deduplicateArticles([...pubLists.flat(), ...gdeltList]).sort(
    (a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime()
  );
}

export async function executeMultilingualSearch(
  rawQuery: string,
  countryHintCode?: string
): Promise<{
  articles: NewsArticle[];
  expandedTerms: string[];
  inferredCountryCodes: string[];
}> {
  await runNewsCollection(false);
  const allCountries = await getAllCountries();
  const expanded = expandMultilingualQuery(rawQuery, allCountries, countryHintCode);

  const localMatches = cachedArticles
    .map((a) => ({ article: a, score: scoreArticleAgainstQuery(a, expanded) }))
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .map((x) => x.article);

  if (localMatches.length >= 4 || !rawQuery.trim()) {
    return {
      articles: localMatches,
      expandedTerms: expanded.expandedTerms,
      inferredCountryCodes: expanded.inferredCountryCodes,
    };
  }

  const gdeltTerms = expanded.expandedTerms
    .slice(0, 5)
    .map((t) => (t.includes(' ') ? `"${t}"` : t))
    .join(' OR ');
  const url = `https://api.gdeltproject.org/api/v2/doc/doc?query=${encodeURIComponent(`(${gdeltTerms})`)}&mode=ArtList&maxrecords=15&format=json&sort=DateDesc`;
  const gdeltRes = await scheduleGdeltFetch<{
    articles?: Array<{
      url: string;
      title: string;
      seendate: string;
      socialimage?: string;
      domain?: string;
      language?: string;
      sourcecountry?: string;
    }>;
  }>(url, 6000);

  if (gdeltRes.ok && gdeltRes.data) {
    const gdeltHits: NewsArticle[] = (gdeltRes.data.articles || [])
      .filter((a) => a.title && a.url)
      .map((a) => {
        const title = stripHtml(a.title);
        const geo = inferGeoFromCountries(`${title} ${a.sourcecountry || ''}`, allCountries);
        const subGeo = detectSubnationalImpact(title, a.sourcecountry || '', geo.countryCode);
        const { category, severity } = classifyArticleHeuristic(title, '', subGeo.scopeHint || 'global');
        return {
          id: makeArticleId(a.url, title),
          title,
          url: a.url,
          publisher: a.domain ? a.domain.replace(/^www\./, '') : 'GDELT Source',
          publishedAt: parseGdeltDate(a.seendate),
          language: a.language || 'English',
          languageCode: (a.language || 'en').slice(0, 2).toLowerCase(),
          description: `${a.domain || 'Global Publisher'} (${a.sourcecountry || geo.countryName})`,
          imageUrl: a.socialimage && a.socialimage.startsWith('http') ? a.socialimage : undefined,
          countryCode: geo.countryCode,
          countryName: geo.countryName,
          adminRegion: subGeo.adminRegion,
          city: subGeo.city,
          affectedRegions: subGeo.affectedRegions,
          affectedCities: subGeo.affectedCities,
          localImpactScore: subGeo.localImpactScore,
          scope: subGeo.scopeHint || 'global',
          region: geo.region,
          category,
          severity,
          importanceScore: 72,
          balancedScore: 74,
          reliabilityScore: 80,
          sourceCount: 1,
          corroborationCount: 1,
          reportingType: inferReportingType(title, ''),
          lat: subGeo.lat ?? geo.lat,
          lng: subGeo.lng ?? geo.lng,
          sourceFeed: 'GDELT Live Multilingual Search',
        };
      });

    const merged = deduplicateArticles([...localMatches, ...gdeltHits]);
    return {
      articles: merged,
      expandedTerms: expanded.expandedTerms,
      inferredCountryCodes: expanded.inferredCountryCodes,
    };
  }

  return {
    articles: localMatches,
    expandedTerms: expanded.expandedTerms,
    inferredCountryCodes: expanded.inferredCountryCodes,
  };
}

export function getCachedArticlesSnapshot(): NewsArticle[] {
  return cachedArticles;
}

export function startNewsScheduler(): void {
  runNewsCollection(true).catch(() => {});
  setInterval(() => {
    runNewsCollection(true).catch(() => {});
  }, 1000 * 60 * 5);
}
