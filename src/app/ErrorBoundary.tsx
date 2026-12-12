import { Component, type ErrorInfo, type ReactNode } from 'react';
import { repoErrorText, tStatic } from '../i18n';
import { recoverApp } from './sw';
import styles from './AppLayout.module.css';

interface State {
  error: Error | null;
}

export class ErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error(error, info.componentStack);
  }

  render(): ReactNode {
    if (!this.state.error) return this.props.children;
    return (
      <div className={styles.boot} role="alert">
        <h1>{tStatic('pwa.errorBoundary.title')}</h1>
        <p className={styles.bootDetail}>{repoErrorText(tStatic, this.state.error)}</p>
        <button type="button" className="btn btn-primary btn-lg" onClick={recoverApp}>
          {tStatic('pwa.errorBoundary.reload')}
        </button>
      </div>
    );
  }
}
