import { finalizeSession, buildSessionFromDay } from '../domain/sessionOps';
import { todayLocal } from '../domain/dates';
import { newId } from '../domain/ids';
import { migrateBackup } from './backup';
import {
  Emitter, applyExercisePatch, buildNewExercise, clone, mergeSettings, nowIso, prepareForSave, sortExercises,
  sortProgram, uniqueExerciseIds, validateProgramDay, validateSettingsPatch,
} from './repoShared';
import {
  compareSessionsDesc, historyFrom, isCompletedLive, lastPerformanceFrom, summariesFrom,
} from './queries';
import { RepoError, type ExerciseInput, type ExercisePatch, type Repository } from './repository';
import { SEED_VERSION, fillSeedVariantFields, seedExercises, seedProgram, upgradeSeedExercises } from './seed';
import {
  BACKUP_APP_ID, BACKUP_FORMAT_VERSION, DEFAULT_SETTINGS,
  type BackupFile, type DayKey, type Exercise, type ExerciseHistoryPoint, type ExerciseSummary,
  type ImportResult, type LastPerformance, type ProgramDay, type Settings,
  type WorkoutSession,
} from './types';
import { DB_SCHEMA_VERSION } from './dbVersion';

export class MemoryRepository implements Repository {
  private exercises = new Map<string, Exercise>();
  private programDays = new Map<DayKey, ProgramDay>();
  private sessions = new Map<string, WorkoutSession>();
  private settings: Settings = { ...DEFAULT_SETTINGS };
  private emitter = new Emitter();
  private initialized = false;

  /** `initial` (tests/dev only): start from existing stored data, as if reopening a populated database. */
  constructor(initial?: {
    exercises?: Exercise[]; programDays?: ProgramDay[]; sessions?: WorkoutSession[]; settings?: Partial<Settings>;
  }) {
    if (!initial) return;
    const d = clone(initial);
    for (const e of d.exercises ?? []) this.exercises.set(e.id, e);
    for (const p of d.programDays ?? []) this.programDays.set(p.id, p);
    for (const x of d.sessions ?? []) this.sessions.set(x.id, x);
    this.settings = mergeSettings(d.settings ?? {});
  }

  async init(): Promise<void> {
    if (this.initialized) return;
    this.initialized = true;
    if (this.settings.seedVersion === 0 && this.exercises.size === 0) {
      this.seed();
      this.emitter.emit({ table: 'all' });
      return;
    }
    try {
      if (this.upgradeSeed()) this.emitter.emit({ table: 'all' });
    } catch (err) {
      // Never block app start; seedVersion is left unchanged so the upgrade is retried on the next open.
      console.error('[repository] seed upgrade failed', err);
    }
  }

  /** Seed upgrade to SEED_VERSION (§12.2, §13.3). All-or-nothing: state is only replaced once everything is computed. */
  private upgradeSeed(): boolean {
    const up = upgradeSeedExercises([...this.exercises.values()], this.settings.seedVersion, nowIso());
    if (!up) return false;
    const next = new Map(this.exercises);
    for (const r of up.rows) next.set(r.id, clone(r));
    this.exercises = next;
    this.settings = { ...this.settings, seedVersion: up.seedVersion };
    return true;
  }

  private seed(): void {
    const now = nowIso();
    for (const e of seedExercises(now)) this.exercises.set(e.id, e);
    for (const d of seedProgram(now)) this.programDays.set(d.id, d);
    this.settings = { ...this.settings, seedVersion: SEED_VERSION };
  }

  subscribe(listener: Parameters<Repository['subscribe']>[0]): () => void {
    return this.emitter.subscribe(listener);
  }

  // ---- exercises ----
  private liveExercises(): Exercise[] {
    return [...this.exercises.values()].filter((e) => e.deletedAt === null);
  }

  async listExercises(): Promise<Exercise[]> {
    return clone(sortExercises(this.liveExercises()));
  }

  async getExercise(id: string): Promise<Exercise | undefined> {
    const e = this.exercises.get(id);
    return e && e.deletedAt === null ? clone(e) : undefined;
  }

  async createExercise(input: ExerciseInput): Promise<Exercise> {
    const now = nowIso();
    const ex = buildNewExercise(input, this.liveExercises(), newId(), now);
    this.exercises.set(ex.id, ex);
    this.emitter.emit({ table: 'exercises' });
    return clone(ex);
  }

  async updateExercise(id: string, patch: ExercisePatch): Promise<Exercise> {
    const cur = this.exercises.get(id);
    if (!cur || cur.deletedAt !== null) throw new RepoError('NOT_FOUND', 'EXERCISE_NOT_FOUND');
    const next = applyExercisePatch(cur, patch, this.liveExercises(), nowIso());
    this.exercises.set(id, next);
    this.emitter.emit({ table: 'exercises' });
    return clone(next);
  }

  // ---- program ----
  async getProgram(): Promise<ProgramDay[]> {
    return clone(sortProgram([...this.programDays.values()]));
  }

  async getProgramDay(id: DayKey): Promise<ProgramDay> {
    const d = this.programDays.get(id);
    if (!d) throw new RepoError('NOT_FOUND', 'PROGRAM_DAY_NOT_FOUND');
    return clone(d);
  }

  async saveProgramDay(day: ProgramDay): Promise<ProgramDay> {
    if (!this.programDays.has(day.id)) throw new RepoError('NOT_FOUND', 'PROGRAM_DAY_NOT_FOUND');
    validateProgramDay(day);
    const saved: ProgramDay = { ...clone(day), updatedAt: nowIso(), deletedAt: null };
    this.programDays.set(saved.id, saved);
    this.emitter.emit({ table: 'programDays' });
    return clone(saved);
  }

  async resetProgramToSeed(): Promise<void> {
    const now = nowIso();
    for (const d of seedProgram(now)) this.programDays.set(d.id, d);
    for (const s of seedExercises(now)) {
      const cur = this.exercises.get(s.id);
      if (!cur) {
        this.exercises.set(s.id, s);
        continue;
      }
      // Field fill keeps updatedAt (no sync yet); revisit for last-write-wins sync (see seedUpgradeRows).
      const filled = fillSeedVariantFields(cur) ?? cur;
      if (cur.deletedAt !== null) this.exercises.set(s.id, { ...filled, deletedAt: null, updatedAt: now });
      else if (filled !== cur) this.exercises.set(s.id, filled);
    }
    this.emitter.emit({ table: 'all' });
  }

  // ---- sessions ----
  private liveSessions(): WorkoutSession[] {
    return [...this.sessions.values()].filter((s) => s.deletedAt === null);
  }

  async getActiveSession(): Promise<WorkoutSession | undefined> {
    const s = this.liveSessions().find((x) => x.status === 'in_progress');
    return s ? clone(s) : undefined;
  }

  async startSession(dayKey: DayKey | null, date?: string): Promise<WorkoutSession> {
    if (this.liveSessions().some((s) => s.status === 'in_progress')) {
      throw new RepoError('ACTIVE_SESSION_EXISTS', 'ACTIVE_SESSION_EXISTS');
    }
    const day = dayKey ? this.programDays.get(dayKey) ?? null : null;
    if (dayKey && !day) throw new RepoError('NOT_FOUND', 'PROGRAM_DAY_NOT_FOUND');
    const s = buildSessionFromDay(day ? clone(day) : null, date ?? todayLocal(), nowIso());
    this.sessions.set(s.id, s);
    this.emitter.emit({ table: 'sessions' });
    return clone(s);
  }

  async getSession(id: string): Promise<WorkoutSession | undefined> {
    const s = this.sessions.get(id);
    return s && s.deletedAt === null ? clone(s) : undefined;
  }

  async saveSession(session: WorkoutSession): Promise<WorkoutSession> {
    const saved = prepareForSave(session, nowIso());
    this.sessions.set(saved.id, saved);
    this.emitter.emit({ table: 'sessions' });
    return clone(saved);
  }

  async finishSession(id: string): Promise<WorkoutSession> {
    const cur = this.sessions.get(id);
    if (!cur || cur.deletedAt !== null) throw new RepoError('NOT_FOUND', 'SESSION_NOT_FOUND');
    const now = nowIso();
    const saved = prepareForSave(finalizeSession(cur, now), now);
    this.sessions.set(id, saved);
    this.emitter.emit({ table: 'sessions' });
    return clone(saved);
  }

  async deleteSession(id: string): Promise<void> {
    const cur = this.sessions.get(id);
    if (!cur || cur.deletedAt !== null) return;
    const now = nowIso();
    this.sessions.set(id, { ...cur, deletedAt: now, updatedAt: now });
    this.emitter.emit({ table: 'sessions' });
  }

  async listSessions(opts?: { limit?: number; offset?: number }): Promise<WorkoutSession[]> {
    const all = this.liveSessions().filter(isCompletedLive).sort(compareSessionsDesc);
    const offset = opts?.offset ?? 0;
    const end = opts?.limit !== undefined ? offset + opts.limit : undefined;
    return clone(all.slice(offset, end));
  }

  // ---- derived ----
  private forExercise(exerciseId: string): WorkoutSession[] {
    return this.liveSessions().filter((s) => s.exerciseIds.includes(exerciseId));
  }

  async getLastPerformance(
    exerciseId: string,
    opts?: { excludeSessionId?: string },
  ): Promise<LastPerformance | undefined> {
    return clone(lastPerformanceFrom(this.forExercise(exerciseId), exerciseId, opts));
  }

  async getLastPerformances(
    exerciseIds: string[],
    opts?: { excludeSessionId?: string },
  ): Promise<Record<string, LastPerformance | undefined>> {
    const out: Record<string, LastPerformance | undefined> = {};
    for (const id of exerciseIds) out[id] = await this.getLastPerformance(id, opts);
    return out;
  }

  async getExerciseHistory(exerciseId: string): Promise<ExerciseHistoryPoint[]> {
    return clone(historyFrom(this.forExercise(exerciseId), exerciseId));
  }

  async getExerciseSummaries(): Promise<ExerciseSummary[]> {
    return clone(summariesFrom(this.liveExercises(), this.liveSessions()));
  }

  // ---- settings ----
  async getSettings(): Promise<Settings> {
    return mergeSettings(this.settings);
  }

  async updateSettings(patch: Partial<Settings>): Promise<Settings> {
    validateSettingsPatch(patch);
    this.settings = mergeSettings({ ...this.settings, ...patch });
    this.emitter.emit({ table: 'settings' });
    return mergeSettings(this.settings);
  }

  // ---- backup ----
  async exportAll(): Promise<BackupFile> {
    return clone({
      app: BACKUP_APP_ID,
      formatVersion: BACKUP_FORMAT_VERSION,
      exportedAt: nowIso(),
      dbSchemaVersion: DB_SCHEMA_VERSION,
      data: {
        exercises: [...this.exercises.values()],
        programDays: sortProgram([...this.programDays.values()]),
        sessions: [...this.sessions.values()],
        settings: mergeSettings(this.settings),
      },
    });
  }

  async importAll(raw: unknown): Promise<ImportResult> {
    const file = migrateBackup(raw); // throws INVALID_BACKUP before touching data
    const d = clone(file.data);
    this.exercises = new Map(d.exercises.map((e) => [e.id, e]));
    this.programDays = new Map(d.programDays.map((p) => [p.id, p]));
    this.sessions = new Map(
      d.sessions.map((s) => [s.id, { ...s, exerciseIds: uniqueExerciseIds(s) }]),
    );
    this.settings = mergeSettings(d.settings);
    this.upgradeSeed(); // an older backup is brought to the current seed, like on open (§13 review)
    this.emitter.emit({ table: 'all' });
    return {
      exercises: d.exercises.length,
      programDays: d.programDays.length,
      sessions: d.sessions.length,
    };
  }

  async wipeAll(): Promise<void> {
    const language = this.settings.language;
    this.exercises.clear();
    this.programDays.clear();
    this.sessions.clear();
    this.settings = { ...DEFAULT_SETTINGS, language };
    this.seed();
    this.emitter.emit({ table: 'all' });
  }
}
