import { useCallback, useEffect, useRef, useState, type DependencyList } from 'react';
import { useRepository } from './RepositoryContext';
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
  fn: (repo: Repository) => Promise<T>,
  deps: DependencyList,
): RepoQueryResult<T> {
  const repo = useRepository();
  const [state, setState] = useState<{ data: T | undefined; loading: boolean; error: unknown }>({
    data: undefined,
    loading: true,
    error: undefined,
  });
  const fnRef = useRef(fn);
  fnRef.current = fn;
  const seq = useRef(0);
  const mounted = useRef(true);

  const run = useCallback(() => {
    const my = ++seq.current;
    setState((s) => (s.loading ? s : { ...s, loading: true }));
    fnRef.current(repo).then(
      (data) => {
        if (mounted.current && my === seq.current) setState({ data, loading: false, error: undefined });
      },
      (error: unknown) => {
        if (mounted.current && my === seq.current) setState((s) => ({ ...s, loading: false, error }));
      },
    );
  }, [repo]);

  useEffect(() => {
    mounted.current = true;
    run();
    const unsub = repo.subscribe(() => run());
    return () => {
      mounted.current = false;
      unsub();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [repo, run, ...deps]);

  return { ...state, reload: run };
}
