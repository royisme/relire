/** Reads committed reader history for the starter list; an unavailable read never becomes empty progress. */
import { useSyncExternalStore } from 'react';
import { listReaderProgress, subscribeReaders } from '../storage/gradedReaders';
import type { ReaderProgress } from '../types/readerProgress';
import { errorMessage } from '../services/ai/errors';
import { liveRead } from './liveRead';

const store = liveRead<{ rows?: ReaderProgress[]; error?: string }>(
  {},
  () =>
    listReaderProgress().then(
      (rows) => ({ rows }),
      (error) => ({ error: errorMessage(error) }),
    ),
  (changed) => subscribeReaders(changed),
);

export function useReaderProgress() {
  const state = useSyncExternalStore(store.subscribe, store.getSnapshot);
  return { ...state, retry: () => void store.reload() };
}
