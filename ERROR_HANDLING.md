# Error Handling & Monitoring Guide

## Overview

CrowdChain implements comprehensive error handling and monitoring across all layers:
- **Frontend**: React Error Boundaries, try-catch blocks
- **Network**: Retry logic, timeout handling, offline detection
- **Blockchain**: Contract error handling, transaction monitoring
- **Logging**: Centralized error logging with Sentry integration

---

## Error Boundary Component

### Purpose
Catches React component rendering errors and displays graceful fallbacks.

### Usage

The app is automatically wrapped with `ErrorBoundary` at the root level in `App.tsx`.

For page-level error boundaries, wrap specific sections:

```tsx
import ErrorBoundary from './components/ErrorBoundary';

<ErrorBoundary>
  <YourComponent />
</ErrorBoundary>
```

### Features
- Catches unhandled React errors
- Displays user-friendly error message
- Provides "Try Again" and "Go Home" buttons
- Logs errors to Sentry in production
- Shows error details in development mode
- Tracks error count for debugging

---

## Error Logger Service

### Purpose
Centralized error logging, severity classification, and external service integration.

### Usage

```tsx
import errorLogger, { ErrorSeverity } from '../services/errorLogger';

// Log an error
errorLogger.log({
  message: 'Failed to upload image',
  severity: ErrorSeverity.HIGH,
  metadata: { fileSize: 1024, mimeType: 'image/jpeg' },
});

// Get error history
const history = errorLogger.getHistory();

// Get errors by severity
const criticalErrors = errorLogger.getErrorsBySeverity(ErrorSeverity.CRITICAL);

// Get statistics
const stats = errorLogger.getStats();
// { total: 5, critical: 0, high: 2, medium: 1, low: 2 }

// Export for debugging
const json = errorLogger.exportHistory();
```

### Severity Levels

- **CRITICAL**: System-level failures, blockchain errors, contract failures
- **HIGH**: Network errors, failed transactions, auth failures
- **MEDIUM**: Validation errors, warnings, deprecated features
- **LOW**: Info-level events, minor issues

### Auto-Detected Errors
The ErrorLogger automatically catches:
- Uncaught global errors
- Unhandled promise rejections
- Network timeouts
- Blockchain transaction failures

---

## Image Upload Error Handling

### Error Types

All image upload errors inherit from `ImageUploadError`:

```tsx
import { ImageUploadError } from '../utils/imageUpload';

try {
  await uploadImageToCloudflare(file);
} catch (error) {
  if (error instanceof ImageUploadError) {
    // error.code: 'VALIDATION' | 'COMPRESSION' | 'UPLOAD' | 'TIMEOUT' | 'NETWORK'
    // error.isRetryable: boolean
    // error.message: string
  }
}
```

### Retry Logic

Image uploads automatically retry up to 3 times with exponential backoff:
- 1st retry: 1 second delay
- 2nd retry: 2 second delay
- 3rd retry: 4 second delay

Only retryable errors (network, timeout, server errors) are retried.

---

## Blockchain Error Handling

### Smart Contract Errors

When submitting transactions, catch and handle contract errors:

```tsx
try {
  const tx = await contract.fundProject(projectId, { value });
  await tx.wait();
} catch (error) {
  if (error.code === 'ACTION_REJECTED' || error.code === 4001) {
    addToast('Transaction rejected in wallet', 'error');
  } else if (error.code === 'INSUFFICIENT_FUNDS') {
    addToast('Insufficient funds', 'error');
  } else {
    errorLogger.log({
      message: `Transaction failed: ${error.message}`,
      severity: ErrorSeverity.CRITICAL,
      metadata: { projectId, errorCode: error.code },
    });
  }
}
```

### Common Errors

| Error | Cause | Solution |
|-------|-------|----------|
| `ACTION_REJECTED` | User canceled transaction | Ask user to try again |
| `INSUFFICIENT_FUNDS` | Not enough ETH/tokens | Check wallet balance |
| `REVERT` | Contract condition failed | Check contract requirements |
| `TIMEOUT` | RPC endpoint slow | Retry or switch endpoint |
| `NETWORK_ERROR` | No internet connection | Check connection |

---

## Network Error Handling

### Fetch with Retry

```tsx
import { retryFetch } from '../utils/fetch';

try {
  const response = await retryFetch('/api/projects', {
    maxRetries: 3,
    timeout: 30000,
  });
} catch (error) {
  errorLogger.log({
    message: 'Failed to fetch projects',
    severity: ErrorSeverity.HIGH,
    metadata: { error: error.message },
  });
}
```

### Timeout Handling

All network requests include timeout handling:
- Image upload: 60 seconds
- API calls: 30 seconds
- WebSocket: 5 minutes

---

## User-Facing Error Messages

### Best Practices

1. **Be specific**: "Failed to upload image: File exceeds 10MB" vs "Error"
2. **Suggest action**: "Please check your connection and try again"
3. **Avoid jargon**: "Invalid image format" vs "MIME type mismatch"
4. **Be empathetic**: "Oops! Something went wrong" vs "FATAL ERROR"

### Common Messages

| Scenario | Message |
|----------|---------|
| Network error | "Network error. Please check your connection and try again." |
| Validation error | "Invalid image: File size exceeds maximum of 10MB" |
| Compression error | "Failed to process image: Canvas error" |
| Upload timeout | "Upload took too long. Please check your connection and try again." |
| Contract error | "Transaction failed. Please check your wallet and try again." |

---

## Sentry Integration (Production)

### Setup

1. Create Sentry account at https://sentry.io
2. Create JavaScript project
3. Add DSN to `.env.local`:
   ```
   VITE_SENTRY_DSN=https://key@sentry.io/projectid
   ```

### Features

- Real-time error notifications
- Error aggregation and grouping
- Performance monitoring
- Release tracking
- Sourcemap upload for minified code

### Accessing Errors

All high-severity errors in production are automatically sent to Sentry within seconds. View them at https://sentry.io/projects/crowdchain/.

---

## Monitoring & Alerts

### Key Metrics

Track in your monitoring dashboard:
- **Error Rate**: % of requests failing
- **MTTR**: Mean Time To Recovery
- **Critical Errors**: Count of critical errors per day
- **Upload Success Rate**: % of successful image uploads

### Alert Thresholds

Set alerts for:
- ⚠️ 5+ critical errors per hour
- ⚠️ Network error rate > 5%
- ⚠️ Average response time > 5s
- ⚠️ Blockchain transaction failure rate > 10%

---

## Debugging Tips

### Development Mode

1. Check browser console for error logs
2. Use DevTools to inspect error boundary
3. Access error history:
   ```js
   // In browser console
   import errorLogger from './services/errorLogger';
   console.table(errorLogger.getHistory());
   console.table(errorLogger.getStats());
   ```

4. Export error history for analysis:
   ```js
   const json = errorLogger.exportHistory();
   copy(json); // Copy to clipboard
   ```

### Production Debugging

1. Check Sentry dashboard for error trends
2. Reproduce locally using error details from Sentry
3. Check network tab for failed requests
4. Review blockchain transaction hashes on explorer

---

## Testing Error Scenarios

### Simulate Errors

```tsx
// Force an error in component
if (process.env.NODE_ENV === 'development') {
  if (window.location.hash.includes('test-error')) {
    throw new Error('Test error');
  }
}

// Test in URL: http://localhost:3002#?test-error
```

### Mock Network Failures

```tsx
// In Chrome DevTools > Network tab
// Throttle to offline to test network error handling
```

### Test Image Upload Errors

```tsx
// Upload file > 10MB to trigger validation error
// Upload corrupted file to trigger compression error
// Go offline during upload to trigger network error
```

---

## Best Practices

✅ **DO:**
- Wrap async operations in try-catch
- Use specific error types
- Log with appropriate severity
- Provide user-friendly messages
- Test error scenarios before deploy

❌ **DON'T:**
- Swallow errors silently
- Log sensitive data (passwords, keys)
- Display technical error messages to users
- Flood error logs with repeated errors
- Ignore blockchain errors

---

## Troubleshooting

### Errors Not Appearing in Sentry

1. Check DSN is set in `.env.local`
2. Verify error severity is HIGH or CRITICAL
3. Check browser console for send failures
4. Ensure Sentry project exists and is active

### Too Many Duplicate Errors

- Implement error deduplication
- Add debouncing for repeated errors
- Check for infinite loops in error handlers

### Performance Impact

- Error logging adds < 1ms per error
- Sentry beacon is non-blocking
- Error boundary doesn't block rendering

---

## Support & Resources

- **Error Boundary Docs**: https://react.dev/reference/react/Component#catching-rendering-errors-with-an-error-boundary
- **Sentry Docs**: https://docs.sentry.io/platforms/javascript/
- **Network Error Docs**: https://developer.mozilla.org/en-US/docs/Web/API/Fetch_API

---

*Last Updated: 2026-07-10*
