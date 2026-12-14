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
      settings: { weightIncrementKg: 2.5, lastExportAt: null, installHintDismissedAt: null, seedVersion: 1, language: 'en', restSeconds: 90 },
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

describe('deep validation (v1.1)', () => {
  const c = (fn: (b: any) => void) => code(mutate(fn));
  it('accepts restSeconds, defaulting to 120', () => {
    expect(migrateBackup(valid()).data.settings.restSeconds).toBe(90);
    expect(migrateBackup(mutate((b) => delete b.data.settings.restSeconds)).data.settings.restSeconds).toBe(120);
  });
  it('settings validated like updateSettings', () => {
    expect(c((b) => (b.data.settings.restSeconds = 100))).toBe('BAD_SETTINGS');
    expect(c((b) => (b.data.settings.restSeconds = 20))).toBe('BAD_SETTINGS');
    expect(c((b) => (b.data.settings.weightIncrementKg = 0))).toBe('BAD_SETTINGS');
    expect(c((b) => (b.data.settings.lastExportAt = 'garbage'))).toBe('BAD_SETTINGS');
  });
  it('alternativeIds', () => {
    expect(migrateBackup(mutate((b) => (b.data.exercises[0].alternativeIds = [b.data.exercises[1].id]))).data.exercises[0].alternativeIds).toHaveLength(1);
    expect(c((b) => (b.data.exercises[0].alternativeIds = [b.data.exercises[0].id]))).toBe('BAD_ALTERNATIVES');
    expect(c((b) => (b.data.exercises[0].alternativeIds = ['ghost']))).toBe('BAD_ALTERNATIVES');
    expect(c((b) => (b.data.exercises[0].alternativeIds = [b.data.exercises[1].id, b.data.exercises[1].id]))).toBe('BAD_ALTERNATIVES');
    expect(c((b) => (b.data.exercises[0].alternativeIds = 'x'))).toBe('BAD_ALTERNATIVES');
  });
  it('dates', () => {
    expect(c((b) => (b.data.sessions[0].date = '2026-02-30'))).toBe('BAD_SESSION');
    expect(c((b) => (b.data.sessions[0].date = '12/12/2026'))).toBe('BAD_SESSION');
    expect(c((b) => (b.data.sessions[0].startedAt = 'nope'))).toBe('BAD_DATE');
    expect(c((b) => (b.data.sessions[0].finishedAt = 'nope'))).toBe('BAD_DATE');
    expect(c((b) => (b.data.sessions[0].updatedAt = 5))).toBe('BAD_DATE');
    expect(c((b) => (b.data.exercises[0].createdAt = 'x'))).toBe('BAD_DATE');
    expect(c((b) => (b.data.sessions[0].entries[0].sets[0].doneAt = 'x'))).toBe('BAD_DATE');
  });
  it('sets and entries', () => {
    expect(c((b) => (b.data.sessions[0].entries[0].sets[0].done = 'yes'))).toBe('BAD_SET');
    expect(c((b) => (b.data.sessions[0].entries[0].sets[0].reps = -1))).toBe('BAD_SET');
    expect(c((b) => (b.data.sessions[0].entries[0].sets[0].weightKg = -5))).toBe('BAD_SET');
    expect(migrateBackup(mutate((b) => (b.data.sessions[0].entries[0].sets[0].weightKg = 0))).data.sessions).toHaveLength(1);
    expect(c((b) => {
      const e = b.data.sessions[0].entries[0];
      e.sets.push({ ...e.sets[0] });
    })).toBe('DUPLICATE_SET');
    expect(c((b) => {
      const s = b.data.sessions[0];
      s.entries.push({ ...s.entries[0], sets: [] });
    })).toBe('DUPLICATE_ENTRY');
    expect(c((b) => delete b.data.sessions[0].entries[0].id)).toBe('BAD_ENTRY');
  });
  it('duplicate ids', () => {
    expect(c((b) => (b.data.exercises[1].id = b.data.exercises[0].id))).toBe('DUPLICATE_EXERCISE');
    expect(c((b) => b.data.sessions.push(structuredClone(b.data.sessions[0])))).toBe('DUPLICATE_SESSION');
  });
  it('program items', () => {
    expect(c((b) => (b.data.programDays[0].items[0].exerciseId = 'ghost'))).toBe('DANGLING_EXERCISE');
    expect(c((b) => (b.data.programDays[0].items[0].targetSets = 0))).toBe('BAD_PROGRAM_ITEM');
    expect(c((b) => (b.data.programDays[0].items[0].repMax = 1))).toBe('BAD_PROGRAM_ITEM');
    expect(c((b) => (b.data.programDays[0].items[1].id = b.data.programDays[0].items[0].id))).toBe('DUPLICATE_PROGRAM_ITEM');
    expect(c((b) => delete b.data.programDays[0].items[0].intensity)).toBe('BAD_PROGRAM_ITEM');
  });
  it('at most one live in_progress session', () => {
    const two = (b: any, deleted: boolean) => {
      const mk = (id: string) => ({ ...structuredClone(b.data.sessions[0]), id, status: 'in_progress', finishedAt: null,
        entries: [] });
      const s1 = mk('a1');
      const s2 = mk('a2');
      if (deleted) s2.deletedAt = '2026-12-02T00:00:00.000Z';
      b.data.sessions.push(s1, s2);
    };
    expect(c((b) => two(b, false))).toBe('MULTIPLE_ACTIVE_SESSIONS');
    expect(c((b) => two(b, true))).toBeUndefined();
  });
});

describe('backupFileName', () => {
  it('uses the local date', () => {
    expect(backupFileName(new Date(2026, 11, 12, 23, 30))).toBe('overload-backup-2026-12-12.json');
  });

  it('accepts warmup boolean or absent, rejects other types', () => {
    const set = (b: any) => b.data.sessions[0].entries[0].sets[0];
    expect(code(mutate((b) => (set(b).warmup = true)))).toBeUndefined();
    expect(code(mutate((b) => (set(b).warmup = false)))).toBeUndefined();
    expect(code(mutate((b) => delete set(b).warmup))).toBeUndefined();
    expect(code(mutate((b) => (set(b).warmup = 1)))).toBeDefined();
    expect(code(mutate((b) => (set(b).warmup = 'true')))).toBeDefined();
    expect(code(mutate((b) => (set(b).warmup = null)))).toBeDefined();
  });
});

describe('v1.3b: exercise family / equipment', () => {
  const ex = (b: any) => b.data.exercises.find((e: { id: string }) => e.id === 'lateral-raise');
  it('accepts valid or absent family/equipment and keeps them', () => {
    const f = migrateBackup(valid());
    expect(f.data.exercises.find((e) => e.id === 'lateral-raise')).toMatchObject({ family: 'lateral-raise', equipment: 'dumbbell' });
    expect(f.data.exercises.find((e) => e.id === 'chest-press-barbell')).toMatchObject({ family: 'chest-press', equipment: 'barbell' });
    const stripped = migrateBackup(mutate((b) => { delete ex(b).family; delete ex(b).equipment; }));
    const lr = stripped.data.exercises.find((e) => e.id === 'lateral-raise')!;
    expect('family' in lr).toBe(false);
    expect('equipment' in lr).toBe(false);
    for (const eq of ['barbell', 'dumbbell', 'machine', 'smith', 'cable']) {
      expect(code(mutate((b) => (ex(b).equipment = eq)))).toBeUndefined();
    }
    expect(code(mutate((b) => (ex(b).family = 'x'.repeat(60))))).toBeUndefined();
  });
  it('rejects invalid equipment', () => {
    for (const bad of ['kettlebell', 'Barbell', '', null, 1, true, ['cable']]) {
      expect(code(mutate((b) => (ex(b).equipment = bad)))).toBe('BAD_EQUIPMENT');
    }
  });
  it('rejects invalid family', () => {
    for (const bad of ['', '   ', 'x'.repeat(61), null, 3, {}, ['a']]) {
      expect(code(mutate((b) => (ex(b).family = bad)))).toBe('BAD_FAMILY');
    }
  });
  it('JSON round-trip keeps the new fields', () => {
    const f = migrateBackup(JSON.parse(JSON.stringify(valid())));
    expect(f.data.exercises).toEqual(valid().data.exercises);
  });
});
