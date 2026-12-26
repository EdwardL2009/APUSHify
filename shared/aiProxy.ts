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
    /** Upper bound for the reply, including reasoning tokens. */
    maxOutputTokens?: number;
  };
  modelSelection?: string;
}

type Provider = 'openrouter' | 'groq';

interface GenerationAttempt {
  provider: Provider;
  providerLabel: string;
  modelId: string;
  endpoint: string;
  apiKeyEnv: 'OPENROUTER_API_KEY' | 'GROQ_API_KEY';
}

const OPENROUTER_ENDPOINT = 'https://openrouter.ai/api/v1/chat/completions';
const GROQ_ENDPOINT = 'https://api.groq.com/openai/v1/chat/completions';

// When another provider can take over, give the current one a short leash.
// The last provider gets more time because there is no fallback after it.
const DEFAULT_FAILOVER_TIMEOUT_MS = 25_000;
const DEFAULT_FINAL_TIMEOUT_MS = 120_000;

// Free models often think before they answer, and reasoning tokens count
// toward the output limit. Keep enough room for JSON plus that reasoning.
const DEFAULT_MAX_OUTPUT_TOKENS = 4000;
const MIN_MAX_OUTPUT_TOKENS = 256;
const MAX_MAX_OUTPUT_TOKENS = 4096;

function readPositiveIntEnv(name: string, fallback: number): number {
  const raw = Number.parseInt(process.env[name] ?? '', 10);
  return Number.isFinite(raw) && raw > 0 ? raw : fallback;
}

function getRequestTimeoutMs(isLastAttempt: boolean): number {
  return isLastAttempt
    ? readPositiveIntEnv('AI_FINAL_TIMEOUT_MS', DEFAULT_FINAL_TIMEOUT_MS)
    : readPositiveIntEnv('AI_FAILOVER_TIMEOUT_MS', DEFAULT_FAILOVER_TIMEOUT_MS);
}

function getMaxOutputTokens(generationConfig?: GenerateRequestBody['generationConfig']): number {
  const requested = generationConfig?.maxOutputTokens;
  if (typeof requested !== 'number' || !Number.isFinite(requested)) {
    return DEFAULT_MAX_OUTPUT_TOKENS;
  }
  return Math.min(
    MAX_MAX_OUTPUT_TOKENS,
    Math.max(MIN_MAX_OUTPUT_TOKENS, Math.round(requested))
  );
}

function formatTimeout(ms: number): string {
  return `${Math.max(1, Math.round(ms / 1000))}s`;
}

// Groq is faster than OpenRouter free on the free plan, so it runs first.
// Each Groq model has its own daily free quota, so the next model is a
// useful fallback when one is used up. Qwen3.8-27b is not in this list:
// on the free plan its 1,000 output-token/min cap rejects a 5-question batch.
const GROQ_MODELS = [
  { label: 'Groq GPT-OSS-120b', id: 'openai/gpt-oss-120b' },
  { label: 'Groq GPT-OSS-20b', id: 'openai/gpt-oss-20b' },
];

function buildAttempts(modelSelection?: string): { attempts: GenerationAttempt[]; selectionError?: string } {
  const hasOpenRouter = Boolean(process.env.OPENROUTER_API_KEY);
  const hasGroq = Boolean(process.env.GROQ_API_KEY);
  const attempts: GenerationAttempt[] = [];

  if (hasGroq) {
    for (const model of GROQ_MODELS) {
      attempts.push({
        provider: 'groq',
        providerLabel: model.label,
        modelId: model.id,
        endpoint: GROQ_ENDPOINT,
        apiKeyEnv: 'GROQ_API_KEY',
      });
    }
  }

  if (hasOpenRouter) {
    attempts.push({
      provider: 'openrouter',
      providerLabel: 'OpenRouter Free',
      modelId: 'openrouter/free',
      endpoint: OPENROUTER_ENDPOINT,
      apiKeyEnv: 'OPENROUTER_API_KEY',
    });
  }

  if (attempts.length === 0) {
    return {
      attempts: [],
      selectionError:
        'No AI API keys configured on the server (OPENROUTER_API_KEY or GROQ_API_KEY).',
    };
  }

  if (!modelSelection || modelSelection === 'standard' || modelSelection === 'auto') {
    return { attempts };
  }

  const targetProvider: Provider | undefined =
    modelSelection === 'openrouter' ? 'openrouter' : modelSelection === 'groq' ? 'groq' : undefined;

  if (targetProvider) {
    const matches = attempts.filter((a) => a.provider === targetProvider);
    if (matches.length === 0) {
      return {
        attempts: [],
        selectionError: `Selected provider (${targetProvider}) is not configured on the server.`,
      };
    }
    return { attempts: [...matches, ...attempts.filter((a) => a.provider !== targetProvider)] };
  }

  return { attempts };
}

async function runChatCompletionAttempt(
  attempt: GenerationAttempt,
  contents: GenerateRequestBody['contents'],
  generationConfig: GenerateRequestBody['generationConfig'],
  timeoutMs: number
): Promise<string> {
  const apiKey = process.env[attempt.apiKeyEnv];
  if (!apiKey) {
    throw new Error(`${attempt.apiKeyEnv} is not configured.`);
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
        '\n\nCRITICAL: Return ONLY raw JSON with no markdown, commentary, or preamble. Put ALL requested items in one array inside a JSON object, using the key named in the request. Do not return a single item alone.';
    }
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  const makeRequest = async (useJsonFormat: boolean) => {
    const body: Record<string, unknown> = {
      model: attempt.modelId,
      messages,
      max_completion_tokens: getMaxOutputTokens(generationConfig),
    };
    if (useJsonFormat) {
      body.response_format = { type: 'json_object' };
    }
    // GPT-OSS reasons at "medium" by default. Groq has no level between "low"
    // and "medium", and "low" cuts thinking tokens and latency a lot.
    if (attempt.provider === 'groq' && attempt.modelId.includes('gpt-oss')) {
      body.reasoning_effort = 'low';
    }

    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    };
    if (attempt.provider === 'openrouter') {
      headers['HTTP-Referer'] = process.env.VITE_APP_URL || 'http://localhost:3000';
      headers['X-Title'] = 'APUSHify';
    }

    return fetch(attempt.endpoint, {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
      signal: controller.signal,
    });
  };

  try {
    let response = await makeRequest(isJsonMode);
    // A 400 can mean the provider rejects response_format, so retry those once
    // without JSON mode. Auth (401/403) and rate-limit (429) errors cannot be
    // fixed that way, so do not spend a second request on them.
    if (!response.ok && isJsonMode && response.status === 400) {
      response = await makeRequest(false);
    }

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`${attempt.providerLabel} HTTP ${response.status}: ${errorText}`);
    }

    let data: any = await response.json();
    if (data.error && isJsonMode) {
      const retryRes = await makeRequest(false);
      if (retryRes.ok) {
        data = await retryRes.json();
      }
    }

    if (data.error) {
      const detail = data.error.message || JSON.stringify(data.error);
      throw new Error(`${attempt.providerLabel} error: ${detail}`);
    }

    const text = data.choices?.[0]?.message?.content || data.choices?.[0]?.text;
    if (!text) {
      throw new Error(`Empty choices returned from ${attempt.providerLabel}.`);
    }
    return typeof text === 'string' ? text : JSON.stringify(text);
  } catch (err: unknown) {
    if (controller.signal.aborted) {
      throw new Error(`${attempt.providerLabel} timed out after ${formatTimeout(timeoutMs)}.`);
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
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
  for (let i = 0; i < attempts.length; i++) {
    const attempt = attempts[i];
    const timeoutMs = getRequestTimeoutMs(i === attempts.length - 1);
    try {
      const text = await runChatCompletionAttempt(attempt, body.contents, body.generationConfig, timeoutMs);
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
