import { useCallback, useEffect, useRef, useState } from 'react';
import {
  REST_HIDE_AFTER_MS,
  REST_STORAGE_PREFIX,
  adjustRestEnd,
  isRestRestorable,
  restSecondsLeft,
} from './workoutHelpers';

function readEnd(sessionId: string): number | null {
  try {
    const raw = localStorage.getItem(REST_STORAGE_PREFIX + sessionId);
    if (!raw) return null;
    const n = Number(raw);
    return isRestRestorable(n, Date.now()) ? n : null;
  } catch {
    return null;
  }
}
function writeEnd(sessionId: string, end: number | null): void {
  try {
    if (end === null) localStorage.removeItem(REST_STORAGE_PREFIX + sessionId);
    else localStorage.setItem(REST_STORAGE_PREFIX + sessionId, String(end));
  } catch {
    /* ignore */
  }
}

function beep(ctx: AudioContext | null): void {
  if (!ctx) return;
  try {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.frequency.value = 880;
    gain.gain.value = 0.15;
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.25);
  } catch {
    /* ignore */
  }
}

export interface RestTimer {
  active: boolean;
  secondsLeft: number;
  expired: boolean;
  start: () => void;
  add: (deltaSec: number) => void;
  skip: () => void;
}

/** Rest countdown driven by an absolute end timestamp persisted per session. */
export function useRestTimer(sessionId: string, defaultSeconds: number): RestTimer {
  const [endAt, setEndAt] = useState<number | null>(() => readEnd(sessionId));
  const [now, setNow] = useState(() => Date.now());
  const firedFor = useRef<number | null>(null);
  const audio = useRef<AudioContext | null>(null);

  const set = useCallback(
    (end: number | null) => {
      setEndAt(end);
      writeEnd(sessionId, end);
      setNow(Date.now());
    },
    [sessionId],
  );

  const start = useCallback(() => {
    try {
      const Ctor =
        window.AudioContext ??
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (Ctor && !audio.current) audio.current = new Ctor();
      void audio.current?.resume();
    } catch {
      /* ignore */
    }
    firedFor.current = null;
    set(Date.now() + defaultSeconds * 1000);
  }, [defaultSeconds, set]);

  const add = useCallback(
    (deltaSec: number) => {
      if (endAt === null) return;
      firedFor.current = null;
      set(adjustRestEnd(endAt, deltaSec, Date.now()));
    },
    [endAt, set],
  );

  const skip = useCallback(() => set(null), [set]);

  useEffect(() => {
    if (endAt === null) return;
    const tick = (): void => {
      const n = Date.now();
      setNow(n);
      if (n >= endAt && firedFor.current !== endAt) {
        firedFor.current = endAt;
        try {
          navigator.vibrate?.([200, 100, 200]);
        } catch {
          /* ignore */
        }
        beep(audio.current);
      }
      if (n >= endAt + REST_HIDE_AFTER_MS) set(null);
    };
    tick();
    const id = setInterval(tick, 250);
    document.addEventListener('visibilitychange', tick);
    return () => {
      clearInterval(id);
      document.removeEventListener('visibilitychange', tick);
    };
  }, [endAt, set]);

  const secondsLeft = endAt === null ? 0 : restSecondsLeft(endAt, now);
  return {
    active: endAt !== null,
    secondsLeft,
    expired: endAt !== null && now >= endAt,
    start,
    add,
    skip,
  };
}
