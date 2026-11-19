/** The dictionary's agreement forms under a meaning: all four of an adjective, the plural of a noun only when it is not just "-s". Nothing is drawn for a word the lexicon does not hold. */
import { Suspense, use } from 'react';
import { useTranslation } from 'react-i18next';
import { errorMessage } from '../../services/ai/errors';
import { lexiconLemma } from '../../services/lexicon/load';
import { AGREEMENTS } from '../../types/lexicon';

type Forms = { adjective: string } | { plural: string } | { error: string } | null;

// `use` needs one stable promise per word, so each lookup is made once per session.
const lookups = new Map<string, Promise<Forms>>();

function lookup(word: string, kind: 'adjective' | 'noun') {
  const key = `${kind}:${word}`;
  let promise = lookups.get(key);
  if (!promise) {
    promise = lexiconLemma(word).then(
      (found): Forms => {
        const entry = found?.entries.find((each) => each.pos === kind);
        if (entry?.pos === 'adjective') {
          const forms = AGREEMENTS.flatMap((agreement) => entry.data[agreement]?.[0] ?? []);
          return { adjective: [...new Set(forms)].join(' · ') };
        }
        if (entry?.pos !== 'noun') return null;
        const [plural] = entry.data.plural ?? [];
        return plural && plural !== `${entry.data.singular?.[0]}s` ? { plural } : null;
      },
      (error: unknown): Forms => ({ error: errorMessage(error) }),
    );
    lookups.set(key, promise);
  }
  return promise;
}

function Line({ word, kind }: { word: string; kind: 'adjective' | 'noun' }) {
  const { t } = useTranslation();
  const forms = use(lookup(word, kind));
  if (!forms) return null;
  if ('error' in forms)
    return (
      <p role="alert" className="break-words text-xs text-bad-700">
        {forms.error}
      </p>
    );
  return (
    <p lang="fr" className="text-sm text-ink-600">
      {'adjective' in forms ? forms.adjective : t('vocab.plural', { form: forms.plural })}
    </p>
  );
}

/** Anki decks tag the part of speech as "adj." or "n.m."; any other tag has no forms line. */
export function WordForms({ word, pos }: { word: string; pos: string | undefined }) {
  const kind = !pos
    ? undefined
    : /(^|[\s\]])adj\./.test(pos)
      ? 'adjective'
      : /(^|[\s\]])n\./.test(pos)
        ? 'noun'
        : undefined;
  if (!kind) return null;
  return (
    <Suspense fallback={null}>
      <Line word={word} kind={kind} />
    </Suspense>
  );
}
