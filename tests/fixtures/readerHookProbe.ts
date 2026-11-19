/**
 * DOM-free hook probe: a real React root (`react-dom/client`) mounts one probe component that runs the test's
 * render function with every real hook (state, effects, `useSyncExternalStore`, memo) and returns null, so no host
 * node is ever created. The container and window are the few members the reconciler touches, not a DOM, so a
 * component whose effects need the browser needs its own stand-ins in the test. The function's return value (a
 * hook result or an element tree to inspect) is handed back to the test.
 */
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';

const globals = globalThis as Record<string, unknown>;
let probes = 0;
let windowStub: PropertyDescriptor | undefined | false = false;

/** React reads `window.event` to pick an update priority; a test's own window is left alone. */
function holdWindow() {
  if (probes++ > 0 || globals.window !== undefined) return;
  windowStub = Object.getOwnPropertyDescriptor(globalThis, 'window');
  Object.defineProperty(globalThis, 'window', { configurable: true, value: { event: undefined } });
}

/** Removed only once the tasks React already queued have run: they read `window.event` too. */
function releaseWindow() {
  probes--;
  setImmediate(() => {
    if (probes > 0 || windowStub === false) return;
    if (windowStub) Object.defineProperty(globalThis, 'window', windowStub);
    else Reflect.deleteProperty(globals, 'window');
    windowStub = false;
  });
}

export function readerHookProbe() {
  holdWindow();
  const noop = () => {};
  const view = { document: { activeElement: null }, HTMLIFrameElement: class {} };
  const container = {
    nodeType: 1,
    tagName: 'DIV',
    addEventListener: noop,
    removeEventListener: noop,
    ownerDocument: { nodeType: 9, defaultView: view, addEventListener: noop, removeEventListener: noop },
  } as unknown as Element;
  const root = createRoot(container);
  let current: () => unknown = () => null;
  let captured: unknown;
  function Probe() {
    captured = current();
    return null;
  }
  /** Runs the work, then every update and effect it queued, to completion; React's wrapped errors keep their text. */
  const flush = (work: () => void) => {
    globals.IS_REACT_ACT_ENVIRONMENT = true;
    try {
      act(work);
    } catch (error) {
      if (!(error instanceof AggregateError)) throw error;
      throw new Error(error.errors.map((inner: Error) => inner.message).join('; '), { cause: error });
    } finally {
      globals.IS_REACT_ACT_ENVIRONMENT = false;
    }
  };
  let mounted = true;
  return {
    /** Renders `render` in the mounted root: state, refs and effects persist from one call to the next. */
    render: <T>(render: () => T): T => {
      current = render;
      flush(() => root.render(createElement(Probe)));
      return captured as T;
    },
    /** Lets queued updates and effects finish; they also run on their own after each render. */
    effects: () => flush(() => {}),
    /** Unmounts the root, running every effect cleanup. */
    restore: () => {
      if (!mounted) return;
      mounted = false;
      try {
        flush(() => root.unmount());
      } finally {
        releaseWindow();
      }
    },
  };
}
