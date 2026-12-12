import { DexieRepository } from './dexieRepository';
import { MemoryRepository } from './memoryRepository';
import type { Repository } from './repository';

/** kind defaults to import.meta.env.VITE_REPO === 'memory' ? 'memory' : 'dexie'. Calls init() before resolving. */
export async function createRepository(kind?: 'dexie' | 'memory'): Promise<Repository> {
  const k = kind ?? (import.meta.env?.VITE_REPO === 'memory' ? 'memory' : 'dexie');
  const repo: Repository = k === 'memory' ? new MemoryRepository() : new DexieRepository();
  await repo.init();
  return repo;
}
