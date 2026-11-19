import { useTranslation } from 'react-i18next';
import type { VocabularyBook, VocabularyRow } from '../../types/vocabulary';
import { deckStudyBook, deckSummaries, effectiveStudyBook } from '../../services/vocabulary/wordbooks';
import { Link } from '../shell/Link';

/** Shown where nothing is left to study: imported decks are separate wordbooks, so a deck does not feed My words. */
export function StudyBookHint({
  rows,
  book,
  studyBook,
}: {
  rows: readonly VocabularyRow[];
  book: VocabularyBook | undefined;
  /** The saved study-book preference. */
  studyBook: string;
}) {
  const { t } = useTranslation();
  const decks = deckSummaries(rows);
  const studied = effectiveStudyBook(studyBook, book, rows);
  if (decks.length === 0 || decks.some((deck) => deckStudyBook(deck.id) === studied)) return null;
  return (
    <p className="break-words text-sm text-ink-700">
      {t('vocab.wordbooks.emptyHint')}{' '}
      <Link to={{ name: 'settings', section: 'words' }} className="text-accent-900 underline">
        {t('vocab.wordbooks.choose')}
      </Link>
    </p>
  );
}
