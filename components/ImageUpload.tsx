import React, { useRef, useState, useEffect } from 'react';
import {
  uploadImageToCloudflare,
  validateImageFile,
  validateImageDimensions,
  getImageUploadErrorMessage,
  formatBytes,
  ImageUploadError,
  UploadProgress,
  ImageValidationResult,
} from '../utils/imageUpload';
import Button from './Button';
import Spinner from './Spinner';

interface ImageUploadProps {
  onUploadComplete: (imageUrl: string) => void;
  onError?: (error: string) => void;
  label?: string;
  required?: boolean;
  showPreview?: boolean;
  maxSize?: number;
  disabled?: boolean;
}

interface UploadState {
  isUploading: boolean;
  progress: UploadProgress | null;
  preview: string | null;
  error: string | null;
  file: File | null;
  validationWarnings: string[];
}

const ImageUpload: React.FC<ImageUploadProps> = ({
  onUploadComplete,
  onError,
  label = 'Project Image',
  required = true,
  showPreview = true,
  disabled = false,
}) => {
  const [state, setState] = useState<UploadState>({
    isUploading: false,
    progress: null,
    preview: null,
    error: null,
    file: null,
    validationWarnings: [],
  });

  const fileInputRef = useRef<HTMLInputElement>(null);
  const uploadAbortRef = useRef<AbortController | null>(null);

  // Handle file selection
  const handleFileSelect = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setState((prev) => ({ ...prev, error: null, validationWarnings: [] }));

    // Validate file
    const validation = validateImageFile(file);
    if (!validation.valid) {
      const errorMsg = validation.errors.join('; ');
      setState((prev) => ({ ...prev, error: errorMsg }));
      onError?.(errorMsg);
      return;
    }

    // Show warnings
    if (validation.warnings.length > 0) {
      setState((prev) => ({ ...prev, validationWarnings: validation.warnings }));
    }

    // Create preview
    const reader = new FileReader();
    reader.onload = (e) => {
      const preview = e.target?.result as string;
      setState((prev) => ({ ...prev, preview, file }));
    };
    reader.onerror = () => {
      setState((prev) => ({ ...prev, error: 'Failed to read file' }));
    };
    reader.readAsDataURL(file);

    // Validate dimensions
    try {
      await validateImageDimensions(file);
    } catch (error) {
      const errorMsg = getImageUploadErrorMessage(error);
      setState((prev) => ({ ...prev, error: errorMsg }));
      onError?.(errorMsg);
      return;
    }
  };

  // Handle upload
  const handleUpload = async () => {
    if (!state.file) return;

    setState((prev) => ({
      ...prev,
      isUploading: true,
      error: null,
    }));

    try {
      const imageUrl = await uploadImageToCloudflare(
        state.file,
        (progress) => {
          setState((prev) => ({ ...prev, progress }));
        }
      );
      onUploadComplete(imageUrl);
      setState((prev) => ({
        ...prev,
        isUploading: false,
        progress: null,
      }));
    } catch (error) {
      const errorMsg = getImageUploadErrorMessage(error);
      setState((prev) => ({
        ...prev,
        isUploading: false,
        progress: null,
        error: errorMsg,
      }));
      onError?.(errorMsg);
    }
  };

  // Clear selection
  const handleClear = () => {
    setState({
      isUploading: false,
      progress: null,
      preview: null,
      error: null,
      file: null,
      validationWarnings: [],
    });
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <label className="block text-sm font-medium text-brand-muted">
          {label}
          {required && <span className="text-red-400 ml-1">*</span>}
        </label>
        {state.file && !state.isUploading && (
          <button
            onClick={handleClear}
            className="text-xs text-brand-blue hover:text-brand-blue-light transition-colors"
            type="button"
          >
            ✕ Clear
          </button>
        )}
      </div>

      {/* Preview */}
      {showPreview && state.preview && (
        <div className="relative w-full h-48 rounded-lg overflow-hidden border border-brand-surface bg-brand-bg">
          <img
            src={state.preview}
            alt="Preview"
            className="w-full h-full object-cover"
          />
          {state.isUploading && (
            <div className="absolute inset-0 bg-black/50 flex items-center justify-center">
              <div className="text-center">
                <Spinner className="h-8 w-8 mx-auto mb-2" />
                <p className="text-sm text-white">{state.progress?.percentage || 0}%</p>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Progress Bar */}
      {state.isUploading && state.progress && (
        <div className="space-y-2">
          <div className="flex justify-between items-center text-xs">
            <span className="text-brand-muted">Uploading...</span>
            <span className="text-brand-blue font-semibold">
              {state.progress.percentage}%
            </span>
          </div>
          <div className="w-full h-2 bg-brand-surface rounded-full overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-brand-blue to-brand-blue-light transition-all duration-300"
              style={{ width: `${state.progress.percentage}%` }}
            />
          </div>
          <p className="text-xs text-brand-muted">
            {formatBytes(state.progress.loaded)} / {formatBytes(state.progress.total)}
          </p>
        </div>
      )}

      {/* File Input */}
      {!state.file ? (
        <div className="relative">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={handleFileSelect}
            disabled={disabled || state.isUploading}
            className="hidden"
            id="image-upload"
          />
          <label
            htmlFor="image-upload"
            className={`flex flex-col items-center justify-center w-full h-32 border-2 border-dashed rounded-lg cursor-pointer transition-colors ${
              disabled || state.isUploading
                ? 'border-brand-surface bg-brand-surface/20 cursor-not-allowed'
                : 'border-brand-surface hover:border-brand-blue bg-brand-surface/10'
            }`}
          >
            <div className="flex flex-col items-center justify-center pt-5 pb-6 text-center">
              <svg
                className="w-8 h-8 text-brand-muted mb-2"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M12 4v16m8-8H4"
                />
              </svg>
              <p className="text-sm text-brand-muted">
                {state.isUploading ? 'Uploading...' : 'Click to upload or drag and drop'}
              </p>
              <p className="text-xs text-brand-muted/70 mt-1">PNG, JPG, WebP or GIF (max 10MB)</p>
            </div>
          </label>
        </div>
      ) : (
        <div className="flex items-center justify-between p-3 bg-brand-surface/40 rounded-lg border border-brand-surface">
          <div className="flex items-center space-x-3 flex-1 min-w-0">
            <svg className="w-5 h-5 text-brand-blue flex-shrink-0" fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd" d="M4 3a2 2 0 00-2 2v10a2 2 0 002 2h12a2 2 0 002-2V5a2 2 0 00-2-2H4zm12 12H4l4-8 3 6 2-4 3 6z" clipRule="evenodd" />
            </svg>
            <div className="flex-1 min-w-0">
              <p className="text-sm text-white truncate font-medium">{state.file.name}</p>
              <p className="text-xs text-brand-muted">{formatBytes(state.file.size)}</p>
            </div>
          </div>
          {!state.isUploading && (
            <Button
              onClick={handleUpload}
              disabled={state.isUploading}
              variant="primary"
              size="sm"
            >
              Upload
            </Button>
          )}
        </div>
      )}

      {/* Warnings */}
      {state.validationWarnings.length > 0 && (
        <div className="p-3 bg-yellow-900/20 border border-yellow-700/50 rounded-lg">
          {state.validationWarnings.map((warning, idx) => (
            <p key={idx} className="text-xs text-yellow-200">
              ⚠️ {warning}
            </p>
          ))}
        </div>
      )}

      {/* Error */}
      {state.error && (
        <div className="p-3 bg-red-900/20 border border-red-700/50 rounded-lg">
          <p className="text-xs text-red-300">
            ❌ {state.error}
          </p>
        </div>
      )}

      {/* Info */}
      {state.file && !state.error && (
        <p className="text-xs text-green-300">
          ✓ Image ready to upload
        </p>
      )}
    </div>
  );
};

export default ImageUpload;
