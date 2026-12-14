import type {
  EntryMetrics,
  ExerciseHistoryPoint,
  ExerciseRecords,
  PerformedSet,
  PersonalRecord,
  ProgressionHint,
  SessionEntry,
  SessionStats,
  SetLog,
  WorkoutSession,
} from '../data/types';

export function epley1RM(weightKg: number, reps: number): number {
  if (reps <= 0 || weightKg <= 0) return 0;
  if (reps === 1) return weightKg;
  return weightKg * (1 + reps / 30);
}

export function doneSets(sets: SetLog[]): PerformedSet[] {
  const out: PerformedSet[] = [];
  for (const s of sets) {
    if (s.warmup !== true && s.done && s.weightKg !== null && s.reps !== null && s.reps >= 1) {
      out.push({ weightKg: s.weightKg, reps: s.reps });
    }
  }
  return out;
}

export function metricsForSets(sets: PerformedSet[]): EntryMetrics {
  let totalReps = 0;
  let topWeightKg = 0;
  let topWeightReps = 0;
  let bestE1RM = 0;
  let volumeKg = 0;
  for (const s of sets) {
    totalReps += s.reps;
    volumeKg += s.weightKg * s.reps;
    bestE1RM = Math.max(bestE1RM, epley1RM(s.weightKg, s.reps));
    if (s.weightKg > topWeightKg) {
      topWeightKg = s.weightKg;
      topWeightReps = s.reps;
    } else if (s.weightKg === topWeightKg) {
      topWeightReps = Math.max(topWeightReps, s.reps);
    }
  }
  return { setCount: sets.length, totalReps, topWeightKg, topWeightReps, bestE1RM, volumeKg };
}

export function entryMetrics(entry: SessionEntry): EntryMetrics {
  return metricsForSets(doneSets(entry.sets));
}

export function sessionStats(session: WorkoutSession): SessionStats {
  let exerciseCount = 0;
  let setCount = 0;
  let volumeKg = 0;
  for (const e of session.entries) {
    const m = entryMetrics(e);
    if (m.setCount > 0) exerciseCount++;
    setCount += m.setCount;
    volumeKg += m.volumeKg;
  }
  let durationMin: number | null = null;
  if (session.finishedAt) {
    const ms = new Date(session.finishedAt).getTime() - new Date(session.startedAt).getTime();
    durationMin = Number.isFinite(ms) ? Math.max(0, Math.round(ms / 60000)) : null;
  }
  return { exerciseCount, setCount, volumeKg, durationMin };
}

export function roundToStep(kg: number, step: number): number {
  if (!(step > 0)) return Math.round(kg * 100) / 100;
  return Math.round((Math.round(kg / step) * step) * 100) / 100;
}

export function progressionHint(
  last: PerformedSet[],
  targetSets: number,
  repMax: number,
  incrementKg: number,
): ProgressionHint | null {
  if (last.length === 0 || last.length < targetSets) return null;
  if (!last.every((s) => s.reps >= repMax)) return null;
  const currentKg = Math.max(...last.map((s) => s.weightKg));
  return {
    kind: 'increase',
    currentKg,
    suggestedKg: Math.round((currentKg + incrementKg) * 1000) / 1000,
  };
}

export function computeRecords(
  exerciseId: string,
  history: ExerciseHistoryPoint[],
): ExerciseRecords {
  const records: ExerciseRecords = {};
  // earliest first so ties keep the earliest
  const points = [...history].sort(
    (a, b) => a.date.localeCompare(b.date) || a.startedAt.localeCompare(b.startedAt),
  );
  for (const p of points) {
    if (p.sets.length === 0) continue;
    for (const s of p.sets) {
      const w = records.maxWeight;
      if (!w || s.weightKg > w.value || (s.weightKg === w.value && s.reps > w.reps)) {
        records.maxWeight = {
          exerciseId, kind: 'maxWeight', value: s.weightKg, weightKg: s.weightKg, reps: s.reps,
          date: p.date, sessionId: p.sessionId,
        };
      }
      const e = epley1RM(s.weightKg, s.reps);
      const r = records.maxE1RM;
      if (e > 0 && (!r || e > r.value)) {
        records.maxE1RM = {
          exerciseId, kind: 'maxE1RM', value: e, weightKg: s.weightKg, reps: s.reps,
          date: p.date, sessionId: p.sessionId,
        };
      }
    }
    const v = records.maxVolume;
    if (p.volumeKg > 0 && (!v || p.volumeKg > v.value)) {
      records.maxVolume = {
        exerciseId, kind: 'maxVolume', value: p.volumeKg, weightKg: p.topWeightKg,
        reps: p.totalReps, date: p.date, sessionId: p.sessionId,
      };
    }
  }
  return records;
}

export function findNewRecords(
  previous: ExerciseRecords,
  point: ExerciseHistoryPoint,
): PersonalRecord[] {
  const current = computeRecords('', [point]);
  const out: PersonalRecord[] = [];
  for (const kind of ['maxWeight', 'maxE1RM', 'maxVolume'] as const) {
    const prev = previous[kind];
    const cur = current[kind];
    if (prev && cur && cur.value > prev.value) {
      out.push({ ...cur, exerciseId: prev.exerciseId });
    }
  }
  return out;
}
