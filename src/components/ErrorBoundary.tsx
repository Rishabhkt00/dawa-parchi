import { Component, type ReactNode } from 'react';

interface ErrorBoundaryProps {
  children: ReactNode;
  fallbackTitle?: string;
  fallbackMessage?: string;
  onReset?: () => void;
  resetLabel?: string;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = {
    hasError: false,
    errorMessage: '',
  };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error.message || 'Unexpected rendering error',
    };
  }

  componentDidCatch(): void {
    // Error captured in state for user-safe fallback rendering without external logging.
  }

  private handleReset = () => {
    this.setState({ hasError: false, errorMessage: '' });
    this.props.onReset?.();
  };

  render() {
    if (this.state.hasError) {
      return (
        <div
          role="alert"
          className="rounded-lg border border-[var(--invalid-text)] bg-[var(--invalid-bg)] p-4 text-[var(--invalid-text)]"
        >
          <h2 className="m-0 text-lg font-bold">
            {this.props.fallbackTitle ?? 'Something went wrong'}
          </h2>
          <p className="mt-1 mb-3 text-sm">
            {this.props.fallbackMessage ??
              'An unexpected display error occurred. Your entered instructions are safe.'}
          </p>
          {this.props.onReset && (
            <button
              type="button"
              onClick={this.handleReset}
              className="dp-touch rounded-md bg-[var(--brand)] px-4 py-2 text-sm font-semibold text-white hover:bg-[var(--brand-hover)]"
            >
              {this.props.resetLabel ?? 'Back to editing'}
            </button>
          )}
        </div>
      );
    }

    return this.props.children;
  }
}
