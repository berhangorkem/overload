import { createContext, useContext } from 'react';
import type { Repository } from './repository';

const RepositoryContext = createContext<Repository | null>(null);

export function RepositoryProvider(props: {
  repo: Repository;
  children: React.ReactNode;
}): React.JSX.Element {
  return <RepositoryContext.Provider value={props.repo}>{props.children}</RepositoryContext.Provider>;
}

/** Throws if no provider. */
export function useRepository(): Repository {
  const repo = useContext(RepositoryContext);
  if (!repo) throw new Error('useRepository must be used inside RepositoryProvider');
  return repo;
}
