/** Noun-pack whole-load validation, sharing, immutability and later-opening retry, with the committed reviewed pack. */
import { afterEach, beforeEach, expect, spyOn, test } from 'bun:test';
import * as loader from '../src/services/nounGender/load';
import data from '../src/data/noun-gender/pack.json';
import { NounGenderPackSchema } from '../src/types/nounGender';
import { NounGenderRuleIdSchema, tendencyPercent } from '../src/types/nounGenderDrill';
import { loadNounGenderPack, loadedNounGenderPack, resetNounGenderPackForTests } from '../src/services/nounGender/load';
import { resetNounGenderPackReadForTests, useNounGenderPack } from '../src/hooks/useNounGenderPack';
import { settled, suspended } from './fixtures/suspended';
import en from '../src/i18n/locales/en.json';
import zh from '../src/i18n/locales/zh.json';

const resetAll = () => {
  resetNounGenderPackForTests();
  resetNounGenderPackReadForTests();
};
beforeEach(resetAll);
afterEach(resetAll);

// What a screen draws from the hook: "ready", or the real error text.
function NounProbe() {
  const { pack, error } = useNounGenderPack();
  return pack ? 'ready' : error;
}

test('concurrent and later loads share one promise, parse and deeply frozen pack', async () => {
  void NounGenderPackSchema.safeParse;
  const parse = spyOn(NounGenderPackSchema, 'safeParse');
  try {
    const first = loadNounGenderPack(data);
    expect(loadNounGenderPack()).toBe(first);
    const pack = await first;
    expect(await loadNounGenderPack()).toBe(pack);
    expect(parse).toHaveBeenCalledTimes(1);
    for (const object of [
      pack,
      pack.nouns,
      pack.nouns[0],
      pack.nouns[0].prov.checkedAgainst,
      pack.rules,
      pack.rules[0],
      pack.rules[0].dictionary,
      pack.rules[0].examples,
    ])
      expect(Object.isFrozen(object)).toBe(true);
    expect(() => {
      pack.nouns[0].lemma = 'changed';
    }).toThrow();
    expect(data.nouns[0].lemma).not.toBe('changed');
  } finally {
    parse.mockRestore();
  }
});

test('invalid rows reject the whole load with their real reasons; failure is not retained', async () => {
  const bad = structuredClone(data);
  bad.nouns[0].prov.status = 'draft';
  bad.rules[0].a1.agree = 0;
  const first = loadNounGenderPack(bad);
  const message = await first.then(
    () => '',
    (error: Error) => error.message,
  );
  expect(message).toContain('The noun-gender pack was not usable:');
  expect(message).toContain('nouns.0.prov.status');
  expect(message).toContain('rules.0.a1');
  expect(loadedNounGenderPack()).toBeUndefined();
  const retry = loadNounGenderPack();
  expect(retry).not.toBe(first);
  expect((await retry).nouns).toHaveLength(337);
});

test('the hook starts ready after preload and the real pack retains all 17 rules, including ure', async () => {
  // The bundled pack arrives through a dynamic import, so it is still pending on the first render.
  const loading = loadNounGenderPack();
  expect(suspended(NounProbe)).toBe('loading');
  const pack = await loading;
  // A hook that never read before must not suspend once the pack is loaded.
  resetNounGenderPackReadForTests();
  expect(suspended(NounProbe)).toBe('ready');
  expect(pack.rules).toHaveLength(17);
  expect(pack.nouns).toHaveLength(337);
  expect(new Set(pack.rules.map((rule) => rule.id))).toEqual(new Set(NounGenderRuleIdSchema.options));
  expect(pack.rules.some((rule) => ['e', 'eur'].includes(rule.id))).toBe(false);
  const ure = pack.rules.find((rule) => rule.id === 'ure')!;
  expect(ure.dictionary).toEqual({ agree: 902, n: 1216 });
  expect(ure.a1).toEqual({ agree: 12, n: 12 });
  for (const rule of pack.rules) {
    expect(rule.prov.status).toBe('reviewed');
    for (const locale of [en, zh]) {
      expect(locale.nounGender.rules[rule.id as keyof typeof locale.nounGender.rules]).toBeTruthy();
    }
  }
});

test('the hook preserves a load error and reads it once until reload; a pack the loader later holds wins', async () => {
  const loadSpy = spyOn(loader, 'loadNounGenderPack').mockRejectedValueOnce(new Error('TEST noun pack unavailable'));
  try {
    expect(suspended(NounProbe)).toBe('loading');
    expect(await settled(NounProbe)).toBe('TEST noun pack unavailable');
    // The loader would take a retry, but the read stays on the failure it already holds.
    expect(suspended(NounProbe)).toBe('TEST noun pack unavailable');
    expect(loadSpy).toHaveBeenCalledTimes(1);
  } finally {
    loadSpy.mockRestore();
  }
  // Once the loader holds the pack, the read hands over that pack itself, without suspending.
  const pack = await loadNounGenderPack();
  let read: ReturnType<typeof useNounGenderPack> | undefined;
  expect(
    suspended(() => {
      read = useNounGenderPack();
      return 'seen';
    }),
  ).toBe('seen');
  expect(read!.pack).toBe(pack);
});

test('percentage formatting never rounds a non-perfect sample to 100', () => {
  expect(tendencyPercent(99.9999)).toBe(99.9);
  expect(tendencyPercent(100)).toBe(100);
  expect(tendencyPercent((100 * 902) / 1216)).toBe(74.1);
});
