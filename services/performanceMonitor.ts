/**
 * Performance monitoring and metrics collection
 * Tracks Web Vitals, page load times, and custom metrics
 */

export interface PerformanceMetrics {
    // Core Web Vitals
    LCP?: number; // Largest Contentful Paint
    FID?: number; // First Input Delay (deprecated, using INP)
    INP?: number; // Interaction to Next Paint
    CLS?: number; // Cumulative Layout Shift
    TTFB?: number; // Time to First Byte

    // Navigation Timing
    navigationStart?: number;
    responseStart?: number;
    domInteractive?: number;
    domContentLoaded?: number;
    loadComplete?: number;

    // Custom metrics
    [key: string]: number | undefined;
}

/**
 * Singleton for collecting performance metrics
 */
class PerformanceMonitor {
    private static instance: PerformanceMonitor;
    private metrics: PerformanceMetrics = {};
    private observers: PerformanceObserverCallback[] = [];

    private constructor() {
        this.initializeWebVitals();
    }

    static getInstance(): PerformanceMonitor {
        if (!PerformanceMonitor.instance) {
            PerformanceMonitor.instance = new PerformanceMonitor();
        }
        return PerformanceMonitor.instance;
    }

    /**
     * Initialize Web Vitals tracking
     */
    private initializeWebVitals(): void {
        // Track LCP (Largest Contentful Paint)
        if ('PerformanceObserver' in window) {
            try {
                const lcpObserver = new PerformanceObserver((list) => {
                    const entries = list.getEntries();
                    const lastEntry = entries[entries.length - 1];
                    this.metrics.LCP = lastEntry.renderTime || lastEntry.loadTime;
                });
                lcpObserver.observe({ entryTypes: ['largest-contentful-paint'] });
            } catch (e) {
                console.warn('LCP observer failed:', e);
            }

            // Track CLS (Cumulative Layout Shift)
            try {
                const clsObserver = new PerformanceObserver((list) => {
                    for (const entry of list.getEntries()) {
                        if (!(entry as any).hadRecentInput) {
                            this.metrics.CLS = (this.metrics.CLS || 0) + (entry as any).value;
                        }
                    }
                });
                clsObserver.observe({ entryTypes: ['layout-shift'] });
            } catch (e) {
                console.warn('CLS observer failed:', e);
            }

            // Track INP (Interaction to Next Paint)
            try {
                const inpObserver = new PerformanceObserver((list) => {
                    let maxINP = 0;
                    for (const entry of list.getEntries()) {
                        maxINP = Math.max(maxINP, (entry as any).duration);
                    }
                    this.metrics.INP = maxINP;
                });
                inpObserver.observe({ entryTypes: ['event'] });
            } catch (e) {
                console.warn('INP observer failed:', e);
            }
        }

        // Collect Navigation Timing data
        if ('PerformanceTiming' in window) {
            window.addEventListener('load', () => {
                setTimeout(() => {
                    const timing = performance.timing;
                    this.metrics.navigationStart = timing.navigationStart;
                    this.metrics.responseStart = timing.responseStart;
                    this.metrics.domInteractive = timing.domInteractive;
                    this.metrics.domContentLoaded = timing.domContentLoaded;
                    this.metrics.loadComplete = timing.loadEventEnd;
                    this.metrics.TTFB = timing.responseStart - timing.navigationStart;

                    this.notifyObservers();
                }, 0);
            });
        }
    }

    /**
     * Record a custom metric
     */
    recordMetric(name: string, value: number): void {
        this.metrics[name] = value;
    }

    /**
     * Get all collected metrics
     */
    getMetrics(): PerformanceMetrics {
        return { ...this.metrics };
    }

    /**
     * Get a specific metric
     */
    getMetric(name: keyof PerformanceMetrics): number | undefined {
        return this.metrics[name];
    }

    /**
     * Register callback for metric updates
     */
    onMetricsUpdate(callback: PerformanceObserverCallback): void {
        this.observers.push(callback);
    }

    /**
     * Notify all observers of metric updates
     */
    private notifyObservers(): void {
        this.observers.forEach((callback) => callback(this.metrics));
    }

    /**
     * Calculate page load time
     */
    getPageLoadTime(): number {
        if (!this.metrics.loadComplete || !this.metrics.navigationStart) {
            return 0;
        }
        return this.metrics.loadComplete - this.metrics.navigationStart;
    }

    /**
     * Report metrics to analytics service
     */
    reportMetrics(url: string): void {
        const metrics = this.getMetrics();
        const payload = JSON.stringify(metrics);

        // Use sendBeacon for reliability (doesn't require fetch promise)
        if (navigator.sendBeacon) {
            navigator.sendBeacon(url, payload);
        } else {
            // Fallback to fetch if sendBeacon unavailable
            fetch(url, {
                method: 'POST',
                body: payload,
                keepalive: true
            }).catch(() => {
                console.warn('Failed to report metrics');
            });
        }
    }

    /**
     * Get performance score (0-100)
     * Based on Web Vitals thresholds
     */
    getPerformanceScore(): number {
        let score = 100;

        // LCP: Good < 2.5s, Needs Improvement < 4s
        if (this.metrics.LCP) {
            if (this.metrics.LCP > 4000) score -= 30;
            else if (this.metrics.LCP > 2500) score -= 15;
        }

        // CLS: Good < 0.1, Needs Improvement < 0.25
        if (this.metrics.CLS) {
            if (this.metrics.CLS > 0.25) score -= 30;
            else if (this.metrics.CLS > 0.1) score -= 15;
        }

        // INP: Good < 200ms, Needs Improvement < 500ms
        if (this.metrics.INP) {
            if (this.metrics.INP > 500) score -= 30;
            else if (this.metrics.INP > 200) score -= 15;
        }

        // TTFB: Good < 600ms
        if (this.metrics.TTFB) {
            if (this.metrics.TTFB > 1800) score -= 20;
            else if (this.metrics.TTFB > 600) score -= 10;
        }

        return Math.max(0, score);
    }

    /**
     * Mark custom timing point
     */
    mark(name: string): void {
        if ('performance' in window && 'mark' in performance) {
            performance.mark(name);
        }
    }

    /**
     * Measure time between two marks
     */
    measure(name: string, startMark: string, endMark: string): void {
        if ('performance' in window && 'measure' in performance) {
            try {
                const measure = performance.measure(name, startMark, endMark);
                this.recordMetric(name, measure.duration);
            } catch (e) {
                console.warn(`Measure failed: ${name}`, e);
            }
        }
    }
}

type PerformanceObserverCallback = (metrics: PerformanceMetrics) => void;

// Export singleton instance
export const performanceMonitor = PerformanceMonitor.getInstance();

export default performanceMonitor;
