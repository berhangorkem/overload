import { HashRouter } from 'react-router-dom';
import { ToastHost } from '../components/ui/ToastHost';
import { AppRoutes } from './routes';

export function App(): React.JSX.Element {
  return (
    <HashRouter>
      <main>
        <AppRoutes />
      </main>
      <ToastHost />
    </HashRouter>
  );
}
