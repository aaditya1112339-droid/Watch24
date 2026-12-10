import { store } from '../store.js';
import { getAllCountries } from './countryData.js';
import { GEO_HIERARCHIES, SOUTH_ASIA_COUNTRY_CODES } from './geoHierarchy.js';
import {
  executeMultilingualSearch,
  getCachedArticlesSnapshot,
  runNewsCollection,
} from './newsService.js';
import type { CoverageTransparency, SearchTestCaseResult } from '../../src/types/watch24.js';

export async function getCoverageTransparency(): Promise<CoverageTransparency> {
  await runNewsCollection(false);
  const allCountries = await getAllCountries();
  const articles = getCachedArticlesSnapshot();
  const publishers = store.state.publishers;

  const countriesWithArticles = new Set(
    articles.map((a) => a.countryCode).filter((c): c is string => Boolean(c && c !== 'GL'))
  );
  const countriesWithPublishers = new Set(
    publishers.filter((p) => p.enabled && p.countryCode !== 'GLOBAL').map((p) => p.countryCode)
  );

  const langCounts = new Map<string, { code: string; name: string; count: number }>();
  for (const a of articles) {
    const code = (a.languageCode || a.language.slice(0, 2) || 'en').toLowerCase();
    const existing = langCounts.get(code);
    if (existing) {
      existing.count += 1;
    } else {
      langCounts.set(code, { code, name: a.language || code, count: 1 });
    }
  }
  for (const p of publishers.filter((pub) => pub.enabled)) {
    const code = p.language.toLowerCase();
    if (!langCounts.has(code)) {
      langCounts.set(code, { code, name: p.languageName, count: 0 });
    }
  }

  const regionalDistribution: Record<string, number> = {};
  for (const a of articles) {
    const r = a.region || 'Global';
    regionalDistribution[r] = (regionalDistribution[r] || 0) + 1;
  }

  const successfulTimestamps = [
    ...publishers.map((p) => (p.lastStatus === 'ok' ? p.lastSuccessfulAt || p.lastFetchedAt : null)),
    ...store.state.newsSources.map((s) => (s.lastStatus === 'ok' ? s.lastFetchedAt : null)),
  ].filter((t): t is string => Boolean(t));

  const lastSuccessfulUpdate =
    successfulTimestamps.sort((a, b) => new Date(b).getTime() - new Date(a).getTime())[0] || null;

  const activePublishersCount =
    publishers.filter((p) => p.enabled && (p.status === 'ACTIVE' || !p.status)).length +
    store.state.newsSources.filter((s) => s.enabled).length;
  const healthyPublishersCount =
    publishers.filter((p) => p.enabled && p.lastStatus === 'ok').length +
    store.state.newsSources.filter((s) => s.enabled && s.lastStatus === 'ok').length;
  const discoveredCandidatesCount = publishers.filter(
    (p) => p.status === 'DISCOVERED' || p.status === 'PENDING_REVIEW' || p.status === 'VERIFIED'
  ).length;
  const failedPublishersCount = publishers.filter((p) => p.status === 'FAILED').length;

  const southAsiaNames: Record<string, string> = {
    NP: 'Nepal',
    IN: 'India',
    BD: 'Bangladesh',
    PK: 'Pakistan',
    LK: 'Sri Lanka',
    BT: 'Bhutan',
    MV: 'Maldives',
    AF: 'Afghanistan',
  };

  const southAsiaCoverage = SOUTH_ASIA_COUNTRY_CODES.map((code) => {
    const cPubs = publishers.filter((p) => p.countryCode.toUpperCase() === code);
    const activeSources = cPubs.filter((p) => p.enabled).length;
    const healthySources = cPubs.filter((p) => p.enabled && p.lastStatus === 'ok').length;
    const discoveredSources = cPubs.filter(
      (p) => p.status === 'DISCOVERED' || p.status === 'PENDING_REVIEW' || p.status === 'VERIFIED'
    ).length;
    const failedSources = cPubs.filter((p) => p.status === 'FAILED').length;
    const articleCount = articles.filter((a) => a.countryCode?.toUpperCase() === code).length;
    return {
      countryCode: code,
      countryName: southAsiaNames[code] || code,
      activeSources,
      healthySources,
      discoveredSources,
      failedSources,
      articleCount,
    };
  });

  const npHierarchy = GEO_HIERARCHIES.NP;
  const npArticles = articles.filter((a) => a.countryCode === 'NP');
  const npPubs = publishers.filter((p) => p.countryCode === 'NP');
  const nepalProvinceCoverage = npHierarchy.regions.map((prov) => {
    const provNames = new Set(
      [prov.name, prov.name.replace(/\s+province$/i, ''), ...(prov.aliases || [])].map((n) => n.toLowerCase())
    );
    const matchesProv = (val?: string) => Boolean(val && provNames.has(val.trim().toLowerCase()));
    const provPubs = npPubs.filter((p) => matchesProv(p.adminRegion));
    const activeSources = provPubs.filter((p) => p.enabled).length;
    const healthySources = provPubs.filter((p) => p.enabled && p.lastStatus === 'ok').length;
    const articleCount = npArticles.filter(
      (a) => matchesProv(a.adminRegion) || (a.affectedRegions || []).some((ar) => matchesProv(ar))
    ).length;
    return {
      province: prov.name,
      activeSources,
      healthySources,
      articleCount,
    };
  });

  return {
    countriesWithArticles: countriesWithArticles.size,
    countriesWithPublishers: countriesWithPublishers.size,
    totalTrackedCountries: allCountries.length,
    languagesAvailable: Array.from(langCounts.values()).sort((a, b) => b.count - a.count),
    activePublishersCount,
    healthyPublishersCount,
    discoveredCandidatesCount,
    failedPublishersCount,
    totalPublishersCount: publishers.length + store.state.newsSources.length,
    lastSuccessfulUpdate,
    regionalDistribution,
    southAsiaCoverage,
    nepalProvinceCoverage,
    limitationsNote:
      'Active sources reflect verified live RSS/Atom/API endpoints. Discovered candidates and failed probes (e.g., blocked 403/404 feeds or Karnali regional RSS gaps) are strictly separated from connected publishers and supplemented via GDELT multilingual indexing.',
  };
}

interface SearchSuiteSpec {
  id: string;
  category: SearchTestCaseResult['category'];
  query: string;
  targetCountry: string;
  countryCodeHint?: string;
  languageHint: string;
}

const SEARCH_TEST_CASES: SearchSuiteSpec[] = [
  {
    id: 'tc-np-ka',
    category: 'Local Politics',
    query: 'काठमाण्डौ Kathmandu Nepal',
    targetCountry: 'Nepal',
    countryCodeHint: 'NP',
    languageHint: 'Nepali (Devanagari) / English',
  },
  {
    id: 'tc-in-mh',
    category: 'Local Business & Economy',
    query: 'Mumbai महाराष्ट्र economy India',
    targetCountry: 'India',
    countryCodeHint: 'IN',
    languageHint: 'Marathi / Hindi / English',
  },
  {
    id: 'tc-bd-dh',
    category: 'Local-Language Topics',
    query: 'ঢাকা Bangladesh',
    targetCountry: 'Bangladesh',
    countryCodeHint: 'BD',
    languageHint: 'Bengali / English',
  },
  {
    id: 'tc-fig-br',
    category: 'Public Figures',
    query: 'Lula Brazil',
    targetCountry: 'Brazil',
    countryCodeHint: 'BR',
    languageHint: 'Portuguese / English',
  },
  {
    id: 'tc-dis-id',
    category: 'Regional Natural Disasters',
    query: 'gempa Indonesia earthquake',
    targetCountry: 'Indonesia',
    countryCodeHint: 'ID',
    languageHint: 'Indonesian / English',
  },
  {
    id: 'tc-loc-jp',
    category: 'Local-Language Topics',
    query: '東京 経済',
    targetCountry: 'Japan',
    countryCodeHint: 'JP',
    languageHint: 'Japanese (expanded to Tokyo / economy)',
  },
  {
    id: 'tc-tech-de',
    category: 'International Technology',
    query: 'Deutschland AI technology',
    targetCountry: 'Germany',
    countryCodeHint: 'DE',
    languageHint: 'German / English',
  },
];

export async function runSearchQualitySuite(): Promise<{
  executedAt: string;
  passedCount: number;
  totalCount: number;
  results: SearchTestCaseResult[];
}> {
  const results: SearchTestCaseResult[] = [];

  for (const tc of SEARCH_TEST_CASES) {
    const res = await executeMultilingualSearch(tc.query, tc.countryCodeHint);
    const top = res.articles[0];
    const hasExpansion = res.expandedTerms.length >= 2;
    const passed = res.articles.length > 0 && hasExpansion;

    results.push({
      id: tc.id,
      category: tc.category,
      query: tc.query,
      targetCountry: tc.targetCountry,
      languageHint: tc.languageHint,
      expandedTerms: res.expandedTerms.slice(0, 8),
      matchedCount: res.articles.length,
      topMatchTitle: top?.title || null,
      topMatchCountry: top?.countryName || null,
      passed,
      notes: passed
        ? `Expanded into ${res.expandedTerms.length} multilingual/alias terms and retrieved ${res.articles.length} matching reports.`
        : `Expanded terms (${res.expandedTerms.join(', ')}), but 0 live matching articles were reachable from upstream feeds.`,
    });
  }

  return {
    executedAt: new Date().toISOString(),
    passedCount: results.filter((r) => r.passed).length,
    totalCount: results.length,
    results,
  };
}
