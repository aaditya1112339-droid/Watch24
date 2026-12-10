import { store } from '../store.js';
import type { CountryProfile, WorldDemographics } from '../../src/types/watch24.js';

export const BASELINE_COUNTRIES: CountryProfile[] = [
  {
    code: 'NP',
    iso3: 'NPL',
    name: 'Nepal',
    officialName: 'Federal Democratic Republic of Nepal',
    flag: '🇳🇵',
    capital: 'Kathmandu',
    continent: 'Asia',
    region: 'Asia',
    subregion: 'Southern Asia',
    lat: 28.3949,
    lng: 84.124,
    areaKm2: 147181,
    languages: ['Nepali'],
    currency: 'Nepalese Rupee (NPR)',
    population: 30896590,
    populationYear: '2023',
    birthRatePer1000: 19.4,
    deathRatePer1000: 6.2,
    lifeExpectancy: 70.5,
    populationGrowthPct: 1.14,
    gdpUsd: 40908074082,
    gdpPerCapitaUsd: 1324,
    gdpYear: '2023',
    summary: 'Nepal is a landlocked country in South Asia located between India and China, home to eight of the world’s ten tallest Himalayan peaks.',
    dataSource: 'World Bank Open Data & REST Countries',
  },
  {
    code: 'IN',
    iso3: 'IND',
    name: 'India',
    officialName: 'Republic of India',
    flag: '🇮🇳',
    capital: 'New Delhi',
    continent: 'Asia',
    region: 'Asia',
    subregion: 'Southern Asia',
    lat: 20.5937,
    lng: 78.9629,
    areaKm2: 3287590,
    languages: ['Hindi', 'English'],
    currency: 'Indian Rupee (INR)',
    population: 1428627663,
    populationYear: '2023',
    birthRatePer1000: 16.1,
    deathRatePer1000: 7.4,
    lifeExpectancy: 67.7,
    populationGrowthPct: 0.81,
    gdpUsd: 3549918918778,
    gdpPerCapitaUsd: 2485,
    gdpYear: '2023',
    summary: 'India is the world’s most populous nation and the fifth-largest economy by nominal GDP, spanning diverse Himalayan, riverine, and peninsular regions.',
    dataSource: 'World Bank Open Data & REST Countries',
  },
  {
    code: 'US',
    iso3: 'USA',
    name: 'United States',
    officialName: 'United States of America',
    flag: '🇺🇸',
    capital: 'Washington, D.C.',
    continent: 'North America',
    region: 'America',
    subregion: 'Northern America',
    lat: 39.8283,
    lng: -98.5795,
    areaKm2: 9372610,
    languages: ['English'],
    currency: 'United States Dollar (USD)',
    population: 334914895,
    populationYear: '2023',
    birthRatePer1000: 11.0,
    deathRatePer1000: 9.8,
    lifeExpectancy: 77.4,
    populationGrowthPct: 0.49,
    gdpUsd: 27360935000000,
    gdpPerCapitaUsd: 81695,
    gdpYear: '2023',
    summary: 'The United States is a federal republic of 50 states in North America and the world’s largest economy by nominal GDP.',
    dataSource: 'World Bank Open Data & REST Countries',
  },
  {
    code: 'GB',
    iso3: 'GBR',
    name: 'United Kingdom',
    officialName: 'United Kingdom of Great Britain and Northern Ireland',
    flag: '🇬🇧',
    capital: 'London',
    continent: 'Europe',
    region: 'Europe',
    subregion: 'Northern Europe',
    lat: 55.3781,
    lng: -3.436,
    areaKm2: 242900,
    languages: ['English'],
    currency: 'Pound Sterling (GBP)',
    population: 68350000,
    populationYear: '2023',
    birthRatePer1000: 10.1,
    deathRatePer1000: 9.7,
    lifeExpectancy: 82.1,
    populationGrowthPct: 0.85,
    gdpUsd: 3340032380909,
    gdpPerCapitaUsd: 48866,
    gdpYear: '2023',
    summary: 'The United Kingdom is an island nation in northwestern Europe comprising England, Scotland, Wales, and Northern Ireland.',
    dataSource: 'World Bank Open Data & REST Countries',
  },
  {
    code: 'JP',
    iso3: 'JPN',
    name: 'Japan',
    officialName: 'Japan',
    flag: '🇯🇵',
    capital: 'Tokyo',
    continent: 'Asia',
    region: 'Asia',
    subregion: 'Eastern Asia',
    lat: 36.2048,
    lng: 138.2529,
    areaKm2: 377930,
    languages: ['Japanese'],
    currency: 'Japanese Yen (JPY)',
    population: 124516650,
    populationYear: '2023',
    birthRatePer1000: 6.3,
    deathRatePer1000: 12.6,
    lifeExpectancy: 84.0,
    populationGrowthPct: -0.5,
    gdpUsd: 4212945159845,
    gdpPerCapitaUsd: 33834,
    gdpYear: '2023',
    summary: 'Japan is an East Asian island archipelago located along the Pacific Ring of Fire, known for advanced technology and seismic monitoring.',
    dataSource: 'World Bank Open Data & REST Countries',
  },
  {
    code: 'CN',
    iso3: 'CHN',
    name: 'China',
    officialName: "People's Republic of China",
    flag: '🇨🇳',
    capital: 'Beijing',
    continent: 'Asia',
    region: 'Asia',
    subregion: 'Eastern Asia',
    lat: 35.8617,
    lng: 104.1954,
    areaKm2: 9706961,
    languages: ['Mandarin Chinese'],
    currency: 'Renminbi (CNY)',
    population: 1410710000,
    populationYear: '2023',
    birthRatePer1000: 6.4,
    deathRatePer1000: 7.9,
    lifeExpectancy: 78.6,
    populationGrowthPct: -0.1,
    gdpUsd: 17794781986140,
    gdpPerCapitaUsd: 12614,
    gdpYear: '2023',
    summary: 'China is an East Asian nation with the world’s second-largest economy and extensive manufacturing, scientific, and space programs.',
    dataSource: 'World Bank Open Data & REST Countries',
  },
  {
    code: 'DE',
    iso3: 'DEU',
    name: 'Germany',
    officialName: 'Federal Republic of Germany',
    flag: '🇩🇪',
    capital: 'Berlin',
    continent: 'Europe',
    region: 'Europe',
    subregion: 'Western Europe',
    lat: 51.1657,
    lng: 10.4515,
    areaKm2: 357114,
    languages: ['German'],
    currency: 'Euro (EUR)',
    population: 84482267,
    populationYear: '2023',
    birthRatePer1000: 8.3,
    deathRatePer1000: 12.1,
    lifeExpectancy: 80.7,
    populationGrowthPct: 0.81,
    gdpUsd: 4456081016706,
    gdpPerCapitaUsd: 52745,
    gdpYear: '2023',
    summary: 'Germany is Europe’s largest economy and a central member of the European Union located in Western and Central Europe.',
    dataSource: 'World Bank Open Data & REST Countries',
  },
  {
    code: 'FR',
    iso3: 'FRA',
    name: 'France',
    officialName: 'French Republic',
    flag: '🇫🇷',
    capital: 'Paris',
    continent: 'Europe',
    region: 'Europe',
    subregion: 'Western Europe',
    lat: 46.2276,
    lng: 2.2137,
    areaKm2: 551695,
    languages: ['French'],
    currency: 'Euro (EUR)',
    population: 68170228,
    populationYear: '2023',
    birthRatePer1000: 9.9,
    deathRatePer1000: 9.4,
    lifeExpectancy: 82.3,
    populationGrowthPct: 0.3,
    gdpUsd: 3030904089795,
    gdpPerCapitaUsd: 44460,
    gdpYear: '2023',
    summary: 'France is a Western European republic with major diplomacy, aerospace, renewable energy, and cultural influence.',
    dataSource: 'World Bank Open Data & REST Countries',
  },
  {
    code: 'IT',
    iso3: 'ITA',
    name: 'Italy',
    officialName: 'Italian Republic',
    flag: '🇮🇹',
    capital: 'Rome',
    continent: 'Europe',
    region: 'Europe',
    subregion: 'Southern Europe',
    lat: 41.8719,
    lng: 12.5674,
    areaKm2: 301336,
    languages: ['Italian'],
    currency: 'Euro (EUR)',
    population: 58761146,
    populationYear: '2023',
    birthRatePer1000: 6.4,
    deathRatePer1000: 11.2,
    lifeExpectancy: 82.9,
    populationGrowthPct: -0.35,
    gdpUsd: 2254851209562,
    gdpPerCapitaUsd: 38373,
    gdpYear: '2023',
    summary: 'Italy is a Mediterranean European republic stretching across the Apennine Peninsula, actively monitored for seismic and volcanic activity.',
    dataSource: 'World Bank Open Data & REST Countries',
  },
  {
    code: 'BR',
    iso3: 'BRA',
    name: 'Brazil',
    officialName: 'Federative Republic of Brazil',
    flag: '🇧🇷',
    capital: 'Brasília',
    continent: 'South America',
    region: 'America',
    subregion: 'South America',
    lat: -14.235,
    lng: -51.9253,
    areaKm2: 8515767,
    languages: ['Portuguese'],
    currency: 'Brazilian Real (BRL)',
    population: 216422446,
    populationYear: '2023',
    birthRatePer1000: 12.6,
    deathRatePer1000: 7.4,
    lifeExpectancy: 73.4,
    populationGrowthPct: 0.51,
    gdpUsd: 2173665655937,
    gdpPerCapitaUsd: 10043,
    gdpYear: '2023',
    summary: 'Brazil is the largest country in South America and home to the majority of the Amazon rainforest ecosystem.',
    dataSource: 'World Bank Open Data & REST Countries',
  },
  {
    code: 'ID',
    iso3: 'IDN',
    name: 'Indonesia',
    officialName: 'Republic of Indonesia',
    flag: '🇮🇩',
    capital: 'Jakarta',
    continent: 'Asia',
    region: 'Asia',
    subregion: 'South-Eastern Asia',
    lat: -0.7893,
    lng: 113.9213,
    areaKm2: 1904569,
    languages: ['Indonesian'],
    currency: 'Indonesian Rupiah (IDR)',
    population: 277534122,
    populationYear: '2023',
    birthRatePer1000: 15.6,
    deathRatePer1000: 7.1,
    lifeExpectancy: 68.3,
    populationGrowthPct: 0.74,
    gdpUsd: 1371171152414,
    gdpPerCapitaUsd: 4940,
    gdpYear: '2023',
    summary: 'Indonesia is the world’s largest archipelagic state spanning over 17,000 islands along the seismically active Ring of Fire.',
    dataSource: 'World Bank Open Data & REST Countries',
  },
  {
    code: 'AU',
    iso3: 'AUS',
    name: 'Australia',
    officialName: 'Commonwealth of Australia',
    flag: '🇦🇺',
    capital: 'Canberra',
    continent: 'Oceania',
    region: 'Oceania',
    subregion: 'Australia and New Zealand',
    lat: -25.2744,
    lng: 133.7751,
    areaKm2: 7692024,
    languages: ['English'],
    currency: 'Australian Dollar (AUD)',
    population: 26638544,
    populationYear: '2023',
    birthRatePer1000: 11.4,
    deathRatePer1000: 6.9,
    lifeExpectancy: 83.2,
    populationGrowthPct: 2.38,
    gdpUsd: 1723827215145,
    gdpPerCapitaUsd: 64711,
    gdpYear: '2023',
    summary: 'Australia encompasses the mainland of the Australian continent, Tasmania, and numerous Pacific and Indian Ocean islands.',
    dataSource: 'World Bank Open Data & REST Countries',
  },
  {
    code: 'CA',
    iso3: 'CAN',
    name: 'Canada',
    officialName: 'Canada',
    flag: '🇨🇦',
    capital: 'Ottawa',
    continent: 'North America',
    region: 'America',
    subregion: 'Northern America',
    lat: 56.1304,
    lng: -106.3468,
    areaKm2: 9984670,
    languages: ['English', 'French'],
    currency: 'Canadian Dollar (CAD)',
    population: 40097761,
    populationYear: '2023',
    birthRatePer1000: 9.1,
    deathRatePer1000: 8.2,
    lifeExpectancy: 81.3,
    populationGrowthPct: 2.93,
    gdpUsd: 2140085569848,
    gdpPerCapitaUsd: 53371,
    gdpYear: '2023',
    summary: 'Canada is the world’s second-largest country by total area, stretching from the Atlantic to the Pacific and Arctic Oceans.',
    dataSource: 'World Bank Open Data & REST Countries',
  },
  {
    code: 'ZA',
    iso3: 'ZAF',
    name: 'South Africa',
    officialName: 'Republic of South Africa',
    flag: '🇿🇦',
    capital: 'Pretoria',
    continent: 'Africa',
    region: 'Africa',
    subregion: 'Southern Africa',
    lat: -30.5595,
    lng: 22.9375,
    areaKm2: 1221037,
    languages: ['Zulu', 'Xhosa', 'Afrikaans', 'English'],
    currency: 'South African Rand (ZAR)',
    population: 60414495,
    populationYear: '2023',
    birthRatePer1000: 19.2,
    deathRatePer1000: 9.4,
    lifeExpectancy: 61.5,
    populationGrowthPct: 0.87,
    gdpUsd: 377781600988,
    gdpPerCapitaUsd: 6253,
    gdpYear: '2023',
    summary: 'South Africa is located at the southern tip of the African continent with major mineral, financial, and port infrastructure.',
    dataSource: 'World Bank Open Data & REST Countries',
  },
  {
    code: 'NG',
    iso3: 'NGA',
    name: 'Nigeria',
    officialName: 'Federal Republic of Nigeria',
    flag: '🇳🇬',
    capital: 'Abuja',
    continent: 'Africa',
    region: 'Africa',
    subregion: 'Western Africa',
    lat: 9.082,
    lng: 8.6753,
    areaKm2: 923768,
    languages: ['English', 'Hausa', 'Yoruba', 'Igbo'],
    currency: 'Nigerian Naira (NGN)',
    population: 223804632,
    populationYear: '2023',
    birthRatePer1000: 36.6,
    deathRatePer1000: 12.4,
    lifeExpectancy: 53.6,
    populationGrowthPct: 2.38,
    gdpUsd: 362814957636,
    gdpPerCapitaUsd: 1621,
    gdpYear: '2023',
    summary: 'Nigeria is Africa’s most populous nation and one of the continent’s largest economies on the Gulf of Guinea.',
    dataSource: 'World Bank Open Data & REST Countries',
  },
  {
    code: 'EG',
    iso3: 'EGY',
    name: 'Egypt',
    officialName: 'Arab Republic of Egypt',
    flag: '🇪🇬',
    capital: 'Cairo',
    continent: 'Africa',
    region: 'Africa',
    subregion: 'Northern Africa',
    lat: 26.8206,
    lng: 30.8025,
    areaKm2: 1002450,
    languages: ['Arabic'],
    currency: 'Egyptian Pound (EGP)',
    population: 112716598,
    populationYear: '2023',
    birthRatePer1000: 21.8,
    deathRatePer1000: 5.7,
    lifeExpectancy: 70.2,
    populationGrowthPct: 1.54,
    gdpUsd: 395926077320,
    gdpPerCapitaUsd: 3512,
    gdpYear: '2023',
    summary: 'Egypt spans Northeast Africa and the Sinai Peninsula, linking the Mediterranean and Red Seas via the Suez Canal.',
    dataSource: 'World Bank Open Data & REST Countries',
  },
  {
    code: 'UA',
    iso3: 'UKR',
    name: 'Ukraine',
    officialName: 'Ukraine',
    flag: '🇺🇦',
    capital: 'Kyiv',
    continent: 'Europe',
    region: 'Europe',
    subregion: 'Eastern Europe',
    lat: 48.3794,
    lng: 31.1656,
    areaKm2: 603500,
    languages: ['Ukrainian'],
    currency: 'Ukrainian Hryvnia (UAH)',
    population: 37000000,
    populationYear: '2023',
    birthRatePer1000: 6.4,
    deathRatePer1000: 14.5,
    lifeExpectancy: 68.6,
    populationGrowthPct: -2.7,
    gdpUsd: 178757022164,
    gdpPerCapitaUsd: 4831,
    gdpYear: '2023',
    summary: 'Ukraine is the largest country wholly within Europe by land area, bordering the Black Sea and Eastern European plains.',
    dataSource: 'World Bank Open Data & REST Countries',
  },
  {
    code: 'TR',
    iso3: 'TUR',
    name: 'Turkey',
    officialName: 'Republic of Türkiye',
    flag: '🇹🇷',
    capital: 'Ankara',
    continent: 'Asia / Europe',
    region: 'Europe',
    subregion: 'Western Asia',
    lat: 38.9637,
    lng: 35.2433,
    areaKm2: 783562,
    languages: ['Turkish'],
    currency: 'Turkish Lira (TRY)',
    population: 85326000,
    populationYear: '2023',
    birthRatePer1000: 12.1,
    deathRatePer1000: 6.2,
    lifeExpectancy: 78.5,
    populationGrowthPct: 0.4,
    gdpUsd: 1108022354409,
    gdpPerCapitaUsd: 12985,
    gdpYear: '2023',
    summary: 'Türkiye straddles Southeastern Europe and Western Asia across the Bosphorus Strait, positioned along active Anatolian fault lines.',
    dataSource: 'World Bank Open Data & REST Countries',
  },
  {
    code: 'KR',
    iso3: 'KOR',
    name: 'South Korea',
    officialName: 'Republic of Korea',
    flag: '🇰🇷',
    capital: 'Seoul',
    continent: 'Asia',
    region: 'Asia',
    subregion: 'Eastern Asia',
    lat: 35.9078,
    lng: 127.7669,
    areaKm2: 100210,
    languages: ['Korean'],
    currency: 'South Korean Won (KRW)',
    population: 51712619,
    populationYear: '2023',
    birthRatePer1000: 4.5,
    deathRatePer1000: 6.8,
    lifeExpectancy: 82.7,
    populationGrowthPct: 0.08,
    gdpUsd: 1712792854202,
    gdpPerCapitaUsd: 33121,
    gdpYear: '2023',
    summary: 'South Korea is a technologically advanced East Asian republic known for semiconductor manufacturing and digital infrastructure.',
    dataSource: 'World Bank Open Data & REST Countries',
  },
  {
    code: 'MX',
    iso3: 'MEX',
    name: 'Mexico',
    officialName: 'United Mexican States',
    flag: '🇲🇽',
    capital: 'Mexico City',
    continent: 'North America',
    region: 'America',
    subregion: 'Central America',
    lat: 23.6345,
    lng: -102.5528,
    areaKm2: 1964375,
    languages: ['Spanish'],
    currency: 'Mexican Peso (MXN)',
    population: 128455567,
    populationYear: '2023',
    birthRatePer1000: 14.5,
    deathRatePer1000: 6.7,
    lifeExpectancy: 74.8,
    populationGrowthPct: 0.75,
    gdpUsd: 1788886820356,
    gdpPerCapitaUsd: 13926,
    gdpYear: '2023',
    summary: 'Mexico is a federal republic in southern North America bridging the Pacific Ocean, Gulf of Mexico, and Caribbean.',
    dataSource: 'World Bank Open Data & REST Countries',
  },
  {
    code: 'KE',
    iso3: 'KEN',
    name: 'Kenya',
    officialName: 'Republic of Kenya',
    flag: '🇰🇪',
    capital: 'Nairobi',
    continent: 'Africa',
    region: 'Africa',
    subregion: 'Eastern Africa',
    lat: -0.0236,
    lng: 37.9062,
    areaKm2: 580367,
    languages: ['Swahili', 'English'],
    currency: 'Kenyan Shilling (KES)',
    population: 55100586,
    populationYear: '2023',
    birthRatePer1000: 27.1,
    deathRatePer1000: 7.4,
    lifeExpectancy: 62.1,
    populationGrowthPct: 1.97,
    gdpUsd: 107440581780,
    gdpPerCapitaUsd: 1950,
    gdpYear: '2023',
    summary: 'Kenya is an East African economic and technology hub bordering Lake Victoria and the Indian Ocean.',
    dataSource: 'World Bank Open Data & REST Countries',
  },
  {
    code: 'CL',
    iso3: 'CHL',
    name: 'Chile',
    officialName: 'Republic of Chile',
    flag: '🇨🇱',
    capital: 'Santiago',
    continent: 'South America',
    region: 'America',
    subregion: 'South America',
    lat: -35.6751,
    lng: -71.543,
    areaKm2: 756102,
    languages: ['Spanish'],
    currency: 'Chilean Peso (CLP)',
    population: 19629590,
    populationYear: '2023',
    birthRatePer1000: 10.7,
    deathRatePer1000: 6.4,
    lifeExpectancy: 79.5,
    populationGrowthPct: 0.13,
    gdpUsd: 335533332294,
    gdpPerCapitaUsd: 17093,
    gdpYear: '2023',
    summary: 'Chile stretches along South America’s Pacific coast and the Andes mountains, featuring major astronomical observatories and seismic networks.',
    dataSource: 'World Bank Open Data & REST Countries',
  },
];

let cachedRestCountries: CountryProfile[] | null = null;
let restCountriesFetchedAt = 0;

let cachedGeoJson: unknown | null = null;
let geoJsonFetchedAt = 0;

const wbCountryCache = new Map<string, { data: Partial<CountryProfile>; fetchedAt: number }>();
let worldStatsCache: { data: WorldDemographics; fetchedAt: number } | null = null;

function mapRegion(regionRaw: string): CountryProfile['region'] {
  const r = regionRaw.toLowerCase();
  if (r.includes('asia')) return 'Asia';
  if (r.includes('europe')) return 'Europe';
  if (r.includes('america')) return 'America';
  if (r.includes('africa')) return 'Africa';
  if (r.includes('oceania')) return 'Oceania';
  return 'Asia';
}

export async function getAllCountries(): Promise<CountryProfile[]> {
  const now = Date.now();
  if (cachedRestCountries && now - restCountriesFetchedAt < 1000 * 60 * 60 * 6) {
    return cachedRestCountries;
  }

  const start = Date.now();
  const baselineByCode = new Map(BASELINE_COUNTRIES.map((c) => [c.code, c]));

  const fetchPopByIso3 = async (): Promise<Map<string, { value: number; year: string }>> => {
    const map = new Map<string, { value: number; year: string }>();
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    try {
      const resp = await fetch(
        'https://api.worldbank.org/v2/country/all/indicator/SP.POP.TOTL?format=json&mrnev=1&per_page=350',
        { signal: controller.signal }
      );
      clearTimeout(timer);
      if (!resp.ok) return map;
      const json = (await resp.json()) as [unknown, Array<{ countryiso3code?: string; date?: string; value?: number | null }> | null];
      const rows = Array.isArray(json?.[1]) ? json[1] : [];
      for (const row of rows) {
        if (row.countryiso3code && typeof row.value === 'number' && Number.isFinite(row.value)) {
          map.set(row.countryiso3code.toUpperCase(), {
            value: Math.round(row.value),
            year: row.date || '2024',
          });
        }
      }
    } catch {
      clearTimeout(timer);
    }
    return map;
  };

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 6000);
    const [countriesResp, popByIso3] = await Promise.all([
      fetch('https://raw.githubusercontent.com/mledoze/countries/master/countries.json', {
        signal: controller.signal,
      }),
      fetchPopByIso3(),
    ]);
    clearTimeout(timer);

    if (!countriesResp.ok) throw new Error(`Countries catalog HTTP ${countriesResp.status}`);
    const list = (await countriesResp.json()) as Array<{
      name: {
        common: string;
        official: string;
        native?: Record<string, { common?: string; official?: string }>;
      };
      cca2: string;
      cca3: string;
      capital?: string[];
      region: string;
      subregion?: string;
      area: number;
      latlng?: number[];
      currencies?: Record<string, { name: string; symbol?: string }>;
      languages?: Record<string, string>;
      altSpellings?: string[];
    }>;

    const merged: CountryProfile[] = list
      .filter((item) => item.cca2 && item.name?.common && Array.isArray(item.latlng) && item.latlng.length >= 2)
      .map((item) => {
        const code = item.cca2.toUpperCase();
        const iso3 = (item.cca3 || code).toUpperCase();
        const base = baselineByCode.get(code);
        const wbPop = popByIso3.get(iso3);
        const currEntry = item.currencies ? Object.entries(item.currencies)[0] : null;
        const currencyStr = currEntry ? `${currEntry[1].name} (${currEntry[0]})` : base?.currency || 'N/A';
        const langs = item.languages ? Object.values(item.languages).slice(0, 4) : base?.languages || ['Official'];
        const nativeNames = item.name?.native
          ? Array.from(
              new Set(
                Object.values(item.name.native)
                  .flatMap((n) => [n.common, n.official])
                  .filter((v): v is string => Boolean(v))
              )
            ).slice(0, 5)
          : [];
        const population = wbPop?.value ?? base?.population ?? 0;
        const populationYear = wbPop?.year || base?.populationYear || '2024';
        const flagEmoji = base?.flag || codeToFlagEmoji(code);

        return {
          code,
          iso3,
          name: item.name.common,
          officialName: item.name.official || item.name.common,
          nativeNames,
          altSpellings: item.altSpellings?.slice(0, 6) || [],
          flag: flagEmoji,
          flagUrl: `https://flagcdn.com/${code.toLowerCase()}.svg`,
          capital: item.capital?.[0] || base?.capital || 'N/A',
          continent: item.region || base?.continent || 'Global',
          region: mapRegion(item.region || base?.region || 'Asia'),
          subregion: item.subregion || base?.subregion || item.region || 'Global',
          lat: item.latlng?.[0] ?? base?.lat ?? 0,
          lng: item.latlng?.[1] ?? base?.lng ?? 0,
          areaKm2: Math.round(item.area || base?.areaKm2 || 0),
          languages: langs,
          currency: currencyStr,
          population,
          populationYear,
          birthRatePer1000: base?.birthRatePer1000 ?? null,
          deathRatePer1000: base?.deathRatePer1000 ?? null,
          lifeExpectancy: base?.lifeExpectancy ?? null,
          populationGrowthPct: base?.populationGrowthPct ?? null,
          gdpUsd: base?.gdpUsd ?? null,
          gdpPerCapitaUsd: base?.gdpPerCapitaUsd ?? null,
          gdpYear: base?.gdpYear || '2023',
          summary:
            base?.summary ||
            `${item.name.common} is located in ${item.subregion || item.region}, with its capital at ${item.capital?.[0] || 'its seat of government'}${population > 0 ? ` and a population of ${population.toLocaleString()}` : ''}.`,
          dataSource: 'World Bank Open Data & Global Country Directory',
        };
      })
      .sort((a, b) => a.name.localeCompare(b.name));

    cachedRestCountries = merged;
    restCountriesFetchedAt = now;
    store.recordApiLog({
      source: 'Global Country Catalog',
      endpoint: 'mledoze/countries + World Bank SP.POP.TOTL',
      status: 200,
      ok: true,
      latencyMs: Date.now() - start,
    });
    return merged;
  } catch (err) {
    // Secondary fallback: World Bank country directory (~217 countries)
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 5000);
      const [wbResp, popByIso3] = await Promise.all([
        fetch('https://api.worldbank.org/v2/country?format=json&per_page=350', { signal: controller.signal }),
        fetchPopByIso3(),
      ]);
      clearTimeout(timer);
      if (wbResp.ok) {
        const wbJson = (await wbResp.json()) as [
          unknown,
          Array<{
            id: string;
            iso2Code: string;
            name: string;
            region?: { value?: string };
            capitalCity?: string;
            longitude?: string;
            latitude?: string;
          }>
        ];
        const rows = Array.isArray(wbJson?.[1]) ? wbJson[1] : [];
        const merged: CountryProfile[] = rows
          .filter((r) => r.iso2Code && r.region?.value && r.region.value !== 'Aggregates' && r.longitude && r.latitude)
          .map((r) => {
            const code = r.iso2Code.toUpperCase();
            const iso3 = r.id.toUpperCase();
            const base = baselineByCode.get(code);
            const wbPop = popByIso3.get(iso3);
            const regName = r.region?.value || 'Global';
            return {
              code,
              iso3,
              name: base?.name || r.name,
              officialName: base?.officialName || r.name,
              nativeNames: base?.nativeNames || [],
              altSpellings: base?.altSpellings || [],
              flag: base?.flag || codeToFlagEmoji(code),
              flagUrl: `https://flagcdn.com/${code.toLowerCase()}.svg`,
              capital: r.capitalCity || base?.capital || 'N/A',
              continent: base?.continent || regName,
              region: base?.region || mapRegion(regName),
              subregion: base?.subregion || regName,
              lat: Number(r.latitude) || base?.lat || 0,
              lng: Number(r.longitude) || base?.lng || 0,
              areaKm2: base?.areaKm2 || 0,
              languages: base?.languages || ['Official'],
              currency: base?.currency || 'N/A',
              population: wbPop?.value ?? base?.population ?? 0,
              populationYear: wbPop?.year || base?.populationYear || '2024',
              birthRatePer1000: base?.birthRatePer1000 ?? null,
              deathRatePer1000: base?.deathRatePer1000 ?? null,
              lifeExpectancy: base?.lifeExpectancy ?? null,
              populationGrowthPct: base?.populationGrowthPct ?? null,
              gdpUsd: base?.gdpUsd ?? null,
              gdpPerCapitaUsd: base?.gdpPerCapitaUsd ?? null,
              gdpYear: base?.gdpYear || '2023',
              summary: base?.summary || `${r.name} (${regName}) with capital at ${r.capitalCity || 'seat of government'}.`,
              dataSource: 'World Bank Open Data',
            };
          })
          .sort((a, b) => a.name.localeCompare(b.name));

        if (merged.length > 50) {
          cachedRestCountries = merged;
          restCountriesFetchedAt = now;
          return merged;
        }
      }
    } catch {
      // Fall through to BASELINE_COUNTRIES
    }

    store.recordApiLog({
      source: 'Global Country Catalog',
      endpoint: 'mledoze/countries + World Bank',
      status: 503,
      ok: false,
      latencyMs: Date.now() - start,
      errorMessage: err instanceof Error ? err.message : 'Fetch failed',
    });
    return BASELINE_COUNTRIES;
  }
}

async function fetchWorldBankIndicator(
  iso3: string,
  indicator: string
): Promise<Array<{ year: string; value: number }>> {
  const url = `https://api.worldbank.org/v2/country/${encodeURIComponent(iso3)}/indicator/${encodeURIComponent(
    indicator
  )}?format=json&per_page=8`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 4500);
  try {
    const resp = await fetch(url, { signal: controller.signal });
    clearTimeout(timer);
    if (!resp.ok) return [];
    const json = (await resp.json()) as [unknown, Array<{ date: string; value: number | null }> | null];
    const rows = Array.isArray(json?.[1]) ? json[1] : [];
    return rows
      .filter((r): r is { date: string; value: number } => typeof r.value === 'number' && Number.isFinite(r.value))
      .map((r) => ({ year: r.date, value: r.value }))
      .sort((a, b) => Number(a.year) - Number(b.year));
  } catch {
    clearTimeout(timer);
    return [];
  }
}

export async function getCountryDetails(codeOrName: string): Promise<CountryProfile | null> {
  const all = await getAllCountries();
  const q = codeOrName.trim().toLowerCase();
  const found =
    all.find((c) => c.code.toLowerCase() === q || c.iso3.toLowerCase() === q || c.name.toLowerCase() === q) ||
    all.find((c) => c.name.toLowerCase().includes(q));
  if (!found) return null;

  const cached = wbCountryCache.get(found.iso3);
  if (cached && Date.now() - cached.fetchedAt < 1000 * 60 * 60) {
    return { ...found, ...cached.data };
  }

  const start = Date.now();
  try {
    const [popSeries, birthSeries, deathSeries, lifeSeries, growthSeries, gdpSeries, gdpPcSeries] = await Promise.all([
      fetchWorldBankIndicator(found.iso3, 'SP.POP.TOTL'),
      fetchWorldBankIndicator(found.iso3, 'SP.DYN.CBRT.IN'),
      fetchWorldBankIndicator(found.iso3, 'SP.DYN.CDRT.IN'),
      fetchWorldBankIndicator(found.iso3, 'SP.DYN.LE00.IN'),
      fetchWorldBankIndicator(found.iso3, 'SP.POP.GROW'),
      fetchWorldBankIndicator(found.iso3, 'NY.GDP.MKTP.CD'),
      fetchWorldBankIndicator(found.iso3, 'NY.GDP.PCAP.CD'),
    ]);

    const latestPop = popSeries.at(-1);
    const latestBirth = birthSeries.at(-1);
    const latestDeath = deathSeries.at(-1);
    const latestLife = lifeSeries.at(-1);
    const latestGrowth = growthSeries.at(-1);
    const latestGdp = gdpSeries.at(-1);
    const latestGdpPc = gdpPcSeries.at(-1);

    const years = new Set([
      ...popSeries.map((p) => p.year),
      ...gdpSeries.map((g) => g.year),
      ...lifeSeries.map((l) => l.year),
    ]);
    const historicalSeries = Array.from(years)
      .sort((a, b) => Number(a) - Number(b))
      .slice(-6)
      .map((year) => ({
        year,
        population: popSeries.find((p) => p.year === year)?.value,
        gdpUsd: gdpSeries.find((g) => g.year === year)?.value,
        lifeExpectancy: lifeSeries.find((l) => l.year === year)?.value,
      }));

    const enrichment: Partial<CountryProfile> = {
      population: latestPop ? Math.round(latestPop.value) : found.population,
      populationYear: latestPop?.year || found.populationYear,
      birthRatePer1000: latestBirth ? Number(latestBirth.value.toFixed(2)) : found.birthRatePer1000,
      deathRatePer1000: latestDeath ? Number(latestDeath.value.toFixed(2)) : found.deathRatePer1000,
      lifeExpectancy: latestLife ? Number(latestLife.value.toFixed(1)) : found.lifeExpectancy,
      populationGrowthPct: latestGrowth ? Number(latestGrowth.value.toFixed(2)) : found.populationGrowthPct,
      gdpUsd: latestGdp ? Math.round(latestGdp.value) : found.gdpUsd,
      gdpPerCapitaUsd: latestGdpPc ? Math.round(latestGdpPc.value) : found.gdpPerCapitaUsd,
      gdpYear: latestGdp?.year || found.gdpYear,
      historicalSeries,
    };

    wbCountryCache.set(found.iso3, { data: enrichment, fetchedAt: Date.now() });
    if (latestPop || latestGdp) {
      store.recordApiLog({
        source: 'World Bank API',
        endpoint: `api.worldbank.org/v2/country/${found.iso3}`,
        status: 200,
        ok: true,
        latencyMs: Date.now() - start,
      });
    }
    return { ...found, ...enrichment };
  } catch (err) {
    store.recordApiLog({
      source: 'World Bank API',
      endpoint: `api.worldbank.org/v2/country/${found.iso3}`,
      status: 503,
      ok: false,
      latencyMs: Date.now() - start,
      errorMessage: err instanceof Error ? err.message : 'World Bank fetch failed',
    });
    return found;
  }
}

export async function getWorldDemographics(): Promise<WorldDemographics> {
  if (worldStatsCache && Date.now() - worldStatsCache.fetchedAt < 1000 * 60 * 60 * 3) {
    return worldStatsCache.data;
  }

  const start = Date.now();
  let pop = 8061876001;
  let popYear = '2023';
  let birthRate = 16.5;
  let deathRate = 7.7;
  let lifeExpectancy = 72.3;
  let growthPct = 0.91;
  let worldGdp = 105435040000000;
  let gdpYear = '2023';

  let historicalSeries = [
    { year: '2019', population: 7742682000, gdpTrillions: 87.9, birthRate: 17.9, deathRate: 7.5 },
    { year: '2020', population: 7820964000, gdpTrillions: 85.2, birthRate: 17.3, deathRate: 8.1 },
    { year: '2021', population: 7888161000, gdpTrillions: 97.1, birthRate: 16.9, deathRate: 8.7 },
    { year: '2022', population: 7950946000, gdpTrillions: 100.8, birthRate: 16.7, deathRate: 8.0 },
    { year: '2023', population: 8061876001, gdpTrillions: 105.4, birthRate: 16.5, deathRate: 7.7 },
  ];

  try {
    const [popS, birthS, deathS, lifeS, growthS, gdpS] = await Promise.all([
      fetchWorldBankIndicator('WLD', 'SP.POP.TOTL'),
      fetchWorldBankIndicator('WLD', 'SP.DYN.CBRT.IN'),
      fetchWorldBankIndicator('WLD', 'SP.DYN.CDRT.IN'),
      fetchWorldBankIndicator('WLD', 'SP.DYN.LE00.IN'),
      fetchWorldBankIndicator('WLD', 'SP.POP.GROW'),
      fetchWorldBankIndicator('WLD', 'NY.GDP.MKTP.CD'),
    ]);

    if (popS.at(-1)) {
      pop = Math.round(popS.at(-1)!.value);
      popYear = popS.at(-1)!.year;
    }
    if (birthS.at(-1)) birthRate = Number(birthS.at(-1)!.value.toFixed(2));
    if (deathS.at(-1)) deathRate = Number(deathS.at(-1)!.value.toFixed(2));
    if (lifeS.at(-1)) lifeExpectancy = Number(lifeS.at(-1)!.value.toFixed(1));
    if (growthS.at(-1)) growthPct = Number(growthS.at(-1)!.value.toFixed(2));
    if (gdpS.at(-1)) {
      worldGdp = Math.round(gdpS.at(-1)!.value);
      gdpYear = gdpS.at(-1)!.year;
    }

    const years = popS.slice(-6).map((p) => p.year);
    if (years.length >= 3) {
      historicalSeries = years.map((yr) => ({
        year: yr,
        population: Math.round(popS.find((p) => p.year === yr)?.value || pop),
        gdpTrillions: Number(((gdpS.find((g) => g.year === yr)?.value || worldGdp) / 1e12).toFixed(2)),
        birthRate: Number((birthS.find((b) => b.year === yr)?.value || birthRate).toFixed(2)),
        deathRate: Number((deathS.find((d) => d.year === yr)?.value || deathRate).toFixed(2)),
      }));
    }

    store.recordApiLog({
      source: 'World Bank API',
      endpoint: 'api.worldbank.org/v2/country/WLD',
      status: 200,
      ok: true,
      latencyMs: Date.now() - start,
    });
  } catch (err) {
    store.recordApiLog({
      source: 'World Bank API',
      endpoint: 'api.worldbank.org/v2/country/WLD',
      status: 503,
      ok: false,
      latencyMs: Date.now() - start,
      errorMessage: err instanceof Error ? err.message : 'World Bank WLD fetch failed',
    });
  }

  const estimatedBirthsPerYear = Math.round(pop * (birthRate / 1000));
  const estimatedBirthsPerMonth = Math.round(estimatedBirthsPerYear / 12);
  const estimatedBirthsPerDay = Math.round(estimatedBirthsPerYear / 365.25);
  const estimatedBirthsPerSecond = Number((estimatedBirthsPerYear / (365.25 * 86400)).toFixed(2));

  const estimatedDeathsPerYear = Math.round(pop * (deathRate / 1000));
  const estimatedDeathsPerMonth = Math.round(estimatedDeathsPerYear / 12);
  const estimatedDeathsPerDay = Math.round(estimatedDeathsPerYear / 365.25);
  const estimatedDeathsPerSecond = Number((estimatedDeathsPerYear / (365.25 * 86400)).toFixed(2));

  const payload: WorldDemographics = {
    worldPopulation: pop,
    populationYear: popYear,
    birthRatePer1000: birthRate,
    deathRatePer1000: deathRate,
    lifeExpectancy,
    populationGrowthPct: growthPct,
    worldGdpUsd: worldGdp,
    gdpYear,
    estimatedBirthsPerYear,
    estimatedBirthsPerMonth,
    estimatedBirthsPerDay,
    estimatedBirthsPerSecond,
    estimatedDeathsPerYear,
    estimatedDeathsPerMonth,
    estimatedDeathsPerDay,
    estimatedDeathsPerSecond,
    dataSource: 'World Bank Open Data (SP.POP.TOTL, SP.DYN.CBRT.IN, SP.DYN.CDRT.IN, NY.GDP.MKTP.CD)',
    methodologyNote:
      'Annual population, crude birth/death rates, life expectancy, and GDP are official World Bank indicators. Daily, monthly, and live per-second birth/death counters are mathematical estimates calculated from those official annual rates.',
    historicalSeries,
  };

  worldStatsCache = { data: payload, fetchedAt: Date.now() };
  return payload;
}

export async function getWorldCountriesGeoJson(): Promise<unknown> {
  if (cachedGeoJson && Date.now() - geoJsonFetchedAt < 1000 * 60 * 60 * 24) {
    return cachedGeoJson;
  }
  const urls = [
    'https://raw.githubusercontent.com/datasets/geo-countries/master/data/countries.geojson',
    'https://raw.githubusercontent.com/johan/world.geo.json/master/countries.geo.json',
  ];
  for (const url of urls) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 6000);
    try {
      const resp = await fetch(url, { signal: controller.signal });
      clearTimeout(timer);
      if (resp.ok) {
        const json = await resp.json();
        cachedGeoJson = json;
        geoJsonFetchedAt = Date.now();
        return json;
      }
    } catch {
      clearTimeout(timer);
    }
  }
  return { type: 'FeatureCollection', features: [] };
}

export async function findNearestCountryByCoords(lat: number, lng: number): Promise<CountryProfile> {
  const countries = await getAllCountries();
  let best = BASELINE_COUNTRIES[0];
  let bestDist = Infinity;
  for (const c of countries) {
    const dLat = c.lat - lat;
    const dLng = c.lng - lng;
    const dist = dLat * dLat + dLng * dLng;
    if (dist < bestDist) {
      bestDist = dist;
      best = c;
    }
  }
  return best;
}

function codeToFlagEmoji(code: string): string {
  const upper = code.toUpperCase();
  if (upper.length !== 2) return '🌍';
  return String.fromCodePoint(...upper.split('').map((ch) => 127397 + ch.charCodeAt(0)));
}
