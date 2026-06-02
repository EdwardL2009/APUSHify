import { GoogleGenAI } from "@google/genai";
import dotenv from "dotenv";

dotenv.config();

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build-vercel',
    }
  }
});

export default async function handler(req: any, res: any) {
  // CORS Headers support
  res.setHeader('Access-Control-Allow-Credentials', 'true');
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,OPTIONS,PATCH,DELETE,POST,PUT');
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
    const { model: modelName, contents, generationConfig } = req.body;
    
    if (!contents) {
      return res.status(400).json({ error: "Missing contents parameter" });
    }

    const requestedModel = modelName || "gemini-3.5-flash";
    const modelsToTry = [
      requestedModel,
      "gemini-3.5-flash",
      "gemini-3.1-flash-lite"
    ];
    const uniqueModels = Array.from(new Set(modelsToTry.filter(Boolean)));

    let responseText = "";
    let success = false;
    let lastError: any = null;

    for (const currentModel of uniqueModels) {
      let retries = 3;
      let delay = 1000;

      while (retries > 0) {
        try {
          console.log(`[Vercel Serverless] Attempting synthesis with ${currentModel} (${retries - 1} retries left)`);
          const response = await ai.models.generateContent({
            model: currentModel,
            contents,
            config: {
              responseMimeType: generationConfig?.responseMimeType,
              responseSchema: generationConfig?.responseSchema,
            }
          });

          if (response && response.text) {
            responseText = response.text;
            success = true;
            break;
          }
          throw new Error("Received empty response text from Gemini API.");
        } catch (err: any) {
          lastError = err;
          const errMsg = String(err.message || err);
          console.warn(`[Vercel Serverless] Model ${currentModel} failed: ${errMsg}`);

          const isTransient = errMsg.includes("503") || 
                              errMsg.includes("UNAVAILABLE") || 
                              errMsg.includes("429") || 
                              errMsg.includes("RESOURCE_EXHAUSTED") ||
                              errMsg.includes("high demand") ||
                              errMsg.includes("temporary");

          if (isTransient && retries > 1) {
            retries--;
            await new Promise(resolve => setTimeout(resolve, delay));
            delay *= 2;
          } else {
            break; 
          }
        }
      }

      if (success) {
        break;
      }
    }

    if (!success) {
      throw lastError || new Error("All AI translation/generation attempts failed due to rate-limiting or provider load.");
    }

    res.status(200).json({ text: responseText });
  } catch (error: any) {
    console.error("Gemini Vercel Handler Error:", error);
    res.status(500).json({ error: error instanceof Error ? error.message : "AI Generation failed" });
  }
}
