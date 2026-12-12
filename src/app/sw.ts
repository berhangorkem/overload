import { registerSW } from 'virtual:pwa-register';

// Service worker registration lives outside React so crash screens can use it too.
let updateSW: ((reload?: boolean) => Promise<void>) | null = null;
let needRefresh = false;
const listeners = new Set<() => void>();

export function initServiceWorker(): void {
  if (updateSW) return;
  updateSW = registerSW({
    onNeedRefresh() {
      needRefresh = true;
      for (const l of listeners) l();
    },
  });
}

export function subscribeNeedRefresh(l: () => void): () => void {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
}

export function getNeedRefresh(): boolean {
  return needRefresh;
}

export function applyUpdate(): void {
  void updateSW?.(true);
}

/** Crash-screen action: activate a waiting update, otherwise go to Today and reload. */
export function recoverApp(): void {
  if (needRefresh && updateSW) {
    void updateSW(true);
    return;
  }
  location.hash = '#/today';
  location.reload();
}
