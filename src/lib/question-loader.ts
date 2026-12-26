import type { Question } from '../types';
import { aiService } from './ai-services';
import { loadStudyNotesForUnits } from './notes-service';
import {
  QUESTION_BATCH_SIZE,
  clearCachedQuestions,
  questionCacheKey,
  readCachedQuestions,
  saveCachedQuestions,
  type QuestionFocus,
} from './question-cache';

export interface QuestionBatchResult {
  questions: Question[];
  isOfflineFallback: boolean;
  fallbackReason?: string;
}

// One shared request per selection, so a prefetch and a Start tap on the
// same selection do not spend two AI calls.
const initialBatchRequests = new Map<string, Promise<QuestionBatchResult>>();

const MAX_EXCLUDED_TEXTS = 16;

async function generateQuestionBatch(
  periods: string[],
  focus: QuestionFocus | undefined,
  modelSelection: string | undefined,
  excludeTexts: string[],
  seenTexts: string[] = []
): Promise<QuestionBatchResult> {
  const bundle = await loadStudyNotesForUnits(periods);
  // Newest session questions first, then recently seen questions from the user's history.
  const exclude = Array.from(new Set([...excludeTexts, ...seenTexts]))
    .map((text) => text.trim())
    .filter(Boolean)
    .slice(0, MAX_EXCLUDED_TEXTS);
  return aiService.generateQuestions(
    bundle.content,
    periods,
    QUESTION_BATCH_SIZE,
    exclude,
    modelSelection,
    focus
  );
}

/**
 * Generate the first batch for a selection and keep it in the local cache.
 * Repeated calls for the same selection share one request.
 */
export function prefetchQuestionBatch(
  periods: string[],
  focus?: QuestionFocus,
  modelSelection?: string,
  seenTexts: string[] = []
): Promise<QuestionBatchResult> {
  const key = questionCacheKey(periods, focus, modelSelection);
  const running = initialBatchRequests.get(key);
  if (running) return running;

  const task = generateQuestionBatch(periods, focus, modelSelection, [], seenTexts)
    .then((result) => {
      if (!result.isOfflineFallback && result.questions.length > 0) {
        saveCachedQuestions(periods, focus, modelSelection, result.questions);
      }
      return result;
    })
    .finally(() => {
      if (initialBatchRequests.get(key) === task) {
        initialBatchRequests.delete(key);
      }
    });
  initialBatchRequests.set(key, task);
  return task;
}

/** Generate the next batch for an active session and keep it in the local cache. */
export async function prefetchNextQuestionBatch(
  periods: string[],
  focus: QuestionFocus | undefined,
  modelSelection: string | undefined,
  excludeTexts: string[],
  seenTexts: string[] = []
): Promise<QuestionBatchResult> {
  const result = await generateQuestionBatch(periods, focus, modelSelection, excludeTexts, seenTexts);
  if (!result.isOfflineFallback && result.questions.length > 0) {
    saveCachedQuestions(periods, focus, modelSelection, result.questions);
  }
  return result;
}

/** Generate a batch for an active session without touching the cache. */
export function generateNextQuestionBatch(
  periods: string[],
  focus: QuestionFocus | undefined,
  modelSelection: string | undefined,
  excludeTexts: string[],
  seenTexts: string[] = []
): Promise<QuestionBatchResult> {
  return generateQuestionBatch(periods, focus, modelSelection, excludeTexts, seenTexts);
}

/** True when a full saved batch is ready for this selection. */
export function hasCachedQuestionBatch(
  periods: string[],
  focus?: QuestionFocus,
  modelSelection?: string
): boolean {
  return readCachedQuestions(periods, focus, modelSelection) !== null;
}

/** Take the saved batch for this selection and remove it from the cache. */
export function takeCachedQuestionBatch(
  periods: string[],
  focus?: QuestionFocus,
  modelSelection?: string
): Question[] | null {
  const cached = readCachedQuestions(periods, focus, modelSelection);
  if (cached) clearCachedQuestions(periods, focus, modelSelection);
  return cached;
}

/** Drop a saved batch that was shown or is no longer wanted. */
export function clearCachedQuestionBatch(
  periods: string[],
  focus?: QuestionFocus,
  modelSelection?: string
): void {
  clearCachedQuestions(periods, focus, modelSelection);
}
