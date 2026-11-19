/**
 * The conjugation slot of the word sheet for a verb: for a pack verb (the lemma is exactly a pack infinitive) one
 * disclosure, "Show all tenses", over the pack's own table, with the cells the tapped word writes marked; else
 * the lexicon's simple tenses when the bundle has the verb (DictionaryTenses), else one link to the
 * Conjugation page. The table is closed on arrival, so the slot is the same 40px as its loading line and the
 * button never changes size. Loading and a load error take the slot's place (the real error text); nothing about
 * the verb is guessed. Loaded lazily with the pack, the engine and the page's tense section, so none of them is
 * in the main bundle. Does not own the section frame (WordDetailModal).
 */
import { ArrowRight } from 'lucide-react';
import { Suspense, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { useGrammarPack } from '../../hooks/useGrammarPack';
import { verifyPackVerb } from '../../services/conjugation/verify';
import { findPackVerb } from '../../services/grammarPack/lookup';
import { reverseLookup } from '../../services/grammarPack/reverse';
import { TENSES } from '../../types/grammarPack';
import { buttonVariants } from '../ui/button';
import { Link } from '../shell/Link';
import { TenseSection } from '../study/grammar/TenseSection';
import { DictionaryTenses } from './DictionaryTenses';
import { TensesDisclosure } from './TensesDisclosure';

type Props = { lemma: string; lookup: string };

export function WordConjugation(props: Props) {
  const { t } = useTranslation();
  return (
    <Suspense fallback={<p className="text-sm text-ink-500">{t('wordModal.conjugationLoading')}</p>}>
      <Conjugation {...props} />
    </Suspense>
  );
}

function Conjugation({ lemma, lookup }: Props) {
  const { t } = useTranslation();
  const { pack, error } = useGrammarPack();
  const row = useMemo(() => (pack ? findPackVerb(pack, lemma) : undefined), [pack, lemma]);
  const verb = useMemo(() => (row ? verifyPackVerb(row) : undefined), [row]);
  // Only the finite cells the tapped word writes: the compound tenses and the participles are not in the reverse
  // index's cells.
  const hits = useMemo(
    () => (pack && row ? reverseLookup(pack, lookup).filter((hit) => hit.verbId === row.id) : []),
    [pack, row, lookup],
  );

  if (error !== undefined)
    return (
      <p role="alert" className="break-words text-sm text-bad-700">
        {error}
      </p>
    );
  if (!verb) {
    const link = (
      <Link
        to={{ name: 'grammar', section: 'conjugation', verb: lemma }}
        className={buttonVariants({ variant: 'outline', className: 'w-56 max-w-full' })}
      >
        {t('wordModal.conjugateThis')}
        <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
      </Link>
    );
    return <DictionaryTenses lemma={lemma} lookup={lookup} fallback={link} />;
  }
  return (
    <TensesDisclosure>
      {TENSES.filter((tense) => Object.keys(verb.tenses[tense]).length > 0).map((tense) => (
        <TenseSection
          key={tense}
          tense={tense}
          verb={verb}
          compact
          tapped={hits.flatMap((hit) => ('tense' in hit && hit.tense === tense ? [hit.person] : []))}
        />
      ))}
    </TensesDisclosure>
  );
}
