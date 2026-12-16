import { Component, type ReactNode } from 'react';
import { clear } from '../lib/storage';

interface State {
  error: Error | null;
  attempt: number;
}

/**
 * Catches a crash while rendering (for example a statement layout the analysis did not expect) and shows a way out
 * instead of a blank page. Saved statements load on start, so a bad one would crash every visit: "Clear saved
 * statements" removes them (theme, budgets and other settings are kept).
 */
export class ErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { error: null, attempt: 0 };

  static getDerivedStateFromError(error: Error): Partial<State> {
    return { error };
  }

  componentDidCatch(error: Error, info: { componentStack?: string | null }) {
    // Stays on this device: there is no error reporting service.
    console.error('ClearStatement crashed while rendering', error, info.componentStack);
  }

  private retry = () => this.setState((s) => ({ error: null, attempt: s.attempt + 1 }));

  private clearAndRetry = () => {
    clear();
    this.retry();
  };

  render() {
    if (!this.state.error) return <div key={this.state.attempt} style={{ display: 'contents' }}>{this.props.children}</div>;
    return (
      <main className="crash" role="alert">
        <h1>Something went wrong</h1>
        <p>
          ClearStatement hit a problem showing this screen. Your files never left this device. Try again, and if it keeps
          happening, clear the saved statements and upload them again.
        </p>
        <p className="crash-detail">{this.state.error.message}</p>
        <div className="crash-actions">
          <button className="btn primary" onClick={this.retry}>
            Try again
          </button>
          <button className="btn danger" onClick={this.clearAndRetry}>
            Clear saved statements
          </button>
        </div>
      </main>
    );
  }
}
