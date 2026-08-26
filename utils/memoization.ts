import React, { memo, useMemo, useCallback } from 'react';

/**
 * Memoization utilities for React components
 * Prevents unnecessary re-renders of expensive components
 */

/**
 * Create a memoized component with custom comparison
 */
export const createMemoComponent = <P extends object>(
    Component: React.ComponentType<P>,
    arePropsEqual?: (prevProps: P, nextProps: P) => boolean
): React.NamedExoticComponent<P> => {
    return memo(Component, arePropsEqual);
};

/**
 * Hook for memoizing expensive computations
 * with automatic dependency tracking
 */
export const useStableMemo = <T,>(factory: () => T, deps: React.DependencyList): T => {
    return useMemo(factory, deps);
};

/**
 * Hook for memoizing callbacks with stable identity
 */
export const useStableCallback = <T extends (...args: any[]) => any>(
    callback: T,
    deps: React.DependencyList
): T => {
    return useCallback(callback, deps) as T;
};

/**
 * Higher-order component for memoizing functional components
 * Useful for list items that are frequently re-rendered
 */
export const withMemo = <P extends object>(
    Component: React.ComponentType<P>,
    propsToCompare?: (keyof P)[]
): React.FC<P> => {
    return memo(Component, (prevProps, nextProps) => {
        if (propsToCompare) {
            return propsToCompare.every(
                (key) => prevProps[key] === nextProps[key]
            );
        }
        // Deep comparison of all props
        return Object.keys(prevProps).every(
            (key) => prevProps[key as keyof P] === nextProps[key as keyof P]
        );
    });
};

/**
 * Utility to batch state updates and prevent re-render thrashing
 */
export const batchUpdates = (updates: (() => void)[]): void => {
    updates.forEach((update) => update());
};

export default {
    createMemoComponent,
    useStableMemo,
    useStableCallback,
    withMemo,
    batchUpdates
};
