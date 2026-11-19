/**
 * The reader's one fixed bottom area: practice card above the article player.
 * Publishes its measured height as `--dock-height` so the reader can keep the
 * practised or read sentence clear of it. An overlay: never part of page flow. Centred on the content
 * column, so it starts after the sidebar (`--sidebar-w`, set by the app shell).
 */
import type { ReactNode } from 'react';

/** Ref callback (stable identity, so it runs once per mount): publishes the dock's height while it is attached. */
function publishHeight(el: HTMLDivElement | null) {
  if (!el) return;
  const root = document.documentElement;
  const publish = () => root.style.setProperty('--dock-height', `${Math.ceil(el.getBoundingClientRect().height)}px`);
  publish();
  const observer = new ResizeObserver(publish);
  observer.observe(el);
  return () => {
    observer.disconnect();
    root.style.removeProperty('--dock-height');
  };
}

export function BottomDock({ children }: { children: ReactNode }) {
  return (
    <div
      ref={publishHeight}
      className="fixed inset-x-0 bottom-0 z-30 pr-4 pl-[calc(var(--sidebar-w,0px)+1rem)] pb-[max(1rem,env(safe-area-inset-bottom))] pointer-events-none flex flex-col items-center gap-2 [&>*]:w-full [&>*]:max-w-md"
    >
      {children}
    </div>
  );
}

/** Current dock height in px (0 when nothing is docked). */
export const dockHeight = () =>
  parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--dock-height')) || 0;
