/**
 * An async read kept current as an external store for `useSyncExternalStore`: it reads when the first component
 * subscribes, reads again whenever `listen`'s source announces a change, and drops the state when the last one
 * leaves. Only the newest read counts, so an older reply never overwrites a newer one and nothing lands after
 * unmount. `read` gets the state it will replace (a failure can keep what was shown) and turns its own failure
 * into a state: it must not reject. A change announcement and `reload` return the read's promise, which settles
 * once its reply is applied or dropped, so a writer that awaits its announcement resolves after the new state.
 */
export function liveRead<S>(
  initial: S,
  read: (current: S) => Promise<S>,
  listen: (changed: () => Promise<void>) => () => void,
) {
  let state = initial;
  let token = 0;
  let stop = () => {};
  const listeners = new Set<() => void>();
  const load = () => {
    const request = ++token;
    return read(state).then((next) => {
      if (request !== token) return;
      state = next;
      for (const listener of listeners) listener();
    });
  };
  return {
    getSnapshot: () => state,
    reload: load,
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      if (listeners.size === 1) {
        void load();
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
