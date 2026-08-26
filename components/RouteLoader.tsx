import React from 'react';

/**
 * Loading component for route-based code splitting
 * Displayed while lazy-loaded pages are being fetched
 */
export const RouteLoader: React.FC = () => {
    return (
        <div className="flex items-center justify-center min-h-screen">
            <div className="flex flex-col items-center gap-4">
                {/* Animated spinner */}
                <div className="relative w-12 h-12">
                    <div className="absolute inset-0 rounded-full border-4 border-gray-200 dark:border-gray-700" />
                    <div className="absolute inset-0 rounded-full border-4 border-transparent border-t-cyan-400 dark:border-t-cyan-300 animate-spin" />
                </div>
                <p className="text-gray-600 dark:text-gray-400 text-sm font-medium">
                    Loading page...
                </p>
            </div>
        </div>
    );
};

export default RouteLoader;
