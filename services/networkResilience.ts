/**
 * Network resilience utilities for blockchain and API calls
 * Handles retries, offline detection, error classification
 */

import { performanceMonitor } from './performanceMonitor';

/**
 * Blockchain-specific errors
 */
export enum BlockchainErrorType {
    // Network errors
    RPC_UNREACHABLE = 'RPC_UNREACHABLE',
    NETWORK_UNAVAILABLE = 'NETWORK_UNAVAILABLE',
    PROVIDER_ERROR = 'PROVIDER_ERROR',

    // Transaction errors
    INSUFFICIENT_FUNDS = 'INSUFFICIENT_FUNDS',
    GAS_ESTIMATION_FAILED = 'GAS_ESTIMATION_FAILED',
    TRANSACTION_FAILED = 'TRANSACTION_FAILED',
    REVERT = 'REVERT',
    NONCE_TOO_LOW = 'NONCE_TOO_LOW',

    // Contract errors
    CALL_REVERT = 'CALL_REVERT',
    INVALID_CONTRACT = 'INVALID_CONTRACT',

    // Other
    UNKNOWN = 'UNKNOWN',
    USER_REJECTED = 'USER_REJECTED'
}

/**
 * Classify blockchain errors for retry logic
 */
export const classifyBlockchainError = (error: Error): BlockchainErrorType => {
    const message = error.message.toLowerCase();

    if (message.includes('insufficient funds')) return BlockchainErrorType.INSUFFICIENT_FUNDS;
    if (message.includes('nonce too low')) return BlockchainErrorType.NONCE_TOO_LOW;
    if (message.includes('gas estimation')) return BlockchainErrorType.GAS_ESTIMATION_FAILED;
    if (message.includes('reverted') || message.includes('revert')) return BlockchainErrorType.REVERT;
    if (message.includes('user rejected')) return BlockchainErrorType.USER_REJECTED;
    if (message.includes('call revert')) return BlockchainErrorType.CALL_REVERT;
    if (message.includes('invalid contract')) return BlockchainErrorType.INVALID_CONTRACT;
    if (message.includes('econnrefused') || message.includes('unreachable')) return BlockchainErrorType.RPC_UNREACHABLE;
    if (message.includes('fetch failed') || message.includes('network')) return BlockchainErrorType.NETWORK_UNAVAILABLE;

    return BlockchainErrorType.UNKNOWN;
};

/**
 * Determine if error is retryable
 */
export const isRetryableBlockchainError = (errorType: BlockchainErrorType): boolean => {
    const nonRetryableErrors = [
        BlockchainErrorType.INSUFFICIENT_FUNDS,
        BlockchainErrorType.USER_REJECTED,
        BlockchainErrorType.INVALID_CONTRACT,
        BlockchainErrorType.REVERT,
        BlockchainErrorType.CALL_REVERT
    ];
    return !nonRetryableErrors.includes(errorType);
};

/**
 * Retry options for blockchain operations
 */
export interface RetryOptions {
    maxRetries: number;
    initialDelayMs: number;
    maxDelayMs: number;
    backoffMultiplier: number;
}

const DEFAULT_RETRY_OPTIONS: RetryOptions = {
    maxRetries: 3,
    initialDelayMs: 1000,
    maxDelayMs: 30000,
    backoffMultiplier: 2
};

/**
 * Execute blockchain operation with retry logic
 */
export const executeWithRetry = async <T>(
    operation: () => Promise<T>,
    operationName: string = 'BlockchainOp',
    options: Partial<RetryOptions> = {}
): Promise<T> => {
    const retryOptions = { ...DEFAULT_RETRY_OPTIONS, ...options };
    let lastError: Error | null = null;
    let delay = retryOptions.initialDelayMs;

    for (let attempt = 0; attempt <= retryOptions.maxRetries; attempt++) {
        try {
            performanceMonitor.mark(`${operationName}_attempt_${attempt}`);
            const result = await operation();
            performanceMonitor.mark(`${operationName}_complete`);
            performanceMonitor.measure(
                `${operationName}_duration`,
                `${operationName}_attempt_${attempt}`,
                `${operationName}_complete`
            );
            return result;
        } catch (error) {
            lastError = error instanceof Error ? error : new Error(String(error));
            const errorType = classifyBlockchainError(lastError);

            // Don't retry non-retryable errors
            if (!isRetryableBlockchainError(errorType)) {
                throw lastError;
            }

            // Don't retry if we've exhausted attempts
            if (attempt >= retryOptions.maxRetries) {
                break;
            }

            console.warn(
                `[${operationName}] Attempt ${attempt + 1} failed (${errorType}), retrying in ${delay}ms...`,
                lastError.message
            );

            // Wait before retrying
            await new Promise((resolve) => setTimeout(resolve, delay));

            // Exponential backoff
            delay = Math.min(
                delay * retryOptions.backoffMultiplier,
                retryOptions.maxDelayMs
            );
        }
    }

    // All retries exhausted
    const finalError = lastError || new Error(`${operationName} failed after ${retryOptions.maxRetries} retries`);
    console.error(`[${operationName}] All retries exhausted:`, finalError);
    throw finalError;
};

/**
 * Detect if browser is online
 */
export const isOnline = (): boolean => {
    return navigator.onLine && typeof window !== 'undefined';
};

/**
 * Wait for network connectivity
 */
export const waitForNetworkConnectivity = (timeoutMs: number = 30000): Promise<void> => {
    return new Promise((resolve, reject) => {
        if (isOnline()) {
            resolve();
            return;
        }

        const handleOnline = () => {
            cleanup();
            resolve();
        };

        const timeout = setTimeout(() => {
            cleanup();
            reject(new Error('Network connectivity timeout'));
        }, timeoutMs);

        const cleanup = () => {
            window.removeEventListener('online', handleOnline);
            clearTimeout(timeout);
        };

        window.addEventListener('online', handleOnline);
    });
};

/**
 * Queue for storing operations while offline
 */
export class OperationQueue {
    private queue: Array<{
        id: string;
        operation: () => Promise<any>;
        timestamp: number;
        retries: number;
    }> = [];

    private processing = false;

    /**
     * Add operation to queue
     */
    enqueue(id: string, operation: () => Promise<any>): void {
        this.queue.push({
            id,
            operation,
            timestamp: Date.now(),
            retries: 0
        });

        // Try to process queue if online
        if (isOnline()) {
            this.process();
        }
    }

    /**
     * Remove operation from queue
     */
    dequeue(id: string): void {
        this.queue = this.queue.filter((item) => item.id !== id);
    }

    /**
     * Get queue size
     */
    size(): number {
        return this.queue.length;
    }

    /**
     * Process queued operations
     */
    async process(): Promise<void> {
        if (this.processing || this.queue.length === 0) {
            return;
        }

        this.processing = true;

        while (this.queue.length > 0 && isOnline()) {
            const item = this.queue[0];

            try {
                console.log(`[OperationQueue] Processing ${item.id}...`);
                await executeWithRetry(item.operation, item.id);
                this.queue.shift();
                console.log(`[OperationQueue] ${item.id} completed`);
            } catch (error) {
                item.retries++;
                if (item.retries >= 3) {
                    console.error(`[OperationQueue] ${item.id} failed after retries:`, error);
                    this.queue.shift();
                } else {
                    console.warn(`[OperationQueue] ${item.id} failed, will retry`);
                    break; // Stop processing, will retry later
                }
            }
        }

        this.processing = false;
    }

    /**
     * Clear all queued operations
     */
    clear(): void {
        this.queue = [];
    }

    /**
     * Get queue contents for debugging
     */
    getQueue() {
        return [...this.queue];
    }
}

/**
 * Singleton operation queue instance
 */
export const operationQueue = new OperationQueue();

/**
 * Initialize network resilience listeners
 */
export const initializeNetworkResilience = (): void => {
    window.addEventListener('online', () => {
        console.log('[NetworkResilience] Back online, processing queued operations...');
        operationQueue.process();
    });

    window.addEventListener('offline', () => {
        console.log('[NetworkResilience] Offline, future operations will be queued');
    });
};

export default {
    BlockchainErrorType,
    classifyBlockchainError,
    isRetryableBlockchainError,
    executeWithRetry,
    isOnline,
    waitForNetworkConnectivity,
    OperationQueue,
    operationQueue,
    initializeNetworkResilience
};
