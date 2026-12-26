import dotenv from 'dotenv';
import { generateWithCascade, GenerateRequestBody } from '../../shared/aiProxy.js';
import { authorizeAiRequest, isAllowedOrigin } from '../../shared/aiGuard.js';

dotenv.config();

export default async function handler(req: any, res: any) {
  const origin = req.headers?.origin;
  const host = req.headers?.host;
  if (origin && isAllowedOrigin(origin, host)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Access-Control-Allow-Methods', 'POST,OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    res.setHeader('Vary', 'Origin');
  }

  if (req.method === 'OPTIONS') {
    return res.status(204).end();
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  const auth = await authorizeAiRequest(req.headers?.authorization, origin, host);
  if (!auth.ok) {
    if (auth.retryAfterSeconds) res.setHeader('Retry-After', String(auth.retryAfterSeconds));
    return res.status(auth.status).json({ error: auth.error });
  }

  try {
    const result = await generateWithCascade(req.body as GenerateRequestBody);
    return res.status(result.status).json(result.payload);
  } catch (error: unknown) {
    return res.status(500).json({
      error: error instanceof Error ? error.message : 'AI Generation failed',
    });
  }
}
