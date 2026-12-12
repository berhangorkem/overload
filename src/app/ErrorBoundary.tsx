import { Component, type ErrorInfo, type ReactNode } from 'react';
import { tStatic } from '../i18n';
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
        <p className={styles.bootDetail}>{this.state.error.message}</p>
        <button type="button" className="btn btn-primary btn-lg" onClick={() => location.reload()}>
          {tStatic('pwa.errorBoundary.reload')}
        </button>
      </div>
    );
  }
}
