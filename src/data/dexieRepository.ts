import { finalizeSession, buildSessionFromDay } from '../domain/sessionOps';
import { todayLocal } from '../domain/dates';
import { newId } from '../domain/ids';
import { AppDB, DB_NAME, DB_SCHEMA_VERSION } from './db';
import { migrateBackup } from './backup';
import {
  compareSessionsDesc, historyFrom, isCompletedLive, lastPerformanceFrom, summariesFrom,
} from './queries';
import {
  Emitter, applyExercisePatch, buildNewExercise, mergeSettings, nowIso, prepareForSave, sortExercises,
  sortProgram, uniqueExerciseIds, validateProgramDay, validateSettingsPatch,
} from './repoShared';
import { RepoError, type ExerciseInput, type ExercisePatch, type Repository } from './repository';
import { SEED_VERSION, fillSeedVariantFields, seedExercises, seedProgram, upgradeSeedExercises } from './seed';
import {
  BACKUP_APP_ID, BACKUP_FORMAT_VERSION, DEFAULT_SETTINGS,
  type BackupFile, type DayKey, type Exercise, type ExerciseHistoryPoint, type ExerciseSummary,
  type ImportResult, type LastPerformance, type ProgramDay, type SettingRow,
  type Settings, type WorkoutSession,
} from './types';

function isQuota(e: unknown): boolean {
  const x = e as { name?: string; inner?: unknown } | null;
  return !!x && (x.name === 'QuotaExceededError' || (x.inner ? isQuota(x.inner) : false));
}

async function wrap<T>(fn: () => Promise<T>): Promise<T> {
  try {
    return await fn();
  } catch (e) {
    if (e instanceof RepoError) throw e;
    const err = new RepoError('STORAGE', isQuota(e) ? 'QUOTA_EXCEEDED' : 'DB_ERROR');
    (err as Error & { cause?: unknown }).cause = e;
    throw err;
  }
}

function settingRows(s: Settings, now: string): SettingRow[] {
  return (Object.keys(s) as (keyof Settings)[]).map((key) => ({ key, value: s[key], updatedAt: now }));
}

export class DexieRepository implements Repository {
  private db: AppDB;
  private emitter = new Emitter();
  private initPromise: Promise<void> | null = null;

  constructor(name = DB_NAME) {
    this.db = new AppDB(name);
  }

  /** For tests. */
  get database(): AppDB {
    return this.db;
  }

  init(): Promise<void> {
    this.initPromise ??= wrap(async () => {
      await this.db.open();
      const seeded = await this.db.transaction(
        'rw', [this.db.exercises, this.db.programDays, this.db.settings], async () => {
          const settings = await this.readSettings();
          if (settings.seedVersion !== 0 || (await this.db.exercises.count()) > 0) return false;
          await this.writeSeed(settings.language);
          return true;
        },
      );
      if (seeded) {
        this.emitter.emit({ table: 'all' });
        return;
      }
      try {
        if (await this.upgradeSeed()) this.emitter.emit({ table: 'all' });
      } catch (err) {
        // Never block app start: the transaction rolled back, seedVersion unchanged, retried on next open.
        console.error('[repository] seed upgrade failed', err);
      }
    }).catch((e) => {
      this.initPromise = null;
      throw e;
    });
    return this.initPromise;
  }

  /** Seed upgrade to SEED_VERSION (§12.2, §13.3) in a single rw transaction. Only exercises + seedVersion are written. */
  private upgradeSeed(): Promise<boolean> {
    return this.db.transaction('rw', [this.db.exercises, this.db.settings], () => this.upgradeSeedInTx());
  }

  /** Must run inside a rw transaction over exercises + settings. */
  private async upgradeSeedInTx(): Promise<boolean> {
    const settings = await this.readSettings();
    const now = nowIso();
    const up = upgradeSeedExercises(await this.db.exercises.toArray(), settings.seedVersion, now);
    if (!up) return false;
    if (up.rows.length) await this.db.exercises.bulkPut(up.rows);
    await this.db.settings.put({ key: 'seedVersion', value: up.seedVersion, updatedAt: now });
    return true;
  }

  private async writeSeed(language?: Settings['language']): Promise<void> {
    const now = nowIso();
    await this.db.exercises.bulkPut(seedExercises(now));
    await this.db.programDays.bulkPut(seedProgram(now));
    const patch: Partial<Settings> = { seedVersion: SEED_VERSION };
    if (language) patch.language = language;
    await this.db.settings.bulkPut(settingRows(mergeSettings(patch), now));
  }

  private async readSettings(): Promise<Settings> {
    const rows = await this.db.settings.toArray();
    const stored: Record<string, unknown> = {};
    for (const r of rows) stored[r.key] = r.value;
    return mergeSettings(stored as Partial<Settings>);
  }

  subscribe(listener: Parameters<Repository['subscribe']>[0]): () => void {
    return this.emitter.subscribe(listener);
  }

  // ---- exercises ----
  private async liveExercises(): Promise<Exercise[]> {
    return (await this.db.exercises.toArray()).filter((e) => e.deletedAt === null);
  }

  listExercises(): Promise<Exercise[]> {
    return wrap(async () => sortExercises(await this.liveExercises()));
  }

  getExercise(id: string): Promise<Exercise | undefined> {
    return wrap(async () => {
      const e = await this.db.exercises.get(id);
      return e && e.deletedAt === null ? e : undefined;
    });
  }

  createExercise(input: ExerciseInput): Promise<Exercise> {
    return wrap(async () => {
      const ex = await this.db.transaction('rw', this.db.exercises, async () => {
        const created = buildNewExercise(input, await this.liveExercises(), newId(), nowIso());
        await this.db.exercises.add(created);
        return created;
      });
      this.emitter.emit({ table: 'exercises' });
      return ex;
    });
  }

  updateExercise(id: string, patch: ExercisePatch): Promise<Exercise> {
    return wrap(async () => {
      const next = await this.db.transaction('rw', this.db.exercises, async () => {
        const cur = await this.db.exercises.get(id);
        if (!cur || cur.deletedAt !== null) throw new RepoError('NOT_FOUND', 'EXERCISE_NOT_FOUND');
        const n = applyExercisePatch(cur, patch, await this.liveExercises(), nowIso());
        await this.db.exercises.put(n);
        return n;
      });
      this.emitter.emit({ table: 'exercises' });
      return next;
    });
  }

  // ---- program ----
  getProgram(): Promise<ProgramDay[]> {
    return wrap(async () => sortProgram(await this.db.programDays.toArray()));
  }

  getProgramDay(id: DayKey): Promise<ProgramDay> {
    return wrap(async () => {
      const d = await this.db.programDays.get(id);
      if (!d) throw new RepoError('NOT_FOUND', 'PROGRAM_DAY_NOT_FOUND');
      return d;
    });
  }

  saveProgramDay(day: ProgramDay): Promise<ProgramDay> {
    return wrap(async () => {
      validateProgramDay(day);
      const saved = await this.db.transaction('rw', this.db.programDays, async () => {
        if (!(await this.db.programDays.get(day.id))) throw new RepoError('NOT_FOUND', 'PROGRAM_DAY_NOT_FOUND');
        const s: ProgramDay = { ...structuredClone(day), updatedAt: nowIso(), deletedAt: null };
        await this.db.programDays.put(s);
        return s;
      });
      this.emitter.emit({ table: 'programDays' });
      return saved;
    });
  }

  resetProgramToSeed(): Promise<void> {
    return wrap(async () => {
      await this.db.transaction('rw', [this.db.exercises, this.db.programDays], async () => {
        const now = nowIso();
        await this.db.programDays.bulkPut(seedProgram(now));
        for (const s of seedExercises(now)) {
          const cur = await this.db.exercises.get(s.id);
          if (!cur) {
            await this.db.exercises.put(s);
            continue;
          }
          // Field fill keeps updatedAt (no sync yet); revisit for last-write-wins sync (see seedUpgradeRows).
          const filled = fillSeedVariantFields(cur) ?? cur;
          if (cur.deletedAt !== null) await this.db.exercises.put({ ...filled, deletedAt: null, updatedAt: now });
          else if (filled !== cur) await this.db.exercises.put(filled);
        }
      });
      this.emitter.emit({ table: 'all' });
    });
  }

  // ---- sessions ----
  private async activeSession(): Promise<WorkoutSession | undefined> {
    return (await this.db.sessions.where('status').equals('in_progress').toArray()).find(
      (s) => s.deletedAt === null,
    );
  }

  getActiveSession(): Promise<WorkoutSession | undefined> {
    return wrap(() => this.activeSession());
  }

  startSession(dayKey: DayKey | null, date?: string): Promise<WorkoutSession> {
    return wrap(async () => {
      const s = await this.db.transaction('rw', [this.db.sessions, this.db.programDays], async () => {
        if (await this.activeSession()) throw new RepoError('ACTIVE_SESSION_EXISTS', 'ACTIVE_SESSION_EXISTS');
        let day: ProgramDay | null = null;
        if (dayKey) {
          day = (await this.db.programDays.get(dayKey)) ?? null;
          if (!day) throw new RepoError('NOT_FOUND', 'PROGRAM_DAY_NOT_FOUND');
        }
        const created = buildSessionFromDay(day, date ?? todayLocal(), nowIso());
        await this.db.sessions.add(created);
        return created;
      });
      this.emitter.emit({ table: 'sessions' });
      return s;
    });
  }

  getSession(id: string): Promise<WorkoutSession | undefined> {
    return wrap(async () => {
      const s = await this.db.sessions.get(id);
      return s && s.deletedAt === null ? s : undefined;
    });
  }

  saveSession(session: WorkoutSession): Promise<WorkoutSession> {
    return wrap(async () => {
      const saved = prepareForSave(session, nowIso());
      await this.db.sessions.put(saved);
      this.emitter.emit({ table: 'sessions' });
      return saved;
    });
  }

  finishSession(id: string): Promise<WorkoutSession> {
    return wrap(async () => {
      const saved = await this.db.transaction('rw', this.db.sessions, async () => {
        const cur = await this.db.sessions.get(id);
        if (!cur || cur.deletedAt !== null) throw new RepoError('NOT_FOUND', 'SESSION_NOT_FOUND');
        const now = nowIso();
        const next = prepareForSave(finalizeSession(cur, now), now);
        await this.db.sessions.put(next);
        return next;
      });
      this.emitter.emit({ table: 'sessions' });
      return saved;
    });
  }

  deleteSession(id: string): Promise<void> {
    return wrap(async () => {
      const changed = await this.db.transaction('rw', this.db.sessions, async () => {
        const cur = await this.db.sessions.get(id);
        if (!cur || cur.deletedAt !== null) return false;
        const now = nowIso();
        await this.db.sessions.put({ ...cur, deletedAt: now, updatedAt: now });
        return true;
      });
      if (changed) this.emitter.emit({ table: 'sessions' });
    });
  }

  listSessions(opts?: { limit?: number; offset?: number }): Promise<WorkoutSession[]> {
    return wrap(async () => {
      const all = (await this.db.sessions.toArray()).filter(isCompletedLive).sort(compareSessionsDesc);
      const offset = opts?.offset ?? 0;
      return all.slice(offset, opts?.limit !== undefined ? offset + opts.limit : undefined);
    });
  }

  // ---- derived ----
  private sessionsWith(exerciseId: string): Promise<WorkoutSession[]> {
    return this.db.sessions.where('exerciseIds').equals(exerciseId).toArray();
  }

  getLastPerformance(
    exerciseId: string,
    opts?: { excludeSessionId?: string },
  ): Promise<LastPerformance | undefined> {
    return wrap(async () => lastPerformanceFrom(await this.sessionsWith(exerciseId), exerciseId, opts));
  }

  getLastPerformances(
    exerciseIds: string[],
    opts?: { excludeSessionId?: string },
  ): Promise<Record<string, LastPerformance | undefined>> {
    return wrap(async () => {
      const out: Record<string, LastPerformance | undefined> = {};
      for (const id of exerciseIds) {
        out[id] = lastPerformanceFrom(await this.sessionsWith(id), id, opts);
      }
      return out;
    });
  }

  getExerciseHistory(exerciseId: string): Promise<ExerciseHistoryPoint[]> {
    return wrap(async () => historyFrom(await this.sessionsWith(exerciseId), exerciseId));
  }

  getExerciseSummaries(): Promise<ExerciseSummary[]> {
    return wrap(async () =>
      summariesFrom(await this.liveExercises(), (await this.db.sessions.toArray()).filter((s) => s.deletedAt === null)),
    );
  }

  // ---- settings ----
  getSettings(): Promise<Settings> {
    return wrap(() => this.readSettings());
  }

  updateSettings(patch: Partial<Settings>): Promise<Settings> {
    return wrap(async () => {
      validateSettingsPatch(patch);
      const now = nowIso();
      const rows: SettingRow[] = (Object.keys(patch) as (keyof Settings)[])
        .filter((k) => k in DEFAULT_SETTINGS && patch[k] !== undefined)
        .map((key) => ({ key, value: patch[key], updatedAt: now }));
      await this.db.settings.bulkPut(rows);
      this.emitter.emit({ table: 'settings' });
      return this.readSettings();
    });
  }

  // ---- backup ----
  exportAll(): Promise<BackupFile> {
    return wrap(() =>
      this.db.transaction('r', [this.db.exercises, this.db.programDays, this.db.sessions, this.db.settings], async () => ({
        app: BACKUP_APP_ID,
        formatVersion: BACKUP_FORMAT_VERSION,
        exportedAt: nowIso(),
        dbSchemaVersion: DB_SCHEMA_VERSION,
        data: {
          exercises: await this.db.exercises.toArray(),
          programDays: sortProgram(await this.db.programDays.toArray()),
          sessions: await this.db.sessions.toArray(),
          settings: await this.readSettings(),
        },
      } satisfies BackupFile)),
    );
  }

  async importAll(raw: unknown): Promise<ImportResult> {
    const file = migrateBackup(raw); // throws INVALID_BACKUP before touching data
    return wrap(async () => {
      const d = file.data;
      await this.db.transaction(
        'rw', [this.db.exercises, this.db.programDays, this.db.sessions, this.db.settings], async () => {
          await Promise.all([
            this.db.exercises.clear(), this.db.programDays.clear(),
            this.db.sessions.clear(), this.db.settings.clear(),
          ]);
          await this.db.exercises.bulkAdd(d.exercises);
          await this.db.programDays.bulkAdd(d.programDays);
          await this.db.sessions.bulkAdd(d.sessions.map((s) => ({ ...s, exerciseIds: uniqueExerciseIds(s) })));
          await this.db.settings.bulkAdd(settingRows(mergeSettings(d.settings), nowIso()));
          await this.upgradeSeedInTx(); // an older backup is brought to the current seed, like on open
        },
      );
      this.emitter.emit({ table: 'all' });
      return { exercises: d.exercises.length, programDays: d.programDays.length, sessions: d.sessions.length };
    });
  }

  wipeAll(): Promise<void> {
    return wrap(async () => {
      await this.db.transaction(
        'rw', [this.db.exercises, this.db.programDays, this.db.sessions, this.db.settings], async () => {
          const { language } = await this.readSettings();
          await Promise.all([
            this.db.exercises.clear(), this.db.programDays.clear(),
            this.db.sessions.clear(), this.db.settings.clear(),
          ]);
          await this.writeSeed(language);
        },
      );
      this.emitter.emit({ table: 'all' });
    });
  }
}
