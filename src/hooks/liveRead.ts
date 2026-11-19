/**
 * An async read kept current as an external store for `useSyncExternalStore`: it reads when the first component
 * subscribes, reads again whenever `listen`'s source announces a change, and drops the state when the last one
 * leaves. Only the newest read counts, so an older reply never overwrites a newer one and nothing lands after
 * unmount. `read` turns its own failure into a state: it must not reject.
 */
export function liveRead<S>(initial: S, read: () => Promise<S>, listen: (changed: () => void) => () => void) {
  let state = initial;
  let token = 0;
  let stop = () => {};
  const listeners = new Set<() => void>();
  const load = () => {
    const request = ++token;
    void read().then((next) => {
      if (request !== token) return;
      state = next;
      for (const listener of listeners) listener();
    });
  };
  return {
    getSnapshot: () => state,
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      if (listeners.size === 1) {
        load();
        stop = listen(load);
      }
      return () => {
        listeners.delete(listener);
        if (listeners.size > 0) return;
        stop();
        token++;
        state = initial;
      };
    },
  };
}
