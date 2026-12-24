import { z } from 'zod';
import {
  DESIGN_CATEGORIES,
  type DesignCategory,
  type DesignJobStatus,
} from '../domain/design-job.js';
import {
  CREATIVE_BYTE_LIMITS,
  EXPORT_FILE_FORMATS,
  EXPORT_FORMAT_MIME_TYPES,
  type CreativeUploadKind,
  type CreativeUploadStatus,
  type ExportFileFormat,
} from '../domain/flyer-export.js';

const WINDOWS_DRIVE_PATH_REGEX = /(?:^|[\s"'(=])[a-zA-Z]:[\\/]/;
const UNC_PATH_REGEX = /^\\\\[^\\]+\\/;
const UNIX_ABSOLUTE_PATH_REGEX = /(?:^|[\s"'(=])\/(?:Users|home|var|etc|tmp|opt|mnt)\//;
const SHA256_HEX_REGEX = /^[0-9a-f]{64}$/;
const SAFE_IDEMPOTENCY_KEY_REGEX = /^[a-zA-Z0-9._:-]{12,120}$/;

function optionalTrimmedString(maxLen: number) {
  return z.preprocess((val) => {
    if (val === undefined) return undefined;
    if (val === null) return null;
    if (typeof val === 'string') {
      const trimmed = val.trim();
      return trimmed.length === 0 ? null : trimmed;
    }
    return val;
  }, z.string().max(maxLen).nullable().optional());
}

export function containsFilesystemPathLiteral(value: string): boolean {
  return (
    WINDOWS_DRIVE_PATH_REGEX.test(value) ||
    UNC_PATH_REGEX.test(value) ||
    UNIX_ABSOLUTE_PATH_REGEX.test(value) ||
    value.includes('..\\') ||
    value.includes('../') ||
    value.includes('\0')
  );
}

export const sanitizedExportFilenameSchema = z
  .string()
  .trim()
  .min(3)
  .max(180)
  .refine(
    (filename) =>
      !filename.includes('/') &&
      !filename.includes('\\') &&
      !filename.includes('..') &&
      !containsFilesystemPathLiteral(filename),
    {
      message: 'Filename must be a valid basename without directories or traversal.',
    }
  );

export function extractNormalizedFileExtension(filename: string): string | null {
  const trimmed = filename.trim();
  const dotIdx = trimmed.lastIndexOf('.');
  if (dotIdx <= 0 || dotIdx === trimmed.length - 1) {
    return null;
  }
  return trimmed.slice(dotIdx + 1).toLowerCase();
}

export const sha256HexSchema = z
  .string()
  .trim()
  .toLowerCase()
  .regex(SHA256_HEX_REGEX, 'Expected a 64-character lowercase hex SHA-256 digest.');

export const idempotencyKeySchema = z
  .string()
  .trim()
  .regex(
    SAFE_IDEMPOTENCY_KEY_REGEX,
    'Idempotency key must be 12-120 safe alphanumeric, dot, underscore, colon, or hyphen characters.'
  );

export const EXPORT_VARIANT_LABEL_MAX_LENGTH = 60;
export const EXPORT_REVISION_NOTE_MAX_LENGTH = 240;

export const createExportUploadIntentSchema = z
  .object({
    designJobId: z.string().trim().min(1).max(80),
    format: z.enum(EXPORT_FILE_FORMATS),
    originalFilename: sanitizedExportFilenameSchema,
    mimeType: z.string().trim().toLowerCase().min(3).max(120),
    byteSize: z
      .number()
      .int()
      .min(1)
      .max(CREATIVE_BYTE_LIMITS.EXPORT_DELIVERABLE_MAX_BYTES),
    sha256: sha256HexSchema,
    idempotencyKey: idempotencyKeySchema,
  })
  .superRefine((data, ctx) => {
    const allowedMimes = EXPORT_FORMAT_MIME_TYPES[data.format];
    if (!allowedMimes.includes(data.mimeType)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['mimeType'],
        message: `MIME type "${data.mimeType}" does not match export format ${data.format}.`,
      });
    }

    const ext = extractNormalizedFileExtension(data.originalFilename);
    const validExts: Record<ExportFileFormat, readonly string[]> = {
      PNG: ['png'],
      JPEG: ['jpg', 'jpeg'],
      PDF: ['pdf'],
    };
    if (!ext || !validExts[data.format].includes(ext)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['originalFilename'],
        message: `Filename extension must match export format ${data.format} (${validExts[data.format].join(', ')}).`,
      });
    }
  });

export type CreateExportUploadIntentInput = z.infer<
  typeof createExportUploadIntentSchema
>;

export const createExportRecordSchema = z
  .object({
    designJobId: z.string().trim().min(1).max(80),
    uploadIntentId: z.string().trim().min(1).max(80),
    format: z.enum(EXPORT_FILE_FORMATS),
    mimeType: z.string().trim().toLowerCase().min(3).max(120),
    widthPx: z.number().int().positive().max(30000).nullable().optional(),
    heightPx: z.number().int().positive().max(30000).nullable().optional(),
    resolutionDpi: z.number().int().min(72).max(2400).nullable().optional(),
    variantLabel: optionalTrimmedString(EXPORT_VARIANT_LABEL_MAX_LENGTH),
    revisionNote: optionalTrimmedString(EXPORT_REVISION_NOTE_MAX_LENGTH),
    isFinal: z.boolean().optional(),
  })
  .superRefine((data, ctx) => {
    const allowedMimes = EXPORT_FORMAT_MIME_TYPES[data.format];
    if (!allowedMimes.includes(data.mimeType)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['mimeType'],
        message: `MIME type "${data.mimeType}" does not match export format ${data.format}.`,
      });
    }
  });

export type CreateExportRecordInput = z.infer<typeof createExportRecordSchema>;

export const updateExportMetadataSchema = z
  .object({
    variantLabel: optionalTrimmedString(EXPORT_VARIANT_LABEL_MAX_LENGTH),
    revisionNote: optionalTrimmedString(EXPORT_REVISION_NOTE_MAX_LENGTH),
    isFinal: z.boolean().optional(),
  })
  .strict()
  .superRefine((data, ctx) => {
    if (
      data.variantLabel === undefined &&
      data.revisionNote === undefined &&
      data.isFinal === undefined
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Provide at least one export metadata field to update.',
      });
    }
  });

export type UpdateExportMetadataInput = z.infer<
  typeof updateExportMetadataSchema
>;

export const approveExportForPublishSchema = z.object({
  isApprovedForPublish: z.boolean(),
});

export type ApproveExportForPublishInput = z.infer<
  typeof approveExportForPublishSchema
>;

export const FLYER_GALLERY_DEFAULT_LIMIT = 24;
export const FLYER_GALLERY_MAX_LIMIT = 60;

export const flyerGalleryQuerySchema = z
  .object({
    q: z.preprocess((val) => {
      if (typeof val !== 'string') return undefined;
      const trimmed = val.trim();
      return trimmed.length === 0 ? undefined : trimmed;
    }, z.string().max(120).optional()),
    category: z.enum(['ALL', ...DESIGN_CATEGORIES]).default('ALL'),
    approval: z.enum(['all', 'approved', 'unapproved']).default('all'),
    memberId: z.preprocess((val) => {
      if (typeof val !== 'string') return undefined;
      const trimmed = val.trim();
      return trimmed.length === 0 ? undefined : trimmed;
    }, z.string().min(1).max(80).optional()),
    year: z.preprocess((val) => {
      if (val === '' || val === undefined || val === null) return undefined;
      return Number(val);
    }, z.number().int().min(2000).max(2200).optional()),
    page: z.preprocess(
      (val) => (val === '' || val === undefined || val === null ? 1 : Number(val)),
      z.number().int().min(1)
    ),
    limit: z.preprocess(
      (val) =>
        val === '' || val === undefined || val === null
          ? FLYER_GALLERY_DEFAULT_LIMIT
          : Number(val),
      z.number().int().min(1).max(FLYER_GALLERY_MAX_LIMIT)
    ),
  })
  .strict();

export type FlyerGalleryQuery = z.infer<typeof flyerGalleryQuerySchema>;

export interface CreativeUploadIntentSummary {
  id: string;
  kind: CreativeUploadKind;
  status: CreativeUploadStatus;
  expectedMimeType: string;
  expectedByteSize: number;
  maxAllowedBytes: number;
  expiresAt: string;
  verifiedAt: string | null;
}

export interface PresignedUploadTarget {
  url: string;
  method: 'PUT';
  requiredHeaders: {
    'content-type': string;
    'content-length': string;
  };
  expiresAt: string;
}

export interface ExportRecordSummary {
  id: string;
  designJobId: string;
  format: ExportFileFormat;
  mimeType: string;
  byteSize: number;
  sha256: string;
  widthPx: number | null;
  heightPx: number | null;
  resolutionDpi: number | null;
  isApprovedForPublish: boolean;
  ownerApprovedAt: string | null;
  publishedAt: string | null;
  variantLabel?: string | null;
  revisionNote?: string | null;
  isFinal?: boolean;
  createdAt: string;
}

export interface FlyerGalleryItem {
  exportId: string;
  designJobId: string;
  jobTitle: string;
  category: DesignCategory;
  jobStatus: DesignJobStatus;
  memberId: string | null;
  memberName: string | null;
  eventId: string | null;
  eventTitle: string | null;
  format: ExportFileFormat;
  mimeType: string;
  byteSize: number;
  widthPx: number | null;
  heightPx: number | null;
  variantLabel: string | null;
  revisionNote: string | null;
  isFinal: boolean;
  isApprovedForPublish: boolean;
  createdAt: string;
}

export interface FlyerGalleryResponse {
  items: FlyerGalleryItem[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    hasNextPage: boolean;
    hasPreviousPage: boolean;
  };
}
