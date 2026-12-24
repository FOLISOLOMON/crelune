/**
 * CRELUNE Mobile — Guarded `expo-file-system` Platform Adapter
 *
 * Isolates all transitive `expo-file-system` SDK 58 usage behind a single
 * runtime-guarded module so that:
 * - Member photo file picking (Android SAF / iOS Document Picker) works without
 *   installing additional native dependencies.
 * - Private design exports (PDF / PNG / JPEG) can be downloaded to an isolated
 *   app-private cache directory (`Paths.cache/crelune-exports`) with Bearer auth
 *   and opened in the native platform viewer (`File.preview()`).
 * - All temporary private files are purged cleanly on logout/revocation.
 */

import { Share } from 'react-native';
import { Directory, File, Paths } from 'expo-file-system';

export const TEMP_EXPORTS_DIR_NAME = 'crelune-exports';

export interface PickedLocalFile {
  uri: string;
  name: string;
  mimeType: string;
  size: number | null;
}

export type PickFileOutcome =
  | { status: 'picked'; file: PickedLocalFile }
  | { status: 'canceled' }
  | { status: 'unavailable'; message: string }
  | { status: 'error'; message: string };

export type ExportPreviewOutcome =
  | { status: 'opened'; localUri: string }
  | { status: 'cannot_preview'; message: string }
  | { status: 'unavailable'; message: string }
  | { status: 'error'; message: string };

export type ExportShareOutcome =
  | { status: 'shared'; localUri: string }
  | { status: 'dismissed' }
  | { status: 'unavailable'; message: string }
  | { status: 'error'; message: string };

function inferMimeTypeFromName(name: string): string {
  const lower = name.toLowerCase();
  if (lower.endsWith('.jpg') || lower.endsWith('.jpeg')) return 'image/jpeg';
  if (lower.endsWith('.png')) return 'image/png';
  if (lower.endsWith('.webp')) return 'image/webp';
  if (lower.endsWith('.heic')) return 'image/heic';
  if (lower.endsWith('.heif')) return 'image/heif';
  if (lower.endsWith('.pdf')) return 'application/pdf';
  return 'application/octet-stream';
}

function sanitizeSafeFileName(input: string, fallback: string): string {
  const cleaned = input
    .trim()
    .replace(/[^a-zA-Z0-9._-]/g, '_')
    .replace(/\.{2,}/g, '_')
    .slice(0, 120);
  return cleaned.length > 0 ? cleaned : fallback;
}

export function isNativeFilePickerAvailable(): boolean {
  return typeof File?.pickFileAsync === 'function';
}

export function isNativeExportPreviewAvailable(): boolean {
  return (
    typeof File?.downloadFileAsync === 'function' &&
    typeof Directory === 'function' &&
    Boolean(Paths?.cache)
  );
}

/**
 * Opens the native platform file picker filtered to supported image MIME types.
 */
export async function pickLocalImageFile(
  mimeTypes: readonly string[] = ['image/jpeg', 'image/png', 'image/webp']
): Promise<PickFileOutcome> {
  if (!isNativeFilePickerAvailable()) {
    return {
      status: 'unavailable',
      message: 'Native file selection is not available on this device runtime.',
    };
  }

  try {
    const picked = await File.pickFileAsync({
      mimeTypes: [...mimeTypes],
      multipleFiles: false,
    });

    if (picked.canceled || !picked.result) {
      return { status: 'canceled' };
    }

    const file = picked.result;
    const fileName =
      typeof file.name === 'string' && file.name.trim().length > 0
        ? file.name.trim()
        : 'member-photo.jpg';
    const rawMime =
      typeof file.type === 'string' && file.type.trim().length > 0
        ? file.type.trim().toLowerCase()
        : inferMimeTypeFromName(fileName);
    const size =
      typeof file.size === 'number' && Number.isFinite(file.size) && file.size >= 0
        ? file.size
        : null;

    return {
      status: 'picked',
      file: {
        uri: file.uri,
        name: fileName,
        mimeType: rawMime,
        size,
      },
    };
  } catch (err) {
    const raw = err instanceof Error ? err.message : '';
    if (/cancel/i.test(raw)) {
      return { status: 'canceled' };
    }
    return {
      status: 'error',
      message:
        'Could not read the selected image from that storage provider. Try choosing a photo stored directly on your device.',
    };
  }
}

/**
 * Downloads an authenticated private design export into an isolated app-private
 * cache folder and opens it with the OS native preview/viewer intent.
 */
export async function downloadAndPreviewPrivateExport(options: {
  url: string;
  accessToken: string;
  fileName: string;
  mimeType: string;
  title: string;
}): Promise<ExportPreviewOutcome> {
  if (!isNativeExportPreviewAvailable()) {
    return {
      status: 'unavailable',
      message:
        'Native file download and preview are not available in this environment. Open this export in CRELUNE Web.',
    };
  }

  try {
    const exportsDir = new Directory(Paths.cache, TEMP_EXPORTS_DIR_NAME);
    if (!exportsDir.exists) {
      exportsDir.create({ intermediates: true, idempotent: true });
    }

    const safeName = sanitizeSafeFileName(options.fileName, 'crelune-export');
    const targetFile = new File(exportsDir, safeName);

    const downloaded = await File.downloadFileAsync(options.url, targetFile, {
      idempotent: true,
      headers: {
        Authorization: `Bearer ${options.accessToken}`,
        'X-Crelune-Client': 'mobile',
      },
    });

    const canPreview =
      typeof downloaded.canPreview === 'function'
        ? await downloaded.canPreview({ mimeType: options.mimeType })
        : false;

    if (!canPreview || typeof downloaded.preview !== 'function') {
      return {
        status: 'cannot_preview',
        message:
          'No compatible viewer app is available for this file format on your device. Open this deliverable in CRELUNE Web.',
      };
    }

    await downloaded.preview({
      title: options.title,
      mimeType: options.mimeType,
    });

    return { status: 'opened', localUri: downloaded.uri };
  } catch (err) {
    const message = err instanceof Error ? err.message : '';
    if (/401|403/.test(message)) {
      return {
        status: 'error',
        message:
          'Session authorization expired while downloading the export. Refresh and try again.',
      };
    }
    return {
      status: 'error',
      message:
        'Unable to download or open this deliverable right now. Check your connection and try again.',
    };
  }
}

/**
 * Downloads an authenticated private design export into the app-private cache
 * directory and invokes the native OS share sheet (e.g., WhatsApp, Instagram, Files)
 * with an optional post caption. Never marks the design job as published.
 */
export async function sharePrivateExport(options: {
  url: string;
  accessToken: string;
  fileName: string;
  mimeType: string;
  title: string;
  caption?: string | null;
}): Promise<ExportShareOutcome> {
  if (!isNativeExportPreviewAvailable() || typeof Share?.share !== 'function') {
    return {
      status: 'unavailable',
      message:
        'Native sharing is not available in this environment. Download the flyer from CRELUNE Web to share.',
    };
  }

  try {
    const exportsDir = new Directory(Paths.cache, TEMP_EXPORTS_DIR_NAME);
    if (!exportsDir.exists) {
      exportsDir.create({ intermediates: true, idempotent: true });
    }

    const safeName = sanitizeSafeFileName(options.fileName, 'crelune-flyer');
    const targetFile = new File(exportsDir, safeName);

    const downloaded = await File.downloadFileAsync(options.url, targetFile, {
      idempotent: true,
      headers: {
        Authorization: `Bearer ${options.accessToken}`,
        'X-Crelune-Client': 'mobile',
      },
    });

    const trimmedCaption = options.caption?.trim();
    const shareResult = await Share.share({
      title: options.title,
      url: downloaded.uri,
      message: trimmedCaption || `${options.title}`,
    });

    if (shareResult.action === Share.dismissedAction) {
      return { status: 'dismissed' };
    }

    return { status: 'shared', localUri: downloaded.uri };
  } catch (err) {
    const message = err instanceof Error ? err.message : '';
    if (/401|403/.test(message)) {
      return {
        status: 'error',
        message:
          'Session authorization expired while downloading the flyer. Refresh and try again.',
      };
    }
    return {
      status: 'error',
      message:
        'Unable to share this flyer right now. Check your connection and try again.',
    };
  }
}

/**
 * Removes all temporary cached export deliverables.
 * Invoked unconditionally on logout, device revocation, and terminal session wipe.
 */
export async function clearTemporaryExportFiles(): Promise<void> {
  try {
    if (typeof Directory !== 'function' || !Paths?.cache) {
      return;
    }
    const exportsDir = new Directory(Paths.cache, TEMP_EXPORTS_DIR_NAME);
    if (exportsDir.exists) {
      exportsDir.delete();
    }
  } catch {
    // Best-effort cache wipe — never block logout or leak diagnostics
  }
}
