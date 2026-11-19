/** Reads committed studied marks with stale-load protection; write failures belong to the pressed control. */
import { useMemo, useSyncExternalStore } from 'react';
import { errorMessage } from '../services/ai/errors';
import { listTopicStudied, markTopicStudied, subscribeTopicStudied, unmarkTopicStudied } from '../storage/topicStudied';
import type { TopicStudied } from '../types/topicStudied';
import { liveRead } from './liveRead';

const store = liveRead<{ rows: TopicStudied[]; error?: string }>(
  { rows: [] },
  (current) =>
    listTopicStudied().then(
      (rows) => ({ rows }),
      (error) => ({ ...current, error: errorMessage(error) }),
    ),
  (changed) => subscribeTopicStudied(changed),
);

export function useTopicStudied() {
  const { rows, error } = useSyncExternalStore(store.subscribe, store.getSnapshot);
  const studied: ReadonlySet<string> = useMemo(() => new Set(rows.map((row) => row.topicId)), [rows]);
  return {
    studied,
    error,
    mark: (id: string) => markTopicStudied(id, Date.now()),
    unmark: unmarkTopicStudied,
  };
}
