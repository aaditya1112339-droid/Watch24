import { GoogleGenAI, Type } from '@google/genai';
import { store } from '../store.js';
import type {
  ChatResponsePayload,
  DisasterAlert,
  FutureOutlookAnalysis,
  NewsArticle,
  NewsCategory,
} from '../../src/types/watch24.js';

export type AiProvider = 'gemini' | 'groq' | 'openrouter' | 'cloudflare';

const GEMINI_PRIMARY_MODEL = 'gemini-3.5-flash-lite';
const GEMINI_TRANSCRIBE_MODEL = 'gemini-3.5-transcribe';

const GROQ_CHAT_COMPLETIONS_URL = 'https://api.groq.com/openai/v1/chat/completions';
const GROQ_MODELS_URL = 'https://api.groq.com/openai/v1/models';
const GROQ_AUDIO_TRANSCRIBE_URL = 'https://api.groq.com/openai/v1/audio/transcriptions';

const OPENROUTER_CHAT_COMPLETIONS_URL = 'https://openrouter.ai/api/v1/chat/completions';

const AI_TIMEOUT_MS = 18_000;

let cachedGroqModels: string[] | null = null;
let groqModelsFetchedAt = 0;
let cachedCloudflareAccountId: string | null = null;

export function getGeminiApiKey(): string | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') return null;
  return apiKey;
}

export function getGroqApiKey(): string | null {
  const key = process.env.GROQ_API_KEY?.trim();
  if (!key || key === 'MY_GROQ_API_KEY') return null;
  return key;
}

export function getOpenRouterApiKey(): string | null {
  const key = process.env.OPENROUTER_API_KEY?.trim();
  if (!key || key === 'MY_OPENROUTER_API_KEY') return null;
  return key;
}

export function getCloudflareWorkersConfig(): { apiToken: string | null; accountId: string | null } {
  const apiToken =
    process.env.CLOUDFLARE_API_TOKEN?.trim() ||
    process.env.CLOUDFLARE_WORKERS_AI_KEY?.trim() ||
    process.env.CF_API_TOKEN?.trim() ||
    null;
  const accountId =
    process.env.CLOUDFLARE_ACCOUNT_ID?.trim() ||
    process.env.CF_ACCOUNT_ID?.trim() ||
    cachedCloudflareAccountId ||
    null;

  return {
    apiToken: apiToken && apiToken !== 'MY_CLOUDFLARE_API_TOKEN' ? apiToken : null,
    accountId: accountId && accountId !== 'MY_CLOUDFLARE_ACCOUNT_ID' ? accountId : null,
  };
}

function getGeminiClient(): GoogleGenAI {
  const apiKey = getGeminiApiKey();
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured in Settings > Secrets.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function extractJsonText(raw: string): string {
  const trimmed = raw.trim();
  const fenced = /^```(?:json)?\s*([\s\S]*?)\s*```$/i.exec(trimmed);
  if (fenced?.[1]) return fenced[1].trim();
  const firstBrace = trimmed.indexOf('{');
  const lastBrace = trimmed.lastIndexOf('}');
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    return trimmed.slice(firstBrace, lastBrace + 1);
  }
  return trimmed;
}

async function withTimeout<T>(promise: Promise<T>, timeoutMs: number, label: string): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<T>((_resolve, reject) => {
        timer = setTimeout(() => reject(new Error(`${label} timed out after ${timeoutMs}ms`)), timeoutMs);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

async function resolveGroqCandidateModels(apiKey: string): Promise<string[]> {
  const configured = process.env.GROQ_MODEL?.trim();
  const defaults = [
    'llama-3.3-70b-versatile',
    'openai/gpt-oss-120b',
    'llama-3.1-8b-instant',
    'qwen/qwen3-32b',
  ];
  const now = Date.now();

  if (cachedGroqModels && now - groqModelsFetchedAt < 1000 * 60 * 60) {
    return Array.from(new Set([...(configured ? [configured] : []), ...cachedGroqModels, ...defaults]));
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    const resp = await fetch(GROQ_MODELS_URL, {
      headers: { Authorization: `Bearer ${apiKey}` },
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (resp.ok) {
      const json = (await resp.json()) as { data?: Array<{ id?: string }> };
      const available = (json.data || [])
        .map((m) => m.id)
        .filter(
          (id): id is string =>
            Boolean(
              id &&
                !id.includes('whisper') &&
                !id.includes('tts') &&
                !id.includes('guard') &&
                !id.includes('prompt-guard')
            )
        );
      if (available.length > 0) {
        cachedGroqModels = available;
        groqModelsFetchedAt = now;
        const prioritized = defaults.filter((d) => available.includes(d));
        return Array.from(
          new Set([...(configured ? [configured] : []), ...prioritized, ...available, ...defaults])
        );
      }
    }
  } catch {
    // Fall back to default Groq models
  }

  return Array.from(new Set([...(configured ? [configured] : []), ...defaults]));
}

async function resolveCloudflareAccountId(apiToken: string): Promise<string> {
  const { accountId } = getCloudflareWorkersConfig();
  if (accountId) return accountId;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);
  try {
    const resp = await fetch('https://api.cloudflare.com/client/v4/accounts?per_page=5', {
      headers: { Authorization: `Bearer ${apiToken}` },
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (resp.ok) {
      const json = (await resp.json()) as { result?: Array<{ id?: string }> };
      const resolvedId = json.result?.[0]?.id?.trim();
      if (resolvedId) {
        cachedCloudflareAccountId = resolvedId;
        return resolvedId;
      }
    }
  } catch {
    clearTimeout(timer);
  }
  throw new Error(
    'CLOUDFLARE_ACCOUNT_ID is required alongside CLOUDFLARE_API_TOKEN (could not auto-detect account ID).'
  );
}

async function callOpenAiCompatibleJson<T>(options: {
  provider: Exclude<AiProvider, 'gemini'>;
  label: string;
  endpointHostLabel: string;
  url: string;
  apiKey: string;
  extraHeaders?: Record<string, string>;
  candidateModels: string[];
  allowJsonModeFallback?: boolean;
  systemInstruction: string;
  prompt: string;
  jsonShapeExample: string;
}): Promise<{ data: T; model: string }> {
  let lastError: Error | null = null;

  for (const model of options.candidateModels.slice(0, 4)) {
    const start = Date.now();
    let useJsonFormat = true;

    for (let attempt = 0; attempt < (options.allowJsonModeFallback ? 2 : 1); attempt++) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), AI_TIMEOUT_MS);

      try {
        const payloadBody: Record<string, unknown> = {
          model,
          messages: [
            {
              role: 'system',
              content: `${options.systemInstruction}\n\nReturn ONLY a single valid JSON object matching this schema:\n${options.jsonShapeExample}`,
            },
            {
              role: 'user',
              content: options.prompt,
            },
          ],
          temperature: 0.2,
        };
        if (useJsonFormat) {
          payloadBody.response_format = { type: 'json_object' };
        }

        const resp = await fetch(options.url, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${options.apiKey}`,
            ...(options.extraHeaders || {}),
          },
          signal: controller.signal,
          body: JSON.stringify(payloadBody),
        });
        clearTimeout(timer);

        if (!resp.ok) {
          const errBody = await resp.text().catch(() => '');
          const errMsg = `${options.label} HTTP ${resp.status}${errBody ? `: ${errBody.slice(0, 180)}` : ''}`;
          lastError = new Error(errMsg);

          // Some OpenRouter / Cloudflare models reject response_format: json_object — retry once without it
          if (
            options.allowJsonModeFallback &&
            useJsonFormat &&
            resp.status === 400 &&
            (errBody.toLowerCase().includes('response_format') ||
              errBody.toLowerCase().includes('json_object') ||
              errBody.toLowerCase().includes('json mode'))
          ) {
            useJsonFormat = false;
            continue;
          }

          // Model unavailable -> try next candidate model
          if (resp.status === 404 || errBody.toLowerCase().includes('model')) {
            break;
          }

          store.recordApiLog({
            source: options.label,
            endpoint: `${options.endpointHostLabel} (${model})`,
            status: resp.status,
            ok: false,
            latencyMs: Date.now() - start,
            errorMessage: errMsg,
          });
          throw lastError;
        }

        const payload = (await resp.json()) as {
          choices?: Array<{ message?: { content?: string } }>;
        };
        const content = payload.choices?.[0]?.message?.content;
        if (!content) {
          throw new Error(`${options.label} returned an empty response.`);
        }

        const parsed = JSON.parse(extractJsonText(content)) as T;
        store.recordApiLog({
          source: options.label,
          endpoint: `${options.endpointHostLabel} (${model})`,
          status: 200,
          ok: true,
          latencyMs: Date.now() - start,
        });
        return { data: parsed, model };
      } catch (err) {
        clearTimeout(timer);
        lastError = err instanceof Error ? err : new Error(`${options.label} request failed`);
        // If error wasn't handled as a retry/continue above, log & abort for auth/network errors
        if (
          !lastError.message.includes('HTTP 404') &&
          !lastError.message.toLowerCase().includes('model')
        ) {
          store.recordApiLog({
            source: options.label,
            endpoint: `${options.endpointHostLabel} (${model})`,
            status: 503,
            ok: false,
            latencyMs: Date.now() - start,
            errorMessage: lastError.message,
          });
          throw lastError;
        }
        break;
      }
    }
  }

  throw lastError || new Error(`All ${options.label} model attempts failed.`);
}

async function runWithPriorityChain<T>(options: {
  taskLabel: string;
  systemInstruction: string;
  prompt: string;
  jsonShapeExample: string;
  geminiRunner: () => Promise<T>;
}): Promise<{ data: T; provider: AiProvider; model: string; fallbackUsed: boolean }> {
  const failures: string[] = [];

  // Priority 1: Google Gemini
  const gemStart = Date.now();
  if (getGeminiApiKey()) {
    try {
      const data = await withTimeout(options.geminiRunner(), AI_TIMEOUT_MS, 'Gemini API');
      store.recordApiLog({
        source: 'Google Gemini AI',
        endpoint: `models/${GEMINI_PRIMARY_MODEL} (${options.taskLabel})`,
        status: 200,
        ok: true,
        latencyMs: Date.now() - gemStart,
      });
      return {
        data,
        provider: 'gemini',
        model: GEMINI_PRIMARY_MODEL,
        fallbackUsed: false,
      };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gemini request failed';
      failures.push(`Gemini: ${msg}`);
      store.recordApiLog({
        source: 'Google Gemini AI',
        endpoint: `models/${GEMINI_PRIMARY_MODEL} (${options.taskLabel})`,
        status: msg.includes('429') || msg.includes('RESOURCE_EXHAUSTED') ? 429 : 503,
        ok: false,
        latencyMs: Date.now() - gemStart,
        errorMessage: msg,
      });
    }
  } else {
    failures.push('Gemini: GEMINI_API_KEY not configured');
  }

  // Priority 2: Groq Cloud
  const groqKey = getGroqApiKey();
  if (groqKey) {
    try {
      const candidateModels = await resolveGroqCandidateModels(groqKey);
      const groqResult = await callOpenAiCompatibleJson<T>({
        provider: 'groq',
        label: 'Groq AI (Backup 1)',
        endpointHostLabel: 'api.groq.com/openai/v1/chat/completions',
        url: GROQ_CHAT_COMPLETIONS_URL,
        apiKey: groqKey,
        candidateModels,
        systemInstruction: options.systemInstruction,
        prompt: options.prompt,
        jsonShapeExample: options.jsonShapeExample,
      });
      return {
        data: groqResult.data,
        provider: 'groq',
        model: groqResult.model,
        fallbackUsed: true,
      };
    } catch (err) {
      failures.push(`Groq: ${err instanceof Error ? err.message : 'Failed'}`);
    }
  }

  // Priority 3: OpenRouter
  const openRouterKey = getOpenRouterApiKey();
  if (openRouterKey) {
    try {
      const configuredOrModel = process.env.OPENROUTER_MODEL?.trim();
      const orModels = Array.from(
        new Set([
          ...(configuredOrModel ? [configuredOrModel] : []),
          'google/gemini-2.5-flash',
          'meta-llama/llama-3.3-70b-instruct:free',
          'openai/gpt-4o-mini',
          'openrouter/auto',
        ])
      );
      const orResult = await callOpenAiCompatibleJson<T>({
        provider: 'openrouter',
        label: 'OpenRouter AI (Backup 2)',
        endpointHostLabel: 'openrouter.ai/api/v1/chat/completions',
        url: OPENROUTER_CHAT_COMPLETIONS_URL,
        apiKey: openRouterKey,
        extraHeaders: {
          'HTTP-Referer': process.env.APP_URL?.trim() || 'https://watch24.app',
          'X-Title': 'Watch24',
        },
        candidateModels: orModels,
        allowJsonModeFallback: true,
        systemInstruction: options.systemInstruction,
        prompt: options.prompt,
        jsonShapeExample: options.jsonShapeExample,
      });
      return {
        data: orResult.data,
        provider: 'openrouter',
        model: orResult.model,
        fallbackUsed: true,
      };
    } catch (err) {
      failures.push(`OpenRouter: ${err instanceof Error ? err.message : 'Failed'}`);
    }
  }

  // Priority 4: Cloudflare Workers AI
  const cfConfig = getCloudflareWorkersConfig();
  if (cfConfig.apiToken) {
    try {
      const accountId = await resolveCloudflareAccountId(cfConfig.apiToken);
      const configuredCfModel = process.env.CLOUDFLARE_MODEL?.trim();
      const cfModels = Array.from(
        new Set([
          ...(configuredCfModel ? [configuredCfModel] : []),
          '@cf/meta/llama-3.3-70b-instruct-fp8-fast',
          '@cf/meta/llama-3.1-8b-instruct-fast',
          '@cf/qwen/qwen2.5-72b-instruct',
        ])
      );
      const cfResult = await callOpenAiCompatibleJson<T>({
        provider: 'cloudflare',
        label: 'Cloudflare Workers AI (Backup 3)',
        endpointHostLabel: `api.cloudflare.com/.../ai/v1/chat/completions`,
        url: `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(accountId)}/ai/v1/chat/completions`,
        apiKey: cfConfig.apiToken,
        candidateModels: cfModels,
        allowJsonModeFallback: true,
        systemInstruction: options.systemInstruction,
        prompt: options.prompt,
        jsonShapeExample: options.jsonShapeExample,
      });
      return {
        data: cfResult.data,
        provider: 'cloudflare',
        model: cfResult.model,
        fallbackUsed: true,
      };
    } catch (err) {
      failures.push(`Cloudflare Workers AI: ${err instanceof Error ? err.message : 'Failed'}`);
    }
  }

  throw new Error(
    `All configured AI providers failed or none are configured. (${failures.join(' | ')})`
  );
}

const classifyCache = new Map<
  string,
  {
    expiresAt: number;
    value: { category: NewsCategory; summary: string; severity: 'Major' | 'Moderate' | 'Minor' };
  }
>();

export async function classifyAndSummarizeArticle(article: {
  title: string;
  description: string;
  publisher: string;
  countryName?: string;
  targetLanguage?: string;
}): Promise<{
  category: NewsCategory;
  summary: string;
  severity: 'Major' | 'Moderate' | 'Minor';
}> {
  const targetLang = article.targetLanguage?.trim() || 'English';
  const cacheKey = `${article.title.slice(0, 120)}::${article.publisher}::${targetLang}`.toLowerCase();
  const cached = classifyCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.value;
  }

  const langClause =
    targetLang.toLowerCase() !== 'english'
      ? ` Write the "summary" field in natural ${targetLang}. Keep "category" and "severity" in the exact English enum values listed below.`
      : '';

  const systemInstruction =
    'You are a strict factual intelligence analyst for Watch24. Never fabricate details outside the provided input. Never mention underlying AI model or provider names.';

  const prompt = `Analyze this news item using ONLY the provided headline, publisher, country, and description.
Do NOT invent any facts, coordinates, dates, casualty numbers, or quotes that are not explicitly present.

Title: ${article.title}
Publisher: ${article.publisher}
Country Context: ${article.countryName || 'Global'}
Description: ${article.description}

Return a JSON object classifying it into one of these exact categories:
National headlines, Regional news, Local city news, Politics, Technology, Science, Business, Economy, Environment, Climate, Natural disasters, Public safety, Transportation, Infrastructure, International relations, Sports, Culture, Entertainment, Health, Education, Community events.
Also provide a concise 2-sentence factual summary and a severity rating (Major, Moderate, or Minor).${langClause}`;

  const result = await runWithPriorityChain<{
    category?: NewsCategory;
    summary?: string;
    severity?: 'Major' | 'Moderate' | 'Minor';
  }>({
    taskLabel: 'classify',
    systemInstruction,
    prompt,
    jsonShapeExample: '{"category":"Politics","summary":"...","severity":"Moderate"}',
    geminiRunner: async () => {
      const ai = getGeminiClient();
      const response = await ai.models.generateContent({
        model: GEMINI_PRIMARY_MODEL,
        contents: prompt,
        config: {
          systemInstruction,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              category: {
                type: Type.STRING,
                description: 'One of the Watch24 news categories.',
              },
              summary: {
                type: Type.STRING,
                description: 'Concise 2-sentence factual summary grounded strictly in the provided text.',
              },
              severity: {
                type: Type.STRING,
                description: 'Major, Moderate, or Minor',
              },
            },
            required: ['category', 'summary', 'severity'],
          },
        },
      });
      const rawText = (response.text ?? '').trim();
      if (!rawText) throw new Error('Gemini returned an empty classification response.');
      return JSON.parse(extractJsonText(rawText)) as {
        category?: NewsCategory;
        summary?: string;
        severity?: 'Major' | 'Moderate' | 'Minor';
      };
    },
  });

  const parsed = result.data;
  const output = {
    category: parsed.category || 'Politics',
    summary: parsed.summary || article.description,
    severity: (parsed.severity === 'Major' || parsed.severity === 'Moderate' ? parsed.severity : 'Minor') as
      | 'Major'
      | 'Moderate'
      | 'Minor',
  };
  classifyCache.set(cacheKey, { expiresAt: Date.now() + 1000 * 60 * 60, value: output });
  if (classifyCache.size > 300) {
    const firstKey = classifyCache.keys().next().value;
    if (firstKey) classifyCache.delete(firstKey);
  }
  return output;
}

export async function generateFutureOutlookAnalysis(
  topic: string,
  recentArticles: NewsArticle[],
  recentDisasters: DisasterAlert[],
  targetLanguage = 'English'
): Promise<FutureOutlookAnalysis> {
  const evidencePool = [
    ...recentArticles.slice(0, 10).map((a) => ({
      title: a.title,
      publisher: a.publisher,
      url: a.url,
      publishedAt: a.publishedAt,
      category: a.category,
    })),
    ...recentDisasters.slice(0, 4).map((d) => ({
      title: d.title,
      publisher: d.agency,
      url: d.sourceUrl,
      publishedAt: d.publishedAt,
      category: d.type,
    })),
  ];

  const cleanLang = targetLanguage.trim() || 'English';
  const outlookLangClause =
    cleanLang.toLowerCase() !== 'english'
      ? `\n6. Write "title", "verifiedFactBasis", "possibleScenarios" descriptions/titles/drivers, and "factVsSpeculationNote" in natural ${cleanLang} (keep "confidenceLevel" in English enum values and preserve original source URLs/publisher names).`
      : '';

  const systemInstruction =
    'You are the Watch24 Strategic Foresight Analyst. Clearly distinguish verified evidence from forward-looking scenario analysis. Never invent URLs or publishers. Never mention underlying AI provider or model names.';

  const prompt = `Prepare a grounded Future Outlook intelligence briefing on the topic: "${topic}".
Base your analysis strictly on these real, currently collected Watch24 reports and established historical trends:
${JSON.stringify(evidencePool, null, 2)}

Requirements:
1. List 3-4 verified factual basis points directly observed in the collected sources or well-established public trends.
2. Provide 2-3 plausible future scenarios (short-term 3-12 months and medium-term 1-3 years), explicitly framed as analytical possibilities, NEVER as confirmed future facts.
3. Explicitly write a clear "factVsSpeculationNote" explaining what is verified today vs. what is uncertain projection.
4. Choose confidenceLevel from: "Moderate-High", "Moderate", "Exploratory / Low".
5. Select up to 5 real source citations from the evidence pool above (preserve exact title, publisher, and URL).${outlookLangClause}`;

  const result = await runWithPriorityChain<Partial<FutureOutlookAnalysis>>({
    taskLabel: 'future-outlook',
    systemInstruction,
    prompt,
    jsonShapeExample:
      '{"title":"...","confidenceLevel":"Moderate","verifiedFactBasis":["..."],"possibleScenarios":[{"horizon":"3-12 months","scenarioTitle":"...","description":"...","drivers":["..."]}],"factVsSpeculationNote":"...","sources":[{"title":"...","publisher":"...","url":"https://..."}]}',
    geminiRunner: async () => {
      const ai = getGeminiClient();
      const response = await ai.models.generateContent({
        model: GEMINI_PRIMARY_MODEL,
        contents: prompt,
        config: {
          systemInstruction,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              title: { type: Type.STRING },
              confidenceLevel: { type: Type.STRING },
              verifiedFactBasis: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              possibleScenarios: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    horizon: { type: Type.STRING },
                    scenarioTitle: { type: Type.STRING },
                    description: { type: Type.STRING },
                    drivers: {
                      type: Type.ARRAY,
                      items: { type: Type.STRING },
                    },
                  },
                  required: ['horizon', 'scenarioTitle', 'description', 'drivers'],
                },
              },
              factVsSpeculationNote: { type: Type.STRING },
              sources: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    title: { type: Type.STRING },
                    publisher: { type: Type.STRING },
                    url: { type: Type.STRING },
                  },
                  required: ['title', 'publisher', 'url'],
                },
              },
            },
            required: [
              'title',
              'confidenceLevel',
              'verifiedFactBasis',
              'possibleScenarios',
              'factVsSpeculationNote',
              'sources',
            ],
          },
        },
      });
      const rawText = (response.text ?? '').trim();
      if (!rawText) throw new Error('Gemini returned an empty Future Outlook response.');
      return JSON.parse(extractJsonText(rawText)) as Partial<FutureOutlookAnalysis>;
    },
  });

  const parsed = result.data;
  const validLevel =
    parsed.confidenceLevel === 'Moderate-High' || parsed.confidenceLevel === 'Exploratory / Low'
      ? parsed.confidenceLevel
      : 'Moderate';

  return {
    topic,
    title: parsed.title || `Future Outlook: ${topic}`,
    analysisDate: new Date().toISOString(),
    confidenceLevel: validLevel,
    verifiedFactBasis: parsed.verifiedFactBasis || [],
    possibleScenarios: parsed.possibleScenarios || [],
    factVsSpeculationNote:
      parsed.factVsSpeculationNote ||
      'Verified facts reflect currently published reports; future scenarios are analytical projections subject to geopolitical, scientific, and economic uncertainty.',
    sources: (parsed.sources || []).filter((s) => s.url?.startsWith('http')),
  };
}

export async function runWatch24Chat(
  question: string,
  history: Array<{ role: 'user' | 'assistant'; text: string }>,
  articles: NewsArticle[],
  disasters: DisasterAlert[],
  targetLanguage = 'English'
): Promise<ChatResponsePayload> {
  const qWords = question
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, '')
    .split(/\s+/)
    .filter((w) => w.length > 2);

  const scoreItem = (text: string) => {
    const lower = text.toLowerCase();
    let score = 0;
    for (const w of qWords) {
      if (lower.includes(w)) score += 3;
    }
    return score;
  };

  const rankedArticles = [...articles]
    .map((a) => ({
      item: a,
      score: scoreItem(`${a.title} ${a.description} ${a.countryName || ''} ${a.category}`),
    }))
    .sort((a, b) => b.score - a.score || b.item.importanceScore - a.item.importanceScore)
    .slice(0, 8)
    .map((x) => x.item);

  const rankedDisasters = [...disasters]
    .map((d) => ({
      item: d,
      score: scoreItem(`${d.title} ${d.description} ${d.countryName} ${d.type}`),
    }))
    .sort((a, b) => b.score - a.score)
    .slice(0, 5)
    .map((x) => x.item);

  const contextDocs = [
    ...rankedArticles.map((a) => ({
      type: 'News Article',
      title: a.title,
      publisher: a.publisher,
      country: a.countryName || 'Global',
      publishedAt: a.publishedAt,
      summary: a.aiSummary || a.description,
      url: a.url,
    })),
    ...rankedDisasters.map((d) => ({
      type: `Natural Disaster (${d.type})`,
      title: d.title,
      publisher: d.agency,
      country: d.countryName,
      publishedAt: d.publishedAt,
      summary: d.description,
      url: d.sourceUrl,
    })),
  ];

  const conversationSnippet = history
    .slice(-4)
    .map((h) => `${h.role === 'user' ? 'User' : 'Assistant'}: ${h.text}`)
    .join('\n');

  const cleanLang = targetLanguage.trim() || 'English';
  const chatLangClause =
    cleanLang.toLowerCase() !== 'english'
      ? `\n4. Write all items in "retrievedFacts" and the entire "aiExplanation" in natural ${cleanLang} (preserve original source URLs and publisher names in "citations").`
      : '';

  const systemInstruction =
    'You are the Watch24 Intelligence Assistant. Ground all current-events answers in the retrieved Watch24 context. Never fabricate sources, URLs, or live breaking claims not present in the context. Never mention or reveal any underlying AI provider, company, or model name (such as Gemini, Google, Groq, OpenRouter, Cloudflare, Llama, GPT, or OpenAI); if asked who you are, identify only as Watch24 Assistant.';

  const prompt = `User Question: ${question}

Recent Conversation Context:
${conversationSnippet || 'None'}

Watch24 Retrieved Live Sources:
${JSON.stringify(contextDocs, null, 2)}

Instructions:
1. Extract 2-5 direct "retrievedFacts" found strictly in the Watch24 Retrieved Live Sources above. If none of the retrieved sources specifically cover the user's country or query, state honestly in retrievedFacts that no matching live article was found in the current Watch24 feed.
2. Provide a clear, helpful "aiExplanation" answering the user's question with background context, explicitly distinguishing between what came from the retrieved live reports and general background knowledge.
3. Return "citations" strictly from the retrieved Watch24 sources that you actually referenced (preserving exact title, publisher, url, publishedAt). Never invent URLs or sources.${chatLangClause}`;

  const result = await runWithPriorityChain<Partial<ChatResponsePayload>>({
    taskLabel: 'chat',
    systemInstruction,
    prompt,
    jsonShapeExample:
      '{"retrievedFacts":["..."],"aiExplanation":"...","citations":[{"title":"...","publisher":"...","url":"https://...","publishedAt":"2026-01-01T00:00:00Z"}]}',
    geminiRunner: async () => {
      const ai = getGeminiClient();
      const response = await ai.models.generateContent({
        model: GEMINI_PRIMARY_MODEL,
        contents: prompt,
        config: {
          systemInstruction,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              retrievedFacts: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              aiExplanation: { type: Type.STRING },
              citations: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    title: { type: Type.STRING },
                    publisher: { type: Type.STRING },
                    url: { type: Type.STRING },
                    publishedAt: { type: Type.STRING },
                  },
                  required: ['title', 'publisher', 'url'],
                },
              },
            },
            required: ['retrievedFacts', 'aiExplanation', 'citations'],
          },
        },
      });
      const rawText = (response.text ?? '').trim();
      if (!rawText) throw new Error('Gemini returned an empty assistant response.');
      return JSON.parse(extractJsonText(rawText)) as Partial<ChatResponsePayload>;
    },
  });

  const parsed = result.data;
  return {
    retrievedFacts: parsed.retrievedFacts || [],
    aiExplanation: parsed.aiExplanation || 'Unable to generate analysis at this moment.',
    citations: (parsed.citations || []).filter((c) => c.url?.startsWith('http')),
    generatedAt: new Date().toISOString(),
  };
}

export async function translateTextsWithAI(
  texts: string[],
  targetLanguage: string
): Promise<string[]> {
  const cleanLang = targetLanguage.trim() || 'English';
  if (!texts.length) return [];

  const systemInstruction =
    'You are a precise multilingual translator for Watch24. Preserve proper nouns, numbers, and factual meaning. Return ONLY valid JSON.';

  const prompt = `Translate each string in the input array into natural ${cleanLang}.
Return a JSON object with a single "translations" array of exact length ${texts.length}, preserving the exact order and indices.

Input texts:
${JSON.stringify(texts)}`;

  const result = await runWithPriorityChain<{ translations?: string[] }>({
    taskLabel: 'translate',
    systemInstruction,
    prompt,
    jsonShapeExample: '{"translations":["..."]}',
    geminiRunner: async () => {
      const ai = getGeminiClient();
      const response = await ai.models.generateContent({
        model: GEMINI_PRIMARY_MODEL,
        contents: prompt,
        config: {
          systemInstruction,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              translations: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
            },
            required: ['translations'],
          },
        },
      });
      const rawText = (response.text ?? '').trim();
      if (!rawText) throw new Error('Translation response was empty.');
      return JSON.parse(extractJsonText(rawText)) as { translations?: string[] };
    },
  });

  const translated = Array.isArray(result.data?.translations) ? result.data.translations : [];
  return texts.map((orig, idx) => (typeof translated[idx] === 'string' && translated[idx].trim() ? translated[idx].trim() : orig));
}

async function transcribeWithGroqWhisper(
  audioBase64: string,
  cleanMime: string,
  groqKey: string
): Promise<{ text: string; model: string; provider: AiProvider }> {
  const start = Date.now();
  const ext = cleanMime.includes('mp4')
    ? 'mp4'
    : cleanMime.includes('ogg')
    ? 'ogg'
    : cleanMime.includes('wav')
    ? 'wav'
    : 'webm';
  const buffer = Buffer.from(audioBase64, 'base64');
  const form = new FormData();
  form.append('file', new Blob([buffer], { type: cleanMime }), `voice.${ext}`);
  form.append('model', 'whisper-large-v3-turbo');
  form.append('response_format', 'json');

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 20_000);
  try {
    const resp = await fetch(GROQ_AUDIO_TRANSCRIBE_URL, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${groqKey}`,
      },
      body: form,
      signal: controller.signal,
    });
    clearTimeout(timer);

    if (!resp.ok) {
      const errBody = await resp.text().catch(() => '');
      throw new Error(`Groq Whisper HTTP ${resp.status}${errBody ? `: ${errBody.slice(0, 160)}` : ''}`);
    }
    const json = (await resp.json()) as { text?: string };
    const text = (json.text || '').trim();
    if (!text) {
      throw new Error('No speech was detected in the recording.');
    }
    store.recordApiLog({
      source: 'Groq Whisper (Backup)',
      endpoint: 'api.groq.com/openai/v1/audio/transcriptions (whisper-large-v3-turbo)',
      status: 200,
      ok: true,
      latencyMs: Date.now() - start,
    });
    return { text, model: 'whisper-large-v3-turbo', provider: 'groq' };
  } catch (err) {
    clearTimeout(timer);
    const msg = err instanceof Error ? err.message : 'Groq Whisper transcription failed';
    store.recordApiLog({
      source: 'Groq Whisper (Backup)',
      endpoint: 'api.groq.com/openai/v1/audio/transcriptions',
      status: 503,
      ok: false,
      latencyMs: Date.now() - start,
      errorMessage: msg,
    });
    throw err;
  }
}

async function transcribeWithCloudflareWhisper(
  audioBase64: string,
  apiToken: string
): Promise<{ text: string; model: string; provider: AiProvider }> {
  const start = Date.now();
  const accountId = await resolveCloudflareAccountId(apiToken);
  const buffer = Buffer.from(audioBase64, 'base64');
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 20_000);
  try {
    const resp = await fetch(
      `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(accountId)}/ai/run/@cf/openai/whisper`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiToken}`,
          'Content-Type': 'application/octet-stream',
        },
        body: buffer,
        signal: controller.signal,
      }
    );
    clearTimeout(timer);
    if (!resp.ok) {
      const errBody = await resp.text().catch(() => '');
      throw new Error(`Cloudflare Whisper HTTP ${resp.status}${errBody ? `: ${errBody.slice(0, 160)}` : ''}`);
    }
    const json = (await resp.json()) as { result?: { text?: string } };
    const text = (json.result?.text || '').trim();
    if (!text) throw new Error('No speech was detected in the recording.');

    store.recordApiLog({
      source: 'Cloudflare Whisper (Backup)',
      endpoint: 'api.cloudflare.com/.../ai/run/@cf/openai/whisper',
      status: 200,
      ok: true,
      latencyMs: Date.now() - start,
    });
    return { text, model: '@cf/openai/whisper', provider: 'cloudflare' };
  } catch (err) {
    clearTimeout(timer);
    const msg = err instanceof Error ? err.message : 'Cloudflare Whisper transcription failed';
    store.recordApiLog({
      source: 'Cloudflare Whisper (Backup)',
      endpoint: 'api.cloudflare.com/.../ai/run/@cf/openai/whisper',
      status: 503,
      ok: false,
      latencyMs: Date.now() - start,
      errorMessage: msg,
    });
    throw err;
  }
}

export async function transcribeAudioWithAI(
  audioBase64: string,
  mimeType: string
): Promise<{ text: string; model: string; provider: AiProvider }> {
  const start = Date.now();
  const cleanMime = mimeType.split(';')[0].trim() || 'audio/webm';
  const errors: string[] = [];

  // Audio Priority 1: Gemini
  if (getGeminiApiKey()) {
    try {
      const ai = getGeminiClient();
      const response = await withTimeout(
        ai.models.generateContent({
          model: GEMINI_TRANSCRIBE_MODEL,
          contents: {
            parts: [
              {
                inlineData: {
                  mimeType: cleanMime,
                  data: audioBase64,
                },
              },
              {
                text: 'Transcribe the spoken audio accurately in its original language. Return only the plain transcript text with no markdown or commentary.',
              },
            ],
          },
        }),
        20_000,
        'Gemini Transcribe'
      );

      const transcript = (response.text ?? '').trim();
      if (!transcript) {
        throw new Error('No speech was detected in the recording.');
      }

      store.recordApiLog({
        source: 'Google Gemini Transcribe',
        endpoint: `models/${GEMINI_TRANSCRIBE_MODEL}`,
        status: 200,
        ok: true,
        latencyMs: Date.now() - start,
      });

      return {
        text: transcript,
        model: GEMINI_TRANSCRIBE_MODEL,
        provider: 'gemini',
      };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Audio transcription failed';
      errors.push(`Gemini: ${msg}`);
      store.recordApiLog({
        source: 'Google Gemini Transcribe',
        endpoint: `models/${GEMINI_TRANSCRIBE_MODEL}`,
        status: 503,
        ok: false,
        latencyMs: Date.now() - start,
        errorMessage: msg,
      });
    }
  } else {
    errors.push('Gemini: GEMINI_API_KEY not configured');
  }

  // Audio Priority 2: Groq Whisper
  const groqKey = getGroqApiKey();
  if (groqKey) {
    try {
      return await transcribeWithGroqWhisper(audioBase64, cleanMime, groqKey);
    } catch (err) {
      errors.push(`Groq: ${err instanceof Error ? err.message : 'Failed'}`);
    }
  }

  // Audio Priority 3: Cloudflare Workers AI Whisper
  const cfConfig = getCloudflareWorkersConfig();
  if (cfConfig.apiToken) {
    try {
      return await transcribeWithCloudflareWhisper(audioBase64, cfConfig.apiToken);
    } catch (err) {
      errors.push(`Cloudflare: ${err instanceof Error ? err.message : 'Failed'}`);
    }
  }

  throw new Error(errors.join(' | ') || 'No configured audio transcription provider succeeded.');
}

export interface ProviderCheckResult {
  priority: number;
  provider: AiProvider | 'guardian';
  label: string;
  configured: boolean;
  ok: boolean;
  model?: string;
  latencyMs?: number;
  error?: string;
}

export async function testAllAiProviders(): Promise<ProviderCheckResult[]> {
  const results: ProviderCheckResult[] = [];

  // 1. Gemini
  {
    const start = Date.now();
    if (!getGeminiApiKey()) {
      results.push({
        priority: 1,
        provider: 'gemini',
        label: 'Google Gemini (Primary)',
        configured: false,
        ok: false,
        error: 'GEMINI_API_KEY not set',
      });
    } else {
      try {
        const ai = getGeminiClient();
        const resp = await withTimeout(
          ai.models.generateContent({
            model: GEMINI_PRIMARY_MODEL,
            contents: 'Reply with JSON: {"ok":true}',
            config: { responseMimeType: 'application/json' },
          }),
          12_000,
          'Gemini Check'
        );
        results.push({
          priority: 1,
          provider: 'gemini',
          label: 'Google Gemini (Primary)',
          configured: true,
          ok: Boolean((resp.text ?? '').trim()),
          model: GEMINI_PRIMARY_MODEL,
          latencyMs: Date.now() - start,
        });
      } catch (err) {
        results.push({
          priority: 1,
          provider: 'gemini',
          label: 'Google Gemini (Primary)',
          configured: true,
          ok: false,
          model: GEMINI_PRIMARY_MODEL,
          latencyMs: Date.now() - start,
          error: err instanceof Error ? err.message : 'Failed',
        });
      }
    }
  }

  // 2. Groq
  {
    const start = Date.now();
    const groqKey = getGroqApiKey();
    if (!groqKey) {
      results.push({
        priority: 2,
        provider: 'groq',
        label: 'Groq Cloud (Backup 1)',
        configured: false,
        ok: false,
        error: 'GROQ_API_KEY not set',
      });
    } else {
      try {
        const models = await resolveGroqCandidateModels(groqKey);
        const res = await callOpenAiCompatibleJson<{ ok?: boolean }>({
          provider: 'groq',
          label: 'Groq AI (Check)',
          endpointHostLabel: 'api.groq.com/openai/v1/chat/completions',
          url: GROQ_CHAT_COMPLETIONS_URL,
          apiKey: groqKey,
          candidateModels: models,
          systemInstruction: 'Health check responder.',
          prompt: 'Return {"ok":true}',
          jsonShapeExample: '{"ok":true}',
        });
        results.push({
          priority: 2,
          provider: 'groq',
          label: 'Groq Cloud (Backup 1)',
          configured: true,
          ok: Boolean(res.data),
          model: res.model,
          latencyMs: Date.now() - start,
        });
      } catch (err) {
        results.push({
          priority: 2,
          provider: 'groq',
          label: 'Groq Cloud (Backup 1)',
          configured: true,
          ok: false,
          latencyMs: Date.now() - start,
          error: err instanceof Error ? err.message : 'Failed',
        });
      }
    }
  }

  // 3. OpenRouter
  {
    const start = Date.now();
    const orKey = getOpenRouterApiKey();
    if (!orKey) {
      results.push({
        priority: 3,
        provider: 'openrouter',
        label: 'OpenRouter (Backup 2)',
        configured: false,
        ok: false,
        error: 'OPENROUTER_API_KEY not set',
      });
    } else {
      try {
        const configuredOrModel = process.env.OPENROUTER_MODEL?.trim();
        const orModels = Array.from(
          new Set([
            ...(configuredOrModel ? [configuredOrModel] : []),
            'google/gemini-2.5-flash',
            'meta-llama/llama-3.3-70b-instruct:free',
            'openai/gpt-4o-mini',
            'openrouter/auto',
          ])
        );
        const res = await callOpenAiCompatibleJson<{ ok?: boolean }>({
          provider: 'openrouter',
          label: 'OpenRouter AI (Check)',
          endpointHostLabel: 'openrouter.ai/api/v1/chat/completions',
          url: OPENROUTER_CHAT_COMPLETIONS_URL,
          apiKey: orKey,
          extraHeaders: {
            'HTTP-Referer': process.env.APP_URL?.trim() || 'https://watch24.app',
            'X-Title': 'Watch24',
          },
          candidateModels: orModels,
          allowJsonModeFallback: true,
          systemInstruction: 'Health check responder.',
          prompt: 'Return {"ok":true}',
          jsonShapeExample: '{"ok":true}',
        });
        results.push({
          priority: 3,
          provider: 'openrouter',
          label: 'OpenRouter (Backup 2)',
          configured: true,
          ok: Boolean(res.data),
          model: res.model,
          latencyMs: Date.now() - start,
        });
      } catch (err) {
        results.push({
          priority: 3,
          provider: 'openrouter',
          label: 'OpenRouter (Backup 2)',
          configured: true,
          ok: false,
          latencyMs: Date.now() - start,
          error: err instanceof Error ? err.message : 'Failed',
        });
      }
    }
  }

  // 4. Cloudflare Workers AI
  {
    const start = Date.now();
    const cfConfig = getCloudflareWorkersConfig();
    if (!cfConfig.apiToken) {
      results.push({
        priority: 4,
        provider: 'cloudflare',
        label: 'Cloudflare Workers AI (Backup 3)',
        configured: false,
        ok: false,
        error: 'CLOUDFLARE_API_TOKEN (and CLOUDFLARE_ACCOUNT_ID) not set',
      });
    } else {
      try {
        const accountId = await resolveCloudflareAccountId(cfConfig.apiToken);
        const configuredCfModel = process.env.CLOUDFLARE_MODEL?.trim();
        const cfModels = Array.from(
          new Set([
            ...(configuredCfModel ? [configuredCfModel] : []),
            '@cf/meta/llama-3.3-70b-instruct-fp8-fast',
            '@cf/meta/llama-3.1-8b-instruct-fast',
            '@cf/qwen/qwen2.5-72b-instruct',
          ])
        );
        const res = await callOpenAiCompatibleJson<{ ok?: boolean }>({
          provider: 'cloudflare',
          label: 'Cloudflare Workers AI (Check)',
          endpointHostLabel: 'api.cloudflare.com/.../ai/v1/chat/completions',
          url: `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(accountId)}/ai/v1/chat/completions`,
          apiKey: cfConfig.apiToken,
          candidateModels: cfModels,
          allowJsonModeFallback: true,
          systemInstruction: 'Health check responder.',
          prompt: 'Return {"ok":true}',
          jsonShapeExample: '{"ok":true}',
        });
        results.push({
          priority: 4,
          provider: 'cloudflare',
          label: 'Cloudflare Workers AI (Backup 3)',
          configured: true,
          ok: Boolean(res.data),
          model: res.model,
          latencyMs: Date.now() - start,
        });
      } catch (err) {
        results.push({
          priority: 4,
          provider: 'cloudflare',
          label: 'Cloudflare Workers AI (Backup 3)',
          configured: true,
          ok: false,
          latencyMs: Date.now() - start,
          error: err instanceof Error ? err.message : 'Failed',
        });
      }
    }
  }

  return results;
}
