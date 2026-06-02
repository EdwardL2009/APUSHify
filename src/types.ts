export interface UserProfile {
  uid: string;
  name: string | null;
  email: string | null;
  photoURL?: string | null;
  school?: string;
  streak?: number;
  stats: {
    totalQuestions: number;
    correctQuestions: number;
    unitsProgress: Record<string, { correct: number, total: number, history?: boolean[] }>;
    categoriesProgress: Record<string, { correct: number, total: number }>;
  };
}

export interface Note {
  id: string;
  userId: string;
  title: string;
  content: string;
  unit: string;
  category: "Domestic Policy" | "Foreign Policy" | "Acts" | "Supreme Court Cases" | "Other";
  createdAt: any;
}

export interface Flashcard {
  id: string;
  userId: string;
  front: string;
  back: string;
  unit: string;
  category: string;
  createdAt: any;
}

export interface Question {
  id: string;
  text: string;
  options: string[];
  correctAnswer: number;
  explanation: string;
  unit: string;
  category: string;
  difficulty: "Simple" | "Challenging";
}

export interface QuestionLog {
  id: string;
  userId: string;
  questionId: string;
  isCorrect: boolean;
  unit: string;
  category: string;
  timestamp: any;
}

export const APUSH_UNITS = [
  { id: "1", title: "Unit 1: 1491-1607" },
  { id: "2", title: "Unit 2: 1607-1754" },
  { id: "3", title: "Unit 3: 1754-1800" },
  { id: "4", title: "Unit 4: 1800-1848" },
  { id: "5", title: "Unit 5: 1844-1877" },
  { id: "6", title: "Unit 6: 1865-1898" },
  { id: "7", title: "Unit 7: 1890-1945" },
  { id: "8", title: "Unit 8: 1945-1980" },
  { id: "9", title: "Unit 9: 1980-Present" },
];

export const CATEGORIES = [
  "Domestic Policy",
  "Foreign Policy",
  "Acts",
  "Supreme Court Cases",
  "Other"
];
