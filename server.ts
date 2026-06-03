import express from "express";
import path from "path";
import { fileURLToPath } from "url";
import { createServer as createViteServer } from "vite";
import dotenv from "dotenv";
import { GoogleGenAI } from "@google/genai";

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

interface AIClientConfig {
  client: GoogleGenAI;
  label: string;
}

let cachedAIClients: AIClientConfig[] | null = null;

function getAIClients(): AIClientConfig[] {
  if (cachedAIClients) return cachedAIClients;

  const keyConfigs = [
    { key: process.env.GEMINI_API_KEY || process.env.VITE_GEMINI_API_KEY, label: "Primary Key" },
    { key: process.env.GEMINI_API_KEY_BACKUP_1, label: "Backup Key 1" },
    { key: process.env.GEMINI_API_KEY_BACKUP_2, label: "Backup Key 2" },
    { key: process.env.GEMINI_API_KEY_BACKUP_3, label: "Backup Key 3" },
    { key: process.env.GEMINI_API_KEY_BACKUP_4, label: "Backup Key 4" },
  ];

  const validConfigs = keyConfigs.filter(item => !!item.key);

  if (validConfigs.length === 0) {
    throw new Error("No Gemini API keys found. Please configure GEMINI_API_KEY in your Secrets panel.");
  }

  cachedAIClients = validConfigs.map(item => ({
    client: new GoogleGenAI({
      apiKey: item.key!,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        }
      }
    }),
    label: item.label
  }));

  return cachedAIClients;
}

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // API Health Check
  app.get("/api/health", (req, res) => {
    res.json({ status: "ok" });
  });

  // Proxy endpoint for Gemini to avoid exposing API keys and handle logic server-side with backup key rotation
  app.post("/api/ai/generate", async (req, res) => {
    try {
      const { model: modelName, contents, generationConfig } = req.body;
      
      // Determine the initial model requested or fallback defaults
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

      // Obtain list of active API clients (primary + backups)
      const clients = getAIClients();

      // Iterate through keys sequentially. If rate limits are hit on one key, we rotate to the next key.
      for (const clientItem of clients) {
        console.log(`[Proxy] Attempting synthesis with ${clientItem.label}...`);
        
        for (const currentModel of uniqueModels) {
          let retries = 2; // Retry on transient network issues
          let delay = 1000;

          while (retries > 0) {
            try {
              console.log(`[Proxy] [${clientItem.label}] querying model ${currentModel}`);
              const response = await clientItem.client.models.generateContent({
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
              console.warn(`[Proxy] [${clientItem.label}] [${currentModel}] failed: ${errMsg}`);

              const isRateLimit = errMsg.includes("429") || 
                                  errMsg.includes("RESOURCE_EXHAUSTED") || 
                                  errMsg.toLowerCase().includes("quota") ||
                                  errMsg.toLowerCase().includes("limit reached") ||
                                  errMsg.toLowerCase().includes("rate limit") ||
                                  errMsg.toLowerCase().includes("too many requests");

              const isTransient = errMsg.includes("503") || 
                                  errMsg.includes("UNAVAILABLE") || 
                                  errMsg.toLowerCase().includes("high demand") ||
                                  errMsg.toLowerCase().includes("temporary");

              if (isRateLimit) {
                console.warn(`[Proxy] Detected rate-limit / quota exhausted error on ${clientItem.label}. Failover to next key.`);
                retries = 0; // stop retries for this key
                break; // break out of model loop to try next key in outer loop
              } else if (isTransient && retries > 1) {
                retries--;
                console.log(`[Proxy] Transient service error on ${clientItem.label}. Retrying in ${delay}ms...`);
                await new Promise(resolve => setTimeout(resolve, delay));
                delay *= 2;
              } else {
                retries = 0;
                break; // try next model or next key
              }
            }
          }

          if (success) {
            break;
          }
        }

        if (success) {
          console.log(`[Proxy] Successfully generated content using ${clientItem.label}`);
          break;
        }
      }

      if (!success) {
        throw lastError || new Error("All configured API keys and fallback models failed due to persistent rate limits or system loads.");
      }

      res.json({ text: responseText });
    } catch (error) {
      console.error("Gemini Error:", error);
      res.status(500).json({ error: error instanceof Error ? error.message : "AI Generation failed" });
    }
  });

  // Vite Middleware
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
