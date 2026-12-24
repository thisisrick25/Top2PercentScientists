'use client';

import { Component, ReactNode, ErrorInfo } from 'react';

interface Props {
  children: ReactNode;
  fallback?: ReactNode | ((args: ErrorBoundaryFallbackArgs) => ReactNode);
  resetKeys?: unknown[];
}

interface State {
  hasError: boolean;
  error?: Error | null;
}

export type ErrorBoundaryFallbackArgs = {
  error: Error | null;
  retry: () => void;
};

export class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('ErrorBoundary caught an error:', error, errorInfo);
  }

  retry = () => {
    this.setState({ hasError: false, error: null });
  };

  render() {
    if (this.state.hasError) {
      if (this.props.fallback) {
        if (typeof this.props.fallback === 'function') {
          return (this.props.fallback as (args: ErrorBoundaryFallbackArgs) => ReactNode)({
            error: this.state.error ?? null,
            retry: this.retry,
          });
        }
        return this.props.fallback;
      }
      return (
        <div className="p-4 border border-red-500 bg-red-50 text-red-900 rounded">
          <h2>Something went wrong.</h2>
          <button onClick={this.retry} className="mt-2">
            Try again
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}
