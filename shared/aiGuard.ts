import { createRemoteJWKSet, jwtVerify } from 'jose';

/**
 * Guard for /api/ai/generate.
 * - Checks the Firebase ID token from the Authorization header.
 * - Limits each signed-in user to a fixed number of AI calls per minute.
 * - Tells the server which browser origins may call it.
 */

const FIREBASE_JWKS_URL = new URL(
  'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com'
);

let jwks: ReturnType<typeof createRemoteJWKSet> | null = null;
function getJwks() {
  if (!jwks) {
    jwks = createRemoteJWKSet(FIREBASE_JWKS_URL, {
      cooldownDuration: 30_000,
      cacheMaxAge: 10 * 60_000,
    });
  }
  return jwks;
}

/** Firebase project ID. Matches firebase-applet-config.json in this repo. */
function getProjectId(): string {
  return process.env.FIREBASE_PROJECT_ID || process.env.VITE_FIREBASE_PROJECT_ID || 'apushify';
}

export interface TokenResult {
  uid?: string;
  error?: string;
}

export async function verifyFirebaseIdToken(idToken: string): Promise<TokenResult> {
  const projectId = getProjectId();
  try {
    const { payload } = await jwtVerify(idToken, getJwks(), {
      issuer: `https://securetoken.google.com/${projectId}`,
      audience: projectId,
    });
    const now = Math.floor(Date.now() / 1000);
    const uid = typeof payload.sub === 'string' ? payload.sub : '';
    if (!uid) return { error: 'Invalid sign-in token.' };
    if (typeof payload.iat === 'number' && payload.iat > now + 60) {
      return { error: 'Invalid sign-in token.' };
    }
    if (typeof payload.auth_time === 'number' && payload.auth_time > now + 60) {
      return { error: 'Invalid sign-in token.' };
    }
    return { uid };
  } catch {
    return { error: 'Invalid or expired sign-in token. Sign in again.' };
  }
}

/* ------------------------------------------------------------------ */
/* Per-user rate limit                                                 */
/* ------------------------------------------------------------------ */

const RATE_WINDOW_MS = 60_000;

function getRateLimitMax(): number {
  const raw = Number.parseInt(process.env.AI_RATE_LIMIT_PER_MINUTE ?? '', 10);
  return Number.isFinite(raw) && raw > 0 ? raw : 20;
}

const buckets = new Map<string, number[]>();

export function checkAiRateLimit(
  uid: string
): { ok: true } | { ok: false; retryAfterSeconds: number } {
  const now = Date.now();
  const cutoff = now - RATE_WINDOW_MS;
  const list = (buckets.get(uid) ?? []).filter((time) => time > cutoff);

  if (list.length >= getRateLimitMax()) {
    buckets.set(uid, list);
    const oldest = list[0] ?? now;
    return { ok: false, retryAfterSeconds: Math.max(1, Math.ceil((oldest + RATE_WINDOW_MS - now) / 1000)) };
  }

  list.push(now);
  buckets.set(uid, list);

  // Drop old entries now and then so the map does not grow without limit.
  if (buckets.size > 200) {
    for (const [key, times] of buckets) {
      if (times.every((time) => time <= cutoff)) buckets.delete(key);
    }
  }
  return { ok: true };
}

export type AiAuthResult =
  | { ok: true; uid: string }
  | { ok: false; status: number; error: string; retryAfterSeconds?: number };

/** Verify the Bearer token and apply the per-user rate limit. */
export async function authorizeAiRequest(
  authorizationHeader: string | string[] | undefined,
  origin?: string | null,
  requestHost?: string | null
): Promise<AiAuthResult> {
  // Browser calls from unknown sites are refused outright, not only left
  // without CORS headers. Requests without an Origin header (curl, native) pass.
  if (origin && !isAllowedOrigin(origin, requestHost)) {
    return { ok: false, status: 403, error: 'This origin is not allowed.' };
  }

  const header = Array.isArray(authorizationHeader)
    ? authorizationHeader[0]
    : authorizationHeader;
  const match = /^Bearer\s+(.+)$/i.exec((header ?? '').trim());
  if (!match) {
    return { ok: false, status: 401, error: 'Sign in to use AI features.' };
  }

  const verified = await verifyFirebaseIdToken(match[1].trim());
  if (!verified.uid) {
    return { ok: false, status: 401, error: verified.error || 'Invalid sign-in token.' };
  }

  const limit = checkAiRateLimit(verified.uid);
  if (!limit.ok) {
    return {
      ok: false,
      status: 429,
      error: `Too many AI requests. Try again in ${limit.retryAfterSeconds} seconds.`,
      retryAfterSeconds: limit.retryAfterSeconds,
    };
  }

  return { ok: true, uid: verified.uid };
}

/* ------------------------------------------------------------------ */
/* CORS                                                                */
/* ------------------------------------------------------------------ */

const LOCAL_ORIGIN_PATTERNS = [
  /^https?:\/\/localhost(:\d+)?$/,
  /^https?:\/\/127\.0\.0\.1(:\d+)?$/,
  /^capacitor:\/\/localhost$/,
];

/** Allow the app's own host, local dev, native shells, and configured origins. */
export function isAllowedOrigin(
  origin: string | undefined | null,
  requestHost?: string | null
): boolean {
  if (!origin) return false;
  const normalized = origin.replace(/\/$/, '');
  if (LOCAL_ORIGIN_PATTERNS.some((pattern) => pattern.test(normalized))) return true;

  const configured = [
    process.env.VITE_APP_URL,
    ...(process.env.ALLOWED_ORIGINS ?? '').split(','),
  ]
    .map((value) => (value ?? '').trim().replace(/\/$/, ''))
    .filter(Boolean);
  if (configured.includes(normalized)) return true;

  if (requestHost) {
    try {
      if (new URL(normalized).host === requestHost) return true;
    } catch {
      // Ignore a malformed origin.
    }
  }
  return false;
}
