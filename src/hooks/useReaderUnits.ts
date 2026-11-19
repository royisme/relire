/** Read-only unit snapshots shared by passage Reader resolution and the shadowing log. */
import { useSyncExternalStore } from 'react';
import type { ExerciseUnit } from '../types/exercises';
import { listUnits, subscribeExercises } from '../storage/exercises';
import { errorMessage } from '../services/ai/errors';
import { liveRead } from './liveRead';

interface ReaderUnits {
  units: ExerciseUnit[] | null;
  error: string | null;
}

const store = liveRead<ReaderUnits>(
  { units: null, error: null },
  () =>
    listUnits().then(
      (units) => ({ units, error: null }),
      (err) => ({ units: null, error: errorMessage(err) }),
    ),
  (changed) => subscribeExercises(() => void changed()),
);

export function useReaderUnits() {
  return useSyncExternalStore(store.subscribe, store.getSnapshot);
}
