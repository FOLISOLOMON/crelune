/**
 * CRELUNE Mobile — Member Photo Picker & Validation Pipeline
 *
 * Security & Honesty Guarantees:
 * - Validates MIME type and file size against authoritative `@crelune/shared` rules
 *   before starting any upload (`image/jpeg`, `image/png`, `image/webp`, `<= 10 MB`).
 * - Explicitly flags HEIC/HEIF files with clear guidance when `expo-image-manipulator`
 *   is unavailable rather than letting the upload fail opaquely.
 * - Exposes truthful capabilities: file selection uses native `expo-file-system`
 *   document picker; direct camera capture accurately reports unavailable until
 *   `expo-image-picker` is approved and installed.
 */

import {
  ALLOWED_MEMBER_PHOTO_MIME_TYPES,
  MAX_MEMBER_PHOTO_BYTES,
  MIN_MEMBER_PHOTO_BYTES,
  type MemberPhotoMimeType,
} from '@crelune/shared';
import {
  isNativeFilePickerAvailable,
  pickLocalImageFile,
  type PickedLocalFile,
} from '@/platform/file-system';

export interface SelectedPhotoCandidate {
  uri: string;
  name: string;
  mimeType: MemberPhotoMimeType;
  size: number | null;
}

export interface PhotoPickerCapabilities {
  canPickFromFiles: boolean;
  canCaptureCamera: boolean;
  cameraUnavailableReason: string;
  supportsClientHeicConversion: boolean;
}

export type PhotoValidationResult =
  | { valid: true; photo: SelectedPhotoCandidate; sizeWarning?: string }
  | { valid: false; reason: string };

export type PhotoPickResult =
  | { status: 'selected'; photo: SelectedPhotoCandidate; sizeWarning?: string }
  | { status: 'canceled' }
  | { status: 'invalid'; message: string }
  | { status: 'unavailable'; message: string }
  | { status: 'error'; message: string };

export interface PhotoPickerAdapter {
  getCapabilities(): PhotoPickerCapabilities;
  pickFromFiles(): Promise<PhotoPickResult>;
  captureWithCamera(): Promise<PhotoPickResult>;
}

const ALLOWED_SET = new Set<string>(ALLOWED_MEMBER_PHOTO_MIME_TYPES);
const EXTENSION_MIME_MAP: Record<string, MemberPhotoMimeType> = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
};

const LARGE_PHOTO_ADVISORY_BYTES = 4 * 1024 * 1024; // 4 MB

export const CAMERA_UNAVAILABLE_MESSAGE =
  'Direct camera capture is not enabled in this build yet (requires expo-image-picker and expo-image-manipulator). Use "Choose Image File" to upload a JPEG, PNG, or WebP portrait.';

function getFileExtension(filename: string): string | null {
  const dot = filename.lastIndexOf('.');
  if (dot <= 0 || dot === filename.length - 1) return null;
  return filename.slice(dot + 1).toLowerCase();
}

export function validatePickedPhoto(file: PickedLocalFile): PhotoValidationResult {
  const lowerName = file.name.trim();
  const ext = getFileExtension(lowerName);
  const rawMime = file.mimeType.trim().toLowerCase();

  if (
    rawMime === 'image/heic' ||
    rawMime === 'image/heif' ||
    ext === 'heic' ||
    ext === 'heif'
  ) {
    return {
      valid: false,
      reason:
        'HEIC/HEIF images are not accepted directly by CRELUNE yet. Please select a JPEG, PNG, or WebP portrait.',
    };
  }

  let resolvedMime: MemberPhotoMimeType | null = null;
  if (ALLOWED_SET.has(rawMime)) {
    resolvedMime = rawMime as MemberPhotoMimeType;
  } else if (ext && ext in EXTENSION_MIME_MAP) {
    resolvedMime = EXTENSION_MIME_MAP[ext]!;
  }

  if (!resolvedMime) {
    return {
      valid: false,
      reason:
        'Unsupported image format. Please choose a JPEG (.jpg), PNG (.png), or WebP (.webp) photo.',
    };
  }

  // Ensure filename extension aligns with declared MIME so backend EXTENSION_MISMATCH never fires
  const defaultExt =
    resolvedMime === 'image/png'
      ? 'png'
      : resolvedMime === 'image/webp'
        ? 'webp'
        : 'jpg';
  const expectedExts =
    resolvedMime === 'image/jpeg' ? ['jpg', 'jpeg'] : [defaultExt];
  const safeName =
    ext && expectedExts.includes(ext)
      ? lowerName
      : `member-photo.${defaultExt}`;

  if (file.size !== null) {
    if (file.size < MIN_MEMBER_PHOTO_BYTES) {
      return {
        valid: false,
        reason: 'Selected file appears empty or corrupted. Please choose another image.',
      };
    }
    if (file.size > MAX_MEMBER_PHOTO_BYTES) {
      const sizeMb = (file.size / (1024 * 1024)).toFixed(1);
      return {
        valid: false,
        reason: `Photo is ${sizeMb} MB, which exceeds the 10 MB upload limit. Please select a smaller image.`,
      };
    }
  }

  const sizeWarning =
    file.size !== null && file.size > LARGE_PHOTO_ADVISORY_BYTES
      ? `Large photo (${(file.size / (1024 * 1024)).toFixed(1)} MB) — upload may take longer on mobile data.`
      : undefined;

  return {
    valid: true,
    photo: {
      uri: file.uri,
      name: safeName,
      mimeType: resolvedMime,
      size: file.size,
    },
    sizeWarning,
  };
}

export function buildMemberPhotoFormData(photo: SelectedPhotoCandidate): FormData {
  const formData = new FormData();
  // React Native multipart FormData expects `{ uri, name, type }` under exact field `'file'`
  formData.append('file', {
    uri: photo.uri,
    name: photo.name,
    type: photo.mimeType,
  } as unknown as Blob);
  return formData;
}

export const defaultPhotoPickerAdapter: PhotoPickerAdapter = {
  getCapabilities(): PhotoPickerCapabilities {
    return {
      canPickFromFiles: isNativeFilePickerAvailable(),
      canCaptureCamera: false,
      cameraUnavailableReason: CAMERA_UNAVAILABLE_MESSAGE,
      supportsClientHeicConversion: false,
    };
  },

  async pickFromFiles(): Promise<PhotoPickResult> {
    const outcome = await pickLocalImageFile(ALLOWED_MEMBER_PHOTO_MIME_TYPES);
    if (outcome.status === 'canceled') {
      return { status: 'canceled' };
    }
    if (outcome.status === 'unavailable') {
      return { status: 'unavailable', message: outcome.message };
    }
    if (outcome.status === 'error') {
      return { status: 'error', message: outcome.message };
    }

    const validation = validatePickedPhoto(outcome.file);
    if (!validation.valid) {
      return { status: 'invalid', message: validation.reason };
    }

    return {
      status: 'selected',
      photo: validation.photo,
      sizeWarning: validation.sizeWarning,
    };
  },

  async captureWithCamera(): Promise<PhotoPickResult> {
    return {
      status: 'unavailable',
      message: CAMERA_UNAVAILABLE_MESSAGE,
    };
  },
};
