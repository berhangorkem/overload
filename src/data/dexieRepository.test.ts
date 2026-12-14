import { afterEach, describe, expect, it } from 'vitest';
import Dexie from 'dexie';
import { DexieRepository } from './dexieRepository';
import { DB_NAME } from './db';
import { createRepository } from './createRepository';
import { MemoryRepository } from './memoryRepository';
import { SEED_COUNT, runRepositoryContract } from './memoryRepository.test';

let n = 0;
const opened: DexieRepository[] = [];

runRepositoryContract('DexieRepository', async () => {
  const repo = new DexieRepository(`overload-test-${++n}-${Math.random().toString(36).slice(2)}`);
  opened.push(repo);
  return repo;
});

afterEach(async () => {
  for (const r of opened.splice(0)) {
    r.database.close();
    await Dexie.delete(r.database.name);
  }
});

describe('DexieRepository specifics', () => {
  it('uses the multiEntry exerciseIds index and persists across instances', async () => {
    const name = `overload-persist-${Math.random().toString(36).slice(2)}`;
    const a = new DexieRepository(name);
    opened.push(a);
    await a.init();
    const s = await a.startSession('mon', '2026-12-07');
    const entry = s.entries.find((e) => e.exerciseId === 'lateral-raise')!;
    await a.saveSession({
      ...s,
      entries: s.entries.map((e) =>
        e === entry ? { ...e, sets: [{ ...e.sets[0], weightKg: 10, reps: 10, done: true, doneAt: null }] } : e,
      ),
    });
    await a.finishSession(s.id);
    expect((await a.database.sessions.where('exerciseIds').equals('lateral-raise').toArray())).toHaveLength(1);
    a.database.close();

    const b = new DexieRepository(name);
    opened.push(b);
    await b.init();
    expect(await b.listExercises()).toHaveLength(SEED_COUNT); // no duplicate seeding
    expect(await b.listSessions()).toHaveLength(1);
  });

  it('concurrent init is safe', async () => {
    const r = new DexieRepository(`overload-conc-${Math.random().toString(36).slice(2)}`);
    opened.push(r);
    await Promise.all([r.init(), r.init(), r.init()]);
    expect(await r.listExercises()).toHaveLength(SEED_COUNT);
  });

  it('missing language row falls back to tr', async () => {
    const r = new DexieRepository(`overload-lang-${Math.random().toString(36).slice(2)}`);
    opened.push(r);
    await r.init();
    await r.database.settings.delete('language');
    expect((await r.getSettings()).language).toBe('tr');
  });

  it('wraps storage failures as RepoError STORAGE', async () => {
    const r = new DexieRepository(`overload-err-${Math.random().toString(36).slice(2)}`);
    opened.push(r);
    await r.init();
    const quota = new DOMException('full', 'QuotaExceededError');
    r.database.sessions.put = (() => Promise.reject(quota)) as never;
    await expect(r.saveSession((await r.startSession(null).catch(() => undefined)) as never)).rejects.toMatchObject({
      code: 'STORAGE',
    });
  });

  it('createRepository kinds', async () => {
    expect(await createRepository('memory')).toBeInstanceOf(MemoryRepository);
    const d = await createRepository('dexie');
    expect(d).toBeInstanceOf(DexieRepository);
    (d as DexieRepository).database.close();
    expect(DB_NAME).toBe('overload');
    await Dexie.delete(DB_NAME);
  });
});
