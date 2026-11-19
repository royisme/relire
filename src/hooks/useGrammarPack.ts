/** Owns the once-per-session pack read (no suspending when the pack is already loaded); not loading/cache policy, lookup or rendering. The caller sits under a `<Suspense>`. */
import { use } from 'react';
import { errorMessage } from '../services/ai/errors';
import { loadedGrammarPack, loadGrammarPack } from '../services/grammarPack/load';
import type { GrammarPack } from '../types/grammarPack';

type GrammarPackState = { pack: GrammarPack; error?: undefined } | { pack?: undefined; error: string };

// `use` needs one stable promise; a failure stays until reload.
let load: Promise<GrammarPackState> | undefined;

export function useGrammarPack(): GrammarPackState {
  const pack = loadedGrammarPack();
  if (pack) return { pack };
  load ??= loadGrammarPack().then(
    (loaded): GrammarPackState => ({ pack: loaded }),
    (error: unknown): GrammarPackState => ({ error: errorMessage(error) }),
  );
  return use(load);
}

/** Only for tests: the cached read outlives the loader's own reset. */
export function resetGrammarPackReadForTests(): void {
  load = undefined;
}
