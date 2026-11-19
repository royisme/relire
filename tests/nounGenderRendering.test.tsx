/** Static noun-reference, hint and post-check feedback contracts; not browser geometry or visual acceptance. */
import { expect, spyOn, test } from 'bun:test';
import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { I18nextProvider } from 'react-i18next';
import i18next from 'i18next';
import en from '../src/i18n/locales/en.json';
import zh from '../src/i18n/locales/zh.json';
import * as loader from '../src/services/nounGender/load';
import { resetNounGenderPackReadForTests } from '../src/hooks/useNounGenderPack';
import { prepareGenderDrills } from '../src/services/exercises/fromGender';
import { GenderCheckControl } from '../src/components/practice/controls/GenderCheckControl';
import { NounGenderHint } from '../src/components/word/NounGenderHint';
import { emptyAnswer } from '../src/services/exercises/answer';
import { freshSettingsStorage, restoreSettingsStorage, serviceOff, serviceOn } from './fixtures/contentServiceSettings';
import type { ExerciseItem } from '../src/types/exercises';

const originalWindow = Object.getOwnPropertyDescriptor(globalThis, 'window');
Object.defineProperty(globalThis, 'window', {
  configurable: true,
  value: Object.assign(new EventTarget(), { location: { hash: '' }, relireHistory: { read: () => 0 } }),
});
const { default: GenderPage } = await import('../src/components/study/grammar/GenderPage');
const { LearningNavigation } = await import('../src/components/shell/LearningNavigation');
if (originalWindow) Object.defineProperty(globalThis, 'window', originalWindow);
else Reflect.deleteProperty(globalThis, 'window');

const i18n = i18next.createInstance();
await i18n.init({
  lng: 'en',
  resources: { en: { translation: en }, zh: { translation: zh } },
  interpolation: { escapeValue: false },
});
const render = (node: ReactNode) => renderToStaticMarkup(<I18nextProvider i18n={i18n}>{node}</I18nextProvider>);
const pack = await loader.loadNounGenderPack();
const [unit] = prepareGenderDrills({ pack, t: i18n.t.bind(i18n), count: pack.nouns.length });
const plage = unit.items.find((item) => item.id === 'plage')!;
const control = (item: ExerciseItem, checked: boolean | null) =>
  render(
    <GenderCheckControl
      item={item}
      type="GENDER_CHECK"
      answer={emptyAnswer(item)}
      onChange={() => {}}
      checked={checked === null ? null : { correct: checked, strictAccents: false }}
      disabled={checked !== null}
      registerInput={() => {}}
    />,
  );

for (const language of ['en', 'zh'] as const) {
  test(`${language}: rule and exception feedback stays hidden until checked, then appears for both verdicts from saved metadata`, async () => {
    await i18n.changeLanguage(language);
    const caption = i18n.t('nounGender.rules.age');
    const exception = i18n.t('nounGender.exception');
    expect(control(plage, null)).not.toContain(caption);
    expect(control(plage, null)).not.toContain(exception);
    for (const correct of [true, false]) {
      const html = control(JSON.parse(JSON.stringify(plage)) as ExerciseItem, correct);
      expect(html).toContain(caption);
      expect(html).toContain(exception);
      expect(html).toContain('99.5');
      expect(html).toContain('3105');
    }
    // Unchecked and checked source items reserve the same feedback region; no answer text leaks into it.
    expect(control(plage, null)).toContain('h-20');
    expect(control(plage, true)).toContain('h-20');
    const generic = { ...plage, meta: undefined };
    expect(control(generic, true)).not.toContain(caption);
    expect(control({ ...plage, meta: { source: 'noun-gender', rules: 'broken' } }, true)).not.toContain(caption);
    const noRule = unit.items.find((item) => item.id === 'maison')!;
    expect(control(noRule, true)).not.toContain(exception);
  });

  test(`${language}: the noun hint uses the supplied lemma, labels known exceptions and preserves real pack failures`, async () => {
    await i18n.changeLanguage(language);
    const hint = render(<NounGenderHint lemma=" PLAGE " result={{ pack }} />);
    expect(hint).toContain(i18n.t('nounGender.rules.age'));
    expect(hint).toContain(i18n.t('nounGender.exception'));
    const unknown = render(<NounGenderHint lemma="TEST-inconnu-age" result={{ pack }} />);
    expect(unknown).toContain(i18n.t('nounGender.rules.age'));
    expect(unknown).not.toContain(i18n.t('nounGender.exception'));
    expect(render(<NounGenderHint lemma="maison" result={{ pack }} />)).toBe('');
    expect(render(<NounGenderHint lemma="plage" result={{ error: 'TEST noun pack chunk unavailable' }} />)).toContain(
      'TEST noun pack chunk unavailable',
    );
  });

  test(`${language}: the reference keeps every rule and its reviewed examples, shows real exceptions only, and no aggregate audit figures`, async () => {
    await i18n.changeLanguage(language);
    const html = render(<GenderPage />);
    for (const rule of pack.rules) expect(html).toContain(`data-rule="${rule.id}"`);
    expect(html.match(/data-rule=/g)).toHaveLength(17);
    expect(html).toContain(i18n.t('nounGender.examples'));
    expect(html).toContain('télévision');
    expect(html).toContain('été');
    // Real exceptions stay; the empty sample-exception sentence is gone.
    const exceptionRules = pack.rules.filter((rule) => rule.exceptions.length > 0);
    expect(exceptionRules.length).toBeGreaterThan(0);
    expect(html.split(i18n.t('nounGender.exceptions')).length - 1).toBe(exceptionRules.length);
    // The dictionary and reviewed-A1 aggregate lines are no longer shown.
    for (const absent of ['902/1216', '74.1', '12/12', 'Dictionary:', 'Reviewed A1 sample:'])
      expect(html).not.toContain(absent);
    expect(html).not.toContain('nounGender.rules.');
    expect(html).not.toContain('bg-accent-100');
  });
}

test('reference loading and real errors occupy one bounded reserved region', async () => {
  // The page reads the pack through the real loader: a pack that is not loaded yet shows the loading region.
  const restart = () => {
    loader.resetNounGenderPackForTests();
    resetNounGenderPackReadForTests();
  };
  const settledPage = async () => {
    for (let i = 0; i < 100 && render(<GenderPage />).includes(i18n.t('nounGender.loading')); i++) await Bun.sleep(5);
    return render(<GenderPage />);
  };
  const load = spyOn(loader, 'loadNounGenderPack');
  try {
    restart();
    load.mockRejectedValueOnce(new Error('TEST noun chunk unavailable'));
    const loading = render(<GenderPage />);
    expect(loading).toContain(i18n.t('nounGender.loading'));
    expect(loading).toContain('h-96 overflow-y-auto');
    expect(loading).toContain('aria-busy="true"');
    expect(loading).not.toContain('role="alert"');
    const error = await settledPage();
    expect(error).toContain('TEST noun chunk unavailable');
    expect(error).toContain('role="alert"');
    expect(error).toContain('h-96 overflow-y-auto');
    expect(error).not.toContain(i18n.t('nounGender.loading'));
    expect(error).not.toContain('data-rule=');
  } finally {
    load.mockRestore();
    restart();
    await loader.loadNounGenderPack();
  }
});

test('Grammar offers Gender and Conjugation without a service and Topics only with one', () => {
  try {
    freshSettingsStorage();
    for (const hasService of [false, true]) {
      if (hasService) serviceOn('https://TEST.invalid');
      else serviceOff();
      const html = render(<LearningNavigation area="grammar" current={{ name: 'grammar', section: 'gender' }} />);
      expect(html).toContain(i18n.t('nounGender.title'));
      expect(html).toContain(i18n.t('conjugation.page.title'));
      expect(html.includes(`>${i18n.t('grammarTopics.title')}<`)).toBe(hasService);
      expect(html).toContain('href="#/grammar/exercises"');
      expect(html).toContain('aria-current="page"');
      expect(html).not.toContain('role="radio"');
    }
  } finally {
    restoreSettingsStorage();
  }
});
