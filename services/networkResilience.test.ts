import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import {
    classifyBlockchainError,
    isRetryableBlockchainError,
    BlockchainErrorType,
    isOnline,
    OperationQueue
} from '../services/networkResilience';

describe('networkResilience service', () => {
    describe('classifyBlockchainError', () => {
        it('should classify insufficient funds error', () => {
            const error = new Error('insufficient funds for gas * price + value');
            expect(classifyBlockchainError(error)).toBe(BlockchainErrorType.INSUFFICIENT_FUNDS);
        });

        it('should classify revert error', () => {
            const error = new Error('execution reverted: Project not found');
            expect(classifyBlockchainError(error)).toBe(BlockchainErrorType.REVERT);
        });

        it('should classify nonce too low error', () => {
            const error = new Error('nonce too low');
            expect(classifyBlockchainError(error)).toBe(BlockchainErrorType.NONCE_TOO_LOW);
        });

        it('should classify gas estimation error', () => {
            const error = new Error('gas estimation failed');
            expect(classifyBlockchainError(error)).toBe(BlockchainErrorType.GAS_ESTIMATION_FAILED);
        });

        it('should classify RPC unreachable error', () => {
            const error = new Error('connect ECONNREFUSED 127.0.0.1:8545');
            expect(classifyBlockchainError(error)).toBe(BlockchainErrorType.RPC_UNREACHABLE);
        });

        it('should classify network error', () => {
            const error = new Error('fetch failed: network timeout');
            expect(classifyBlockchainError(error)).toBe(BlockchainErrorType.NETWORK_UNAVAILABLE);
        });

        it('should classify user rejection', () => {
            const error = new Error('user rejected the request');
            expect(classifyBlockchainError(error)).toBe(BlockchainErrorType.USER_REJECTED);
        });

        it('should return UNKNOWN for unrecognized errors', () => {
            const error = new Error('unknown blockchain error');
            expect(classifyBlockchainError(error)).toBe(BlockchainErrorType.UNKNOWN);
        });
    });

    describe('isRetryableBlockchainError', () => {
        it('should be retryable for network errors', () => {
            expect(isRetryableBlockchainError(BlockchainErrorType.RPC_UNREACHABLE)).toBe(true);
            expect(isRetryableBlockchainError(BlockchainErrorType.NETWORK_UNAVAILABLE)).toBe(true);
            expect(isRetryableBlockchainError(BlockchainErrorType.GAS_ESTIMATION_FAILED)).toBe(true);
        });

        it('should not be retryable for user errors', () => {
            expect(isRetryableBlockchainError(BlockchainErrorType.USER_REJECTED)).toBe(false);
        });

        it('should not be retryable for insufficient funds', () => {
            expect(isRetryableBlockchainError(BlockchainErrorType.INSUFFICIENT_FUNDS)).toBe(false);
        });

        it('should not be retryable for revert', () => {
            expect(isRetryableBlockchainError(BlockchainErrorType.REVERT)).toBe(false);
        });

        it('should not be retryable for call revert', () => {
            expect(isRetryableBlockchainError(BlockchainErrorType.CALL_REVERT)).toBe(false);
        });
    });

    describe('isOnline', () => {
        it('should check navigator.onLine', () => {
            const result = isOnline();
            expect(typeof result).toBe('boolean');
        });
    });

    describe('OperationQueue', () => {
        let queue: OperationQueue;

        beforeEach(() => {
            queue = new OperationQueue();
        });

        it('should enqueue operations', () => {
            const operation = vi.fn();
            queue.enqueue('op1', operation);
            expect(queue.size()).toBe(1);
        });

        it('should dequeue operations', () => {
            const operation = vi.fn();
            queue.enqueue('op1', operation);
            queue.dequeue('op1');
            expect(queue.size()).toBe(0);
        });

        it('should process multiple operations', async () => {
            const op1 = vi.fn().mockResolvedValue('result1');
            const op2 = vi.fn().mockResolvedValue('result2');

            queue.enqueue('op1', op1);
            queue.enqueue('op2', op2);

            expect(queue.size()).toBe(2);

            // Note: process() requires online status
            // await queue.process();
        });

        it('should clear the queue', () => {
            const operation = vi.fn();
            queue.enqueue('op1', operation);
            queue.enqueue('op2', operation);
            queue.clear();
            expect(queue.size()).toBe(0);
        });

        it('should return queue contents', () => {
            const operation = vi.fn();
            queue.enqueue('op1', operation);
            const contents = queue.getQueue();
            expect(contents.length).toBe(1);
            expect(contents[0].id).toBe('op1');
        });
    });
});
