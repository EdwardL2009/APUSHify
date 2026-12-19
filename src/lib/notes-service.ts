import { collection, getDocs, limit, query, where } from 'firebase/firestore';
import { db } from './firebase';
import { DEFAULT_NOTES } from './default-notes';
import { APUSH_UNITS } from '../types';

export interface StudyNotesBundle {
  content: string;
  source: 'community' | 'mixed' | 'builtin';
}

export async function loadStudyNotesForUnits(selectedPeriods: string[]): Promise<StudyNotesBundle> {
  const targetUnits =
    selectedPeriods.length === 0 ? APUSH_UNITS.map((u) => u.id) : selectedPeriods.map(String);

  const communityChunks: string[] = [];
  const coveredUnits = new Set<string>();

  try {
    const notesRef = collection(db, 'notes');
    const queryUnits = Array.from(
      new Set(targetUnits.flatMap((u) => [u, Number.parseInt(u, 10)]))
    ).filter(Boolean);

    const q =
      selectedPeriods.length === 0
        ? query(notesRef, limit(24))
        : query(notesRef, where('unit', 'in', queryUnits.slice(0, 10)), limit(24));

    const snapshot = await getDocs(q);
    if (!snapshot.empty) {
      snapshot.docs.forEach((docSnap) => {
        const data = docSnap.data();
        if (data?.content) {
          communityChunks.push(`[Unit ${data.unit} - ${data.category || 'Other'}] ${data.title || ''}\n${data.content}`);
          coveredUnits.add(String(data.unit));
        }
      });
    }
  } catch {
    // Fall back gracefully to built-in unit summaries
  }

  const missingUnits = targetUnits.filter((u) => !coveredUnits.has(u));
  const builtinChunks = DEFAULT_NOTES.filter((n) => missingUnits.includes(n.unit)).map(
    (n) => `[Unit ${n.unit} - ${n.category}] ${n.title}\n${n.content}`
  );

  const allChunks = [...communityChunks, ...builtinChunks];
  const source: StudyNotesBundle['source'] =
    communityChunks.length > 0 && builtinChunks.length === 0
      ? 'community'
      : communityChunks.length > 0
        ? 'mixed'
        : 'builtin';

  return {
    content: allChunks.join('\n\n---\n\n'),
    source,
  };
}
