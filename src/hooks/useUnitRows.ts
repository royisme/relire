/**
 * Every exercise unit with how far the learner is in each, counted from the
 * stored item states, kept current while units are made, checked, reset or
 * deleted. Callers group the rows by `unit.setId`. Does not make units
 * (`useExerciseGeneration`).
 */
import { useSyncExternalStore } from 'react';
import { listItemStates, listUnits, subscribeExercises } from '../storage/exercises';
import { errorMessage } from '../services/ai/errors';
import { unitProgress, type UnitProgress } from '../services/exercises/progress';
import type { ExerciseUnit } from '../types/exercises';
import { liveRead } from './liveRead';

export interface UnitRow {
  unit: ExerciseUnit;
  progress: UnitProgress;
}

interface Loaded {
  rows: UnitRow[];
  error: string | null;
}

const store = liveRead<Loaded | null>(
  null,
  () =>
    listUnits()
      .then(async (units) => {
        const states = await Promise.all(units.map((unit) => listItemStates(unit.id)));
        return units.map((unit, index): UnitRow => ({ unit, progress: unitProgress(unit, states[index]) }));
      })
      .then(
        (rows) => ({ rows, error: null }),
        (err) => ({ rows: [], error: errorMessage(err) }),
      ),
  (changed) => subscribeExercises(() => void changed()),
);

export function useUnitRows() {
  const loaded = useSyncExternalStore(store.subscribe, store.getSnapshot);
  return { loading: !loaded, rows: loaded?.rows ?? [], error: loaded?.error ?? null };
}
