import crypto from 'crypto';
import { XMLParser } from 'fast-xml-parser';
import { store } from '../store.js';
import { BASELINE_COUNTRIES, getAllCountries } from './countryData.js';
import { detectSubnationalImpact } from './geoHierarchy.js';
import type {
  CountryProfile,
  NewsCategory,
  SocialPlatform,
  SocialPost,
} from '../../src/types/watch24.js';

const xmlParser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: '@_',
  removeNSPrefix: true,
});

const SOUTH_ASIA_SET = new Set(['NP', 'IN', 'BD', 'PK', 'LK', 'BT', 'MV', 'AF']);

let cachedGlobalSocial: SocialPost[] = [];
let lastSocialFetchAt = 0;
let socialFetchInProgress: Promise<void> | null = null;
const locationSocialCache = new Map<string, { posts: SocialPost[]; fetchedAt: number }>();

function makePostId(platform: SocialPlatform, url: string, content: string): string {
  return `${platform}-${crypto.createHash('sha1').update(`${url}|${content}`).digest('hex').slice(0, 12)}`;
}

function decodeHtmlEntities(text: string): string {
  return text
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&#(\d+);/g, (_m, dec) => {
      const code = Number(dec);
      return Number.isFinite(code) ? String.fromCharCode(code) : '';
    })
    .replace(/&#x([0-9a-f]+);/gi, (_m, hex) => {
      const code = parseInt(hex, 16);
      return Number.isFinite(code) ? String.fromCharCode(code) : '';
    });
}

function stripHtml(text: string): string {
  return decodeHtmlEntities(text)
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function classifySocialCategory(text: string): NewsCategory {
  const t = text.toLowerCase();
  if (/(earthquake|flood|cyclone|hurricane|typhoon|tsunami|wildfire|landslide|volcano|भूकम्प|बाढी|पहिरो)/.test(t)) {
    return 'Natural disasters';
  }
  if (/(police|arrest|rescue|security|attack|missile|strike|curfew|प्रहरी|सुरक्षा)/.test(t)) {
    return 'Public safety';
  }
  if (/(highway|airport|flight|airline|railway|train|metro|traffic|विमानस्थल)/.test(t)) {
    return 'Transportation';
  }
  if (/(ai |artificial intelligence|software|cyber|chip|semiconductor|tech|nvidia|openai|google)/.test(t)) {
    return 'Technology';
  }
  if (/(nasa|space|rocket|orbit|physics|science|research|climate)/.test(t)) {
    return 'Science';
  }
  if (/(diplomacy|treaty|nato|united nations|sanctions|border|summit|ceasefire|war)/.test(t)) {
    return 'International relations';
  }
  if (/(gdp|inflation|central bank|interest rate|imf|tariff|currency|budget|economy|अर्थतन्त्र)/.test(t)) {
    return 'Economy';
  }
  if (/(market|stock|nepse|startup|earnings|trade|oil price|company|business)/.test(t)) {
    return 'Business';
  }
  if (/(vaccine|hospital|disease|health|medical|outbreak|dengue|स्वास्थ्य)/.test(t)) {
    return 'Health';
  }
  if (/(world cup|olympic|football|soccer|cricket|tennis|championship|f1|sports)/.test(t)) {
    return 'Sports';
  }
  if (/(election|parliament|president|prime minister|senate|congress|protest|government|minister|mayor|संसद|सरकार)/.test(t)) {
    return 'Politics';
  }
  return 'National headlines';
}

function inferGeo(
  text: string,
  allCountries: CountryProfile[],
  fallback?: { code: string; name: string; region: SocialPost['region']; lat?: number; lng?: number }
): {
  countryCode: string;
  countryName: string;
  region: SocialPost['region'];
} {
  const lower = text.toLowerCase();
  for (const c of BASELINE_COUNTRIES) {
    if (lower.includes(c.name.toLowerCase()) || (c.capital && lower.includes(c.capital.toLowerCase()))) {
      return {
        countryCode: c.code,
        countryName: c.name,
        region: c.region === 'Oceania' ? 'Oceania' : c.region,
      };
    }
  }
  for (const c of allCountries) {
    if (c.name.length >= 4 && lower.includes(c.name.toLowerCase())) {
      return {
        countryCode: c.code,
        countryName: c.name,
        region: c.region === 'Oceania' ? 'Oceania' : c.region,
      };
    }
  }
  if (fallback && fallback.code !== 'GLOBAL' && fallback.code !== 'GL') {
    return {
      countryCode: fallback.code,
      countryName: fallback.name,
      region: fallback.region || 'Global',
    };
  }
  return {
    countryCode: 'GL',
    countryName: 'Global',
    region: 'Global',
  };
}

function computeEngagementScore(
  publishedAt: string,
  metrics?: SocialPost['metrics'],
  verifiedSource?: boolean,
  isLocationMatch?: boolean
): number {
  const ageHours = Math.max(0.1, (Date.now() - new Date(publishedAt).getTime()) / 3600000);
  const recency = Math.max(8, 48 - ageHours * 2.2);
  const rawEngage =
    (metrics?.likes || 0) * 1 +
    (metrics?.reposts || 0) * 2.4 +
    (metrics?.replies || 0) * 1.6 +
    Math.round((metrics?.views || 0) / 250);
  const engageBoost = rawEngage > 0 ? Math.min(36, Math.round(Math.log10(rawEngage + 1) * 11)) : 14;
  const verifiedBoost = verifiedSource ? 8 : 0;
  const locBoost = isLocationMatch ? 12 : 0;
  return Math.min(100, Math.round(recency + engageBoost + verifiedBoost + locBoost));
}

export function hasXBearerToken(): boolean {
  return Boolean((process.env.X_BEARER_TOKEN || process.env.TWITTER_BEARER_TOKEN || '').trim());
}

// 1. Official X API v2 (when X_BEARER_TOKEN is configured) + Public Live X-Index RSS
async function fetchXDispatches(
  allCountries: CountryProfile[],
  locationHint?: { country?: CountryProfile; adminRegion?: string; city?: string }
): Promise<SocialPost[]> {
  const results: SocialPost[] = [];
  const bearer = (process.env.X_BEARER_TOKEN || process.env.TWITTER_BEARER_TOKEN || '').trim();

  // Official X API v2 path when token is supplied
  if (bearer) {
    try {
      const locTerms = [locationHint?.city, locationHint?.adminRegion, locationHint?.country?.name]
        .filter((v): v is string => Boolean(v && v.trim()))
        .map((v) => `"${v.trim()}"`);
      const q =
        locTerms.length > 0
          ? `(${locTerms.slice(0, 2).join(' OR ')}) (news OR breaking OR update OR alert) -is:retweet`
          : '(breaking OR earthquake OR summit OR economy OR election) -is:retweet lang:en';
      const url = `https://api.twitter.com/2/tweets/search/recent?query=${encodeURIComponent(
        q
      )}&max_results=15&tweet.fields=created_at,public_metrics,lang&expansions=author_id&user.fields=name,username,verified,profile_image_url`;
      const resp = await fetch(url, {
        signal: AbortSignal.timeout(4200),
        headers: {
          Authorization: `Bearer ${bearer}`,
          'User-Agent': 'Watch24-Social-Intelligence/2.0',
        },
      });
      if (resp.ok) {
        const json = (await resp.json()) as {
          data?: Array<{
            id: string;
            text: string;
            author_id?: string;
            created_at?: string;
            public_metrics?: {
              like_count?: number;
              retweet_count?: number;
              reply_count?: number;
              impression_count?: number;
            };
          }>;
          includes?: {
            users?: Array<{
              id: string;
              name: string;
              username: string;
              verified?: boolean;
              profile_image_url?: string;
            }>;
          };
        };
        const userMap = new Map((json.includes?.users || []).map((u) => [u.id, u]));
        for (const t of json.data || []) {
          const author = t.author_id ? userMap.get(t.author_id) : undefined;
          const handle = author?.username ? `@${author.username}` : '@x_dispatch';
          const content = stripHtml(t.text);
          const geo = inferGeo(
            content,
            allCountries,
            locationHint?.country
              ? {
                  code: locationHint.country.code,
                  name: locationHint.country.name,
                  region:
                    locationHint.country.region === 'Oceania'
                      ? 'Oceania'
                      : locationHint.country.region,
                }
              : undefined
          );
          const subGeo = detectSubnationalImpact(content, '', geo.countryCode, {
            adminRegion: locationHint?.adminRegion,
            city: locationHint?.city,
          });
          const publishedAt = t.created_at || new Date().toISOString();
          const metrics = {
            likes: t.public_metrics?.like_count || 0,
            reposts: t.public_metrics?.retweet_count || 0,
            replies: t.public_metrics?.reply_count || 0,
            views: t.public_metrics?.impression_count || 0,
          };
          const urlPost = author?.username
            ? `https://x.com/${author.username}/status/${t.id}`
            : `https://x.com/i/web/status/${t.id}`;
          results.push({
            id: makePostId('x', urlPost, content),
            platform: 'x',
            platformLabel: 'X (Twitter)',
            authorName: author?.name || 'X Dispatch',
            authorHandle: handle,
            authorAvatar: author?.profile_image_url,
            content,
            url: urlPost,
            publishedAt,
            countryCode: geo.countryCode,
            countryName: geo.countryName,
            adminRegion: subGeo.adminRegion || locationHint?.adminRegion,
            city: subGeo.city || locationHint?.city,
            region: geo.region,
            category: classifySocialCategory(content),
            engagementScore: computeEngagementScore(
              publishedAt,
              metrics,
              Boolean(author?.verified),
              Boolean(locationHint?.country)
            ),
            metrics,
            verifiedSource: Boolean(author?.verified),
            isLocationMatch: Boolean(locationHint?.country),
            sourceFeed: 'X API v2',
          });
        }
      }
    } catch {
      // Fall through silently to X-Index RSS
    }
  }

  // Public X-Index RSS queries (always active, zero API key required)
  const queries: Array<{ q: string; isLoc: boolean }> = [];
  if (locationHint?.country) {
    const locTerms = [locationHint.city, locationHint.adminRegion, locationHint.country.name]
      .filter((v): v is string => Boolean(v && v.trim()))
      .slice(0, 3)
      .map((v) => `"${v.trim()}"`);
    if (locTerms.length > 0) {
      queries.push({
        q: `site:x.com (${locTerms.join(' OR ')})`,
        isLoc: true,
      });
    }
  } else {
    queries.push({
      q: 'site:x.com (breaking OR earthquake OR summit OR economy OR Nepal OR India OR technology)',
      isLoc: false,
    });
  }

  for (const queryItem of queries) {
    const start = Date.now();
    try {
      const rssUrl = `https://news.google.com/rss/search?q=${encodeURIComponent(
        queryItem.q
      )}&hl=en-US&gl=US&ceid=US:en`;
      const resp = await fetch(rssUrl, {
        signal: AbortSignal.timeout(4200),
        headers: { 'User-Agent': 'Watch24-Global-Intelligence/2.0' },
      });
      if (!resp.ok) continue;
      const xml = await resp.text();
      const parsed = xmlParser.parse(xml) as {
        rss?: { channel?: { item?: Array<Record<string, unknown>> | Record<string, unknown> } };
      };
      const rawItems = parsed?.rss?.channel?.item;
      const items = Array.isArray(rawItems) ? rawItems : rawItems ? [rawItems] : [];

      for (const item of items.slice(0, 12)) {
        const rawTitle = stripHtml(String(item.title || ''));
        const content = rawTitle.replace(/\s*[-–|]\s*(X|Twitter)\s*$/i, '').trim();
        const url = String(item.link || '').trim();
        if (!content || !url.startsWith('http')) continue;

        const pubDate = item.pubDate ? new Date(String(item.pubDate)) : new Date();
        const publishedAt = Number.isNaN(pubDate.getTime()) ? new Date().toISOString() : pubDate.toISOString();

        const handleMatch = /@([A-Za-z0-9_]{2,20})/.exec(content);
        const authorHandle = handleMatch ? `@${handleMatch[1]}` : '@x_public_wire';

        const fallbackCountry =
          queryItem.isLoc && locationHint?.country
            ? {
                code: locationHint.country.code,
                name: locationHint.country.name,
                region:
                  locationHint.country.region === 'Oceania'
                    ? ('Oceania' as const)
                    : locationHint.country.region,
              }
            : undefined;
        const geo = inferGeo(content, allCountries, fallbackCountry);
        const subGeo = detectSubnationalImpact(content, '', geo.countryCode, {
          adminRegion: queryItem.isLoc ? locationHint?.adminRegion : undefined,
          city: queryItem.isLoc ? locationHint?.city : undefined,
        });

        results.push({
          id: makePostId('x', url, content),
          platform: 'x',
          platformLabel: 'X (Twitter)',
          authorName: handleMatch ? handleMatch[1] : 'X Live Post',
          authorHandle,
          content,
          url,
          publishedAt,
          countryCode: geo.countryCode,
          countryName: geo.countryName,
          adminRegion: subGeo.adminRegion || (queryItem.isLoc ? locationHint?.adminRegion : undefined),
          city: subGeo.city || (queryItem.isLoc ? locationHint?.city : undefined),
          region: geo.region,
          category: classifySocialCategory(content),
          engagementScore: computeEngagementScore(publishedAt, undefined, false, queryItem.isLoc),
          verifiedSource: false,
          isLocationMatch: queryItem.isLoc,
          sourceFeed: 'X Public Index',
        });
      }

      store.recordApiLog({
        source: 'X Social Stream',
        endpoint: queryItem.isLoc ? 'x.com (location index)' : 'x.com (global index)',
        status: 200,
        ok: true,
        latencyMs: Date.now() - start,
      });
    } catch (err) {
      store.recordApiLog({
        source: 'X Social Stream',
        endpoint: 'x.com index',
        status: 503,
        ok: false,
        latencyMs: Date.now() - start,
        errorMessage: err instanceof Error ? err.message : 'X index fetch failed',
      });
    }
  }

  return results;
}

// 1b. Facebook Public News Pages & Dispatches (Location + Global)
async function fetchFacebookDispatches(
  allCountries: CountryProfile[],
  locationHint?: { country?: CountryProfile; adminRegion?: string; city?: string }
): Promise<SocialPost[]> {
  const results: SocialPost[] = [];
  const fbToken = (process.env.FACEBOOK_ACCESS_TOKEN || process.env.FB_ACCESS_TOKEN || '').trim();

  if (fbToken) {
    const pages = ['bbcnews', 'reuters', 'aljazeera', 'nytimes', 'onlinekhabarnews', 'kantipurdaily'];
    await Promise.all(
      pages.map(async (pageId) => {
        try {
          const resp = await fetch(
            `https://graph.facebook.com/v19.0/${encodeURIComponent(
              pageId
            )}/posts?fields=message,created_time,permalink_url,full_picture&limit=4&access_token=${encodeURIComponent(
              fbToken
            )}`,
            { signal: AbortSignal.timeout(3800) }
          );
          if (!resp.ok) return;
          const json = (await resp.json()) as {
            data?: Array<{
              id: string;
              message?: string;
              created_time?: string;
              permalink_url?: string;
              full_picture?: string;
            }>;
          };
          for (const item of json.data || []) {
            const content = stripHtml(item.message || '');
            const url = item.permalink_url || `https://www.facebook.com/${pageId}`;
            if (!content) continue;
            const publishedAt = item.created_time || new Date().toISOString();
            const geo = inferGeo(content, allCountries);
            const subGeo = detectSubnationalImpact(content, '', geo.countryCode);
            results.push({
              id: makePostId('facebook', url, content),
              platform: 'facebook',
              platformLabel: 'Facebook',
              authorName: pageId,
              authorHandle: `fb.com/${pageId}`,
              content,
              url,
              mediaUrl: item.full_picture,
              publishedAt,
              countryCode: geo.countryCode,
              countryName: geo.countryName,
              adminRegion: subGeo.adminRegion,
              city: subGeo.city,
              region: geo.region,
              category: classifySocialCategory(content),
              engagementScore: computeEngagementScore(publishedAt, undefined, true, false),
              verifiedSource: true,
              sourceFeed: 'Facebook Graph API',
            });
          }
        } catch {
          // Non-fatal Graph API miss
        }
      })
    );
  }

  const start = Date.now();
  const isLoc = Boolean(locationHint?.country);
  const locTerms = [locationHint?.city, locationHint?.adminRegion, locationHint?.country?.name]
    .filter((v): v is string => Boolean(v && v.trim()))
    .slice(0, 3)
    .map((v) => `"${v.trim()}"`);

  const q =
    isLoc && locTerms.length > 0
      ? `site:facebook.com (${locTerms.join(' OR ')})`
      : 'site:facebook.com (breaking news OR Nepal OR India OR BBC OR Reuters OR earthquake OR economy)';

  try {
    const rssUrl = `https://news.google.com/rss/search?q=${encodeURIComponent(
      q
    )}&hl=en-US&gl=US&ceid=US:en`;
    const resp = await fetch(rssUrl, {
      signal: AbortSignal.timeout(4200),
      headers: { 'User-Agent': 'Watch24-Global-Intelligence/2.0' },
    });
    if (!resp.ok) return results;
    const xml = await resp.text();
    const parsed = xmlParser.parse(xml) as {
      rss?: { channel?: { item?: Array<Record<string, unknown>> | Record<string, unknown> } };
    };
    const rawItems = parsed?.rss?.channel?.item;
    const items = Array.isArray(rawItems) ? rawItems : rawItems ? [rawItems] : [];

    for (const item of items.slice(0, 12)) {
      const rawTitle = stripHtml(String(item.title || ''));
      const content = rawTitle.replace(/\s*[-–|]\s*Facebook\s*$/i, '').trim();
      const url = String(item.link || '').trim();
      if (!content || !url.startsWith('http')) continue;

      const pubDate = item.pubDate ? new Date(String(item.pubDate)) : new Date();
      const publishedAt = Number.isNaN(pubDate.getTime()) ? new Date().toISOString() : pubDate.toISOString();

      const pageHint = /^([A-Z][A-Za-z0-9 &'.-]{2,28})\s*[-:|]\s*/.exec(content)?.[1];
      const fallbackCountry =
        isLoc && locationHint?.country
          ? {
              code: locationHint.country.code,
              name: locationHint.country.name,
              region:
                locationHint.country.region === 'Oceania'
                  ? ('Oceania' as const)
                  : locationHint.country.region,
            }
          : undefined;
      const geo = inferGeo(content, allCountries, fallbackCountry);
      const subGeo = detectSubnationalImpact(content, '', geo.countryCode, {
        adminRegion: isLoc ? locationHint?.adminRegion : undefined,
        city: isLoc ? locationHint?.city : undefined,
      });

      results.push({
        id: makePostId('facebook', url, content),
        platform: 'facebook',
        platformLabel: 'Facebook',
        authorName: pageHint || 'Facebook News Page',
        authorHandle: pageHint ? `fb/${pageHint.toLowerCase().replace(/\s+/g, '')}` : 'facebook.com',
        content,
        url,
        publishedAt,
        countryCode: geo.countryCode,
        countryName: geo.countryName,
        adminRegion: subGeo.adminRegion || (isLoc ? locationHint?.adminRegion : undefined),
        city: subGeo.city || (isLoc ? locationHint?.city : undefined),
        region: geo.region,
        category: classifySocialCategory(content),
        engagementScore: computeEngagementScore(publishedAt, undefined, false, isLoc),
        verifiedSource: false,
        isLocationMatch: isLoc,
        sourceFeed: 'Facebook Public News Index',
      });
    }

    store.recordApiLog({
      source: 'Facebook News Stream',
      endpoint: isLoc ? 'facebook.com (location index)' : 'facebook.com (global index)',
      status: 200,
      ok: true,
      latencyMs: Date.now() - start,
    });
  } catch (err) {
    store.recordApiLog({
      source: 'Facebook News Stream',
      endpoint: 'facebook.com index',
      status: 503,
      ok: false,
      latencyMs: Date.now() - start,
      errorMessage: err instanceof Error ? err.message : 'Facebook index fetch failed',
    });
  }

  return results;
}

// 2. Bluesky Verified Newsrooms (Public ATProto AppView API, zero key needed)
async function fetchBlueskyDispatches(allCountries: CountryProfile[]): Promise<SocialPost[]> {
  const actors = [
    { actor: 'reuters.com', name: 'Reuters', countryCode: 'GB', countryName: 'United Kingdom', region: 'Europe' as const },
    { actor: 'apnews.com', name: 'Associated Press', countryCode: 'US', countryName: 'United States', region: 'America' as const },
    { actor: 'theguardian.com', name: 'The Guardian', countryCode: 'GB', countryName: 'United Kingdom', region: 'Europe' as const },
    { actor: 'nytimes.com', name: 'The New York Times', countryCode: 'US', countryName: 'United States', region: 'America' as const },
    { actor: 'aljazeera.com', name: 'Al Jazeera English', countryCode: 'QA', countryName: 'Qatar', region: 'Asia' as const },
    { actor: 'npr.org', name: 'NPR', countryCode: 'US', countryName: 'United States', region: 'America' as const },
  ];

  const start = Date.now();
  const batches = await Promise.all(
    actors.map(async (src): Promise<SocialPost[]> => {
      try {
        const resp = await fetch(
          `https://public.api.bsky.app/xrpc/app.bsky.feed.getAuthorFeed?actor=${encodeURIComponent(src.actor)}&limit=5`,
          {
            signal: AbortSignal.timeout(4000),
            headers: { 'User-Agent': 'Watch24-Global-Intelligence/2.0' },
          }
        );
        if (!resp.ok) return [];
        const data = (await resp.json()) as {
          feed?: Array<{
            post?: {
              uri: string;
              author?: { handle?: string; displayName?: string; avatar?: string };
              record?: { text?: string; createdAt?: string };
              embed?: {
                images?: Array<{ thumb?: string; fullsize?: string }>;
                external?: { uri?: string; title?: string; thumb?: string };
              };
              likeCount?: number;
              repostCount?: number;
              replyCount?: number;
            };
          }>;
        };

        const posts: SocialPost[] = [];
        for (const item of data.feed || []) {
          const post = item.post;
          const text = stripHtml(post?.record?.text || '');
          if (!post?.uri || !text) continue;

          const rkey = post.uri.split('/').pop() || '';
          const handle = post.author?.handle || src.actor;
          const postUrl = rkey ? `https://bsky.app/profile/${handle}/post/${rkey}` : `https://bsky.app/profile/${handle}`;
          const mediaUrl =
            post.embed?.images?.[0]?.thumb ||
            post.embed?.images?.[0]?.fullsize ||
            post.embed?.external?.thumb;
          const publishedAt = post.record?.createdAt || new Date().toISOString();
          const metrics = {
            likes: post.likeCount || 0,
            reposts: post.repostCount || 0,
            replies: post.replyCount || 0,
          };

          const geo = inferGeo(text, allCountries, {
            code: src.countryCode,
            name: src.countryName,
            region: src.region,
          });
          const subGeo = detectSubnationalImpact(text, '', geo.countryCode);

          posts.push({
            id: makePostId('bluesky', postUrl, text),
            platform: 'bluesky',
            platformLabel: 'Bluesky',
            authorName: post.author?.displayName || src.name,
            authorHandle: `@${handle}`,
            authorAvatar: post.author?.avatar,
            title: post.embed?.external?.title ? stripHtml(post.embed.external.title) : undefined,
            content: text,
            url: postUrl,
            mediaUrl: mediaUrl && mediaUrl.startsWith('http') ? mediaUrl : undefined,
            publishedAt,
            countryCode: geo.countryCode,
            countryName: geo.countryName,
            adminRegion: subGeo.adminRegion,
            city: subGeo.city,
            region: geo.region,
            category: classifySocialCategory(text),
            engagementScore: computeEngagementScore(publishedAt, metrics, true, false),
            metrics,
            verifiedSource: true,
            sourceFeed: 'Bluesky Verified Newsrooms',
          });
        }
        return posts;
      } catch {
        return [];
      }
    })
  );

  const flat = batches.flat();
  store.recordApiLog({
    source: 'Bluesky Newsrooms',
    endpoint: 'public.api.bsky.app',
    status: flat.length > 0 ? 200 : 503,
    ok: flat.length > 0,
    latencyMs: Date.now() - start,
  });
  return flat;
}

// 3. Mastodon Federated Newsrooms & Trending Stories
async function fetchMastodonDispatches(allCountries: CountryProfile[]): Promise<SocialPost[]> {
  const endpoints = [
    { url: 'https://mastodon.social/api/v1/trends/statuses?limit=10', label: 'Mastodon Trending' },
    { url: 'https://journa.host/api/v1/timelines/public?local=true&limit=10', label: 'Journa.host Journalists' },
    { url: 'https://newsie.social/api/v1/timelines/public?local=true&limit=10', label: 'Newsie.social News' },
  ];

  const start = Date.now();
  const batches = await Promise.all(
    endpoints.map(async (ep): Promise<SocialPost[]> => {
      try {
        const resp = await fetch(ep.url, {
          signal: AbortSignal.timeout(4000),
          headers: { 'User-Agent': 'Watch24-Global-Intelligence/2.0' },
        });
        if (!resp.ok) return [];
        const items = (await resp.json()) as Array<{
          id: string;
          url?: string;
          created_at?: string;
          content?: string;
          language?: string | null;
          reblogs_count?: number;
          favourites_count?: number;
          replies_count?: number;
          account?: {
            username?: string;
            acct?: string;
            display_name?: string;
            avatar?: string;
          };
          media_attachments?: Array<{ preview_url?: string; url?: string }>;
          card?: { title?: string; image?: string };
        }>;

        const posts: SocialPost[] = [];
        for (const st of items) {
          const text = stripHtml(st.content || '');
          const url = st.url || '';
          if (!text || text.length < 24 || !url.startsWith('http')) continue;

          const publishedAt = st.created_at || new Date().toISOString();
          const metrics = {
            likes: st.favourites_count || 0,
            reposts: st.reblogs_count || 0,
            replies: st.replies_count || 0,
          };
          const geo = inferGeo(`${text} ${st.card?.title || ''}`, allCountries);
          const subGeo = detectSubnationalImpact(text, '', geo.countryCode);
          const mediaUrl =
            st.media_attachments?.[0]?.preview_url ||
            st.media_attachments?.[0]?.url ||
            st.card?.image;

          posts.push({
            id: makePostId('mastodon', url, text),
            platform: 'mastodon',
            platformLabel: 'Mastodon',
            authorName: stripHtml(st.account?.display_name || '') || st.account?.username || 'Mastodon Dispatch',
            authorHandle: st.account?.acct ? `@${st.account.acct}` : '@mastodon',
            authorAvatar: st.account?.avatar,
            title: st.card?.title ? stripHtml(st.card.title) : undefined,
            content: text,
            url,
            mediaUrl: mediaUrl && mediaUrl.startsWith('http') ? mediaUrl : undefined,
            publishedAt,
            countryCode: geo.countryCode,
            countryName: geo.countryName,
            adminRegion: subGeo.adminRegion,
            city: subGeo.city,
            region: geo.region,
            category: classifySocialCategory(`${text} ${st.card?.title || ''}`),
            engagementScore: computeEngagementScore(publishedAt, metrics, ep.url.includes('journa.host'), false),
            metrics,
            verifiedSource: ep.url.includes('journa.host') || ep.url.includes('newsie.social'),
            sourceFeed: ep.label,
          });
        }
        return posts;
      } catch {
        return [];
      }
    })
  );

  const flat = batches.flat();
  store.recordApiLog({
    source: 'Mastodon Journalism Network',
    endpoint: 'mastodon.social / journa.host',
    status: flat.length > 0 ? 200 : 503,
    ok: flat.length > 0,
    latencyMs: Date.now() - start,
  });
  return flat;
}

// 4. Telegram Public Breaking & OSINT Channels
async function fetchTelegramDispatches(allCountries: CountryProfile[]): Promise<SocialPost[]> {
  const channels = [
    { channel: 'clashreport', name: 'Clash Report' },
    { channel: 'insiderpaper', name: 'Insider Paper' },
    { channel: 'OSINTdefender', name: 'OSINTdefender' },
    { channel: 'DiscloseTV', name: 'Disclose.tv' },
  ];

  const start = Date.now();
  const batches = await Promise.all(
    channels.map(async (ch): Promise<SocialPost[]> => {
      try {
        const resp = await fetch(`https://t.me/s/${ch.channel}`, {
          signal: AbortSignal.timeout(4200),
          headers: { 'User-Agent': 'Mozilla/5.0 (compatible; Watch24Bot/2.0)' },
        });
        if (!resp.ok) return [];
        const html = await resp.text();
        const blocks = html.split('<div class="tgme_widget_message_wrap').slice(1);
        const posts: SocialPost[] = [];

        for (const block of blocks.slice(-6).reverse()) {
          const postAttr = /data-post="([^"]+)"/.exec(block)?.[1];
          const textHtml = /<div class="tgme_widget_message_text[^"]*"[^>]*>([\s\S]*?)<\/div>/.exec(block)?.[1] || '';
          const timeAttr = /datetime="([^"]+)"/.exec(block)?.[1];
          const thumbMatch = /background-image:url\('(https:\/\/[^']+)'\)/.exec(block)?.[1];
          const viewsRaw = /<span class="tgme_widget_message_views">([^<]+)<\/span>/.exec(block)?.[1] || '';

          const text = stripHtml(textHtml);
          if (!postAttr || !text || text.length < 20) continue;

          const url = `https://t.me/${postAttr}`;
          const publishedAt = timeAttr || new Date().toISOString();
          let views = 0;
          if (viewsRaw) {
            const num = parseFloat(viewsRaw);
            if (!Number.isNaN(num)) {
              views = viewsRaw.toUpperCase().includes('M')
                ? Math.round(num * 1_000_000)
                : viewsRaw.toUpperCase().includes('K')
                ? Math.round(num * 1_000)
                : Math.round(num);
            }
          }

          const geo = inferGeo(text, allCountries);
          const subGeo = detectSubnationalImpact(text, '', geo.countryCode);
          const metrics = views > 0 ? { views } : undefined;

          posts.push({
            id: makePostId('telegram', url, text),
            platform: 'telegram',
            platformLabel: 'Telegram',
            authorName: ch.name,
            authorHandle: `@${ch.channel}`,
            content: text,
            url,
            mediaUrl: thumbMatch,
            publishedAt,
            countryCode: geo.countryCode,
            countryName: geo.countryName,
            adminRegion: subGeo.adminRegion,
            city: subGeo.city,
            region: geo.region,
            category: classifySocialCategory(text),
            engagementScore: computeEngagementScore(publishedAt, metrics, true, false),
            metrics,
            verifiedSource: true,
            sourceFeed: `Telegram @${ch.channel}`,
          });
        }
        return posts;
      } catch {
        return [];
      }
    })
  );

  const flat = batches.flat();
  store.recordApiLog({
    source: 'Telegram Public Channels',
    endpoint: 't.me/s/*',
    status: flat.length > 0 ? 200 : 503,
    ok: flat.length > 0,
    latencyMs: Date.now() - start,
  });
  return flat;
}

// 5. YouTube Live Broadcast Channels (Atom RSS — Global + South Asia)
async function fetchYouTubeDispatches(allCountries: CountryProfile[]): Promise<SocialPost[]> {
  const channels = [
    { id: 'UC3yDoaqQzOd1bNP74ZrGPTA', name: 'Kantipur TV HD', handle: '@KantipurTVHD', countryCode: 'NP', countryName: 'Nepal', region: 'Asia' as const },
    { id: 'UCZFMm1mMw0F81Z37aaEzTUA', name: 'NDTV', handle: '@NDTV', countryCode: 'IN', countryName: 'India', region: 'Asia' as const },
    { id: 'UC_gUM8rL-Lrg6O3adPW9K1g', name: 'WION', handle: '@WION', countryCode: 'IN', countryName: 'India', region: 'Asia' as const },
    { id: 'UCRWFSbif-RFENbBrSiez1DA', name: 'ABP News', handle: '@ABPNews', countryCode: 'IN', countryName: 'India', region: 'Asia' as const },
    { id: 'UCNye-wNBqNL5ZzHSJj3l8Bg', name: 'Al Jazeera English', handle: '@AlJazeeraEnglish', countryCode: 'QA', countryName: 'Qatar', region: 'Asia' as const },
    { id: 'UC16niRr50-MSBwiO3YDb3RA', name: 'BBC News', handle: '@BBCNews', countryCode: 'GB', countryName: 'United Kingdom', region: 'Europe' as const },
    { id: 'UChqUTb7kYRX8-EiaN3XFrSQ', name: 'Reuters', handle: '@Reuters', countryCode: 'GB', countryName: 'United Kingdom', region: 'Europe' as const },
    { id: 'UCknLrEdhRCp1aegoMqRaCZg', name: 'DW News', handle: '@dwnews', countryCode: 'DE', countryName: 'Germany', region: 'Europe' as const },
    { id: 'UCQfwfsi5VrQ8yKZ-UWmAEFg', name: 'France 24 English', handle: '@FRANCE24English', countryCode: 'FR', countryName: 'France', region: 'Europe' as const },
  ];

  const start = Date.now();
  const batches = await Promise.all(
    channels.map(async (ch): Promise<SocialPost[]> => {
      try {
        const resp = await fetch(`https://www.youtube.com/feeds/videos.xml?channel_id=${ch.id}`, {
          signal: AbortSignal.timeout(4000),
          headers: { 'User-Agent': 'Watch24-Global-Intelligence/2.0' },
        });
        if (!resp.ok) return [];
        const xml = await resp.text();
        const parsed = xmlParser.parse(xml) as {
          feed?: { entry?: Array<Record<string, unknown>> | Record<string, unknown> };
        };
        const rawEntries = parsed?.feed?.entry;
        const entries = Array.isArray(rawEntries) ? rawEntries : rawEntries ? [rawEntries] : [];

        const posts: SocialPost[] = [];
        for (const entry of entries.slice(0, 3)) {
          const title = stripHtml(String(entry.title || ''));
          const linkObj = entry.link as { '@_href'?: string } | undefined;
          const url = String(linkObj?.['@_href'] || '').trim();
          const publishedAt = String(entry.published || entry.updated || new Date().toISOString());
          const group = entry.group as {
            description?: string;
            thumbnail?: { '@_url'?: string };
            community?: { statistics?: { '@_views'?: string } };
          } | undefined;
          const desc = stripHtml(String(group?.description || '')).slice(0, 220);
          const thumb = group?.thumbnail?.['@_url'];
          const views = Number(group?.community?.statistics?.['@_views'] || 0) || undefined;

          if (!title || !url.startsWith('http')) continue;

          const geo = inferGeo(`${title} ${desc}`, allCountries, {
            code: ch.countryCode,
            name: ch.countryName,
            region: ch.region,
          });
          const subGeo = detectSubnationalImpact(title, desc, geo.countryCode);
          const metrics = views ? { views } : undefined;

          posts.push({
            id: makePostId('youtube', url, title),
            platform: 'youtube',
            platformLabel: 'YouTube',
            authorName: ch.name,
            authorHandle: ch.handle,
            title,
            content: desc ? `${title} — ${desc}` : title,
            url,
            mediaUrl: thumb && thumb.startsWith('http') ? thumb : undefined,
            publishedAt,
            countryCode: geo.countryCode,
            countryName: geo.countryName,
            adminRegion: subGeo.adminRegion,
            city: subGeo.city,
            region: geo.region,
            category: classifySocialCategory(`${title} ${desc}`),
            engagementScore: computeEngagementScore(publishedAt, metrics, true, false),
            metrics,
            verifiedSource: true,
            sourceFeed: `YouTube · ${ch.name}`,
          });
        }
        return posts;
      } catch {
        return [];
      }
    })
  );

  const flat = batches.flat();
  store.recordApiLog({
    source: 'YouTube News Broadcasts',
    endpoint: 'youtube.com/feeds/videos.xml',
    status: flat.length > 0 ? 200 : 503,
    ok: flat.length > 0,
    latencyMs: Date.now() - start,
  });
  return flat;
}

const COUNTRY_SUBREDDITS: Record<string, string[]> = {
  NP: ['Nepal', 'kathmandu', 'pokhara'],
  IN: ['india', 'IndiaNews', 'mumbai', 'delhi'],
  BD: ['bangladesh', 'dhaka'],
  PK: ['pakistan', 'karachi', 'lahore'],
  LK: ['srilanka'],
  BT: ['bhutan'],
  MV: ['maldives'],
  AF: ['afghanistan'],
  US: ['news', 'USNews', 'politics'],
  GB: ['unitedkingdom', 'uknews', 'london'],
  CA: ['canada', 'onguardforthee'],
  AU: ['australia', 'australiannews'],
  JP: ['japan', 'japannews'],
  DE: ['germany', 'de'],
  FR: ['france'],
  UA: ['ukraine'],
  IL: ['Israel'],
  PS: ['Palestine'],
  KR: ['korea'],
  SG: ['singapore'],
  NZ: ['newzealand'],
  ZA: ['southafrica'],
  NG: ['Nigeria'],
  KE: ['Kenya'],
  BR: ['brasil'],
};

// 6. Reddit Public Discussions & Community Signals (Arctic Shift Live API — Location + World)
async function fetchRedditDispatches(
  allCountries: CountryProfile[],
  locationHint?: { country?: CountryProfile; adminRegion?: string; city?: string }
): Promise<SocialPost[]> {
  const start = Date.now();
  const endpoints: Array<{ url: string; sub: string; isLoc: boolean }> = [];

  if (locationHint?.country) {
    const code = locationHint.country.code.toUpperCase();
    const mapped = COUNTRY_SUBREDDITS[code] || [];
    const countrySlug = locationHint.country.name.replace(/\s+/g, '');
    const primarySubs = Array.from(new Set([...mapped, countrySlug])).slice(0, 2);

    for (const sub of primarySubs) {
      endpoints.push({
        url: `https://arctic-shift.photon-reddit.com/api/posts/search?subreddit=${encodeURIComponent(sub)}&limit=6`,
        sub,
        isLoc: true,
      });
    }
    if (locationHint.city && primarySubs[0]) {
      endpoints.push({
        url: `https://arctic-shift.photon-reddit.com/api/posts/search?subreddit=${encodeURIComponent(
          primarySubs[0]
        )}&query=${encodeURIComponent(locationHint.city)}&limit=5`,
        sub: primarySubs[0],
        isLoc: true,
      });
    }
  } else {
    for (const sub of ['worldnews', 'geopolitics', 'news', 'technology', 'Nepal', 'india']) {
      endpoints.push({
        url: `https://arctic-shift.photon-reddit.com/api/posts/search?subreddit=${encodeURIComponent(sub)}&limit=5`,
        sub,
        isLoc: false,
      });
    }
  }

  try {
    const batches = await Promise.all(
      endpoints.map(async (ep): Promise<SocialPost[]> => {
        try {
          const resp = await fetch(ep.url, {
            signal: AbortSignal.timeout(4500),
            headers: { 'User-Agent': 'Watch24-Global-Intelligence/2.0' },
          });
          if (!resp.ok) return [];
          const json = (await resp.json()) as {
            data?: Array<{
              id?: string;
              title?: string;
              selftext?: string;
              subreddit?: string;
              author?: string;
              permalink?: string;
              url?: string;
              created_utc?: number;
              score?: number;
              num_comments?: number;
              thumbnail?: string;
              removed_by_category?: string | null;
            }>;
          };

          const posts: SocialPost[] = [];
          for (const item of json.data || []) {
            if (item.removed_by_category) continue;
            const title = stripHtml(String(item.title || ''));
            if (!title || title.length < 10) continue;
            const body = stripHtml(String(item.selftext || '')).slice(0, 220);
            const content = body ? `${title} — ${body}` : title;
            const subName = item.subreddit || ep.sub;
            const permalink = item.permalink
              ? `https://www.reddit.com${item.permalink.startsWith('/') ? '' : '/'}${item.permalink}`
              : item.url || '';
            if (!permalink.startsWith('http')) continue;

            const publishedAt = item.created_utc
              ? new Date(item.created_utc * 1000).toISOString()
              : new Date().toISOString();

            const fallbackCountry =
              ep.isLoc && locationHint?.country
                ? {
                    code: locationHint.country.code,
                    name: locationHint.country.name,
                    region:
                      locationHint.country.region === 'Oceania'
                        ? ('Oceania' as const)
                        : locationHint.country.region,
                  }
                : subName.toLowerCase() === 'nepal'
                ? { code: 'NP', name: 'Nepal', region: 'Asia' as const }
                : subName.toLowerCase() === 'india'
                ? { code: 'IN', name: 'India', region: 'Asia' as const }
                : undefined;

            const geo = inferGeo(content, allCountries, fallbackCountry);
            const subGeo = detectSubnationalImpact(title, body, geo.countryCode, {
              adminRegion: ep.isLoc ? locationHint?.adminRegion : undefined,
              city: ep.isLoc ? locationHint?.city : undefined,
            });

            const metrics = {
              likes: Math.max(0, Number(item.score || 0)),
              replies: Math.max(0, Number(item.num_comments || 0)),
            };
            const thumb =
              item.thumbnail && item.thumbnail.startsWith('https://') ? item.thumbnail : undefined;

            posts.push({
              id: makePostId('reddit', permalink, title),
              platform: 'reddit',
              platformLabel: 'Reddit',
              authorName: `r/${subName}`,
              authorHandle: item.author && item.author !== '[deleted]' ? `u/${item.author} · r/${subName}` : `r/${subName}`,
              title,
              content,
              url: permalink,
              mediaUrl: thumb,
              publishedAt,
              countryCode: geo.countryCode,
              countryName: geo.countryName,
              adminRegion: subGeo.adminRegion || (ep.isLoc ? locationHint?.adminRegion : undefined),
              city: subGeo.city || (ep.isLoc ? locationHint?.city : undefined),
              region: geo.region,
              category: classifySocialCategory(content),
              engagementScore: computeEngagementScore(publishedAt, metrics, false, ep.isLoc),
              metrics,
              isLocationMatch: ep.isLoc,
              sourceFeed: `Reddit · r/${subName}`,
            });
          }
          return posts;
        } catch {
          return [];
        }
      })
    );

    const flat = batches.flat();
    store.recordApiLog({
      source: 'Reddit Community Feed',
      endpoint: 'arctic-shift.photon-reddit.com',
      status: flat.length > 0 ? 200 : 503,
      ok: flat.length > 0,
      latencyMs: Date.now() - start,
    });
    return flat;
  } catch (err) {
    store.recordApiLog({
      source: 'Reddit Community Feed',
      endpoint: 'arctic-shift.photon-reddit.com',
      status: 503,
      ok: false,
      latencyMs: Date.now() - start,
      errorMessage: err instanceof Error ? err.message : 'Reddit fetch failed',
    });
    return [];
  }
}

function deduplicateSocial(posts: SocialPost[]): SocialPost[] {
  const seen = new Set<string>();
  const out: SocialPost[] = [];
  for (const p of posts) {
    const key = `${p.platform}:${p.content.toLowerCase().replace(/[^a-z0-9\u0900-\u097f]+/g, '').slice(0, 64)}`;
    if (!key || seen.has(key)) continue;
    seen.add(key);
    out.push(p);
  }
  return out;
}

function normalizeAdminString(value?: string): string {
  return (value || '')
    .toLowerCase()
    .replace(/\b(province|state|division|territory|region|district)\b/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function applySocialLocalFirstCascade(
  posts: SocialPost[],
  options: {
    homeCountry?: string;
    homeRegionMacro?: string;
    adminRegion?: string;
    city?: string;
    locationDisabled?: boolean;
  }
): SocialPost[] {
  const homeCode = (options.homeCountry || '').trim().toUpperCase();
  const hasHome = Boolean(homeCode && homeCode !== 'GLOBAL' && homeCode !== 'ALL' && !options.locationDisabled);
  const normCity = (options.city || '').trim().toLowerCase();
  const normAdmin = normalizeAdminString(options.adminRegion);

  const buckets: Record<number, Array<{ post: SocialPost; score: number }>> = {
    5: [],
    4: [],
    3: [],
    2: [],
    1: [],
    0: [],
  };

  for (const p of posts) {
    const postCode = (p.countryCode || '').toUpperCase();
    const isMajorWorld = p.engagementScore >= 72 || Boolean(p.verifiedSource && (p.metrics?.reposts || 0) >= 25);

    let tierRank = 0;
    let feedTier: SocialPost['feedTier'] = 'global';
    let feedTierLabel = 'Global Social';

    if (hasHome) {
      const hay = `${p.title || ''} ${p.content} ${p.city || ''} ${p.adminRegion || ''}`.toLowerCase();
      const cityHit = Boolean(normCity) && ((p.city || '').toLowerCase().includes(normCity) || hay.includes(normCity));
      const regionHit =
        Boolean(normAdmin) &&
        (normalizeAdminString(p.adminRegion) === normAdmin || hay.includes(normAdmin));
      const isSameCountry = postCode === homeCode;
      const macroMatch =
        (SOUTH_ASIA_SET.has(homeCode) && SOUTH_ASIA_SET.has(postCode)) ||
        (Boolean(options.homeRegionMacro) &&
          (p.region || '').toLowerCase() === options.homeRegionMacro!.toLowerCase());

      if (cityHit) {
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
        feedTierLabel = `Country · ${p.countryName || homeCode}`;
      } else if (macroMatch) {
        tierRank = 2;
        feedTier = 'continental';
        feedTierLabel = `Region · ${p.region || 'Neighboring'}`;
      } else if (isMajorWorld) {
        tierRank = 1;
        feedTier = 'world-major';
        feedTierLabel = 'World Major';
      } else {
        tierRank = 0;
        feedTier = 'global';
        feedTierLabel = 'Global Social';
      }
    } else if (isMajorWorld) {
      tierRank = 1;
      feedTier = 'world-major';
      feedTierLabel = 'World Major';
    }

    buckets[tierRank].push({
      post: { ...p, feedTier, feedTierLabel },
      score: p.engagementScore + (p.platform === 'x' ? 4 : 0),
    });
  }

  const ordered: SocialPost[] = [];
  for (const rank of [5, 4, 3, 2, 1, 0]) {
    const sorted = buckets[rank].sort((a, b) => b.score - a.score).map((x) => x.post);
    ordered.push(...sorted);
  }
  return ordered;
}

export async function runSocialCollection(force = false): Promise<void> {
  const now = Date.now();
  if (!force && cachedGlobalSocial.length > 0 && now - lastSocialFetchAt < 4 * 60 * 1000) {
    return;
  }
  if (socialFetchInProgress) {
    return socialFetchInProgress;
  }

  socialFetchInProgress = (async () => {
    try {
      const allCountries = await getAllCountries();
      const [xPosts, fbPosts, bskyPosts, mastoPosts, tgPosts, ytPosts, redditPosts] = await Promise.all([
        fetchXDispatches(allCountries),
        fetchFacebookDispatches(allCountries),
        fetchBlueskyDispatches(allCountries),
        fetchMastodonDispatches(allCountries),
        fetchTelegramDispatches(allCountries),
        fetchYouTubeDispatches(allCountries),
        fetchRedditDispatches(allCountries),
      ]);

      const merged = deduplicateSocial([
        ...xPosts,
        ...fbPosts,
        ...bskyPosts,
        ...mastoPosts,
        ...tgPosts,
        ...ytPosts,
        ...redditPosts,
      ]).sort((a, b) => b.engagementScore - a.engagementScore);

      if (merged.length > 0) {
        cachedGlobalSocial = merged;
        lastSocialFetchAt = Date.now();
      }
    } finally {
      socialFetchInProgress = null;
    }
  })();

  return socialFetchInProgress;
}

async function ensureLocationSocialPosts(
  countryCode: string,
  adminRegion: string | undefined,
  city: string | undefined,
  allCountries: CountryProfile[]
): Promise<SocialPost[]> {
  const code = countryCode.trim().toUpperCase();
  if (!code || code === 'GLOBAL' || code === 'ALL') return [];
  const key = `${code}:${(adminRegion || '').toLowerCase()}:${(city || '').toLowerCase()}`;
  const cached = locationSocialCache.get(key);
  if (cached && Date.now() - cached.fetchedAt < 6 * 60 * 1000) {
    return cached.posts;
  }

  const country = allCountries.find((c) => c.code.toUpperCase() === code);
  if (!country) return [];

  const [xLoc, fbLoc, redditLoc] = await Promise.all([
    fetchXDispatches(allCountries, { country, adminRegion, city }),
    fetchFacebookDispatches(allCountries, { country, adminRegion, city }),
    fetchRedditDispatches(allCountries, { country, adminRegion, city }),
  ]);
  const combined = deduplicateSocial([...xLoc, ...fbLoc, ...redditLoc]);
  locationSocialCache.set(key, { posts: combined, fetchedAt: Date.now() });
  return combined;
}

export async function getSocialFeed(options?: {
  platform?: string;
  homeCountry?: string;
  adminRegion?: string;
  city?: string;
  locationDisabled?: boolean;
  q?: string;
  sort?: 'local-first' | 'latest' | 'engagement';
  force?: boolean;
}): Promise<{
  posts: SocialPost[];
  platformCounts: Record<string, number>;
  xApiV2Configured: boolean;
  lastUpdatedAt: string;
}> {
  await runSocialCollection(Boolean(options?.force));
  const allCountries = await getAllCountries();

  const homeCode = (options?.homeCountry || '').trim().toUpperCase();
  let locationExtras: SocialPost[] = [];
  if (
    !options?.locationDisabled &&
    homeCode &&
    homeCode !== 'GLOBAL' &&
    homeCode !== 'ALL'
  ) {
    locationExtras = await ensureLocationSocialPosts(
      homeCode,
      options?.adminRegion,
      options?.city,
      allCountries
    );
  }

  let pool = deduplicateSocial([...locationExtras, ...cachedGlobalSocial]);

  const homeCountryObj =
    homeCode && homeCode !== 'GLOBAL' && homeCode !== 'ALL'
      ? allCountries.find((c) => c.code.toUpperCase() === homeCode)
      : undefined;

  // Always compute tier labels & counts before platform slice
  pool = applySocialLocalFirstCascade(pool, {
    homeCountry: homeCode,
    homeRegionMacro: homeCountryObj?.region,
    adminRegion: options?.adminRegion,
    city: options?.city,
    locationDisabled: options?.locationDisabled,
  });

  if (options?.q && options.q.trim()) {
    const qLower = options.q.trim().toLowerCase();
    pool = pool.filter(
      (p) =>
        p.content.toLowerCase().includes(qLower) ||
        (p.title || '').toLowerCase().includes(qLower) ||
        p.authorName.toLowerCase().includes(qLower) ||
        p.authorHandle.toLowerCase().includes(qLower) ||
        (p.countryName || '').toLowerCase().includes(qLower) ||
        (p.city || '').toLowerCase().includes(qLower)
    );
  }

  const platformCounts: Record<string, number> = {
    ALL: pool.length,
    x: 0,
    facebook: 0,
    bluesky: 0,
    mastodon: 0,
    telegram: 0,
    youtube: 0,
    reddit: 0,
  };
  for (const p of pool) {
    platformCounts[p.platform] = (platformCounts[p.platform] || 0) + 1;
  }

  const platFilter = (options?.platform || 'ALL').toLowerCase();
  if (platFilter !== 'all') {
    pool = pool.filter((p) => p.platform === platFilter);
  }

  if (options?.sort === 'latest') {
    pool = [...pool].sort(
      (a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime()
    );
  } else if (options?.sort === 'engagement') {
    pool = [...pool].sort((a, b) => b.engagementScore - a.engagementScore);
  }

  return {
    posts: pool,
    platformCounts,
    xApiV2Configured: hasXBearerToken(),
    lastUpdatedAt: new Date(lastSocialFetchAt || Date.now()).toISOString(),
  };
}
