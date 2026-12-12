import { LOCALES } from '../i18n/locale';
import { todayLocal } from '../domain/dates';
import { RepoError } from './repository';
import {
  BACKUP_APP_ID,
  BACKUP_FORMAT_VERSION,
  DAY_KEYS,
  DEFAULT_SETTINGS,
  type BackupFile,
  type Settings,
} from './types';

const LEGACY_FREE_TITLE = 'Serbest antrenman';
const MUSCLES = ['chest', 'shoulders', 'back', 'biceps', 'triceps', 'legs', 'abs', 'other'];

function bad(id: string): never {
  throw new RepoError('INVALID_BACKUP', id);
}

type Obj = Record<string, unknown>;
const isObj = (x: unknown): x is Obj => typeof x === 'object' && x !== null && !Array.isArray(x);
const isStr = (x: unknown): x is string => typeof x === 'string';
const isNum = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x);

/** True when every number anywhere inside `v` is finite. */
function allFinite(v: unknown): boolean {
  if (typeof v === 'number') return Number.isFinite(v);
  if (Array.isArray(v)) return v.every(allFinite);
  if (isObj(v)) return Object.values(v).every(allFinite);
  return true;
}

/** Chain of format migrations: MIGRATIONS[n] upgrades formatVersion n → n+1. Empty while only v1 exists. */
const MIGRATIONS: Record<number, (raw: Obj) => Obj> = {};

function validateV1(raw: Obj): BackupFile {
  const data = raw.data;
  if (!isObj(data)) bad('NO_DATA');
  const { exercises, programDays, sessions, settings } = data;
  if (!Array.isArray(exercises) || !Array.isArray(programDays) || !Array.isArray(sessions)) bad('NO_ARRAYS');
  if (!allFinite(data)) bad('NON_FINITE_NUMBER');

  const exerciseIds = new Set<string>();
  for (const e of exercises) {
    if (!isObj(e) || !isStr(e.id) || !isStr(e.name)) bad('BAD_EXERCISE');
    if (e.muscleGroup !== undefined && !MUSCLES.includes(e.muscleGroup as string)) bad('BAD_EXERCISE');
    exerciseIds.add(e.id);
  }

  if (programDays.length !== 7) bad('PROGRAM_DAYS_COUNT');
  const dayIds = new Set<string>();
  for (const d of programDays) {
    if (!isObj(d) || !isStr(d.id) || !(DAY_KEYS as readonly string[]).includes(d.id)) bad('BAD_PROGRAM_DAY');
    if (!Array.isArray(d.items) || !isStr(d.title)) bad('BAD_PROGRAM_DAY');
    for (const it of d.items) {
      if (!isObj(it) || !isStr(it.id) || !isStr(it.exerciseId)) bad('BAD_PROGRAM_ITEM');
    }
    dayIds.add(d.id);
  }
  if (dayIds.size !== 7) bad('PROGRAM_DAYS_DUPLICATE');

  const sessionIds = new Set<string>();
  for (const s of sessions) {
    if (!isObj(s) || !isStr(s.id)) bad('BAD_SESSION');
    if (sessionIds.has(s.id)) bad('DUPLICATE_SESSION');
    sessionIds.add(s.id);
    if (!isStr(s.date) || !Array.isArray(s.entries)) bad('BAD_SESSION');
    if (s.status !== 'in_progress' && s.status !== 'completed') bad('BAD_SESSION');
    if (s.title !== null && !isStr(s.title)) bad('BAD_SESSION_TITLE');
    for (const en of s.entries) {
      if (!isObj(en) || !isStr(en.exerciseId) || !Array.isArray(en.sets)) bad('BAD_ENTRY');
      if (!exerciseIds.has(en.exerciseId)) bad('DANGLING_EXERCISE');
      for (const set of en.sets) {
        if (!isObj(set) || !isStr(set.id)) bad('BAD_SET');
        if (set.weightKg !== null && !isNum(set.weightKg)) bad('BAD_SET');
        if (set.reps !== null && !isNum(set.reps)) bad('BAD_SET');
      }
    }
  }

  let settingsIn: Obj = {};
  if (settings !== undefined) {
    if (!isObj(settings)) bad('BAD_SETTINGS');
    settingsIn = settings;
  }
  if (settingsIn.language !== undefined && !(LOCALES as readonly unknown[]).includes(settingsIn.language)) {
    bad('BAD_LANGUAGE');
  }
  const merged: Settings = { ...DEFAULT_SETTINGS };
  for (const k of Object.keys(DEFAULT_SETTINGS) as (keyof Settings)[]) {
    if (settingsIn[k] !== undefined) (merged as unknown as Obj)[k] = settingsIn[k];
  }

  const now = new Date().toISOString();
  const norm = <T extends Obj>(r: T): T => ({
    ...r,
    updatedAt: isStr(r.updatedAt) ? r.updatedAt : now,
    deletedAt: isStr(r.deletedAt) ? r.deletedAt : null,
  });

  return {
    app: BACKUP_APP_ID,
    formatVersion: 1,
    exportedAt: isStr(raw.exportedAt) ? raw.exportedAt : now,
    dbSchemaVersion: isNum(raw.dbSchemaVersion) ? raw.dbSchemaVersion : 1,
    data: {
      exercises: (exercises as Obj[]).map((e) =>
        norm({ muscleGroup: 'other', createdAt: now, ...e }),
      ) as unknown as BackupFile['data']['exercises'],
      programDays: (programDays as Obj[]).map(norm) as unknown as BackupFile['data']['programDays'],
      sessions: (sessions as Obj[]).map((s) => {
        const n = norm(s);
        const title =
          n.title === LEGACY_FREE_TITLE && (n.dayKey ?? null) === null ? null : (n.title ?? null);
        return { note: '', finishedAt: null, exerciseIds: [], dayKey: null, ...n, title };
      }) as unknown as BackupFile['data']['sessions'],
      settings: merged,
    },
  };
}

export function isBackupFile(x: unknown): x is BackupFile {
  try {
    migrateBackup(x);
    return true;
  } catch {
    return false;
  }
}

/** Validates, then upgrades step by step to the current format. Throws RepoError('INVALID_BACKUP', id). */
export function migrateBackup(raw: unknown): BackupFile {
  if (!isObj(raw)) bad('NOT_AN_OBJECT');
  if (raw.app !== BACKUP_APP_ID) bad('WRONG_APP');
  let version = raw.formatVersion;
  if (!isNum(version) || !Number.isInteger(version) || version < 1 || version > BACKUP_FORMAT_VERSION) {
    bad('UNKNOWN_VERSION');
  }
  let cur: Obj = raw;
  while ((version as number) < BACKUP_FORMAT_VERSION) {
    const step = MIGRATIONS[version as number];
    if (!step) bad('UNKNOWN_VERSION');
    cur = step(cur);
    version = (version as number) + 1;
  }
  return validateV1(cur);
}

/** 'overload-backup-2026-12-12.json' */
export function backupFileName(now: Date = new Date()): string {
  return `overload-backup-${todayLocal(now)}.json`;
}
