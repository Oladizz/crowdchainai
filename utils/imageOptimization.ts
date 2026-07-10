/**
 * Image optimization utilities for performance
 * Handles lazy loading, WebP conversion, responsive sizing
 */

/**
 * Generate responsive image srcset for different screen sizes
 * @param baseUrl - Base image URL
 * @param sizes - Array of sizes to generate (e.g., [400, 800, 1200])
 * @returns Srcset string for use in img element
 */
export const generateSrcSet = (baseUrl: string, sizes: number[] = [400, 800, 1200]): string => {
    return sizes
        .map((size) => `${baseUrl}?w=${size} ${size}w`)
        .join(', ');
};

/**
 * Generate picture element markup with WebP and fallback
 * @param imageUrl - Image URL
 * @param alt - Alt text
 * @param sizes - Responsive sizes
 * @returns Picture element markup
 */
export const generatePictureMarkup = (
    imageUrl: string,
    alt: string,
    sizes: number[] = [400, 800, 1200]
): string => {
    const srcset = generateSrcSet(imageUrl, sizes);
    const webpSrcset = generateSrcSet(
        imageUrl.replace(/\.(jpg|jpeg|png)$/, '.webp'),
        sizes
    );

    return `
        <picture>
            <source srcset="${webpSrcset}" type="image/webp">
            <source srcset="${srcset}" type="image/jpeg">
            <img src="${imageUrl}" alt="${alt}" loading="lazy" />
        </picture>
    `;
};

/**
 * Intersection Observer for lazy loading images
 */
export const setupLazyLoading = (): IntersectionObserver => {
    const imageObserver = new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
            if (entry.isIntersecting) {
                const img = entry.target as HTMLImageElement;

                // Load actual image
                if (img.dataset.src) {
                    img.src = img.dataset.src;
                }

                // Load srcset if available
                if (img.dataset.srcset) {
                    img.srcset = img.dataset.srcset;
                }

                // Mark as loaded
                img.classList.add('loaded');
                imageObserver.unobserve(img);
            }
        });
    }, {
        rootMargin: '50px' // Start loading 50px before entering viewport
    });

    return imageObserver;
};

/**
 * Hook for lazy loading images
 */
export const useLazyImages = (): void => {
    React.useEffect(() => {
        const observer = setupLazyLoading();
        const lazyImages = document.querySelectorAll('img[data-src]');

        lazyImages.forEach((img) => {
            observer.observe(img);
        });

        return () => {
            lazyImages.forEach((img) => {
                observer.unobserve(img);
            });
        };
    }, []);
};

/**
 * Calculate optimal image dimensions for a container
 * @param containerWidth - Width of container in pixels
 * @param aspectRatio - Image aspect ratio (width/height)
 * @returns Object with width and height
 */
export const calculateOptimalDimensions = (
    containerWidth: number,
    aspectRatio: number = 16 / 9
): { width: number; height: number } => {
    const dpr = window.devicePixelRatio || 1;
    const optimalWidth = Math.ceil(containerWidth * dpr);

    return {
        width: optimalWidth,
        height: Math.ceil(optimalWidth / aspectRatio)
    };
};

/**
 * Convert image to WebP format (if supported)
 * @param imageUrl - Image URL
 * @returns WebP URL or original URL if not supported
 */
export const convertToWebP = (imageUrl: string): string => {
    const supportsWebP = document.createElement('canvas').toDataURL('image/webp').indexOf('image/webp') === 5;
    if (!supportsWebP) return imageUrl;

    return imageUrl.replace(/\.(jpg|jpeg|png)$/i, '.webp');
};

/**
 * Image loading states for better UX
 */
export enum ImageLoadState {
    IDLE = 'idle',
    LOADING = 'loading',
    SUCCESS = 'success',
    ERROR = 'error'
}

/**
 * Hook for managing image loading state
 */
export const useImageLoad = (): {
    state: ImageLoadState;
    onLoad: () => void;
    onError: () => void;
} => {
    const [state, setState] = React.useState<ImageLoadState>(ImageLoadState.IDLE);

    const onLoad = () => setState(ImageLoadState.SUCCESS);
    const onError = () => setState(ImageLoadState.ERROR);

    return { state, onLoad, onError };
};

// Re-export React for hooks
import React from 'react';

export default {
    generateSrcSet,
    generatePictureMarkup,
    setupLazyLoading,
    useLazyImages,
    calculateOptimalDimensions,
    convertToWebP,
    ImageLoadState,
    useImageLoad
};
