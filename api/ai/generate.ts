import dotenv from 'dotenv';
import { generateWithCascade, GenerateRequestBody } from '../../shared/aiProxy.js';

dotenv.config();

export default async function handler(req: any, res: any) {
  res.setHeader('Access-Control-Allow-Credentials', 'true');
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,OPTIONS,POST');
  res.setHeader(
    'Access-Control-Allow-Headers',
    'X-CSRF-Token, X-Requested-With, Accept, Accept-Version, Content-Length, Content-MD5, Content-Type, Date, X-Api-Version'
  );

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method Not Allowed' });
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
