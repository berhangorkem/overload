import { describe, expect, it } from 'vitest';
import { backupFileName, isBackupFile, migrateBackup } from './backup';
import { seedExercises, seedProgram } from './seed';
import { RepoError } from './repository';
import { mkEntry, mkSession, mkSet } from '../test/factories';
import type { BackupFile } from './types';

const NOW = '2026-12-12T10:00:00.000Z';

function valid(): BackupFile {
  return {
    app: 'overload', formatVersion: 1, exportedAt: NOW, dbSchemaVersion: 1,
    data: {
      exercises: seedExercises(NOW),
      programDays: seedProgram(NOW),
      sessions: [mkSession('2026-12-01', [mkEntry('lateral-raise', [mkSet(10, 10)])])],
      settings: { weightIncrementKg: 2.5, lastExportAt: null, installHintDismissedAt: null, seedVersion: 1, language: 'en' },
    },
  };
}
const mutate = (fn: (b: any) => void): unknown => {
  const b = structuredClone(valid());
  fn(b);
  return b;
};
const code = (raw: unknown): string | undefined => {
  try {
    migrateBackup(raw);
  } catch (e) {
    expect(e).toBeInstanceOf(RepoError);
    expect((e as RepoError).code).toBe('INVALID_BACKUP');
    return (e as RepoError).message;
  }
  return undefined;
};

describe('migrateBackup', () => {
  it('accepts a valid file', () => {
    const f = migrateBackup(valid());
    expect(f.data.settings.language).toBe('en');
    expect(isBackupFile(valid())).toBe(true);
  });
  it('rejects wrong app / version / shape', () => {
    expect(code(mutate((b) => (b.app = 'other')))).toBe('WRONG_APP');
    expect(code(mutate((b) => (b.formatVersion = 99)))).toBe('UNKNOWN_VERSION');
    expect(code(mutate((b) => (b.formatVersion = 'x')))).toBe('UNKNOWN_VERSION');
    expect(code(null)).toBe('NOT_AN_OBJECT');
    expect(code('str')).toBe('NOT_AN_OBJECT');
    expect(code(mutate((b) => delete b.data))).toBe('NO_DATA');
    expect(code(mutate((b) => (b.data.sessions = {})))).toBe('NO_ARRAYS');
    expect(isBackupFile({})).toBe(false);
  });
  it('rejects missing ids, bad program days, dangling exercise', () => {
    expect(code(mutate((b) => delete b.data.exercises[0].id))).toBe('BAD_EXERCISE');
    expect(code(mutate((b) => delete b.data.sessions[0].id))).toBe('BAD_SESSION');
    expect(code(mutate((b) => b.data.programDays.pop()))).toBe('PROGRAM_DAYS_COUNT');
    expect(code(mutate((b) => (b.data.programDays[1].id = 'mon')))).toBe('PROGRAM_DAYS_DUPLICATE');
    expect(code(mutate((b) => (b.data.sessions[0].entries[0].exerciseId = 'ghost')))).toBe('DANGLING_EXERCISE');
  });
  it('rejects non-finite numbers and bad title', () => {
    expect(code(mutate((b) => (b.data.sessions[0].entries[0].sets[0].reps = NaN)))).toBe('NON_FINITE_NUMBER');
    expect(code(mutate((b) => (b.data.sessions[0].entries[0].sets[0].weightKg = Infinity)))).toBe('NON_FINITE_NUMBER');
    expect(code(mutate((b) => (b.data.sessions[0].title = 5)))).toBe('BAD_SESSION_TITLE');
  });
  it('rejects invalid language, accepts missing language as tr', () => {
    expect(code(mutate((b) => (b.data.settings.language = 'de')))).toBe('BAD_LANGUAGE');
    const f = migrateBackup(mutate((b) => delete b.data.settings.language));
    expect(f.data.settings.language).toBe('tr');
    expect(migrateBackup(mutate((b) => delete b.data.settings)).data.settings.language).toBe('tr');
  });
  it("normalizes legacy 'Serbest antrenman' free-session titles to null", () => {
    const f = migrateBackup(mutate((b) => {
      b.data.sessions[0].title = 'Serbest antrenman';
      b.data.sessions[0].dayKey = null;
    }));
    expect(f.data.sessions[0].title).toBeNull();
    const kept = migrateBackup(mutate((b) => {
      b.data.sessions[0].title = 'Serbest antrenman';
      b.data.sessions[0].dayKey = 'mon';
    }));
    expect(kept.data.sessions[0].title).toBe('Serbest antrenman');
  });
});

describe('backupFileName', () => {
  it('uses the local date', () => {
    expect(backupFileName(new Date(2026, 11, 12, 23, 30))).toBe('overload-backup-2026-12-12.json');
  });
});
