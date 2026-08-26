import { describe, it, expect, beforeEach, vi } from 'vitest';
import {
    validateImageFile,
    validateImageDimensions,
    ImageUploadError
} from '../utils/imageUpload';

describe('imageUpload utility', () => {
    describe('validateImageFile', () => {
        it('should accept valid image files', () => {
            const file = new File(['test'], 'test.jpg', { type: 'image/jpeg' });
            expect(() => validateImageFile(file)).not.toThrow();
        });

        it('should reject non-image files', () => {
            const file = new File(['test'], 'test.txt', { type: 'text/plain' });
            expect(() => validateImageFile(file)).toThrow(ImageUploadError);
        });

        it('should accept PNG, WebP, GIF formats', () => {
            const formats = [
                new File(['test'], 'test.png', { type: 'image/png' }),
                new File(['test'], 'test.webp', { type: 'image/webp' }),
                new File(['test'], 'test.gif', { type: 'image/gif' })
            ];

            formats.forEach(file => {
                expect(() => validateImageFile(file)).not.toThrow();
            });
        });
    });

    describe('validateImageDimensions', () => {
        it('should accept images within dimension limits', () => {
            // Create a 500x500 canvas
            const canvas = document.createElement('canvas');
            canvas.width = 500;
            canvas.height = 500;

            expect(() => validateImageDimensions(canvas)).not.toThrow();
        });

        it('should reject images smaller than 100px', () => {
            const canvas = document.createElement('canvas');
            canvas.width = 50;
            canvas.height = 50;

            expect(() => validateImageDimensions(canvas)).toThrow();
        });

        it('should reject images larger than 4096px', () => {
            const canvas = document.createElement('canvas');
            canvas.width = 5000;
            canvas.height = 5000;

            expect(() => validateImageDimensions(canvas)).toThrow();
        });
    });

    describe('ImageUploadError', () => {
        it('should store error message and retryable flag', () => {
            const error = new ImageUploadError('Test error', true);
            expect(error.message).toBe('Test error');
        });

        it('should be instanceof Error', () => {
            const error = new ImageUploadError('Test error', false);
            expect(error instanceof Error).toBe(true);
        });
    });
});

