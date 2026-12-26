import { collection, getDocs, limit, query, where } from 'firebase/firestore';
import { db } from './firebase';
import { DEFAULT_NOTES } from './default-notes';
import { APUSH_UNITS } from '../types';

export interface StudyNotesBundle {
  content: string;
  source: 'community' | 'mixed' | 'builtin';
}

const NOTES_PER_UNIT = 8;
// Keep the prompt small when several units are selected: share a fixed total
// budget across units instead of sending every unit's full batch.
const MAX_TOTAL_NOTES = 24;

export async function loadStudyNotesForUnits(selectedPeriods: string[]): Promise<StudyNotesBundle> {
  const targetUnits =
    selectedPeriods.length === 0 ? APUSH_UNITS.map((u) => u.id) : selectedPeriods.map(String);

  const communityChunks: string[] = [];
  const coveredUnits = new Set<string>();

  // One query per unit, so every selected unit gets notes even when many are chosen.
  // Unit ids in Firestore may be stored as text ("3") or as a number (3).
  const perUnit = await Promise.all(
    targetUnits.map(async (unit) => {
      try {
        const unitNumber = Number.parseInt(unit, 10);
        const unitValues = Number.isNaN(unitNumber) ? [unit] : [unit, unitNumber];
        const snap = await getDocs(
          query(
            collection(db, 'notes'),
            where('unit', 'in', unitValues),
            limit(NOTES_PER_UNIT)
          )
        );
        return snap.docs.map((docSnap) => {
          const data = docSnap.data();
          return {
            requestedUnit: unit,
            storedUnit: data?.unit ?? unit,
            title: String(data?.title || ''),
            category: String(data?.category || 'Other'),
            content: typeof data?.content === 'string' ? data.content.trim() : '',
          };
        });
      } catch {
        // Skip this unit and fall back to its built-in notes.
        return [];
      }
    })
  );

  // Take notes in turns across the selected units until the total budget is used.
  const seenContent = new Set<string>();
  const queues = perUnit.map((rows) => [...rows]);
  let taken = 0;
  let progressed = true;
  while (taken < MAX_TOTAL_NOTES && progressed) {
    progressed = false;
    for (let i = 0; i < queues.length && taken < MAX_TOTAL_NOTES; i += 1) {
      let row = queues[i].shift();
      while (row && (!row.content || seenContent.has(row.content))) {
        row = queues[i].shift();
      }
      if (!row) continue;
      seenContent.add(row.content);
      communityChunks.push(
        `[Unit ${row.storedUnit} - ${row.category}] ${row.title}\n${row.content}`
      );
      coveredUnits.add(row.requestedUnit);
      taken += 1;
      progressed = true;
    }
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
