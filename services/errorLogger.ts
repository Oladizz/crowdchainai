/**
 * Error Logging and Monitoring Service
 * Handles centralized error tracking, logging, and reporting
 */

export enum ErrorSeverity {
  LOW = 'low',
  MEDIUM = 'medium',
  HIGH = 'high',
  CRITICAL = 'critical',
}

export interface ErrorContext {
  userId?: string;
  userAgent?: string;
  url?: string;
  timestamp?: string;
  environment?: string;
  sessionId?: string;
  metadata?: Record<string, any>;
}

export interface LoggedError {
  id: string;
  message: string;
  stack?: string;
  severity: ErrorSeverity;
  context: ErrorContext;
  timestamp: string;
}

class ErrorLogger {
  private errors: LoggedError[] = [];
  private maxErrors = 100; // Keep last 100 errors in memory
  private sentryDsn?: string;
  private sessionId: string;

  constructor() {
    this.sessionId = this.generateSessionId();
    this.sentryDsn = process.env.VITE_SENTRY_DSN;
    this.initializeErrorHandlers();
  }

  /**
   * Initialize global error handlers
   */
  private initializeErrorHandlers() {
    // Handle uncaught errors
    window.addEventListener('error', (event) => {
      this.log({
        message: event.message || 'Uncaught Error',
        stack: event.filename ? `${event.filename}:${event.lineno}:${event.colno}` : undefined,
        severity: ErrorSeverity.HIGH,
      });
    });

    // Handle unhandled promise rejections
    window.addEventListener('unhandledrejection', (event) => {
      const reason = event.reason;
      this.log({
        message: reason?.message || 'Unhandled Promise Rejection',
        stack: reason?.stack,
        severity: ErrorSeverity.HIGH,
      });
    });
  }

  /**
   * Generate unique session ID
   */
  private generateSessionId(): string {
    return `session-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  }

  /**
   * Log an error
   */
  public log(error: {
    message: string;
    stack?: string;
    severity?: ErrorSeverity;
    metadata?: Record<string, any>;
  }) {
    const errorId = `error-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
    const severity = error.severity || this.calculateSeverity(error.message);

    const loggedError: LoggedError = {
      id: errorId,
      message: error.message,
      stack: error.stack,
      severity,
      context: {
        userId: this.getUserId(),
        userAgent: navigator.userAgent,
        url: window.location.href,
        timestamp: new Date().toISOString(),
        environment: process.env.NODE_ENV,
        sessionId: this.sessionId,
        metadata: error.metadata,
      },
      timestamp: new Date().toISOString(),
    };

    // Store in memory
    this.errors.push(loggedError);
    if (this.errors.length > this.maxErrors) {
      this.errors.shift();
    }

    // Log to console in development
    if (process.env.NODE_ENV === 'development') {
      console.error(`[${severity.toUpperCase()}]`, error.message);
      if (error.stack) console.error(error.stack);
    }

    // Send to external service
    if (severity === ErrorSeverity.HIGH || severity === ErrorSeverity.CRITICAL) {
      this.sendToService(loggedError);
    }

    return errorId;
  }

  /**
   * Calculate error severity based on message
   */
  private calculateSeverity(message: string): ErrorSeverity {
    const lowerMsg = message.toLowerCase();

    if (
      lowerMsg.includes('critical') ||
      lowerMsg.includes('fatal') ||
      lowerMsg.includes('network') ||
      lowerMsg.includes('blockchain') ||
      lowerMsg.includes('contract')
    ) {
      return ErrorSeverity.CRITICAL;
    }

    if (
      lowerMsg.includes('error') ||
      lowerMsg.includes('failed') ||
      lowerMsg.includes('cannot') ||
      lowerMsg.includes('invalid')
    ) {
      return ErrorSeverity.HIGH;
    }

    if (lowerMsg.includes('warning') || lowerMsg.includes('deprecated')) {
      return ErrorSeverity.MEDIUM;
    }

    return ErrorSeverity.LOW;
  }

  /**
   * Send error to external service (Sentry, LogRocket, etc.)
   */
  private sendToService(error: LoggedError) {
    if (!this.sentryDsn) return;

    try {
      // Sentry DSN format: https://key@sentry.io/projectid
      const payload = {
        event_id: error.id,
        message: error.message,
        level: error.severity,
        environment: error.context.environment,
        platform: 'javascript',
        timestamp: error.timestamp,
        tags: {
          session_id: error.context.sessionId,
        },
        contexts: {
          browser: {
            name: navigator.userAgent,
          },
        },
        extra: error.context.metadata,
      };

      // Send asynchronously using navigator.sendBeacon for reliability
      const dsn = new URL(this.sentryDsn);
      const endpoint = `${dsn.protocol}//${dsn.host}/api/${dsn.pathname.split('/').pop()}/store/`;

      navigator.sendBeacon(endpoint, JSON.stringify(payload));
    } catch (e) {
      console.error('Failed to send error to service:', e);
    }
  }

  /**
   * Get user ID from context
   */
  private getUserId(): string | undefined {
    // Try to get from localStorage or context
    try {
      return localStorage.getItem('walletAddress') || undefined;
    } catch {
      return undefined;
    }
  }

  /**
   * Get error history
   */
  public getHistory(): LoggedError[] {
    return [...this.errors];
  }

  /**
   * Get errors by severity
   */
  public getErrorsBySeverity(severity: ErrorSeverity): LoggedError[] {
    return this.errors.filter((e) => e.severity === severity);
  }

  /**
   * Clear error history
   */
  public clearHistory() {
    this.errors = [];
  }

  /**
   * Get error statistics
   */
  public getStats() {
    return {
      total: this.errors.length,
      critical: this.errors.filter((e) => e.severity === ErrorSeverity.CRITICAL).length,
      high: this.errors.filter((e) => e.severity === ErrorSeverity.HIGH).length,
      medium: this.errors.filter((e) => e.severity === ErrorSeverity.MEDIUM).length,
      low: this.errors.filter((e) => e.severity === ErrorSeverity.LOW).length,
    };
  }

  /**
   * Export error history as JSON
   */
  public exportHistory(): string {
    return JSON.stringify(
      {
        sessionId: this.sessionId,
        exportedAt: new Date().toISOString(),
        errors: this.errors,
        stats: this.getStats(),
      },
      null,
      2
    );
  }
}

// Create singleton instance
const errorLogger = new ErrorLogger();

/**
 * Hook for React components to use error logger
 */
export function useErrorLogger() {
  return errorLogger;
}

export default errorLogger;
