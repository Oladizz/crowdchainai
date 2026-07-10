/**
 * Contract interaction utilities with error handling
 * Wraps ethers.js contract calls with retry logic and error classification
 */

import {
    executeWithRetry,
    classifyBlockchainError,
    BlockchainErrorType,
    operationQueue,
    isOnline,
    RetryOptions
} from './networkResilience';

/**
 * Transaction state for UI feedback
 */
export enum TransactionState {
    IDLE = 'idle',
    PENDING = 'pending',
    CONFIRMED = 'confirmed',
    FAILED = 'failed',
    CANCELED = 'canceled'
}

/**
 * Transaction result
 */
export interface TransactionResult {
    hash: string;
    state: TransactionState;
    receipt?: any;
    error?: string;
    errorType?: BlockchainErrorType;
}

/**
 * Safe contract call wrapper
 */
export const safeContractCall = async <T>(
    contractMethod: () => Promise<T>,
    options?: {
        methodName?: string;
        retryOptions?: Partial<RetryOptions>;
        fallbackIfOffline?: boolean;
        queueIfOffline?: string;
    }
): Promise<{ success: boolean; data?: T; error?: string; errorType?: BlockchainErrorType }> => {
    const methodName = options?.methodName || 'ContractCall';

    // If offline and queueing enabled, queue the operation
    if (!isOnline() && options?.queueIfOffline) {
        console.log(`[SafeContractCall] Offline, queueing operation: ${options.queueIfOffline}`);
        operationQueue.enqueue(options.queueIfOffline, contractMethod);
        return {
            success: false,
            error: 'Operation queued (offline)',
            errorType: BlockchainErrorType.NETWORK_UNAVAILABLE
        };
    }

    try {
        const data = await executeWithRetry(
            contractMethod,
            methodName,
            options?.retryOptions
        );

        return { success: true, data };
    } catch (error) {
        const err = error instanceof Error ? error : new Error(String(error));
        const errorType = classifyBlockchainError(err);

        console.error(`[SafeContractCall] ${methodName} failed:`, {
            errorType,
            message: err.message
        });

        return {
            success: false,
            error: err.message,
            errorType
        };
    }
};

/**
 * Execute contract write operation with transaction tracking
 */
export const executeContractWrite = async (
    transactionFn: () => Promise<any>,
    options?: {
        methodName?: string;
        onStateChange?: (state: TransactionState) => void;
        queueIfOffline?: string;
    }
): Promise<TransactionResult> => {
    const methodName = options?.methodName || 'ContractWrite';
    const onStateChange = options?.onStateChange || (() => {});

    try {
        // Check if online
        if (!isOnline()) {
            if (options?.queueIfOffline) {
                console.log(`[ExecuteContractWrite] Queueing offline operation: ${options.queueIfOffline}`);
                operationQueue.enqueue(options.queueIfOffline, transactionFn);
                return {
                    hash: '',
                    state: TransactionState.PENDING,
                    error: 'Operation queued (offline)'
                };
            }
            throw new Error('Network unavailable');
        }

        // Execute with retry
        onStateChange(TransactionState.PENDING);
        const tx = await executeWithRetry(
            transactionFn,
            methodName,
            { maxRetries: 2, initialDelayMs: 1000 } // Reduced retries for writes
        );

        // Wait for confirmation if tx object has wait method
        let receipt = null;
        if (tx && typeof tx.wait === 'function') {
            try {
                receipt = await Promise.race([
                    tx.wait(1), // Wait for 1 confirmation
                    new Promise((_, reject) =>
                        setTimeout(() => reject(new Error('Confirmation timeout')), 120000)
                    )
                ]);
                onStateChange(TransactionState.CONFIRMED);
            } catch (waitError) {
                // Timeout is non-fatal, transaction still processing
                console.warn('[ExecuteContractWrite] Confirmation timeout:', waitError);
            }
        }

        return {
            hash: tx.hash || '',
            state: receipt ? TransactionState.CONFIRMED : TransactionState.PENDING,
            receipt
        };
    } catch (error) {
        const err = error instanceof Error ? error : new Error(String(error));
        const errorType = classifyBlockchainError(err);

        // User rejected the transaction (not an error)
        if (errorType === BlockchainErrorType.USER_REJECTED) {
            onStateChange(TransactionState.CANCELED);
            return {
                hash: '',
                state: TransactionState.CANCELED,
                error: 'Transaction rejected by user',
                errorType
            };
        }

        onStateChange(TransactionState.FAILED);
        console.error(`[ExecuteContractWrite] ${methodName} failed:`, {
            errorType,
            message: err.message
        });

        return {
            hash: '',
            state: TransactionState.FAILED,
            error: err.message,
            errorType
        };
    }
};

/**
 * Safe contract read (view/pure functions)
 */
export const safeContractRead = async <T>(
    readFn: () => Promise<T>,
    options?: {
        methodName?: string;
        fallbackValue?: T;
        cacheKey?: string;
        cacheDuration?: number;
    }
): Promise<T | undefined> => {
    const methodName = options?.methodName || 'ContractRead';
    const cacheKey = options?.cacheKey;
    const cacheDuration = options?.cacheDuration || 60000; // 1 minute default

    // Check cache
    if (cacheKey) {
        const cached = localStorage.getItem(`contract_read_${cacheKey}`);
        if (cached) {
            try {
                const { value, timestamp } = JSON.parse(cached);
                if (Date.now() - timestamp < cacheDuration) {
                    return value;
                }
            } catch (e) {
                // Invalid cache entry
            }
        }
    }

    try {
        const result = await executeWithRetry(
            readFn,
            methodName,
            { maxRetries: 2, initialDelayMs: 500 }
        );

        // Cache result
        if (cacheKey) {
            try {
                localStorage.setItem(
                    `contract_read_${cacheKey}`,
                    JSON.stringify({ value: result, timestamp: Date.now() })
                );
            } catch (e) {
                console.warn('[SafeContractRead] Failed to cache result:', e);
            }
        }

        return result;
    } catch (error) {
        console.error(`[SafeContractRead] ${methodName} failed:`, error);
        return options?.fallbackValue;
    }
};

/**
 * Monitor contract events with reconnection logic
 */
export const monitorContractEvents = (
    contract: any,
    eventName: string,
    callback: (...args: any[]) => void,
    options?: {
        maxReconnectAttempts?: number;
        reconnectDelayMs?: number;
    }
): (() => void) => {
    const maxAttempts = options?.maxReconnectAttempts || 5;
    const reconnectDelay = options?.reconnectDelayMs || 5000;
    let reconnectCount = 0;
    let listener: any = null;

    const setupListener = () => {
        try {
            listener = (...args: any[]) => {
                reconnectCount = 0; // Reset on successful event
                callback(...args);
            };

            contract.on(eventName, listener);
            console.log(`[MonitorEvents] Listening to ${eventName}`);
        } catch (error) {
            console.error(`[MonitorEvents] Failed to setup listener:`, error);
        }
    };

    const handleDisconnection = () => {
        if (reconnectCount < maxAttempts) {
            reconnectCount++;
            console.warn(`[MonitorEvents] Reconnecting... (attempt ${reconnectCount}/${maxAttempts})`);
            setTimeout(() => {
                if (listener) {
                    contract.off(eventName, listener);
                }
                setupListener();
            }, reconnectDelay);
        } else {
            console.error(`[MonitorEvents] Max reconnection attempts reached`);
        }
    };

    // Setup initial listener
    setupListener();

    // Cleanup function
    return () => {
        if (listener) {
            contract.off(eventName, listener);
            console.log(`[MonitorEvents] Stopped listening to ${eventName}`);
        }
    };
};

/**
 * Wait for transaction confirmation with timeout
 */
export const waitForTransactionConfirmation = async (
    transactionHash: string,
    provider: any,
    confirmations: number = 1,
    timeoutMs: number = 300000
): Promise<any> => {
    return Promise.race([
        provider.waitForTransaction(transactionHash, confirmations),
        new Promise((_, reject) =>
            setTimeout(
                () => reject(new Error('Transaction confirmation timeout')),
                timeoutMs
            )
        )
    ]);
};

export default {
    TransactionState,
    safeContractCall,
    executeContractWrite,
    safeContractRead,
    monitorContractEvents,
    waitForTransactionConfirmation
};
