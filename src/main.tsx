import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './styles/global.css';
import {
  RepositoryProvider,
  createRepository,
  getStorageStatus,
  requestPersistentStorage,
} from './data';
import { I18nProvider, readBootLocale, repoErrorText, translate } from './i18n';
import { initServiceWorker, recoverApp } from './app/sw';
import { App } from './app/App';
import bootStyles from './app/AppLayout.module.css';

initServiceWorker();

const rootEl = document.getElementById('root')!;
const root = createRoot(rootEl);
const bootLocale = readBootLocale();
document.documentElement.lang = bootLocale;

function Splash(): React.JSX.Element {
  return (
    <div className={bootStyles.boot} role="status">
      <p className="muted">{translate(bootLocale, 'pwa.loading')}</p>
    </div>
  );
}

function BootError(p: { error: unknown }): React.JSX.Element {
  const message = repoErrorText((k, params) => translate(bootLocale, k, params), p.error);
  return (
    <div className={bootStyles.boot} role="alert">
      <h1>{translate(bootLocale, 'pwa.bootError.title')}</h1>
      <p className={bootStyles.bootDetail}>{message}</p>
      <button type="button" className="btn btn-primary btn-lg" onClick={recoverApp}>
        {translate(bootLocale, 'pwa.bootError.retry')}
      </button>
    </div>
  );
}

async function start(): Promise<void> {
  root.render(
    <StrictMode>
      <Splash />
    </StrictMode>,
  );
  try {
    const repo = await createRepository();
    root.render(
      <StrictMode>
        <RepositoryProvider repo={repo}>
          <I18nProvider>
            <App />
          </I18nProvider>
        </RepositoryProvider>
      </StrictMode>,
    );
    void getStorageStatus()
      .then((s) => (s.supported && !s.persisted ? requestPersistentStorage() : undefined))
      .catch(() => {});
  } catch (error) {
    root.render(
      <StrictMode>
        <BootError error={error} />
      </StrictMode>,
    );
  }
}

void start();
