import type { CountryProfile, NewsArticle } from '../../src/types/watch24.js';

/**
 * Normalizes text for diacritic-insensitive and cross-script matching.
 */
export function normalizeMultilingualText(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

/**
 * Bidirectional multilingual & transliteration dictionary covering:
 * - Local/native country & city names
 * - Alternative spellings & transliterations
 * - Core news topics across English, Spanish, Portuguese, French, German, Japanese, Indonesian, Nepali, Arabic, Korean
 */
const ALIAS_GROUPS: string[][] = [
  ['earthquake', 'seismic', 'quake', 'terremoto', 'sismo', 'gempa', '地震', 'भूकम्प', 'भूकंप', 'ভূমিকম্প', 'زلزال', 'زلزلہ', 'භූමිකම්පාව'],
  ['flood', 'flooding', 'monsoon', 'inundacion', 'inundacao', 'banjir', 'inondation', '洪水', 'बाढी', 'बाढ़', 'বন্যা', 'فيضان', 'سیلاب', 'ගංවතුර'],
  ['cyclone', 'hurricane', 'typhoon', 'huracan', 'ciclon', 'taifun', '台風', 'चक्रवात', 'घूर्णन', 'ঘূর্ণিঝড়', 'طوفان'],
  ['election', 'elections', 'vote', 'parliament', 'elecciones', 'eleicoes', 'wahl', '選挙', 'चुनाव', 'निर्वाचन', 'संसद', 'निर्वाचन', 'নির্বাচন', 'انتخابات', 'මැතිවරණය'],
  ['economy', 'economic', 'gdp', 'budget', 'inflation', 'economia', 'wirtschaft', '経済', 'अर्थतन्त्र', 'अर्थव्यवस्था', 'बजेट', 'অর্থনীতি', 'معیشت', 'ආර්ථිකය', 'ekonomi'],
  ['technology', 'tech', 'ai', 'semiconductor', 'digital', 'tecnologia', 'technologie', '技術', 'प्रविधि', 'तकनीक', 'প্রযুক্তি', 'ٹیکنالوجی', 'teknologi'],
  ['protest', 'protests', 'demonstration', 'strike', 'bandh', 'protesta', 'manifestacao', '抗議', 'प्रदर्शन', 'आन्दोलन', 'बन्द', 'বিক্ষোভ', 'احتجاج'],
  ['health', 'hospital', 'vaccine', 'dengue', 'salud', 'saude', 'gesundheit', '健康', 'स्वास्थ्य', 'अस्पताल', 'स्वास्थ्य', 'স্বাস্থ্য', 'صحت', 'සෞඛ්‍ය', 'kesehatan'],
  ['education', 'university', 'school', 'exam', 'educacion', 'educacao', 'bildung', '教育', 'शिक्षा', 'विश्वविद्यालय', 'শিক্ষা', 'تعلیم', 'අධ්‍යාපනය', 'pendidikan'],
  ['environment', 'climate', 'glacier', 'himalaya', 'medio ambiente', 'klima', '環境', 'वातावरण', 'जलवायु', 'पर्यावरण', 'পরিবেশ', 'ماحولیات', 'lingkungan'],
  ['infrastructure', 'hydropower', 'highway', 'road', 'bridge', 'airport', 'पूर्वाधार', 'जलविद्युत', 'सडक', 'विमानस्थल', 'अवকাঠামো', 'بنیادی ڈھانچہ'],
  ['transport', 'transportation', 'traffic', 'railway', 'metro', 'यातायात', 'रेलवे', 'সড়ক ও পরিবহন'],
  ['safety', 'police', 'security', 'crime', 'सुरक्षा', 'प्रहरी', 'पुलिस', 'পুলিশ', 'پولیس'],
  ['culture', 'festival', 'heritage', 'temple', 'संस्कृति', 'चाडपर्व', 'जात्रा', 'सम्पदा', 'संस्कृति', 'সংস্কৃতি', 'ثقافت'],
  ['sports', 'football', 'soccer', 'cricket', 'olympics', 'deportes', 'esportes', 'スポーツ', 'खेलकुद', 'क्रिकेट', 'खेला', 'খেলাধুলা', 'کھیل'],
  ['tokyo', '東京', 'tokio'],
  ['kyiv', 'kiev', 'київ'],
  ['turkiye', 'turkey', 'türkiye', 'ankara', 'istanbul'],
  ['brazil', 'brasil', 'brasilia', 'sao paulo', 'são paulo'],
  ['japan', 'nihon', 'nippon', '日本'],
  ['germany', 'deutschland', 'berlin', 'munich', 'munchen'],
  ['france', 'paris', 'francia'],
  ['spain', 'espana', 'españa', 'madrid', 'barcelona'],
  ['india', 'bharat', 'hindustan', 'भारत', 'इंडिया', 'हिन्दुस्तान', 'انڈیا'],
  ['mumbai', 'bombay', 'मुम्बई', 'मुंबई', 'maharashtra', 'महाराष्ट्र', 'pune', 'nagpur'],
  ['delhi', 'new delhi', 'दिल्ली', 'नई दिल्ली'],
  ['bengaluru', 'bangalore', 'बेंगलुरु', 'karnataka', 'chennai', 'madras', 'hyderabad', 'kolkata', 'calcutta', 'কলকাতা', 'kochi'],
  ['nepal', 'नेपाल', 'नेपालमा', 'nepali', 'नेपाली', 'nepalभाषा', 'नेपालभाषा', 'newari', 'maithili', 'मैथिली', 'bhojpuri', 'भोजपुरी', 'tharu', 'थारु'],
  ['kathmandu', 'काठमाण्डौ', 'काठमाडौँ', 'काठमाडौं', 'येँ', 'lalitpur', 'ललितपुर', 'patan', 'पाटन', 'bhaktapur', 'भक्तपुर', 'bagmati', 'बागमती', 'hetauda', 'हेटौंडा'],
  ['pokhara', 'पोखरा', 'gandaki', 'गण्डकी', 'kaski', 'कास्की', 'baglung', 'बागलुङ', 'gorkha', 'गोरखा'],
  ['biratnagar', 'विराटनगर', 'koshi', 'कोशी', 'dharan', 'धरान', 'itahari', 'इटहरी', 'birtamod', 'बिर्तामोड', 'jhapa', 'झापा'],
  ['janakpur', 'जनकपुर', 'madhesh', 'मधेश', 'birgunj', 'वीरगञ्ज', 'वीरगंज', 'kalaiya', 'कलैया', 'lahan', 'लहान'],
  ['butwal', 'बुटवल', 'lumbini', 'लुम्बिनी', 'bhairahawa', 'भैरहवा', 'siddharthanagar', 'nepalgunj', 'नेपालगञ्ज', 'ghorahi', 'घोराही'],
  ['birendranagar', 'वीरेन्द्रनगर', 'surkhet', 'सुर्खेत', 'karnali', 'कर्णाली', 'jumla', 'जुम्ला', 'dailekh', 'दैलेख'],
  ['dhangadhi', 'धनगढी', 'sudurpashchim', 'सुदूरपश्चिम', 'mahendranagar', 'महेन्द्रनगर', 'dadeldhura', 'डडेल्धुरा'],
  ['bangladesh', 'বাংলাদেশ', 'dhaka', 'ঢাকা', 'dacca', 'chattogram', 'chittagong', 'চট্টগ্রাম', 'sylhet', 'সিলেট', 'khulna', 'rajshahi'],
  ['pakistan', 'پاکستان', 'islamabad', 'اسلام آباد', 'karachi', 'کراچی', 'lahore', 'لاہور', 'peshawar', 'quetta', 'punjab', 'sindh'],
  ['sri lanka', 'lanka', 'ශ්‍රී ලංකාව', 'colombo', 'කොළඹ', 'kandy', 'galle', 'jaffna', 'sinhala', 'සිංහල'],
  ['bhutan', 'འབྲུག་ཡུལ', 'thimphu', 'ཐིམ་ཕུ', 'paro', 'phuentsholing'],
  ['maldives', 'ދިވެހިރާއްޖެ', 'male', 'malé', 'މާލެ', 'addu', 'dhivehi', 'ދިވެހި'],
  ['afghanistan', 'افغانستان', 'kabul', 'کابل', 'kandahar', 'herat', 'mazar-i-sharif'],
  ['china', 'zhongguo', '中国', 'beijing', 'peking', 'shanghai'],
  ['south korea', 'korea', '한국', 'seoul', '서울'],
  ['indonesia', 'jakarta', 'surabaya', 'nusantara'],
  ['kenya', 'nairobi', 'mombasa'],
  ['nigeria', 'abuja', 'lagos'],
  ['egypt', 'misr', 'مصر', 'cairo', 'القاهرة'],
  ['mexico', 'méxico', 'ciudad de mexico'],
  ['chile', 'santiago', 'valparaiso'],
  ['argentina', 'buenos aires'],
  ['south africa', 'pretoria', 'cape town', 'johannesburg'],
  ['ukraine', 'ukraina', 'україна'],
  ['saudi arabia', 'riyadh', 'الرياض'],
];

const ENTITY_ALIASES: Record<string, string[]> = {
  'lula': ['luiz inacio lula da silva', 'brazil', 'brasilia'],
  'modi': ['narendra modi', 'नरेन्द्र मोदी', 'india', 'new delhi'],
  'ruto': ['william ruto', 'kenya', 'nairobi'],
  'ishiba': ['shigeru ishiba', 'japan', 'tokyo'],
  'prabowo': ['prabowo subianto', 'indonesia', 'jakarta'],
  'macron': ['emmanuel macron', 'france', 'paris'],
  'sheinbaum': ['claudia sheinbaum', 'mexico', 'mexico city'],
  'tinubu': ['bola tinubu', 'nigeria', 'abuja'],
  'oli': ['kp sharma oli', 'केपी शर्मा ओली', 'ओली', 'nepal', 'kathmandu'],
  'prachanda': ['pushpa kamal dahal', 'प्रचण्ड', 'पुष्पकमल दाहाल', 'nepal', 'kathmandu'],
  'deuba': ['sher bahadur deuba', 'शेरबहादुर देउवा', 'nepal'],
  'balen': ['balen shah', 'balendra shah', 'बालेन शाह', 'kathmandu', 'nepal'],
  'yunus': ['muhammad yunus', 'ড. মুহাম্মদ ইউনূস', 'bangladesh', 'dhaka'],
  'dissanayake': ['anura kumara dissanayake', 'sri lanka', 'colombo'],
  'zelensky': ['volodymyr zelenskyy', 'zelenskyy', 'ukraine', 'kyiv'],
  'merkel': ['germany', 'berlin'],
  'sam altman': ['openai', 'artificial intelligence', 'technology'],
  'tsmc': ['taiwan', 'semiconductor', 'chips', 'technology'],
};

export interface ExpandedSearchQuery {
  original: string;
  normalizedTokens: string[];
  expandedTerms: string[];
  inferredCountryCodes: string[];
}

export function expandMultilingualQuery(
  rawQuery: string,
  countries: CountryProfile[],
  countryHintCode?: string
): ExpandedSearchQuery {
  const normFull = normalizeMultilingualText(rawQuery);
  const rawTokens = rawQuery
    .split(/\s+/)
    .map((t) => t.trim())
    .filter((t) => t.length > 0);
  const normalizedTokens = normFull
    .split(/\s+/)
    .map((t) => t.trim())
    .filter((t) => t.length > 1);

  const expandedSet = new Set<string>();
  for (const tok of rawTokens) expandedSet.add(tok.toLowerCase());
  for (const tok of normalizedTokens) expandedSet.add(tok);
  if (normFull) expandedSet.add(normFull);

  // Match alias groups
  for (const group of ALIAS_GROUPS) {
    const normalizedGroup = group.map(normalizeMultilingualText);
    const hit =
      normalizedGroup.some((g) => g.length >= 2 && normFull.includes(g)) ||
      normalizedTokens.some((t) => normalizedGroup.includes(t));
    if (hit) {
      for (const alias of group) {
        expandedSet.add(alias.toLowerCase());
        expandedSet.add(normalizeMultilingualText(alias));
      }
    }
  }

  // Match public figures / entities (supports native scripts)
  for (const [entity, related] of Object.entries(ENTITY_ALIASES)) {
    const relatedNorm = related.map(normalizeMultilingualText);
    if (
      normFull.includes(entity) ||
      normalizedTokens.includes(entity) ||
      relatedNorm.some((r) => r.length >= 3 && normFull.includes(r))
    ) {
      expandedSet.add(entity);
      for (const r of related) {
        expandedSet.add(r.toLowerCase());
        expandedSet.add(normalizeMultilingualText(r));
      }
    }
  }

  // Match country native names, altSpellings, capitals
  const inferredCountryCodes = new Set<string>();
  if (countryHintCode && countryHintCode !== 'GLOBAL' && countryHintCode !== 'ALL') {
    inferredCountryCodes.add(countryHintCode.toUpperCase());
    const hintC = countries.find((c) => c.code === countryHintCode.toUpperCase());
    if (hintC) {
      expandedSet.add(normalizeMultilingualText(hintC.name));
      if (hintC.capital) expandedSet.add(normalizeMultilingualText(hintC.capital));
      for (const n of hintC.nativeNames || []) expandedSet.add(n.toLowerCase());
    }
  }

  for (const c of countries) {
    const candidates = [
      c.name,
      c.officialName,
      c.capital,
      ...(c.nativeNames || []),
      ...(c.altSpellings || []),
    ].filter(Boolean);

    const matched = candidates.some((cand) => {
      const nc = normalizeMultilingualText(cand);
      return nc.length >= 3 && (normFull.includes(nc) || normalizedTokens.includes(nc));
    });

    if (matched) {
      inferredCountryCodes.add(c.code);
      expandedSet.add(normalizeMultilingualText(c.name));
      if (c.capital) expandedSet.add(normalizeMultilingualText(c.capital));
    }
  }

  return {
    original: rawQuery,
    normalizedTokens,
    expandedTerms: Array.from(expandedSet).filter((t) => t.length >= 2),
    inferredCountryCodes: Array.from(inferredCountryCodes),
  };
}

export function scoreArticleAgainstQuery(
  article: NewsArticle,
  expanded: ExpandedSearchQuery
): number {
  if (!expanded.original.trim()) return 0;

  const haystackRaw = `${article.title} ${article.description} ${article.publisher} ${article.countryName || ''} ${article.adminRegion || ''} ${article.city || ''} ${(article.affectedCities || []).join(' ')} ${(article.affectedRegions || []).join(' ')} ${article.category} ${article.language}`;
  const haystackNorm = normalizeMultilingualText(haystackRaw);
  const titleNorm = normalizeMultilingualText(article.title);

  let score = 0;
  const origNorm = normalizeMultilingualText(expanded.original);
  if (origNorm && titleNorm.includes(origNorm)) score += 60;
  else if (origNorm && haystackNorm.includes(origNorm)) score += 40;

  for (const term of expanded.expandedTerms) {
    const tNorm = normalizeMultilingualText(term);
    if (!tNorm) continue;
    if (titleNorm.includes(tNorm)) {
      score += 18;
    } else if (haystackNorm.includes(tNorm) || haystackRaw.toLowerCase().includes(term.toLowerCase())) {
      score += 9;
    }
  }

  if (article.countryCode && expanded.inferredCountryCodes.includes(article.countryCode)) {
    score += 22;
  }

  return score;
}
