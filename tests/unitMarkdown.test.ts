/** The answers-only Markdown export of a unit: what the learner wrote, in place where the prompt has a slot, never verdicts. */
import { expect, test } from 'bun:test';
import i18next from 'i18next';
import en from '../src/i18n/locales/en.json';
import { unitMarkdown } from '../src/services/exercises/unitMarkdown';
import { emptyAnswer } from '../src/services/exercises/answer';
import { ITEMS, unitOf } from './fixtures/units';

const i18n = i18next.createInstance();
await i18n.init({ lng: 'en', resources: { en: { translation: en } } });
const t = i18n.getFixedT('en');

test('fills each blank with the learner answer and leaves out the reference answers', () => {
  const unit = unitOf('FILL_BLANKS', [ITEMS.FILL_BLANKS, ITEMS.FILL_BLANKS_MULTI]);
  const md = unitMarkdown(t, unit, {
    [ITEMS.FILL_BLANKS.id]: { answer: { ...emptyAnswer(ITEMS.FILL_BLANKS), singleAnswer: 'es' } },
    [ITEMS.FILL_BLANKS_MULTI.id]: { answer: { ...emptyAnswer(ITEMS.FILL_BLANKS_MULTI), multiAnswers: ['es', ''] } },
  });
  expect(md).toContain('# Exercice');
  expect(md).toContain('**1.** Je **es** française.');
  expect(md).toContain('**2.** Tu **es** polonais et elle \\_\\_\\_\\_ belge.');
  expect(md).not.toContain('suis');
  expect(md).not.toContain('Your answer');
});

test('puts the chosen option in place of each inline choice', () => {
  const unit = unitOf('CHOICE_SELECT');
  const md = unitMarkdown(t, unit, {
    [ITEMS.CHOICE_SELECT.id]: {
      answer: { ...emptyAnswer(ITEMS.CHOICE_SELECT), choiceSelections: ["s'appelle", 'je'] },
    },
  });
  expect(md).toContain("Vous **s'appelle** madame Latour ? – Oui, **je** m'appelle Pauline.");
});

test('lists the options of a letter-answer item and marks an empty answer', () => {
  const unit = unitOf('MATCH_PAIRS');
  const md = unitMarkdown(t, unit, { [ITEMS.MATCH_PAIRS.id]: { answer: emptyAnswer(ITEMS.MATCH_PAIRS) } });
  expect(md).toContain('- b – Non, il est italien.');
  expect(md).toContain('Your answer: —');
});
