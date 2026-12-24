import { describe, expect, it } from 'vitest';
import { CREATIVE_BYTE_LIMITS } from '../domain/flyer-export.js';
import {
  approveExportForPublishSchema,
  createExportRecordSchema,
  createExportUploadIntentSchema,
  flyerGalleryQuerySchema,
  updateExportMetadataSchema,
} from './flyer-export.js';

const VALID_SHA = 'a'.repeat(64);
const VALID_IDEM = 'exp_intent_1234567890';

describe('Flyer Export Zod Schemas', () => {
  it('accepts valid PNG, JPEG, and PDF upload intents', () => {
    expect(
      createExportUploadIntentSchema.safeParse({
        designJobId: 'job_123',
        format: 'PNG',
        originalFilename: 'birthday-flyer.png',
        mimeType: 'image/png',
        byteSize: 1024,
        sha256: VALID_SHA,
        idempotencyKey: VALID_IDEM,
      }).success
    ).toBe(true);

    expect(
      createExportUploadIntentSchema.safeParse({
        designJobId: 'job_123',
        format: 'JPEG',
        originalFilename: 'sunday-service.jpg',
        mimeType: 'image/jpeg',
        byteSize: 2048,
        sha256: VALID_SHA,
        idempotencyKey: VALID_IDEM,
      }).success
    ).toBe(true);

    expect(
      createExportUploadIntentSchema.safeParse({
        designJobId: 'job_123',
        format: 'PDF',
        originalFilename: 'programme-flyer.pdf',
        mimeType: 'application/pdf',
        byteSize: 4096,
        sha256: VALID_SHA,
        idempotencyKey: VALID_IDEM,
      }).success
    ).toBe(true);
  });

  it('rejects mismatched MIME types, extensions, oversized files, and traversal filenames', () => {
    expect(
      createExportUploadIntentSchema.safeParse({
        designJobId: 'job_123',
        format: 'PNG',
        originalFilename: 'flyer.jpg',
        mimeType: 'image/png',
        byteSize: 1024,
        sha256: VALID_SHA,
        idempotencyKey: VALID_IDEM,
      }).success
    ).toBe(false);

    expect(
      createExportUploadIntentSchema.safeParse({
        designJobId: 'job_123',
        format: 'PNG',
        originalFilename: 'flyer.png',
        mimeType: 'application/pdf',
        byteSize: 1024,
        sha256: VALID_SHA,
        idempotencyKey: VALID_IDEM,
      }).success
    ).toBe(false);

    expect(
      createExportUploadIntentSchema.safeParse({
        designJobId: 'job_123',
        format: 'PNG',
        originalFilename: '../secret.png',
        mimeType: 'image/png',
        byteSize: 1024,
        sha256: VALID_SHA,
        idempotencyKey: VALID_IDEM,
      }).success
    ).toBe(false);

    expect(
      createExportUploadIntentSchema.safeParse({
        designJobId: 'job_123',
        format: 'PDF',
        originalFilename: 'huge.pdf',
        mimeType: 'application/pdf',
        byteSize: CREATIVE_BYTE_LIMITS.EXPORT_DELIVERABLE_MAX_BYTES + 1,
        sha256: VALID_SHA,
        idempotencyKey: VALID_IDEM,
      }).success
    ).toBe(false);
  });

  it('validates export completion record and publish approval payloads', () => {
    expect(
      createExportRecordSchema.safeParse({
        designJobId: 'job_123',
        uploadIntentId: 'int_123',
        format: 'PNG',
        mimeType: 'image/png',
        widthPx: 1080,
        heightPx: 1350,
      }).success
    ).toBe(true);

    expect(
      createExportRecordSchema.safeParse({
        designJobId: 'job_123',
        uploadIntentId: 'int_123',
        format: 'JPEG',
        mimeType: 'image/png',
      }).success
    ).toBe(false);

    expect(
      approveExportForPublishSchema.safeParse({ isApprovedForPublish: true }).success
    ).toBe(true);
    expect(
      approveExportForPublishSchema.safeParse({ isApprovedForPublish: 'yes' }).success
    ).toBe(false);

    expect(
      updateExportMetadataSchema.safeParse({
        variantLabel: 'WhatsApp Status (9:16)',
        revisionNote: 'v2 brightened portrait',
        isFinal: true,
      }).success
    ).toBe(true);
    expect(updateExportMetadataSchema.safeParse({}).success).toBe(false);

    const gallery = flyerGalleryQuerySchema.parse({ approval: 'approved', year: '2026' });
    expect(gallery.approval).toBe('approved');
    expect(gallery.year).toBe(2026);
    expect(gallery.page).toBe(1);
    expect(gallery.limit).toBe(24);
  });
});
