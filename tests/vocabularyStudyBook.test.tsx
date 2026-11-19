/**
 * "Study this wordbook" after an import, and the hint where nothing is left to study while an imported deck sits
 * in its own wordbook. Static markup only: no browser, the preference save is a stub.
 */
import { expect, spyOn, test } from 'bun:test';
import * as React from 'react';
import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { I18nextProvider } from 'react-i18next';
import i18next from 'i18next';
import en from '../src/i18n/locales/en.json';
import zh from '../src/i18n/locales/zh.json';
import type { VocabularyModel } from '../src/hooks/useVocabulary';
import type { VocabularyRow } from '../src/types/vocabulary';
import { vocabularyContextKey } from '../src/services/vocabulary/identity';
import { deckStudyBook } from '../src/services/vocabulary/wordbooks';
import { testRow } from './fixtures/vocabulary';

// The link and shell modules read `window` when they load; the markup is static, so the stand-in lives only
// around the imports.
const bookHook = await import('../src/hooks/useVocabularyBook');
const originalWindow = Object.getOwnPropertyDescriptor(globalThis, 'window');
Object.defineProperty(globalThis, 'window', {
  configurable: true,
  value: Object.assign(new EventTarget(), { location: { hash: '' }, relireHistory: { read: () => 0 } }),
});
Object.defineProperty(globalThis, 'localStorage', {
  configurable: true,
  value: { getItem: () => null, setItem: () => {}, removeItem: () => {} },
});
const { VocabularyImportResult } = await import('../src/components/vocabulary/VocabularyImport');
const { StudyBookHint } = await import('../src/components/vocabulary/StudyBookHint');
const { VocabularyReview } = await import('../src/components/vocabulary/VocabularyReview');
const { RunCleared } = await import('../src/components/vocabulary/game/VocabularyRun');
if (originalWindow) Object.defineProperty(globalThis, 'window', originalWindow);
else Reflect.deleteProperty(globalThis, 'window');
Reflect.deleteProperty(globalThis, 'localStorage');

const i18n = i18next.createInstance();
await i18n.init({
  lng: 'en',
  resources: { en: { translation: en }, zh: { translation: zh } },
  interpolation: { escapeValue: false },
});
const render = (node: ReactNode) => {
  // Browser-only stores have no server snapshot; read their idle state for this static render.
  const useStore = React.useSyncExternalStore;
  const store = spyOn(React, 'useSyncExternalStore').mockImplementation((subscribe, getSnapshot, getServerSnapshot) =>
    useStore(subscribe, getSnapshot, getServerSnapshot ?? getSnapshot),
  );
  const book = spyOn(bookHook, 'useVocabularyBook').mockImplementation(((): unknown => ({
    book: undefined,
    busy: false,
    progress: null,
    error: null,
    restart: false,
    configured: true,
    async download() {},
  })) as never);
  try {
    return renderToStaticMarkup(<I18nextProvider i18n={i18n}>{node}</I18nextProvider>);
  } finally {
    store.mockRestore();
    book.mockRestore();
  }
};

const DECK = 'TEST deck';
const deckRow = (word: string): VocabularyRow => {
  const { bookSource: _book, ...base } = testRow(word);
  const source = { kind: 'import' as const, id: DECK, title: DECK, noteId: `note-${word}` };
  return {
    ...base,
    bookmarked: true,
    bookmarkedAt: 1,
    contexts: [
      {
        id: vocabularyContextKey({ source, sentence: '', requestLanguage: 'en' }),
        sentence: '',
        savedAt: 1,
        requestLanguage: 'en',
        source,
        definition: { kind: 'imported', front: word, back: 'TEST back', tags: [] },
      },
    ],
  };
};
const rows = [deckRow('chat'), deckRow('chien')];
const model: VocabularyModel = {
  rows,
  now: 1,
  epoch: 0,
  ready: true,
  error: null,
  preferences: { newPerDay: 20, retentionPercent: 90, studyBook: 'mine' },
  day: { date: '2026-10-26', introducedKeys: [] },
  refresh: async () => {},
  savePreferences: async () => {},
};
const study = { saving: false, done: false, locked: false, error: null as string | null, onStudy: () => {} };
const result = (imported: number, merged: number) => ({ imported, merged, rejected: [] });
const importResult = (counts: { imported: number; merged: number }, action?: typeof study) =>
  render(<VocabularyImportResult error={null} ready={null} result={{ ...counts, rejected: [] }} study={action} />);
/** The attribute, not the `disabled:` Tailwind variants in the class list. */
const disabledAttribute = /\sdisabled=""/;
const button = (html: string) => html.match(/<button\b[^>]*>[\s\S]*?<\/button>/)?.[0] ?? '';

for (const language of ['en', 'zh'] as const) {
  test(`${language}: the import result offers the study button only when a word was added or merged`, async () => {
    await i18n.changeLanguage(language);
    const label = i18n.t('vocab.import.study');
    for (const counts of [result(2, 0), result(0, 3), result(1, 1)]) {
      const html = importResult(counts, study);
      expect(html).toContain(label);
      expect(button(html)).not.toMatch(disabledAttribute);
    }
    // Nothing added or merged, no deck to name, or no action at all: no button.
    expect(importResult(result(0, 0), study)).not.toContain('<button');
    expect(importResult(result(2, 0))).not.toContain('<button');
    // The result slot keeps its reserved height and the error line has its own reserved row.
    const html = importResult(result(2, 0), study);
    expect(html.match(/<div\b[^>]*role="status"[^>]*>/)![0]).toContain('min-h-12');
    expect(html).toContain('min-h-5');
  });

  test(`${language}: the study button shows its pending and done states on itself and the real save error`, async () => {
    await i18n.changeLanguage(language);
    const saving = button(importResult(result(2, 0), { ...study, saving: true }));
    expect(saving).toContain(i18n.t('vocab.wordbooks.saving'));
    expect(saving).toMatch(disabledAttribute);
    const done = button(importResult(result(2, 0), { ...study, done: true }));
    expect(done).toContain(i18n.t('vocab.import.studyingNow'));
    expect(done).toMatch(disabledAttribute);
    expect(button(importResult(result(2, 0), { ...study, locked: true }))).toMatch(disabledAttribute);
    const failed = importResult(result(2, 0), { ...study, error: 'TEST save refused' });
    expect(failed).toContain('TEST save refused');
    expect(button(failed)).not.toMatch(disabledAttribute);
  });
}

test('the hint shows for My words with an imported deck, links to the study choice and names no deck', async () => {
  await i18n.changeLanguage('en');
  const html = render(<StudyBookHint rows={rows} book={undefined} studyBook="mine" />);
  expect(html).toContain(i18n.t('vocab.wordbooks.emptyHint'));
  expect(html).toContain('href="#/settings/words"');
  expect(html).toContain(i18n.t('vocab.wordbooks.choose'));
  // A saved deck that no longer exists falls back to My words, so the hint still shows.
  expect(render(<StudyBookHint rows={rows} book={undefined} studyBook={deckStudyBook('TEST gone')} />)).toContain(
    i18n.t('vocab.wordbooks.emptyHint'),
  );
  await i18n.changeLanguage('zh');
  expect(render(<StudyBookHint rows={rows} book={undefined} studyBook="mine" />)).toContain(
    zh.vocab.wordbooks.emptyHint,
  );
});

test('the hint renders nothing when the deck is the study book or there is no deck', () => {
  expect(render(<StudyBookHint rows={rows} book={undefined} studyBook={deckStudyBook(DECK)} />)).toBe('');
  expect(render(<StudyBookHint rows={[]} book={undefined} studyBook="mine" />)).toBe('');
});

test('the cleared run and the waiting review include the hint, and drop it once the deck is studied', async () => {
  await i18n.changeLanguage('en');
  const hint = i18n.t('vocab.wordbooks.emptyHint');
  expect(render(<RunCleared nextDue={null} rows={rows} book={undefined} studyBook="mine" />)).toContain(hint);
  expect(
    render(<RunCleared nextDue={null} rows={rows} book={undefined} studyBook={deckStudyBook(DECK)} />),
  ).not.toContain(hint);
  const waiting = render(<VocabularyReview model={model} />);
  expect(waiting).toContain(i18n.t('vocab.waiting'));
  expect(waiting).toContain(hint);
  const studied = { ...model, preferences: { ...model.preferences, studyBook: deckStudyBook(DECK) } };
  expect(render(<VocabularyReview model={studied} />)).not.toContain(hint);
});
