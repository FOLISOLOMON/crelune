export const EXPORT_FILE_FORMATS = ['PNG', 'JPEG', 'PDF'] as const;

export type ExportFileFormat = (typeof EXPORT_FILE_FORMATS)[number];

export const EXPORT_FORMAT_MIME_TYPES: Record<ExportFileFormat, readonly string[]> = {
  PNG: ['image/png'],
  JPEG: ['image/jpeg'],
  PDF: ['application/pdf'],
};

export const EXPORT_VARIANT_PRESETS = [
  'Instagram Feed (4:5)',
  'WhatsApp Status (9:16)',
  'Square Post (1:1)',
  'Projection Slide (16:9)',
  'Print Handout (A4)',
  'Facebook Banner',
] as const;

export type ExportVariantPreset = (typeof EXPORT_VARIANT_PRESETS)[number];

export const CREATIVE_UPLOAD_KINDS = ['EXPORT_DELIVERABLE'] as const;

export type CreativeUploadKind = (typeof CREATIVE_UPLOAD_KINDS)[number];

export const CREATIVE_UPLOAD_STATUSES = [
  'PENDING',
  'VERIFIED',
  'REJECTED',
  'EXPIRED',
  'ABANDONED',
] as const;

export type CreativeUploadStatus = (typeof CREATIVE_UPLOAD_STATUSES)[number];

export const CREATIVE_BYTE_LIMITS = {
  EXPORT_DELIVERABLE_MAX_BYTES: 50 * 1024 * 1024,
  UPLOAD_INTENT_TTL_SECONDS: 15 * 60,
} as const;

export const EXPORT_PUBLICATION_RULE = 'EXPORT_DOES_NOT_PUBLISH' as const;
