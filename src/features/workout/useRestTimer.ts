import { useCallback, useEffect, useRef, useState } from 'react';
import {
  REST_STORAGE_PREFIX,
  elapsedSeconds,
  isRestAlert,
  isStopwatchRestorable,
  shouldBeepAlert,
} from './workoutHelpers';
import { playRestAlert } from './restAlert';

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
  /** True once the stopwatch has reached REST_ALERT_SECONDS. */
  alert: boolean;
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

  // a rest already past 3:00 at mount never beeps
  const handledFor = useRef<number | null>(
    startAt !== null && isRestAlert(elapsedSeconds(startAt, Date.now())) ? startAt : null,
  );
  const lastHiddenAt = useRef<number | null>(null);
  const start = useCallback(() => set(Date.now()), [set]);
  const stop = useCallback(() => set(null), [set]);

  useEffect(() => {
    if (startAt === null) return;
    const tick = (): void => setNow(Date.now());
    const onVis = (): void => {
      if (document.visibilityState !== 'visible') lastHiddenAt.current = Date.now();
      tick();
    };
    tick();
    const id = setInterval(tick, 500);
    document.addEventListener('visibilitychange', onVis);
    return () => {
      clearInterval(id);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [startAt]);

  // one-shot alert per rest period (a new start resets it)
  useEffect(() => {
    if (startAt === null) return;
    if (!isRestAlert(elapsedSeconds(startAt, now))) return;
    const handled = handledFor.current === startAt;
    handledFor.current = startAt;
    if (shouldBeepAlert({ startAt, now, hidden: document.visibilityState !== 'visible', hiddenSinceStart: lastHiddenAt.current !== null && lastHiddenAt.current >= startAt, alreadyHandled: handled })) {
      playRestAlert();
    }
  }, [startAt, now]);

  return {
    alert: startAt !== null && isRestAlert(elapsedSeconds(startAt, now)),
    active: startAt !== null,
    seconds: startAt === null ? 0 : elapsedSeconds(startAt, now),
    start,
    stop,
  };
}
