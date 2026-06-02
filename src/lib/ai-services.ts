import { Question, Flashcard } from '../types';

// Manual Schema Definition to prevent module resolution errors as requested
export const SchemaType = {
  STRING: "STRING",
  NUMBER: "NUMBER",
  BOOLEAN: "BOOLEAN",
  OBJECT: "OBJECT",
  ARRAY: "ARRAY"
} as any;

const MODELS = {
  flash: "gemini-3.5-flash",
  pro: "gemini-3.5-flash"
};

async function callAIApi(params: { model: string; contents: any; generationConfig?: any }) {
  const response = await fetch("/api/ai/generate", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(params),
  });
  
  const text = await response.text();
  
  let data: any;
  try {
    data = JSON.parse(text);
  } catch (parseError) {
    console.error("AI API returned non-JSON response payload:", text.slice(0, 500));
    if (!response.ok) {
      throw new Error(`AI System returned an invalid server state (Code ${response.status}: ${response.statusText || 'Unavailable'}). Please verify that the Gemini API server is online.`);
    } else {
      throw new Error("AI translation received an incomplete response format. Please try again in a few moments.");
    }
  }
  
  if (!response.ok) {
    throw new Error(data.error || "AI engine call failed");
  }
  
  return data;
}

export const aiService = {
  async synthesizeNotes(content: string) {
    const result = await callAIApi({
      model: MODELS.flash,
      contents: [{ role: "user", parts: [{ text: `Synthesize the following AP US History notes. Categorize them into one of these: Units 1-9, and one of these themes: Domestic Policy, Foreign Policy, Acts, Supreme Court Cases, or Other.
      Return as JSON with keys: title, summary, unit, category.
      Notes: ${content}` }]}],
      generationConfig: {
        responseMimeType: "application/json",
        responseSchema: {
          type: SchemaType.OBJECT,
          properties: {
            title: { type: SchemaType.STRING },
            summary: { type: SchemaType.STRING },
            unit: { type: SchemaType.STRING },
            category: { type: SchemaType.STRING }
          },
          required: ["title", "summary", "unit", "category"]
        }
      }
    });

    const parsed = JSON.parse(result.text || "{}");
    return parsed;
  },

  async generateQuestions(noteContent: string, count: number = 3, excludeQuestions: string[] = []): Promise<Question[]> {
    const excludeInstruction = excludeQuestions.length > 0
      ? `\nCRITICAL: Do NOT generate any of the following questions as they have already been used. Produce completely new, unique questions:\n${excludeQuestions.map(q => "- " + q).join("\n")}`
      : "";

    const result = await callAIApi({
      model: MODELS.pro,
      contents: [{ role: "user", parts: [{ text: `Generate ${count} multiple choice questions for AP US History based on these notes. 
      Include 4 options, the correct answer index (0-3), and an explanation.
      Also include the unit (1-9) and category (Domestic Policy, Foreign Policy, Acts, Supreme Court Cases, or Other).${excludeInstruction}
      Notes: ${noteContent}` }]}],
      generationConfig: {
        responseMimeType: "application/json",
        responseSchema: {
          type: SchemaType.ARRAY,
          items: {
            type: SchemaType.OBJECT,
            properties: {
              text: { type: SchemaType.STRING },
              options: { type: SchemaType.ARRAY, items: { type: SchemaType.STRING } },
              correctAnswer: { type: SchemaType.NUMBER },
              explanation: { type: SchemaType.STRING },
              unit: { type: SchemaType.STRING },
              category: { type: SchemaType.STRING },
              difficulty: { type: SchemaType.STRING }
            },
            required: ["text", "options", "correctAnswer", "explanation", "unit", "category", "difficulty"]
          }
        }
      }
    });

    return JSON.parse(result.text || "[]");
  },

  async generateFlashcards(noteContent: string, count: number = 5, excludeFronts: string[] = []): Promise<Partial<Flashcard>[]> {
    const excludeInstruction = excludeFronts.length > 0
      ? `\nCRITICAL: Do NOT generate any flashcards containing or testing these concepts/questions as they have already been reviewed. Ensure that both fronts and backs of the generated cards are completely distinct and new:\n${excludeFronts.map(f => "- " + f).join("\n")}`
      : "";

    const result = await callAIApi({
      model: MODELS.flash,
      contents: [{ role: "user", parts: [{ text: `Generate ${count} flashcards for AP US History based on these notes.
      Each card should have a 'front' and a 'back'.
      Include the unit (1-9) and category.${excludeInstruction}
      Notes: ${noteContent}` }]}],
      generationConfig: {
        responseMimeType: "application/json",
        responseSchema: {
          type: SchemaType.ARRAY,
          items: {
            type: SchemaType.OBJECT,
            properties: {
              front: { type: SchemaType.STRING },
              back: { type: SchemaType.STRING },
              unit: { type: SchemaType.STRING },
              category: { type: SchemaType.STRING }
            },
            required: ["front", "back", "unit", "category"]
          }
        }
      }
    });

    return JSON.parse(result.text || "[]");
  },

  async getDetailedExplanation(question: string, correctAnswer: string, userAnswer: string, context: string) {
    const result = await callAIApi({
      model: MODELS.flash,
      contents: [{ role: "user", parts: [{ text: `Provide a detailed AI synthesis of why the following AP US History answer is correct/incorrect.
      Question: ${question}
      Correct Answer: ${correctAnswer}
      User's Answer: ${userAnswer}
      Context: ${context}
      Keep it high-density, informative, and professional. Focus on historical context and why other options might have been misleading.` }]}]
    });

    return result.text || "";
  }
};
