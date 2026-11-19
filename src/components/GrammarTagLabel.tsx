/** Owns tag text and published-topic destinations; never loads topic content or reports index errors. */
import { Suspense } from 'react';
import { useTranslation } from 'react-i18next';
import { useGrammarTagIndex } from '../hooks/useGrammarTagIndex';
import type { GrammarTag } from '../types/grammar';
import { grammarTagDestination } from '../utils/grammarTagDestination';
import { Link } from './shell/Link';

function LinkedLabel({ tag, label }: { tag: GrammarTag; label: string }) {
  const to = grammarTagDestination(useGrammarTagIndex(), tag);
  return to ? (
    <Link to={to} className="text-inherit hover:underline focus-visible:underline underline-offset-2">
      {label}
    </Link>
  ) : (
    <span>{label}</span>
  );
}

/** Plain text until the tag index is read, then a link when a published topic covers the tag. */
export function GrammarTagLabel({ tag }: { tag: GrammarTag }) {
  const { t } = useTranslation();
  const label = t(`grammarTags.${tag}`);
  return (
    <Suspense fallback={<span>{label}</span>}>
      <LinkedLabel tag={tag} label={label} />
    </Suspense>
  );
}
