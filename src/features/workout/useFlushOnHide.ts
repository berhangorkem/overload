import { useEffect, useRef } from 'react';

/** Calls `fn` when the page is hidden or being unloaded (visibilitychange→hidden, pagehide). */
export function useFlushOnHide(fn: () => void): void {
  const ref = useRef(fn);
  ref.current = fn;
  useEffect(() => {
    const onVis = (): void => {
      if (document.visibilityState === 'hidden') ref.current();
    };
    const onHide = (): void => ref.current();
    document.addEventListener('visibilitychange', onVis);
    window.addEventListener('pagehide', onHide);
    return () => {
      document.removeEventListener('visibilitychange', onVis);
      window.removeEventListener('pagehide', onHide);
    };
  }, []);
}
