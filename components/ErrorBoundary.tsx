import React, { ReactNode, Component, ErrorInfo } from 'react';
import Button from './Button';

interface Props {
  children: ReactNode;
  fallback?: (error: Error, retry: () => void) => ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
  errorCount: number;
}

/**
 * Global Error Boundary Component
 * Catches and displays React errors gracefully
 */
export class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = {
      hasError: false,
      error: null,
      errorCount: 0,
    };
  }

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      error,
      errorCount: 0,
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    // Log error to console in development
    console.error('ErrorBoundary caught an error:', error);
    console.error('Error Info:', info);

    // Log to external service (Sentry, LogRocket, etc.) in production
    if (process.env.NODE_ENV === 'production') {
      this.logErrorToService(error, info);
    }
  }

  private logErrorToService(error: Error, info: ErrorInfo) {
    // This would integrate with Sentry or similar service
    const errorData = {
      message: error.message,
      stack: error.stack,
      componentStack: info.componentStack,
      timestamp: new Date().toISOString(),
      userAgent: navigator.userAgent,
    };

    // Send to backend/logging service
    try {
      navigator.sendBeacon('/api/errors', JSON.stringify(errorData));
    } catch (e) {
      console.error('Failed to log error:', e);
    }
  }

  private handleRetry = () => {
    this.setState({
      hasError: false,
      error: null,
      errorCount: this.state.errorCount + 1,
    });
  };

  render() {
    if (this.state.hasError) {
      if (this.props.fallback) {
        return this.props.fallback(this.state.error!, this.handleRetry);
      }

      return (
        <div className="min-h-screen bg-brand-bg flex items-center justify-center p-4">
          <div className="max-w-md w-full space-y-4">
            <div className="text-center">
              <div className="inline-flex items-center justify-center h-12 w-12 rounded-full bg-red-900/20 mb-4">
                <svg
                  className="h-6 w-6 text-red-400"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M12 8v4m0 4v.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                  />
                </svg>
              </div>
              <h1 className="text-2xl font-bold text-white mb-2">Oops! Something went wrong</h1>
              <p className="text-brand-muted mb-4">
                We encountered an unexpected error. Please try again or contact support if the problem persists.
              </p>
            </div>

            {process.env.NODE_ENV === 'development' && this.state.error && (
              <div className="bg-red-900/20 border border-red-700/50 rounded-lg p-4">
                <p className="text-xs font-mono text-red-300 break-words">
                  {this.state.error.toString()}
                </p>
              </div>
            )}

            <div className="flex flex-col space-y-2">
              <Button onClick={this.handleRetry} variant="primary" className="w-full">
                Try Again
              </Button>
              <Button
                onClick={() => (window.location.href = '/')}
                variant="secondary"
                className="w-full"
              >
                Go Home
              </Button>
            </div>

            {process.env.NODE_ENV === 'development' && (
              <p className="text-xs text-brand-muted text-center">
                Error count: {this.state.errorCount}
              </p>
            )}
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

export default ErrorBoundary;
