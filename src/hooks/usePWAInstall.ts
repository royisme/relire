import { useState, useSyncExternalStore } from 'react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

interface InstallState {
  deferredPrompt: BeforeInstallPromptEvent | null;
  isInstalled: boolean;
}

/** One store per mounted hook: the browser events are heard from mount on, as before. */
function createInstallStore() {
  let state: InstallState = {
    deferredPrompt: null,
    // Standalone mode: already installed as a PWA, or launched from the Mac Dock.
    isInstalled:
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true,
  };
  const listeners = new Set<() => void>();
  const set = (next: InstallState) => {
    state = next;
    listeners.forEach((listener) => listener());
  };
  return {
    get: () => state,
    set,
    subscribe: (listener: () => void) => {
      const handleBeforeInstallPrompt = (e: Event) => {
        e.preventDefault();
        set({ ...state, deferredPrompt: e as BeforeInstallPromptEvent });
      };
      const handleAppInstalled = () => set({ deferredPrompt: null, isInstalled: true });
      listeners.add(listener);
      window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.addEventListener('appinstalled', handleAppInstalled);
      return () => {
        listeners.delete(listener);
        window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
        window.removeEventListener('appinstalled', handleAppInstalled);
      };
    },
  };
}

export function usePWAInstall() {
  const [store] = useState(createInstallStore);
  const { deferredPrompt, isInstalled } = useSyncExternalStore(store.subscribe, store.get);
  const [userAgent] = useState(() => window.navigator.userAgent.toLowerCase());
  const isMac = /macintosh|mac os x/.test(userAgent);
  const isIOS = /iphone|ipad|ipod/.test(userAgent);

  const install = async () => {
    if (!deferredPrompt) return false;
    await deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') {
      store.set({ deferredPrompt: null, isInstalled: true });
      return true;
    }
    return false;
  };

  return {
    isInstallable: !!deferredPrompt,
    isInstalled,
    isMac,
    isIOS,
    install,
  };
}
