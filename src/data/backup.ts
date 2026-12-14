import { LOCALES } from '../i18n/locale';
import { todayLocal } from '../domain/dates';
import { validateProgramItem } from '../domain/programOps';
import { isEquipment } from '../domain/variants';
import { FAMILY_MAX_LENGTH, isValidRestSeconds } from './repoShared';
import { RepoError } from './repository';
import {
  BACKUP_APP_ID,
  BACKUP_FORMAT_VERSION,
  DAY_KEYS,
  DEFAULT_SETTINGS,
  type BackupFile,
  type ProgramItem,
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

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
function isLocalDate(x: unknown): x is string {
  if (!isStr(x) || !DATE_RE.test(x)) return false;
  const [y, m, d] = x.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}
function isIso(x: unknown): x is string {
  return isStr(x) && x.length >= 10 && Number.isFinite(Date.parse(x));
}
/** undefined/null allowed only when `nullable`/optional; otherwise must parse. */
function optIso(x: unknown, nullable: boolean, code: string): void {
  if (x === undefined) return;
  if (x === null && nullable) return;
  if (!isIso(x)) bad(code);
}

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
    if (e.equipment !== undefined && !isEquipment(e.equipment)) bad('BAD_EQUIPMENT');
    if (e.family !== undefined) {
      const f = e.family;
      if (!isStr(f) || f.trim() === '' || f.trim().length > FAMILY_MAX_LENGTH) bad('BAD_FAMILY');
    }
    if (exerciseIds.has(e.id)) bad('DUPLICATE_EXERCISE');
    exerciseIds.add(e.id);
    optIso(e.createdAt, false, 'BAD_DATE');
    optIso(e.updatedAt, false, 'BAD_DATE');
    optIso(e.deletedAt, true, 'BAD_DATE');
  }
  for (const e of exercises as Obj[]) {
    if (e.alternativeIds === undefined) continue;
    const alts = e.alternativeIds;
    if (!Array.isArray(alts)) bad('BAD_ALTERNATIVES');
    const seen = new Set<unknown>();
    for (const a of alts) {
      if (!isStr(a) || a === e.id || seen.has(a) || !exerciseIds.has(a)) bad('BAD_ALTERNATIVES');
      seen.add(a);
    }
  }

  if (programDays.length !== 7) bad('PROGRAM_DAYS_COUNT');
  const dayIds = new Set<string>();
  for (const d of programDays) {
    if (!isObj(d) || !isStr(d.id) || !(DAY_KEYS as readonly string[]).includes(d.id)) bad('BAD_PROGRAM_DAY');
    if (!Array.isArray(d.items) || !isStr(d.title)) bad('BAD_PROGRAM_DAY');
    optIso(d.updatedAt, false, 'BAD_DATE');
    optIso(d.deletedAt, true, 'BAD_DATE');
    const itemIds = new Set<string>();
    for (const it of d.items) {
      if (!isObj(it) || !isStr(it.id) || !isStr(it.exerciseId)) bad('BAD_PROGRAM_ITEM');
      if (itemIds.has(it.id)) bad('DUPLICATE_PROGRAM_ITEM');
      itemIds.add(it.id);
      if (!exerciseIds.has(it.exerciseId)) bad('DANGLING_EXERCISE');
      if (!isStr(it.intensity) || !isStr(it.note)) bad('BAD_PROGRAM_ITEM');
      if (validateProgramItem(it as unknown as ProgramItem)) bad('BAD_PROGRAM_ITEM');
    }
    dayIds.add(d.id);
  }
  if (dayIds.size !== 7) bad('PROGRAM_DAYS_DUPLICATE');

  const sessionIds = new Set<string>();
  const entryIds = new Set<string>();
  const setIds = new Set<string>();
  let liveActive = 0;
  for (const s of sessions) {
    if (!isObj(s) || !isStr(s.id)) bad('BAD_SESSION');
    if (sessionIds.has(s.id)) bad('DUPLICATE_SESSION');
    sessionIds.add(s.id);
    if (!isLocalDate(s.date) || !Array.isArray(s.entries)) bad('BAD_SESSION');
    if (s.status !== 'in_progress' && s.status !== 'completed') bad('BAD_SESSION');
    if (s.dayKey !== undefined && s.dayKey !== null && !(DAY_KEYS as readonly unknown[]).includes(s.dayKey)) {
      bad('BAD_SESSION');
    }
    if (s.title !== null && !isStr(s.title)) bad('BAD_SESSION_TITLE');
    if (!isIso(s.startedAt)) bad('BAD_DATE');
    optIso(s.finishedAt, true, 'BAD_DATE');
    optIso(s.updatedAt, false, 'BAD_DATE');
    optIso(s.deletedAt, true, 'BAD_DATE');
    if (s.status === 'in_progress' && !isStr(s.deletedAt)) liveActive++;
    for (const en of s.entries) {
      if (!isObj(en) || !isStr(en.id) || !isStr(en.exerciseId) || !Array.isArray(en.sets)) bad('BAD_ENTRY');
      if (entryIds.has(en.id)) bad('DUPLICATE_ENTRY');
      entryIds.add(en.id);
      if (!exerciseIds.has(en.exerciseId)) bad('DANGLING_EXERCISE');
      for (const set of en.sets) {
        if (!isObj(set) || !isStr(set.id)) bad('BAD_SET');
        if (setIds.has(set.id)) bad('DUPLICATE_SET');
        setIds.add(set.id);
        if (typeof set.done !== 'boolean') bad('BAD_SET');
        if (set.weightKg !== null && !(isNum(set.weightKg) && set.weightKg >= 0)) bad('BAD_SET');
        if (set.reps !== null && !(isNum(set.reps) && set.reps >= 0)) bad('BAD_SET');
        if (set.warmup !== undefined && typeof set.warmup !== 'boolean') bad('BAD_SET');
        if (set.doneAt !== undefined && set.doneAt !== null && !isIso(set.doneAt)) bad('BAD_DATE');
      }
    }
  }
  if (liveActive > 1) bad('MULTIPLE_ACTIVE_SESSIONS');

  let settingsIn: Obj = {};
  if (settings !== undefined) {
    if (!isObj(settings)) bad('BAD_SETTINGS');
    settingsIn = settings;
  }
  if (settingsIn.language !== undefined && !(LOCALES as readonly unknown[]).includes(settingsIn.language)) {
    bad('BAD_LANGUAGE');
  }
  if (settingsIn.restSeconds !== undefined && !isValidRestSeconds(settingsIn.restSeconds)) bad('BAD_SETTINGS');
  if (settingsIn.weightIncrementKg !== undefined && !(isNum(settingsIn.weightIncrementKg) && settingsIn.weightIncrementKg > 0)) {
    bad('BAD_SETTINGS');
  }
  if (settingsIn.seedVersion !== undefined && !(isNum(settingsIn.seedVersion) && Number.isInteger(settingsIn.seedVersion) && settingsIn.seedVersion >= 0)) {
    bad('BAD_SETTINGS');
  }
  for (const k of ['lastExportAt', 'installHintDismissedAt'] as const) {
    if (settingsIn[k] !== undefined && settingsIn[k] !== null && !isIso(settingsIn[k])) bad('BAD_SETTINGS');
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
      exercises: (exercises as Obj[]).map((e) => {
        const n: Obj = norm({ muscleGroup: 'other', createdAt: now, ...e });
        if (isStr(n.family)) n.family = n.family.trim();
        return n;
      }) as unknown as BackupFile['data']['exercises'],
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
