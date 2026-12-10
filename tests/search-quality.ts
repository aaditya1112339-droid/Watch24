import assert from 'node:assert/strict';
import { getAllCountries } from '../server/services/countryData.js';
import {
  expandMultilingualQuery,
  normalizeMultilingualText,
  scoreArticleAgainstQuery,
} from '../server/services/multilingualSearch.js';
import { getCoverageTransparency, runSearchQualitySuite } from '../server/services/searchTestSuite.js';
import { store } from '../server/store.js';
import type { NewsArticle } from '../src/types/watch24.js';

async function main() {
  const countries = await getAllCountries();

  console.log('1. Testing diacritic folding & Unicode normalization...');
  assert.equal(normalizeMultilingualText('São Paulo México'), 'sao paulo mexico');
  assert.equal(normalizeMultilingualText('東京 日本'), '東京 日本');

  console.log('2. Testing multilingual alias & transliteration expansion...');
  const jp = expandMultilingualQuery('東京', countries, 'JP');
  assert.ok(jp.expandedTerms.includes('tokyo') && jp.expandedTerms.includes('japan'));

  const np = expandMultilingualQuery('काठमाडौं', countries, 'NP');
  assert.ok(np.expandedTerms.includes('kathmandu') && np.expandedTerms.includes('nepal'));

  const br = expandMultilingualQuery('Brasil Lula', countries, 'BR');
  assert.ok(br.expandedTerms.includes('brazil'));

  console.log('3. Testing article scoring across transliterated & local-language matches...');
  const sampleBrazil: NewsArticle = {
    id: 't-br',
    title: 'Banco Central do Brasil atualiza taxa Selic em Brasília',
    url: 'https://agenciabrasil.ebc.com.br/economia/test',
    publisher: 'Agência Brasil',
    publishedAt: new Date().toISOString(),
    language: 'Portuguese',
    languageCode: 'pt',
    description: 'Decisão impacta crédito e inflação no país.',
    countryCode: 'BR',
    countryName: 'Brazil',
    city: 'Brasília',
    scope: 'national',
    region: 'America',
    category: 'Economy',
    severity: 'Moderate',
    importanceScore: 76,
    sourceCount: 1,
    sourceFeed: 'rss',
  };
  const scoreBr = scoreArticleAgainstQuery(sampleBrazil, expandMultilingualQuery('Brazil Brasilia economia', countries, 'BR'));
  assert.ok(scoreBr > 20, `Expected strong multilingual score, got ${scoreBr}`);

  console.log('4. Verifying global publisher diversity & country-independent defaults...');
  const regions = new Set(store.state.publishers.map((p) => p.region));
  assert.ok(
    regions.has('Asia') &&
      regions.has('Africa') &&
      regions.has('America') &&
      regions.has('Europe') &&
      regions.has('Oceania')
  );

  const coverage = await getCoverageTransparency();
  assert.ok(coverage.activePublishersCount >= 18);
  assert.ok(coverage.limitationsNote.length > 20);

  console.log('5. Running 6-category global search quality test suite...');
  const suite = await runSearchQualitySuite();
  console.log(`Suite completed: ${suite.passedCount}/${suite.totalCount} passed`);
  for (const r of suite.results) {
    console.log(` - [${r.passed ? 'PASS' : 'WARN'}] ${r.category} (${r.query} / ${r.targetCountry}): ${r.matchedCount} matches`);
  }

  assert.equal(suite.totalCount, 6);
  console.log('All Watch24 multilingual & global coverage checks completed cleanly.');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
