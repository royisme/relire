/** Owns the once-per-lemma read of lexicon verb data; the lexicon is part of the app, so it is always asked. Not loading policy or drawing. The caller sits under a `<Suspense>`. */
import { use } from 'react';
import { errorMessage } from '../services/ai/errors';
import { lexiconVerb } from '../services/lexicon/verbs';
import type { VerbData } from '../types/lexicon';

interface LexiconVerbState {
  data?: VerbData;
  error?: string;
}

// `use` needs one stable promise per lemma, so each lookup is made once per session.
const loads = new Map<string, Promise<LexiconVerbState>>();

export function useLexiconVerb(lemma: string): LexiconVerbState {
  let load = loads.get(lemma);
  if (!load) {
    load = lexiconVerb(lemma).then(
      (data): LexiconVerbState => ({ data }),
      (error: unknown): LexiconVerbState => ({ error: errorMessage(error) }),
    );
    loads.set(lemma, load);
  }
  return use(load);
}
