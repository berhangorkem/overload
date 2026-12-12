import { HashRouter } from 'react-router-dom';
import { AppRoutes } from './routes';
import { ErrorBoundary } from './ErrorBoundary';

export function App(): React.JSX.Element {
  return (
    <ErrorBoundary>
      <HashRouter>
        <AppRoutes />
      </HashRouter>
    </ErrorBoundary>
  );
}
