/** Owns the once-per-session tag-index read without loading topic content; not link rendering. The caller sits under a `<Suspense>`. */
import { use } from 'react';
import { loadGrammarTagIndex } from '../services/grammarTopics/tagIndex';
import { contentServiceUrl } from '../services/grammarTopics/service';
import type { GrammarTagIndex } from '../types/grammarTagIndex';

// `use` needs one stable promise, so the index is asked once per service address and session. A failed load
// resolves to no index: its only reader draws plain text then and reports no error.
const loads = new Map<string, Promise<GrammarTagIndex | undefined>>();

/** The index, or undefined without a service or when it could not be loaded. */
export function useGrammarTagIndex(): GrammarTagIndex | undefined {
  const url = contentServiceUrl();
  if (!url) return undefined;
  let load = loads.get(url);
  if (!load) {
    load = loadGrammarTagIndex().catch(() => undefined);
    loads.set(url, load);
  }
  return use(load);
}
