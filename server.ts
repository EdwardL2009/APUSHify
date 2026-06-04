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

  // Proxy endpoint for Gemini/OpenRouter to avoid exposing API keys and handle logic server-side with backup key rotation
  app.post("/api/ai/generate", async (req, res) => {
    try {
      const { model: modelName, contents, generationConfig, modelSelection } = req.body;

      const clients = getAIClients();
      
      // Build the list of all possible generation attempts in the exact requested order:
      // Gemini (Primary) -> backup 1 -> backup 2 -> backup 3 -> backup 4 -> gemma-4-31b -> gpt-oss
      interface GenerationAttempt {
        type: "gemini" | "openrouter";
        providerLabel: string; // "Primary Key", "Backup Key 1", "Gemma-4-31b", "GPT-OSS", etc.
        client?: GoogleGenAI;
        modelId: string;
      }

      const allPossibleAttempts: GenerationAttempt[] = [];

      // 1. Gemini Primary (Primary Key)
      const primaryClient = clients.find(c => c.label === "Primary Key");
      if (primaryClient) {
        allPossibleAttempts.push({
          type: "gemini",
          providerLabel: "Primary Key",
          client: primaryClient.client,
          modelId: "gemini-3.5-flash"
        });
      }

      // 2. Backup Key 1
      const backup1 = clients.find(c => c.label === "Backup Key 1");
      if (backup1) {
        allPossibleAttempts.push({
          type: "gemini",
          providerLabel: "Backup Key 1",
          client: backup1.client,
          modelId: "gemini-3.5-flash"
        });
      }

      // 3. Backup Key 2
      const backup2 = clients.find(c => c.label === "Backup Key 2");
      if (backup2) {
        allPossibleAttempts.push({
          type: "gemini",
          providerLabel: "Backup Key 2",
          client: backup2.client,
          modelId: "gemini-3.5-flash"
        });
      }

      // 4. Backup Key 3
      const backup3 = clients.find(c => c.label === "Backup Key 3");
      if (backup3) {
        allPossibleAttempts.push({
          type: "gemini",
          providerLabel: "Backup Key 3",
          client: backup3.client,
          modelId: "gemini-3.5-flash"
        });
      }

      // 5. Backup Key 4
      const backup4 = clients.find(c => c.label === "Backup Key 4");
      if (backup4) {
        allPossibleAttempts.push({
          type: "gemini",
          providerLabel: "Backup Key 4",
          client: backup4.client,
          modelId: "gemini-3.5-flash"
        });
      }

      const hasOpenRouterKey = !!process.env.OPENROUTER_API_KEY;

      // 6. Gemma-4-31b
      if (hasOpenRouterKey) {
        allPossibleAttempts.push({
          type: "openrouter",
          providerLabel: "Gemma-4-31b",
          modelId: "google/gemma-4-31b-it:free"
        });
      }

      // 7. GPT-OSS
      if (hasOpenRouterKey) {
        allPossibleAttempts.push({
          type: "openrouter",
          providerLabel: "GPT-OSS",
          modelId: "openai/gpt-oss-20b:free"
        });
      }

      // 8-12. Dynamic OpenRouter Free Fallbacks (to bypass individual 429 quota exhaustion)
      if (hasOpenRouterKey) {
        const fallbacks = [
          { label: "Gemma-2-9b-Free", id: "google/gemma-2-9b-it:free" },
          { label: "Llama-3.1-8b-Free", id: "meta-llama/llama-3.1-8b-instruct:free" },
          { label: "Llama-3.2-11b-Free", id: "meta-llama/llama-3.2-11b-vision-instruct:free" },
          { label: "Llama-3.3-70b-Free", id: "meta-llama/llama-3.3-70b-instruct:free" },
          { label: "Mistral-7b-Free", id: "mistralai/mistral-7b-instruct:free" }
        ];
        for (const fb of fallbacks) {
          allPossibleAttempts.push({
            type: "openrouter",
            providerLabel: fb.label,
            modelId: fb.id
          });
        }
      }

      // Reorder based on explicit modelSelection if provided
      let prioritizedAttempts = [...allPossibleAttempts];
      if (modelSelection) {
        let findLabel = "";
        let findModelId = "";
        if (modelSelection === "standard") findLabel = "Primary Key";
        else if (modelSelection === "backup_1") findLabel = "Backup Key 1";
        else if (modelSelection === "backup_2") findLabel = "Backup Key 2";
        else if (modelSelection === "backup_3") findLabel = "Backup Key 3";
        else if (modelSelection === "backup_4") findLabel = "Backup Key 4";
        else if (modelSelection === "gemma-4-31b" || modelSelection === "gemma") findModelId = "google/gemma-4-31b-it:free";
        else if (modelSelection === "gpt-oss") findModelId = "openai/gpt-oss-20b:free";

        if (findLabel || findModelId) {
          const index = prioritizedAttempts.findIndex(att => {
            if (findLabel) return att.providerLabel === findLabel;
            if (findModelId) return att.modelId === findModelId;
            return false;
          });

          if (index !== -1) {
            const [selectedAttempt] = prioritizedAttempts.splice(index, 1);
            prioritizedAttempts = [selectedAttempt, ...prioritizedAttempts];
            console.log(`[Proxy] Explicitly prioritized selected model: ${selectedAttempt.providerLabel}`);
          } else {
            if (findLabel) {
              return res.status(400).json({ error: `Selected key (${findLabel}) is not configured on the server.` });
            } else {
              return res.status(400).json({ error: `Selected OpenRouter model (${modelSelection}) is not available in environment.` });
            }
          }
        }
      }

      let success = false;
      let responseText = "";
      const errorsList: string[] = [];

      // Execute attempts sequentially until one succeeds
      for (const attempt of prioritizedAttempts) {
        console.log(`[Proxy] Executing attempt via ${attempt.providerLabel} (${attempt.modelId})`);
        try {
          if (attempt.type === "gemini") {
            const modelsToTry = [attempt.modelId, "gemini-3.1-flash-lite"];
            const uniqueModels = Array.from(new Set(modelsToTry));
            let modelSuccess = false;

            for (const currentModel of uniqueModels) {
              let retries = 2;
              let delay = 1000;

              while (retries > 0) {
                try {
                  console.log(`[Proxy] [${attempt.providerLabel}] querying model ${currentModel}`);
                  const response = await attempt.client!.models.generateContent({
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
                    modelSuccess = true;
                    break;
                  }
                  throw new Error("Received empty response text from Gemini API.");
                } catch (err: any) {
                  const errMsg = String(err.message || err);
                  console.warn(`[Proxy] [${attempt.providerLabel}] [${currentModel}] failed: ${errMsg}`);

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
                    retries = 0;
                    break; // Move to next model/key
                  } else if (isTransient && retries > 1) {
                    retries--;
                    console.log(`[Proxy] Transient error on ${attempt.providerLabel}. Retrying in ${delay}ms...`);
                    await new Promise(resolve => setTimeout(resolve, delay));
                    delay *= 2;
                  } else {
                    retries = 0;
                    break;
                  }
                }
              }

              if (modelSuccess) {
                break;
              }
            }

            if (success) {
              break;
            } else {
              throw new Error(`Gemini client ${attempt.providerLabel} failed to complete generation on all models.`);
            }

          } else {
            // OpenRouter attempt
            const messages = contents.map((msg: any) => {
              return {
                role: msg.role === "model" ? "assistant" : (msg.role || "user"),
                content: msg.parts ? msg.parts.map((p: any) => p.text || "").join("\n") : (msg.content || "")
              };
            });

            const isJsonMode = generationConfig?.responseMimeType === "application/json";
            if (isJsonMode) {
              const lastUserMessage = [...messages].reverse().find(m => m.role === "user");
              if (lastUserMessage) {
                lastUserMessage.content += `\n\nCRITICAL FORMATTING INSTRUCTION: You MUST return a valid, parseable JSON array or object string matching the requested schema. Return ONLY the raw JSON output. Do NOT include any introductory or concluding text, conversational statements, or surrounding explanations. No 'Here are the cards' or other commentary. If you choose to wrap in markdown backticks, use exactly \`\`\`json [JSON_CONTENT] \`\`\`, otherwise output raw JSON starting with '[' or '{'.`;
              }
            }

            let body: any = {
              model: attempt.modelId,
              messages,
            };

            if (isJsonMode) {
              body.response_format = { type: "json_object" };
            }

            let response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                "Authorization": `Bearer ${process.env.OPENROUTER_API_KEY}`,
                "HTTP-Referer": process.env.VITE_APP_URL || "http://localhost:3000",
                "X-Title": "APUSHify"
              },
              body: JSON.stringify(body)
            });

            // If we got a 429 rate limit or some other non-ok status and we used json_object, try retrying WITHOUT json_object format (which can match more providers)
            if (!response.ok && isJsonMode) {
              console.warn(`[Proxy] JSON-mode request to ${attempt.modelId} failed with status ${response.status}. Retrying prompt without response_format constraints...`);
              delete body.response_format;
              response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
                method: "POST",
                headers: {
                  "Content-Type": "application/json",
                  "Authorization": `Bearer ${process.env.OPENROUTER_API_KEY}`,
                  "HTTP-Referer": process.env.VITE_APP_URL || "http://localhost:3000",
                  "X-Title": "APUSHify Fallback"
                },
                body: JSON.stringify(body)
              });
            }

            if (!response.ok) {
              const errorText = await response.text();
              throw new Error(`OpenRouter HTTP ${response.status}: ${errorText}`);
            }

            const responseData: any = await response.json();
            if (responseData.error) {
              if (isJsonMode && body.response_format) {
                console.warn(`[Proxy] OpenRouter error returned in JSON mode: ${responseData.error.message}. Retrying WITHOUT response_format...`);
                delete body.response_format;
                const retryResponse = await fetch("https://openrouter.ai/api/v1/chat/completions", {
                  method: "POST",
                  headers: {
                    "Content-Type": "application/json",
                    "Authorization": `Bearer ${process.env.OPENROUTER_API_KEY}`,
                    "HTTP-Referer": process.env.VITE_APP_URL || "http://localhost:3000",
                    "X-Title": "APUSHify Fallback"
                  },
                  body: JSON.stringify(body)
                });
                if (retryResponse.ok) {
                  const retryData: any = await retryResponse.json();
                  if (!retryData.error) {
                    const textResult = retryData.choices?.[0]?.message?.content;
                    if (textResult) {
                      responseText = textResult;
                      success = true;
                      console.log(`[Proxy] OpenRouter request succeeded on fallback (no JSON format) using model: ${attempt.modelId}`);
                      break;
                    }
                  }
                }
              }
              const errDetails = responseData.error.message || JSON.stringify(responseData.error);
              throw new Error(`OpenRouter Error Code ${responseData.error.code || 'unknown'}: ${errDetails}`);
            }

            const textResult = responseData.choices?.[0]?.message?.content;
            if (!textResult) {
              const altText = responseData.choices?.[0]?.text || responseData.choices?.[0]?.message?.reasoning;
              if (altText) {
                responseText = altText;
                success = true;
                break;
              }
              throw new Error("Empty choices response returned from OpenRouter.");
            }

            responseText = textResult;
            success = true;
            console.log(`[Proxy] OpenRouter request succeeded using model: ${attempt.modelId}`);
            break;
          }
        } catch (attemptError: any) {
          const errMsg = attemptError.message || String(attemptError);
          console.warn(`[Proxy] Attempt failed via ${attempt.providerLabel}: ${errMsg}`);
          errorsList.push(`${attempt.providerLabel} -> ${errMsg}`);
        }
      }

      if (!success) {
        throw new Error("All configured keys and fallback models failed in cascade order:\n" + errorsList.join("\n"));
      }

      res.json({ text: responseText });
    } catch (error) {
      console.error("AI Generation Error:", error);
      res.status(500).json({ error: error instanceof Error ? error.message : "AI Generation failed" });
    }
  });

  // Diagnostic endpoint to test OpenRouter configuration
  app.get("/api/ai/test-openrouter", async (req, res) => {
    const rawKey = process.env.OPENROUTER_API_KEY;
    if (!rawKey) {
      return res.status(400).json({
        success: false,
        error: "OPENROUTER_API_KEY is not defined in the environment. Please add it to your secrets.",
        keyConfigured: false
      });
    }

    const obscuredKey = rawKey.length > 8 
      ? `${rawKey.slice(0, 6)}...${rawKey.slice(-4)}`
      : "***";

    try {
      console.log(`[Diagnostic] Executing test query to OpenRouter using key: ${obscuredKey}`);
      const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${rawKey}`,
          "HTTP-Referer": process.env.VITE_APP_URL || "http://localhost:3000",
          "X-Title": "APUSHify Test Connection"
        },
        body: JSON.stringify({
          model: "google/gemma-4-26b-a4b-it:free",
          messages: [
            { role: "user", content: "Say 'OpenRouter is working correctly!' in 6 words or less." }
          ]
        })
      });

      if (!response.ok) {
        const errorText = await response.text();
        return res.status(response.status).json({
          success: false,
          error: `OpenRouter returned status code ${response.status}`,
          details: errorText,
          keyConfigured: true,
          obscuredKey
        });
      }

      const data = await response.json() as any;
      const content = data.choices?.[0]?.message?.content || JSON.stringify(data);

      return res.json({
        success: true,
        message: "Successfully connected to OpenRouter!",
        modelResponse: content,
        keyConfigured: true,
        obscuredKey,
        rawResponse: data
      });
    } catch (err: any) {
      return res.status(500).json({
        success: false,
        error: err.message || String(err),
        keyConfigured: true,
        obscuredKey
      });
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
