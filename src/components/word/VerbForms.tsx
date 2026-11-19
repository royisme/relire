/**
 * The "Verb form" section of the word sheet: which verbs, tenses and persons write the clicked word
 * (`aller : présent, je` for `vais`, the tense and the person in French), one line per lemma: the pack's verbs
 * first, then the lexicon's other verbs. Draws nothing, with no heading, when the word is no verb form or the
 * pack did not load (the Conjugation slot shows that error); a lexicon failure shows its real text under the
 * lines. The sheet settles the pack and the lexicon before drawing this (useWordSheetPack), so it is in the
 * entry's first frame. Loaded lazily with the pack, so neither the pack nor the index is in the main bundle.
 * Does not own the section frame's look (Section) or the matching (grammarPack/reverse, lexicon/match).
 */
import { Suspense, use, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { useGrammarPack } from '../../hooks/useGrammarPack';
import { lookupVerbForms } from '../../services/grammarPack/reverse';
import type { VerbFormMatch } from '../../services/lexicon/match';
import { lexiconVerbLines, type LexiconVerbLines } from '../../services/lexicon/verbs';
import type { GrammarPack } from '../../types/grammarPack';
import { Section } from './Section';

/** One retry per failed lexicon result, so a re-render reads the same promise. */
const retries = new WeakMap<LexiconVerbLines, Promise<LexiconVerbLines>>();

/** A settled load failure can predate the entry (the sheet settles while the AI answer is still pending); the
 * loader clears a failed load, so the section asks again like the conjugation slot, not stays on the stale error. */
function Retried({ lookup, lexicon }: { lookup: string; lexicon: LexiconVerbLines }) {
  let retry = retries.get(lexicon);
  if (!retry) {
    retry = lexiconVerbLines(lookup);
    retries.set(lexicon, retry);
  }
  return <PackLines lookup={lookup} settled={use(retry)} />;
}

function PackedLines({ lookup, settled }: { lookup: string; settled: LexiconVerbLines }) {
  return <VerbFormLines lookup={lookup} settled={settled} pack={useGrammarPack().pack} />;
}

/** Until the pack is read (or when it did not load) only the lexicon's lines are drawn. */
function PackLines({ lookup, settled }: { lookup: string; settled: LexiconVerbLines }) {
  return (
    <Suspense fallback={<VerbFormLines lookup={lookup} settled={settled} pack={undefined} />}>
      <PackedLines lookup={lookup} settled={settled} />
    </Suspense>
  );
}

export function VerbForms({ lookup, lexicon }: { lookup: string; lexicon: LexiconVerbLines }) {
  const lines = <PackLines lookup={lookup} settled={lexicon} />;
  if (!lexicon.error) return lines;
  return (
    <Suspense fallback={lines}>
      <Retried lookup={lookup} lexicon={lexicon} />
    </Suspense>
  );
}

function VerbFormLines({
  lookup,
  settled,
  pack,
}: {
  lookup: string;
  settled: LexiconVerbLines;
  pack: GrammarPack | undefined;
}) {
  const { t } = useTranslation();
  const lines = useMemo(
    () => [
      ...(pack ? lookupVerbForms(pack, lookup) : []).map(({ verb, tenses, participles }) => ({
        infinitive: verb.infinitive,
        match: { tenses, participles },
      })),
      ...settled.lines,
    ],
    [pack, lookup, settled],
  );

  const line = (infinitive: string, { tenses, participles }: VerbFormMatch) =>
    t('wordModal.verbFormLine', {
      verb: infinitive,
      forms: [
        ...tenses.map(({ tense, persons }) =>
          t('wordModal.verbFormTense', {
            tense: t(`conjugation.tenseFr.${tense}`),
            persons: persons.map((person) => t(`conjugation.pronouns.${person}`)).join(' / '),
          }),
        ),
        ...participles.map((key) => t(`conjugation.page.participle.${key}`)),
        // A plain semicolon, not the locale's list separator: the line stays French punctuation in both languages.
      ].join('; '),
    });

  if (!lines.length && !settled.error) return null;
  return (
    <Section title={t('wordModal.verbForm')}>
      <ul className="space-y-1">
        {lines.map(({ infinitive, match }) => (
          <li key={infinitive} className="break-words text-sm text-ink-800">
            {line(infinitive, match)}
          </li>
        ))}
      </ul>
      {settled.error && (
        <p role="alert" className="break-words text-sm text-bad-700">
          {settled.error}
        </p>
      )}
    </Section>
  );
}
