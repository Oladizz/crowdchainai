/**
 * Image Upload Utility for CrowdChain
 * Handles file validation, compression, progress tracking, and error recovery
 */

// Configuration
const WORKER_URL = process.env.VITE_IMAGE_WORKER_URL || "https://crowdchain-image-uploader.rabiuoladizz.workers.dev";
const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10MB
const MAX_IMAGE_DIMENSIONS = { width: 4096, height: 4096 };
const MIN_IMAGE_DIMENSIONS = { width: 100, height: 100 };
const ALLOWED_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
const COMPRESSION_QUALITY = 0.8;
const MAX_RETRIES = 3;
const RETRY_DELAY = 1000; // 1 second
const UPLOAD_TIMEOUT = 60000; // 60 seconds

export interface UploadProgress {
  loaded: number;
  total: number;
  percentage: number;
}

export interface ImageValidationResult {
  valid: boolean;
  errors: string[];
  warnings: string[];
}

export class ImageUploadError extends Error {
  constructor(
    message: string,
    public code: 'VALIDATION' | 'COMPRESSION' | 'UPLOAD' | 'TIMEOUT' | 'NETWORK' | 'UNKNOWN' = 'UNKNOWN',
    public isRetryable: boolean = false
  ) {
    super(message);
    this.name = 'ImageUploadError';
  }
}

/**
 * Validates image file before upload
 */
export function validateImageFile(file: File): ImageValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];

  // Check file exists
  if (!file) {
    errors.push('No file provided');
    return { valid: false, errors, warnings };
  }

  // Check file size
  if (file.size === 0) {
    errors.push('File is empty');
  } else if (file.size > MAX_FILE_SIZE) {
    errors.push(`File size (${formatBytes(file.size)}) exceeds maximum of ${formatBytes(MAX_FILE_SIZE)}`);
  } else if (file.size < 1024) {
    warnings.push('File is very small, consider uploading a higher quality image');
  }

  // Check MIME type
  if (!ALLOWED_MIME_TYPES.includes(file.type)) {
    errors.push(`File type "${file.type}" not supported. Allowed: ${ALLOWED_MIME_TYPES.join(', ')}`);
  }

  // Check filename
  if (!file.name || file.name.trim() === '') {
    errors.push('File must have a valid name');
  }

  // Check for suspicious patterns
  if (file.name.includes('..') || file.name.includes('/') || file.name.includes('\\')) {
    errors.push('File name contains invalid characters');
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
  };
}

/**
 * Loads image and validates dimensions
 */
export async function validateImageDimensions(file: File): Promise<{ width: number; height: number } | null> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();

    img.onload = () => {
      URL.revokeObjectURL(url);
      const { width, height } = img;

      if (width < MIN_IMAGE_DIMENSIONS.width || height < MIN_IMAGE_DIMENSIONS.height) {
        reject(
          new ImageUploadError(
            `Image dimensions (${width}x${height}) are below minimum (${MIN_IMAGE_DIMENSIONS.width}x${MIN_IMAGE_DIMENSIONS.height})`,
            'VALIDATION'
          )
        );
      } else if (width > MAX_IMAGE_DIMENSIONS.width || height > MAX_IMAGE_DIMENSIONS.height) {
        reject(
          new ImageUploadError(
            `Image dimensions (${width}x${height}) exceed maximum (${MAX_IMAGE_DIMENSIONS.width}x${MAX_IMAGE_DIMENSIONS.height})`,
            'VALIDATION'
          )
        );
      } else {
        resolve({ width, height });
      }
    };

    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new ImageUploadError('Failed to load image file', 'VALIDATION'));
    };

    img.src = url;
  });
}

/**
 * Compresses image using canvas
 */
export async function compressImage(
  file: File,
  onProgress?: (progress: UploadProgress) => void
): Promise<File> {
  try {
    onProgress?.({ loaded: 0, total: 100, percentage: 0 });

    // Create canvas and load image
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Failed to get canvas context');

    onProgress?.({ loaded: 20, total: 100, percentage: 20 });

    // Load and draw image
    const url = URL.createObjectURL(file);
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error('Failed to load image'));
      image.src = url;
    });

    onProgress?.({ loaded: 40, total: 100, percentage: 40 });

    // Scale image if too large
    const maxDimension = 2000;
    let { width, height } = img;
    if (width > maxDimension || height > maxDimension) {
      const ratio = Math.min(maxDimension / width, maxDimension / height);
      width *= ratio;
      height *= ratio;
    }

    canvas.width = width;
    canvas.height = height;
    ctx.drawImage(img, 0, 0, width, height);
    URL.revokeObjectURL(url);

    onProgress?.({ loaded: 60, total: 100, percentage: 60 });

    // Convert canvas to blob with quality compression
    const mimeType = file.type === 'image/png' ? 'image/png' : 'image/jpeg';
    const quality = mimeType === 'image/png' ? undefined : COMPRESSION_QUALITY;

    return new Promise((resolve, reject) => {
      canvas.toBlob(
        (blob) => {
          if (!blob) {
            reject(new ImageUploadError('Failed to compress image', 'COMPRESSION'));
            return;
          }
          onProgress?.({ loaded: 100, total: 100, percentage: 100 });
          resolve(
            new File([blob], file.name, {
              type: mimeType,
              lastModified: Date.now(),
            })
          );
        },
        mimeType,
        quality
      );
    });
  } catch (error) {
    throw new ImageUploadError(
      `Compression failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
      'COMPRESSION'
    );
  }
}

/**
 * Creates an abort controller with timeout
 */
function createTimeoutAbortController(timeout: number): AbortController {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeout);

  // Store timeoutId so we can clear it if request completes
  (controller as any).__timeoutId = timeoutId;
  return controller;
}

/**
 * Clears the timeout from abort controller
 */
function clearTimeoutAbortController(controller: AbortController): void {
  const timeoutId = (controller as any).__timeoutId;
  if (timeoutId) clearTimeout(timeoutId);
}

/**
 * Uploads image with retry logic and progress tracking
 */
export async function uploadImageToCloudflare(
  file: File,
  onProgress?: (progress: UploadProgress) => void
): Promise<string> {
  // Step 1: Validate file
  const validation = validateImageFile(file);
  if (!validation.valid) {
    throw new ImageUploadError(validation.errors.join('; '), 'VALIDATION');
  }

  // Step 2: Validate dimensions
  await validateImageDimensions(file);

  // Step 3: Compress image
  let compressedFile: File;
  try {
    compressedFile = await compressImage(file, (progress) => {
      onProgress?.({ ...progress, percentage: Math.floor(progress.percentage * 0.3) });
    });
  } catch (error) {
    if (error instanceof ImageUploadError) throw error;
    throw new ImageUploadError(`Compression failed: ${error}`, 'COMPRESSION');
  }

  // Step 4: Upload with retries
  return uploadWithRetry(compressedFile, onProgress);
}

/**
 * Uploads image with retry logic
 */
async function uploadWithRetry(
  file: File,
  onProgress?: (progress: UploadProgress) => void,
  attempt: number = 1
): Promise<string> {
  try {
    return await performUpload(file, onProgress);
  } catch (error) {
    const uploadError = error instanceof ImageUploadError ? error : new ImageUploadError(String(error), 'UPLOAD');

    if (attempt < MAX_RETRIES && uploadError.isRetryable) {
      // Wait before retry with exponential backoff
      const delay = RETRY_DELAY * Math.pow(2, attempt - 1);
      await new Promise((resolve) => setTimeout(resolve, delay));
      return uploadWithRetry(file, onProgress, attempt + 1);
    }

    throw uploadError;
  }
}

/**
 * Performs the actual upload to Cloudflare
 */
async function performUpload(
  file: File,
  onProgress?: (progress: UploadProgress) => void
): Promise<string> {
  // Step 1: Get pre-signed URL from worker
  onProgress?.({ loaded: 30, total: 100, percentage: 30 });

  const filename = `${Date.now()}-${file.name.replace(/[^a-zA-Z0-9.-]/g, '-')}`;

  let getUrlController = createTimeoutAbortController(UPLOAD_TIMEOUT);

  try {
    const getUploadUrlResponse = await fetch(WORKER_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        filename,
        contentType: file.type,
      }),
      signal: getUrlController.signal,
    });

    clearTimeoutAbortController(getUrlController);

    if (!getUploadUrlResponse.ok) {
      const errorBody = await getUploadUrlResponse.text().catch(() => 'Unknown error');
      const isRetryable = getUploadUrlResponse.status >= 500;
      throw new ImageUploadError(
        `Failed to get upload URL: ${getUploadUrlResponse.status} ${errorBody}`,
        'UPLOAD',
        isRetryable
      );
    }

    const { uploadUrl, publicUrl } = await getUploadUrlResponse.json();
    if (!uploadUrl || !publicUrl) {
      throw new ImageUploadError('Invalid response from upload URL worker', 'UPLOAD');
    }

    // Step 2: Upload file with progress tracking
    onProgress?.({ loaded: 50, total: 100, percentage: 50 });

    let uploadController = createTimeoutAbortController(UPLOAD_TIMEOUT);
    const xhr = new XMLHttpRequest();

    return new Promise((resolve, reject) => {
      xhr.upload.addEventListener('progress', (event) => {
        if (event.lengthComputable) {
          const uploadedBytes = 50 + (event.loaded / event.total) * 40; // 50-90% for upload
          onProgress?.({
            loaded: uploadedBytes,
            total: 100,
            percentage: Math.floor(uploadedBytes),
          });
        }
      });

      xhr.addEventListener('load', () => {
        clearTimeoutAbortController(uploadController);
        if (xhr.status === 200 || xhr.status === 204) {
          onProgress?.({ loaded: 100, total: 100, percentage: 100 });
          resolve(publicUrl);
        } else {
          const isRetryable = xhr.status >= 500;
          reject(
            new ImageUploadError(
              `Upload failed: ${xhr.status} ${xhr.statusText}`,
              'UPLOAD',
              isRetryable
            )
          );
        }
      });

      xhr.addEventListener('error', () => {
        clearTimeoutAbortController(uploadController);
        reject(
          new ImageUploadError(
            'Network error during upload',
            'NETWORK',
            true
          )
        );
      });

      xhr.addEventListener('abort', () => {
        clearTimeoutAbortController(uploadController);
        reject(
          new ImageUploadError(
            'Upload was cancelled or timed out',
            'TIMEOUT',
            true
          )
        );
      });

      xhr.open('PUT', uploadUrl);
      xhr.setRequestHeader('Content-Type', file.type);
      xhr.send(file);
    });
  } catch (error) {
    clearTimeoutAbortController(getUrlController);
    if (error instanceof ImageUploadError) throw error;
    throw new ImageUploadError(
      `Upload failed: ${error instanceof Error ? error.message : String(error)}`,
      'UNKNOWN',
      false
    );
  }
}

/**
 * Format bytes to human-readable format
 */
export function formatBytes(bytes: number): string {
  if (bytes === 0) return '0 Bytes';
  const k = 1024;
  const sizes = ['Bytes', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return Math.round((bytes / Math.pow(k, i)) * 100) / 100 + ' ' + sizes[i];
}

/**
 * Get user-friendly error message
 */
export function getImageUploadErrorMessage(error: unknown): string {
  if (error instanceof ImageUploadError) {
    switch (error.code) {
      case 'VALIDATION':
        return `Invalid image: ${error.message}`;
      case 'COMPRESSION':
        return `Failed to process image: ${error.message}`;
      case 'TIMEOUT':
        return 'Upload took too long. Please check your connection and try again.';
      case 'NETWORK':
        return 'Network error. Please check your connection and try again.';
      case 'UPLOAD':
        return `Upload failed: ${error.message}`;
      default:
        return error.message;
    }
  }
  return 'Image upload failed. Please try again.';
}
