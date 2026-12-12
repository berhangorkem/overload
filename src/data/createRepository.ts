import type { Repository } from './repository';

/** kind defaults to import.meta.env.VITE_REPO === 'memory' ? 'memory' : 'dexie'. Calls init() before resolving. */
export function createRepository(_kind?: 'dexie' | 'memory'): Promise<Repository> {
  throw new Error('TODO');
}
