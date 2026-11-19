/** Owns the once-per-session noun-pack read (no suspending when the pack is already loaded); loading policy and validation belong to the lazy loader. The caller sits under a `<Suspense>`. */
import { use } from 'react';
import { errorMessage } from '../services/ai/errors';
import { loadedNounGenderPack, loadNounGenderPack } from '../services/nounGender/load';
import type { NounGenderPack } from '../types/nounGender';

type State = { pack: NounGenderPack; error?: undefined } | { pack?: undefined; error: string };

// `use` needs one stable promise; a failure stays until reload.
let load: Promise<State> | undefined;

export function useNounGenderPack(): State {
  const pack = loadedNounGenderPack();
  if (pack) return { pack };
  load ??= loadNounGenderPack().then(
    (loaded): State => ({ pack: loaded }),
    (error: unknown): State => ({ error: errorMessage(error) }),
  );
  return use(load);
}

/** Only for tests: the cached read outlives the loader's own reset. */
export function resetNounGenderPackReadForTests(): void {
  load = undefined;
}
