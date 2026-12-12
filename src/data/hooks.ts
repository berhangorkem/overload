import type { DependencyList } from 'react';
import type { Repository } from './repository';

export interface RepoQueryResult<T> {
  data: T | undefined;
  loading: boolean;
  error: unknown;
  reload: () => void;
}

/** Runs fn(repo) on mount, when deps change, and on every repo change event (any table).
 *  Ignores stale responses (race-safe). Keeps previous data while reloading (no flicker). */
export function useRepoQuery<T>(
  _fn: (repo: Repository) => Promise<T>,
  _deps: DependencyList,
): RepoQueryResult<T> {
  throw new Error('TODO');
}
