import { GoogleGenAI } from '@google/genai';

export interface GenerateRequestBody {
  model?: string;
  contents: Array<{
    role?: string;
    parts?: Array<{ text?: string }>;
    content?: string;
  }>;
  generationConfig?: {
    responseMimeType?: string;
    responseSchema?: unknown;
  };
  modelSelection?: string;
}

interface GeminiClientEntry {
  client: GoogleGenAI;
  label: string;
}

interface GenerationAttempt {
  type: 'gemini' | 'openrouter';
  providerLabel: string;
  client?: GoogleGenAI;
  modelId: string;
}

const OPENROUTER_FALLBACKS = [
  { label: 'Gemma-2-9b-Free', id: 'google/gemma-2-9b-it:free' },
  { label: 'Llama-3.1-8b-Free', id: 'meta-llama/llama-3.1-8b-instruct:free' },
  { label: 'Llama-3.2-11b-Free', id: 'meta-llama/llama-3.2-11b-vision-instruct:free' },
  { label: 'Llama-3.3-70b-Free', id: 'meta-llama/llama-3.3-70b-instruct:free' },
  { label: 'Mistral-7b-Free', id: 'mistralai/mistral-7b-instruct:free' },
];

let cachedClients: GeminiClientEntry[] | null = null;

function getGeminiClients(): GeminiClientEntry[] {
  if (cachedClients) return cachedClients;

  const keyConfigs = [
    { key: process.env.GEMINI_API_KEY || process.env.VITE_GEMINI_API_KEY, label: 'Primary Key' },
    { key: process.env.GEMINI_API_KEY_BACKUP_1, label: 'Backup Key 1' },
    { key: process.env.GEMINI_API_KEY_BACKUP_2, label: 'Backup Key 2' },
    { key: process.env.GEMINI_API_KEY_BACKUP_3, label: 'Backup Key 3' },
    { key: process.env.GEMINI_API_KEY_BACKUP_4, label: 'Backup Key 4' },
  ];

  cachedClients = keyConfigs
    .filter((item): item is { key: string; label: string } => Boolean(item.key))
    .map((item) => ({
      client: new GoogleGenAI({
        apiKey: item.key,
        httpOptions: {
          headers: { 'User-Agent': 'apushify-server' },
        },
      }),
      label: item.label,
    }));

  return cachedClients;
}

function buildAttempts(modelSelection?: string): { attempts: GenerationAttempt[]; selectionError?: string } {
  const clients = getGeminiClients();
  const hasOpenRouter = Boolean(process.env.OPENROUTER_API_KEY);
  const attempts: GenerationAttempt[] = [];

  for (const label of ['Primary Key', 'Backup Key 1', 'Backup Key 2', 'Backup Key 3', 'Backup Key 4']) {
    const entry = clients.find((c) => c.label === label);
    if (entry) {
      attempts.push({
        type: 'gemini',
        providerLabel: label,
        client: entry.client,
        modelId: 'gemini-3.5-flash',
      });
    }
  }

  if (hasOpenRouter) {
    attempts.push(
      { type: 'openrouter', providerLabel: 'Gemma-4-31b', modelId: 'google/gemma-4-31b-it:free' },
      { type: 'openrouter', providerLabel: 'GPT-OSS', modelId: 'openai/gpt-oss-20b:free' },
      ...OPENROUTER_FALLBACKS.map((fb) => ({
        type: 'openrouter' as const,
        providerLabel: fb.label,
        modelId: fb.id,
      }))
    );
  }

  if (attempts.length === 0) {
    return {
      attempts: [],
      selectionError: 'No AI API keys configured on the server (GEMINI_API_KEY or OPENROUTER_API_KEY).',
    };
  }

  if (!modelSelection) {
    return { attempts };
  }

  const labelMap: Record<string, string> = {
    standard: 'Primary Key',
    backup_1: 'Backup Key 1',
    backup_2: 'Backup Key 2',
    backup_3: 'Backup Key 3',
    backup_4: 'Backup Key 4',
  };
  const modelMap: Record<string, string> = {
    'gemma-4-31b': 'google/gemma-4-31b-it:free',
    gemma: 'google/gemma-4-31b-it:free',
    'gpt-oss': 'openai/gpt-oss-20b:free',
  };

  const targetLabel = labelMap[modelSelection];
  const targetModel = modelMap[modelSelection];

  if (targetLabel || targetModel) {
    const idx = attempts.findIndex((a) =>
      targetLabel ? a.providerLabel === targetLabel : a.modelId === targetModel
    );
    if (idx === -1) {
      return {
        attempts: [],
        selectionError: targetLabel
          ? `Selected key (${targetLabel}) is not configured on the server.`
          : `Selected model (${modelSelection}) is not configured (missing OPENROUTER_API_KEY).`,
      };
    }
    const [selected] = attempts.splice(idx, 1);
    return { attempts: [selected, ...attempts] };
  }

  return { attempts };
}

async function runGeminiAttempt(
  attempt: GenerationAttempt,
  contents: GenerateRequestBody['contents'],
  generationConfig?: GenerateRequestBody['generationConfig']
): Promise<string> {
  const modelsToTry = Array.from(new Set([attempt.modelId, 'gemini-3.1-flash-lite']));

  for (const currentModel of modelsToTry) {
    let retries = 2;
    let delay = 900;

    while (retries > 0) {
      try {
        const response = await attempt.client!.models.generateContent({
          model: currentModel,
          contents: contents as any,
          config: {
            responseMimeType: generationConfig?.responseMimeType,
            responseSchema: generationConfig?.responseSchema as any,
          },
        });

        if (response?.text) {
          return response.text;
        }
        throw new Error('Empty response text from Gemini API.');
      } catch (err: unknown) {
        const errMsg = err instanceof Error ? err.message : String(err);
        const lower = errMsg.toLowerCase();
        const isRateLimit =
          errMsg.includes('429') ||
          errMsg.includes('RESOURCE_EXHAUSTED') ||
          lower.includes('quota') ||
          lower.includes('rate limit') ||
          lower.includes('too many requests');
        const isTransient =
          errMsg.includes('503') ||
          errMsg.includes('UNAVAILABLE') ||
          lower.includes('high demand') ||
          lower.includes('temporary');

        if (isRateLimit) {
          break;
        }
        if (isTransient && retries > 1) {
          retries--;
          await new Promise((r) => setTimeout(r, delay));
          delay *= 2;
          continue;
        }
        break;
      }
    }
  }

  throw new Error(`Gemini (${attempt.providerLabel}) failed across all models.`);
}

async function runOpenRouterAttempt(
  attempt: GenerationAttempt,
  contents: GenerateRequestBody['contents'],
  generationConfig?: GenerateRequestBody['generationConfig']
): Promise<string> {
  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey) {
    throw new Error('OPENROUTER_API_KEY is not configured.');
  }

  const messages = contents.map((msg) => ({
    role: msg.role === 'model' ? 'assistant' : msg.role || 'user',
    content: msg.parts ? msg.parts.map((p) => p.text || '').join('\n') : msg.content || '',
  }));

  const isJsonMode = generationConfig?.responseMimeType === 'application/json';
  if (isJsonMode) {
    const lastUser = [...messages].reverse().find((m) => m.role === 'user');
    if (lastUser) {
      lastUser.content +=
        '\n\nCRITICAL: Return ONLY valid raw JSON matching the requested schema (array or object). No markdown commentary or preamble.';
    }
  }

  const makeRequest = async (useJsonFormat: boolean) => {
    const body: Record<string, unknown> = {
      model: attempt.modelId,
      messages,
    };
    if (useJsonFormat) {
      body.response_format = { type: 'json_object' };
    }

    return fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
        'HTTP-Referer': process.env.VITE_APP_URL || 'http://localhost:3000',
        'X-Title': 'APUSHify',
      },
      body: JSON.stringify(body),
    });
  };

  let response = await makeRequest(isJsonMode);
  if (!response.ok && isJsonMode) {
    response = await makeRequest(false);
  }

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`OpenRouter HTTP ${response.status}: ${errorText}`);
  }

  let data: any = await response.json();
  if (data.error && isJsonMode) {
    const retryRes = await makeRequest(false);
    if (retryRes.ok) {
      data = await retryRes.json();
    }
  }

  if (data.error) {
    throw new Error(`OpenRouter error: ${data.error.message || JSON.stringify(data.error)}`);
  }

  const text = data.choices?.[0]?.message?.content || data.choices?.[0]?.text;
  if (!text) {
    throw new Error('Empty choices returned from OpenRouter.');
  }
  return text;
}

export async function generateWithCascade(
  body: GenerateRequestBody
): Promise<{ status: number; payload: { text?: string; error?: string } }> {
  if (!body?.contents || !Array.isArray(body.contents)) {
    return { status: 400, payload: { error: 'Missing contents array parameter.' } };
  }

  const { attempts, selectionError } = buildAttempts(body.modelSelection);
  if (selectionError) {
    return { status: 400, payload: { error: selectionError } };
  }

  const errors: string[] = [];
  for (const attempt of attempts) {
    try {
      const text =
        attempt.type === 'gemini'
          ? await runGeminiAttempt(attempt, body.contents, body.generationConfig)
          : await runOpenRouterAttempt(attempt, body.contents, body.generationConfig);
      return { status: 200, payload: { text } };
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      errors.push(`${attempt.providerLabel}: ${msg}`);
    }
  }

  return {
    status: 500,
    payload: { error: `All AI providers failed:\n${errors.join('\n')}` },
  };
}
