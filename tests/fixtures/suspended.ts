/**
 * Static markup of a probe component under a `<Suspense>` whose fallback is the text "loading": a hook that reads with
 * `use()` shows it while its promise is pending. Render again after the promise settled (a tick later) to read the
 * settled output; the probe returns the text to inspect.
 */
import { createElement, Suspense } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

export const suspended = (probe: () => string) =>
  renderToStaticMarkup(createElement(Suspense, { fallback: 'loading' }, createElement(probe)));

/** Re-renders until the probe is no longer in its fallback (the settled read takes a few ticks). */
export async function settled(probe: () => string) {
  for (let i = 0; i < 100 && suspended(probe) === 'loading'; i++) await Bun.sleep(5);
  return suspended(probe);
}
