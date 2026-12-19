export type Category =
  | 'Domestic Policy'
  | 'Foreign Policy'
  | 'Acts'
  | 'Supreme Court Cases'
  | 'Other';

export type Difficulty = 'Simple' | 'Challenging';

export type AppTab = 'home' | 'mcq' | 'flashcards' | 'progress' | 'profile';

export interface UnitProgress {
  correct: number;
  total: number;
  history?: boolean[];
}

export interface CategoryProgress {
  correct: number;
  total: number;
}

export interface UserStats {
  totalQuestions: number;
  correctQuestions: number;
  lastStudyDate?: string;
  unitsProgress: Record<string, UnitProgress>;
  categoriesProgress: Record<string, CategoryProgress>;
}

export interface UserProfile {
  uid: string;
  name: string | null;
  email: string | null;
  photoURL?: string | null;
  school?: string;
  streak?: number;
  stats: UserStats;
}

export interface Note {
  id: string;
  userId: string;
  title: string;
  content: string;
  unit: string;
  category: Category;
  createdAt: unknown;
}

export interface Flashcard {
  id: string;
  userId: string;
  front: string;
  back: string;
  unit: string;
  category: Category;
  createdAt: unknown;
}

export interface Question {
  id: string;
  text: string;
  options: string[];
  correctAnswer: number;
  explanation: string;
  unit: string;
  category: Category;
  difficulty: Difficulty;
}

export interface QuestionLog {
  id: string;
  userId: string;
  questionId: string;
  isCorrect: boolean;
  unit: string;
  category: Category;
  timestamp: unknown;
}

export interface ApushUnitMeta {
  id: string;
  title: string;
  era: string;
  theme: string;
}

export const APUSH_UNITS: ApushUnitMeta[] = [
  { id: '1', title: 'Unit 1: 1491–1607', era: '1491–1607', theme: 'Contact & Exchange' },
  { id: '2', title: 'Unit 2: 1607–1754', era: '1607–1754', theme: 'Colonial Societies' },
  { id: '3', title: 'Unit 3: 1754–1800', era: '1754–1800', theme: 'Revolution & Republic' },
  { id: '4', title: 'Unit 4: 1800–1848', era: '1800–1848', theme: 'Market & Reform' },
  { id: '5', title: 'Unit 5: 1844–1877', era: '1844–1877', theme: 'Civil War & Reconstruction' },
  { id: '6', title: 'Unit 6: 1865–1898', era: '1865–1898', theme: 'Gilded Age & West' },
  { id: '7', title: 'Unit 7: 1890–1945', era: '1890–1945', theme: 'Progressives, Wars & New Deal' },
  { id: '8', title: 'Unit 8: 1945–1980', era: '1945–1980', theme: 'Cold War & Civil Rights' },
  { id: '9', title: 'Unit 9: 1980–Present', era: '1980–Present', theme: 'Modern Conservatism & Global Era' },
];

export const CATEGORIES: Category[] = [
  'Domestic Policy',
  'Foreign Policy',
  'Acts',
  'Supreme Court Cases',
  'Other',
];

export const ADMIN_EMAIL = 'youjialiu2009@gmail.com';
export const ADMIN_UID = 'Le4tIt0AR6ZkzCRI3y4lylSKkeQ2';

export function isUserAdmin(email?: string | null, uid?: string | null): boolean {
  return email === ADMIN_EMAIL || uid === ADMIN_UID;
}

export const AI_MODEL_OPTIONS = [
  { id: 'standard', label: 'Gemini (Primary)' },
  { id: 'backup_1', label: 'Backup Key 1' },
  { id: 'backup_2', label: 'Backup Key 2' },
  { id: 'backup_3', label: 'Backup Key 3' },
  { id: 'backup_4', label: 'Backup Key 4' },
  { id: 'gemma-4-31b', label: 'Gemma-4-31b (OpenRouter)' },
  { id: 'gpt-oss', label: 'GPT-OSS (OpenRouter)' },
] as const;
