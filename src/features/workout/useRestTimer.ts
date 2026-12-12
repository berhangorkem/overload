import { useCallback, useEffect, useState } from 'react';
import {
  REST_STORAGE_PREFIX,
  elapsedSeconds,
  isStopwatchRestorable,
} from './workoutHelpers';

function readStart(sessionId: string): number | null {
  try {
    const raw = localStorage.getItem(REST_STORAGE_PREFIX + sessionId);
    if (!raw) return null;
    const n = Number(raw);
    return isStopwatchRestorable(n, Date.now()) ? n : null;
  } catch {
    return null;
  }
}
function writeStart(sessionId: string, start: number | null): void {
  try {
    if (start === null) localStorage.removeItem(REST_STORAGE_PREFIX + sessionId);
    else localStorage.setItem(REST_STORAGE_PREFIX + sessionId, String(start));
  } catch {
    /* ignore */
  }
}

export interface RestTimer {
  active: boolean;
  seconds: number;
  /** Start (or restart from 0) counting since now. */
  start: () => void;
  /** Hide the stopwatch. */
  stop: () => void;
}

/** Count-up stopwatch since the last completed set; absolute start persisted per session. */
export function useRestTimer(sessionId: string): RestTimer {
  const [startAt, setStartAt] = useState<number | null>(() => readStart(sessionId));
  const [now, setNow] = useState(() => Date.now());

  const set = useCallback(
    (v: number | null) => {
      setStartAt(v);
      writeStart(sessionId, v);
      setNow(Date.now());
    },
    [sessionId],
  );

  const start = useCallback(() => set(Date.now()), [set]);
  const stop = useCallback(() => set(null), [set]);

  useEffect(() => {
    if (startAt === null) return;
    const tick = (): void => setNow(Date.now());
    tick();
    const id = setInterval(tick, 500);
    document.addEventListener('visibilitychange', tick);
    return () => {
      clearInterval(id);
      document.removeEventListener('visibilitychange', tick);
    };
  }, [startAt]);

  return {
    active: startAt !== null,
    seconds: startAt === null ? 0 : elapsedSeconds(startAt, now),
    start,
    stop,
  };
}
