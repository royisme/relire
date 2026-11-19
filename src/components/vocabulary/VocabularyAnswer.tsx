/** The word card's answer: one entry per distinct meaning (meaning first, then its examples), then quiet source notes. Caller mounts it only after a durable reveal or in an explicit detail sheet. */
import { useTranslation } from 'react-i18next';
import type { VocabularyJoined } from '../../services/vocabulary/queue';
import { splitImportedBack } from '../../services/vocabulary/partOfSpeech';
import type { VocabularyBook } from '../../types/vocabulary';
import { ExampleSentence } from './ExampleSentence';
import { VocabularyExamples } from './VocabularyExamples';
import { WordForms } from './WordForms';

interface Sense {
  gloss: string;
  pos?: string;
  examples: { fr: string; translation?: string }[];
}

export function VocabularyAnswer({
  word,
  snapshot = false,
  book,
}: {
  word: VocabularyJoined;
  snapshot?: boolean;
  book?: VocabularyBook;
}) {
  const { t, i18n } = useTranslation();
  const language = i18n.resolvedLanguage === 'zh' ? 'zh' : 'en';
  const source = snapshot ? word.row?.bookSource : word.bookSource;
  // The status of another version of the book is unknown, so it is never claimed.
  const review = source && book?.manifest.version === source.version ? book.manifest.review : undefined;
  const builtIn = !review
    ? t('vocab.builtIn')
    : 'status' in review
      ? t('vocab.builtInUnreviewed')
      : t('vocab.builtInReviewed', {
          name: review.reviewedBy,
          date: new Intl.DateTimeFormat(language, { dateStyle: 'medium', timeZone: 'UTC' }).format(
            new Date(review.reviewedAt),
          ),
        });
  // One meaning saved twice (two decks, a deck and a lookup, "您好" next to "您好，早上好") is one entry:
  // the fuller gloss wins and every distinct example is kept.
  const senses: Sense[] = [];
  const partsOf = (gloss: string) =>
    gloss
      .split(/[,，;；、/]/)
      .map((part) => part.trim().toLowerCase())
      .filter(Boolean);
  const add = (sense: Sense) => {
    const mine = partsOf(sense.gloss);
    const known = senses.find((other) => {
      const theirs = partsOf(other.gloss);
      return mine.every((part) => theirs.includes(part)) || theirs.every((part) => mine.includes(part));
    });
    if (!known) {
      senses.push(sense);
      return;
    }
    if (mine.length > partsOf(known.gloss).length) known.gloss = sense.gloss;
    known.pos ??= sense.pos;
    for (const example of sense.examples)
      if (!known.examples.some((other) => other.fr === example.fr)) known.examples.push(example);
  };
  for (const sense of source?.senses ?? [])
    add({
      gloss: sense.gloss[language],
      pos: sense.pos,
      examples: sense.examples.map((example) => ({ fr: example.fr, translation: example[language] })),
    });
  const notes = new Set<string>();
  for (const context of word.row?.contexts ?? []) {
    const definition = context.definition;
    const sentence = context.sentence ? [{ fr: context.sentence }] : [];
    if (definition.kind === 'imported') {
      add({ ...splitImportedBack(definition.back), examples: sentence });
      if (definition.tags.length > 0) notes.add(definition.tags.join(' · '));
      continue;
    }
    notes.add(t('vocab.savedContext'));
    if (context.source) notes.add(context.source.title);
    if (definition.kind === 'reader') {
      add({
        gloss: definition.entry.gloss[language],
        pos: definition.entry.gender
          ? t(definition.entry.gender === 'masculine' ? 'practice.genderMasculine' : 'practice.genderFeminine')
          : undefined,
        examples: sentence.map((example) => ({ ...example, translation: definition.sentenceTranslation[language] })),
      });
      continue;
    }
    notes.add(t('vocab.savedLanguage', { language: t(`vocab.language.${context.requestLanguage}`) }));
    add({
      gloss:
        language === 'en' && definition.analysis.translationEn
          ? definition.analysis.translationEn
          : definition.analysis.translation,
      pos: definition.analysis.partOfSpeech || undefined,
      examples: [
        ...sentence,
        ...(definition.analysis.usageExamples ?? []).map((example) => ({
          fr: example.fr,
          translation: language === 'en' && example.en ? example.en : example.zh,
        })),
      ],
    });
  }
  return (
    <div className="space-y-8 break-words text-sm text-ink-800">
      {senses.map((sense, index) => (
        <section key={sense.gloss} className="space-y-4">
          <div className="space-y-1">
            {sense.pos && <p className="text-xs text-ink-600">{sense.pos}</p>}
            <p
              className={
                index === 0 ? 'text-xl font-medium leading-snug text-ink-900' : 'text-base leading-snug text-ink-800'
              }
            >
              {senses.length > 1 && <span className="tnum mr-2 text-xs font-normal text-ink-500">{index + 1}</span>}
              {sense.gloss}
            </p>
            {index === 0 && <WordForms word={word.word} pos={sense.pos} />}
          </div>
          {sense.examples.map((example) => (
            <ExampleSentence key={example.fr} word={word.word} fr={example.fr} translation={example.translation} />
          ))}
        </section>
      ))}
      <VocabularyExamples word={word} source={source} />
      {(source || notes.size > 0) && (
        <section className="space-y-1">
          {source && <p className="text-xs text-ink-500">{builtIn}</p>}
          {[...notes].map((note) => (
            <p key={note} className="text-xs text-ink-500">
              {note}
            </p>
          ))}
        </section>
      )}
    </div>
  );
}
