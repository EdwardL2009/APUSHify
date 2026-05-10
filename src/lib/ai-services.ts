import { GoogleGenAI, Type } from "@google/genai";
import { Question, Flashcard } from '../types';

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

const MODELS = {
  flash: "gemini-3-flash-preview",
  pro: "gemini-3.1-pro-preview"
};

export const aiService = {
  async synthesizeNotes(content: string) {
    const response = await ai.models.generateContent({
      model: MODELS.flash,
      contents: `Synthesize the following AP US History notes. Categorize them into one of these: Units 1-9, and one of these themes: Domestic Policy, Foreign Policy, Acts, Supreme Court Cases, or Other.
      Return as JSON with keys: title, summary, unit, category.
      Notes: ${content}`,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            title: { type: Type.STRING },
            summary: { type: Type.STRING },
            unit: { type: Type.STRING },
            category: { type: Type.STRING }
          },
          required: ["title", "summary", "unit", "category"]
        }
      }
    });

    return JSON.parse(response.text || "{}");
  },

  async generateQuestions(noteContent: string, count: number = 3): Promise<Question[]> {
    const response = await ai.models.generateContent({
      model: MODELS.pro,
      contents: `Generate ${count} multiple choice questions for AP US History based on these notes. 
      Include 4 options, the correct answer index (0-3), and an explanation.
      Also include the unit (1-9) and category (Domestic Policy, Foreign Policy, Acts, Supreme Court Cases, or Other).
      Notes: ${noteContent}`,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              text: { type: Type.STRING },
              options: { type: Type.ARRAY, items: { type: Type.STRING } },
              correctAnswer: { type: Type.NUMBER },
              explanation: { type: Type.STRING },
              unit: { type: Type.STRING },
              category: { type: Type.STRING },
              difficulty: { type: Type.STRING }
            },
            required: ["text", "options", "correctAnswer", "explanation", "unit", "category", "difficulty"]
          }
        }
      }
    });

    return JSON.parse(response.text || "[]");
  },

  async generateFlashcards(noteContent: string): Promise<Partial<Flashcard>[]> {
    const response = await ai.models.generateContent({
      model: MODELS.flash,
      contents: `Generate 5 flashcards for AP US History based on these notes.
      Each card should have a 'front' and a 'back'.
      Include the unit (1-9) and category.
      Notes: ${noteContent}`,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              front: { type: Type.STRING },
              back: { type: Type.STRING },
              unit: { type: Type.STRING },
              category: { type: Type.STRING }
            },
            required: ["front", "back", "unit", "category"]
          }
        }
      }
    });

    return JSON.parse(response.text || "[]");
  },

  async getDetailedExplanation(question: string, correctAnswer: string, userAnswer: string, context: string) {
    const response = await ai.models.generateContent({
      model: MODELS.flash,
      contents: `Provide a detailed AI synthesis of why the following AP US History answer is correct/incorrect.
      Question: ${question}
      Correct Answer: ${correctAnswer}
      User's Answer: ${userAnswer}
      Context: ${context}
      Keep it high-density, informative, and professional. Focus on historical context and why other options might have been misleading.`
    });

    return response.text || "";
  }
};
