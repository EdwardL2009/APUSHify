import express from "express";
import path from "path";
import { fileURLToPath } from "url";
import { createServer as createViteServer } from "vite";
import dotenv from "dotenv";
import { GoogleGenAI } from "@google/genai";

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

let aiClient: GoogleGenAI | null = null;

function getAI(): GoogleGenAI {
  if (!aiClient) {
    const key = process.env.GEMINI_API_KEY || process.env.VITE_GEMINI_API_KEY;
    if (!key) {
      throw new Error("GEMINI_API_KEY is not defined. Please configure it in your Secrets panel.");
    }
    aiClient = new GoogleGenAI({
      apiKey: key,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        }
      }
    });
  }
  return aiClient;
}

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // API Health Check
  app.get("/api/health", (req, res) => {
    res.json({ status: "ok" });
  });

  // Proxy endpoint for Gemini to avoid exposing API keys and handle logic server-side
  app.post("/api/ai/generate", async (req, res) => {
    try {
      const ai = getAI();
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

      for (const currentModel of uniqueModels) {
        let retries = 3;
        let delay = 1000;

        while (retries > 0) {
          try {
            console.log(`[Proxy] Attempting synthesis with ${currentModel} (${retries - 1} retries left)`);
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
            console.warn(`[Proxy] Model ${currentModel} failed: ${errMsg}`);

            const isTransient = errMsg.includes("503") || 
                                errMsg.includes("UNAVAILABLE") || 
                                errMsg.includes("429") || 
                                errMsg.includes("RESOURCE_EXHAUSTED") ||
                                errMsg.includes("high demand") ||
                                errMsg.includes("temporary");

            if (isTransient && retries > 1) {
              retries--;
              console.log(`[Proxy] Transient error. Retrying in ${delay}ms...`);
              await new Promise(resolve => setTimeout(resolve, delay));
              delay *= 2;
            } else {
              break; // Try next model fallback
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
