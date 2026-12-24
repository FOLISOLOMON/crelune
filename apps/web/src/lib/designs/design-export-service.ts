/**
 * CRELUNE — Finished Flyer Export Deliverables Service
 *
 * Owner-only private upload, byte-level verification (SHA-256 + magic bytes +
 * sharp metadata validation for PNG/JPEG, %PDF-/%%EOF check for PDF),
 * bounded download serving, and explicit publish approval toggling.
 *
 * Rule: Uploading or approving an export NEVER marks a DesignJob as PUBLISHED.
 */

import crypto from 'node:crypto';
import sharp from 'sharp';
import { Prisma, prisma } from '@crelune/database';
import {
  CREATIVE_BYTE_LIMITS,
  type ApproveExportForPublishInput,
  type CreateExportRecordInput,
  type CreateExportUploadIntentInput,
  type CreativeUploadIntentSummary,
  type DesignCategory,
  type DesignJobStatus,
  type ExportFileFormat,
  type ExportRecordSummary,
  type FlyerGalleryItem,
  type FlyerGalleryQuery,
  type FlyerGalleryResponse,
  type PresignedUploadTarget,
  type UpdateExportMetadataInput,
} from '@crelune/shared';
import * as auditService from '@/lib/audit/audit-service';
import {
  DesignJobNotFoundError,
  DesignJobValidationError,
  type DesignActorContext,
} from '@/lib/designs/design-job-service';
import {
  CreativeObjectTooLargeError,
  createCreativeObjectStorageProvider,
  type CreativeObjectStorageProvider,
} from '@/lib/storage/creative-storage';
import {
  assertKeyMatchesExportDeliverableScope,
  buildExportDeliverableObjectKey,
  type CreativeExportExtension,
} from '@/lib/storage/storage-config';

export class ExportRecordNotFoundError extends Error {
  constructor() {
    super('Export deliverable not found.');
    this.name = 'ExportRecordNotFoundError';
  }
}

export class DesignExportConflictError extends Error {
  public readonly code: string;

  constructor(message: string, code: string) {
    super(message);
    this.name = 'DesignExportConflictError';
    this.code = code;
  }
}

export interface DesignExportServiceDependencies {
  storage?: CreativeObjectStorageProvider;
  now?: () => Date;
}

function exportExtensionFromFormat(
  format: ExportFileFormat
): CreativeExportExtension {
  switch (format) {
    case 'PNG':
      return 'png';
    case 'JPEG':
      return 'jpg';
    case 'PDF':
      return 'pdf';
  }
}

export function mapExportRecordSummary(row: {
  id: string;
  designJobId: string;
  format: string;
  mimeType: string;
  byteSize: number;
  sha256: string;
  widthPx: number | null;
  heightPx: number | null;
  resolutionDpi: number | null;
  isApprovedForPublish: boolean;
  ownerApprovedAt: Date | null;
  publishedAt: Date | null;
  variantLabel?: string | null;
  revisionNote?: string | null;
  isFinal?: boolean;
  createdAt: Date;
}): ExportRecordSummary {
  return {
    id: row.id,
    designJobId: row.designJobId,
    format: row.format as ExportFileFormat,
    mimeType: row.mimeType,
    byteSize: row.byteSize,
    sha256: row.sha256,
    widthPx: row.widthPx,
    heightPx: row.heightPx,
    resolutionDpi: row.resolutionDpi,
    isApprovedForPublish: row.isApprovedForPublish,
    ownerApprovedAt: row.ownerApprovedAt
      ? row.ownerApprovedAt.toISOString()
      : null,
    publishedAt: row.publishedAt ? row.publishedAt.toISOString() : null,
    variantLabel: row.variantLabel ?? null,
    revisionNote: row.revisionNote ?? null,
    isFinal: Boolean(row.isFinal),
    createdAt: row.createdAt.toISOString(),
  };
}

function validateExportDeliverableBytes(
  format: ExportFileFormat,
  bytes: Uint8Array
): Promise<{ widthPx: number | null; heightPx: number | null }> {
  if (bytes.byteLength === 0) {
    throw new DesignJobValidationError('Uploaded export file cannot be empty.');
  }
  if (bytes.byteLength > CREATIVE_BYTE_LIMITS.EXPORT_DELIVERABLE_MAX_BYTES) {
    throw new CreativeObjectTooLargeError(
      CREATIVE_BYTE_LIMITS.EXPORT_DELIVERABLE_MAX_BYTES
    );
  }

  if (format === 'PDF') {
    const header = Buffer.from(bytes.subarray(0, 5)).toString('ascii');
    if (header !== '%PDF-') {
      throw new DesignJobValidationError(
        'Uploaded PDF export does not start with a valid %PDF- signature.'
      );
    }
    const tailSlice = bytes.subarray(Math.max(0, bytes.byteLength - 2048));
    const tailText = Buffer.from(tailSlice).toString('latin1');
    if (!tailText.includes('%%EOF')) {
      throw new DesignJobValidationError(
        'Uploaded PDF export is truncated (missing %%EOF trailer).'
      );
    }
    return Promise.resolve({ widthPx: null, heightPx: null });
  }

  if (format === 'PNG') {
    const isPng =
      bytes.byteLength >= 8 &&
      bytes[0] === 0x89 &&
      bytes[1] === 0x50 &&
      bytes[2] === 0x4e &&
      bytes[3] === 0x47 &&
      bytes[4] === 0x0d &&
      bytes[5] === 0x0a &&
      bytes[6] === 0x1a &&
      bytes[7] === 0x0a;
    if (!isPng) {
      throw new DesignJobValidationError(
        'Uploaded PNG export does not match PNG file signature.'
      );
    }
  } else if (format === 'JPEG') {
    const isJpeg =
      bytes.byteLength >= 3 &&
      bytes[0] === 0xff &&
      bytes[1] === 0xd8 &&
      bytes[2] === 0xff;
    if (!isJpeg) {
      throw new DesignJobValidationError(
        'Uploaded JPEG export does not match JPEG file signature.'
      );
    }
  }

  return sharp(bytes, { limitInputPixels: 30000 * 30000 })
    .metadata()
    .then((meta) => {
      const expectedSharpFormat = format === 'PNG' ? 'png' : 'jpeg';
      if (meta.format !== expectedSharpFormat) {
        throw new DesignJobValidationError(
          `Uploaded export image decoded as ${meta.format ?? 'unknown'}, expected ${expectedSharpFormat}.`
        );
      }
      if (!meta.width || !meta.height) {
        throw new DesignJobValidationError(
          'Uploaded export image has invalid dimensions.'
        );
      }
      return { widthPx: meta.width, heightPx: meta.height };
    });
}

async function enqueueExportCleanup(params: {
  organisationId: string;
  bucket: string;
  objectKey: string;
  reason: 'UPLOAD_REJECTED' | 'UPLOAD_ABANDONED' | 'EXPORT_SUPERSEDED';
  lastError?: string;
}): Promise<void> {
  await prisma.creativeStorageCleanup
    .upsert({
      where: { objectKey: params.objectKey },
      create: {
        organisationId: params.organisationId,
        bucket: params.bucket,
        objectKey: params.objectKey,
        reason: params.reason,
        status: 'PENDING',
        lastError: params.lastError ?? null,
      },
      update: {
        reason: params.reason,
        status: 'PENDING',
        lastError: params.lastError ?? null,
        nextRetryAt: new Date(),
      },
    })
    .catch(() => undefined);
}

export async function listDesignJobExports(
  organisationId: string,
  jobId: string
): Promise<ExportRecordSummary[]> {
  const job = await prisma.designJob.findFirst({
    where: { id: jobId, organisationId },
    select: { id: true },
  });
  if (!job) {
    throw new DesignJobNotFoundError();
  }

  const rows = await prisma.exportRecord.findMany({
    where: { organisationId, designJobId: job.id },
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
  });

  return rows.map(mapExportRecordSummary);
}

export async function createExportDeliverableUploadIntent(
  actor: DesignActorContext,
  input: CreateExportUploadIntentInput,
  deps: DesignExportServiceDependencies = {}
): Promise<{
  intent: CreativeUploadIntentSummary;
  upload: PresignedUploadTarget;
}> {
  const storage = deps.storage ?? createCreativeObjectStorageProvider();
  const now = (deps.now ?? (() => new Date()))();

  const job = await prisma.designJob.findFirst({
    where: { id: input.designJobId, organisationId: actor.organisationId },
    select: { id: true, status: true },
  });
  if (!job) {
    throw new DesignJobNotFoundError();
  }
  if (job.status === 'CANCELLED') {
    throw new DesignExportConflictError(
      'Cannot upload exports for a cancelled design job.',
      'JOB_CANCELLED'
    );
  }

  const existing = await prisma.creativeUploadIntent.findUnique({
    where: { idempotencyKey: input.idempotencyKey },
  });
  if (existing) {
    if (
      existing.organisationId !== actor.organisationId ||
      existing.kind !== 'EXPORT_DELIVERABLE'
    ) {
      throw new DesignExportConflictError(
        'Upload intent idempotency key conflicts with an existing record.',
        'IDEMPOTENCY_KEY_CONFLICT'
      );
    }
    if (existing.status !== 'PENDING' || existing.expiresAt <= now) {
      throw new DesignExportConflictError(
        `Upload intent is ${existing.status} and cannot be reused.`,
        'UPLOAD_INTENT_NOT_REUSABLE'
      );
    }
    const presigned = await storage.createPresignedPutUrl({
      key: existing.storageKey,
      contentType: existing.expectedMimeType,
      contentLength: existing.expectedByteSize,
    });
    return {
      intent: {
        id: existing.id,
        kind: existing.kind,
        status: existing.status,
        expectedMimeType: existing.expectedMimeType,
        expectedByteSize: existing.expectedByteSize,
        maxAllowedBytes: existing.maxAllowedBytes,
        expiresAt: existing.expiresAt.toISOString(),
        verifiedAt: existing.verifiedAt ? existing.verifiedAt.toISOString() : null,
      },
      upload: {
        url: presigned.url,
        method: presigned.method,
        requiredHeaders: presigned.requiredHeaders,
        expiresAt: presigned.expiresAt.toISOString(),
      },
    };
  }

  const objectKey = buildExportDeliverableObjectKey({
    envPrefix: storage.envPrefix,
    organisationId: actor.organisationId,
    designJobId: job.id,
    extension: exportExtensionFromFormat(input.format),
  });
  assertKeyMatchesExportDeliverableScope(objectKey, {
    envPrefix: storage.envPrefix,
    organisationId: actor.organisationId,
    designJobId: job.id,
  });

  const presigned = await storage.createPresignedPutUrl({
    key: objectKey,
    contentType: input.mimeType,
    contentLength: input.byteSize,
  });

  const created = await prisma.creativeUploadIntent.create({
    data: {
      organisationId: actor.organisationId,
      requestedByUserId: actor.userId,
      kind: 'EXPORT_DELIVERABLE',
      idempotencyKey: input.idempotencyKey,
      storageBucket: storage.bucket,
      storageKey: objectKey,
      expectedMimeType: input.mimeType,
      expectedByteSize: input.byteSize,
      expectedSha256: input.sha256,
      maxAllowedBytes: CREATIVE_BYTE_LIMITS.EXPORT_DELIVERABLE_MAX_BYTES,
      status: 'PENDING',
      expiresAt: presigned.expiresAt,
    },
  });

  return {
    intent: {
      id: created.id,
      kind: created.kind,
      status: created.status,
      expectedMimeType: created.expectedMimeType,
      expectedByteSize: created.expectedByteSize,
      maxAllowedBytes: created.maxAllowedBytes,
      expiresAt: created.expiresAt.toISOString(),
      verifiedAt: null,
    },
    upload: {
      url: presigned.url,
      method: presigned.method,
      requiredHeaders: presigned.requiredHeaders,
      expiresAt: presigned.expiresAt.toISOString(),
    },
  };
}

export async function completeExportDeliverableUpload(
  actor: DesignActorContext,
  input: CreateExportRecordInput,
  deps: DesignExportServiceDependencies = {}
): Promise<{ exportRecord: ExportRecordSummary; idempotentReplay: boolean }> {
  const storage = deps.storage ?? createCreativeObjectStorageProvider();
  const precheckNow = (deps.now ?? (() => new Date()))();

  const existingOwnerExport = await prisma.exportRecord.findFirst({
    where: {
      organisationId: actor.organisationId,
      designJobId: input.designJobId,
      uploadIntentId: input.uploadIntentId,
    },
  });
  if (existingOwnerExport) {
    return {
      exportRecord: mapExportRecordSummary(existingOwnerExport),
      idempotentReplay: true,
    };
  }

  const intent = await prisma.creativeUploadIntent.findFirst({
    where: {
      id: input.uploadIntentId,
      organisationId: actor.organisationId,
      kind: 'EXPORT_DELIVERABLE',
    },
  });
  if (!intent) {
    throw new DesignJobValidationError('Export upload intent not found.');
  }

  assertKeyMatchesExportDeliverableScope(intent.storageKey, {
    envPrefix: storage.envPrefix,
    organisationId: actor.organisationId,
    designJobId: input.designJobId,
  });

  let actualBytes: Uint8Array | null = null;
  let actualSha256: string | null = null;
  let verifiedDims: { widthPx: number | null; heightPx: number | null } = {
    widthPx: null,
    heightPx: null,
  };

  if (intent.status === 'PENDING') {
    if (intent.expiresAt <= precheckNow) {
      await prisma.creativeUploadIntent.updateMany({
        where: { id: intent.id, status: 'PENDING' },
        data: { status: 'EXPIRED' },
      });
      throw new DesignExportConflictError(
        'Export upload intent has expired. Request a fresh upload intent.',
        'UPLOAD_INTENT_EXPIRED'
      );
    }

    let downloaded: { body: Uint8Array };
    try {
      downloaded = await storage.getObjectBounded(
        intent.storageKey,
        CREATIVE_BYTE_LIMITS.EXPORT_DELIVERABLE_MAX_BYTES
      );
    } catch (err) {
      await prisma.creativeUploadIntent.updateMany({
        where: { id: intent.id, status: 'PENDING' },
        data: { status: 'REJECTED', rejectionReason: 'OBJECT_READ_FAILED' },
      });
      throw err;
    }

    actualBytes = downloaded.body;
    actualSha256 = crypto
      .createHash('sha256')
      .update(actualBytes)
      .digest('hex');

    if (
      actualBytes.byteLength !== intent.expectedByteSize ||
      (intent.expectedSha256 && actualSha256 !== intent.expectedSha256)
    ) {
      await prisma.creativeUploadIntent.updateMany({
        where: { id: intent.id, status: 'PENDING' },
        data: {
          status: 'REJECTED',
          verifiedByteSize: actualBytes.byteLength,
          verifiedSha256: actualSha256,
          rejectionReason: 'CHECKSUM_OR_SIZE_MISMATCH',
        },
      });
      await storage.deleteObject(intent.storageKey).catch(async (err) => {
        await enqueueExportCleanup({
          organisationId: actor.organisationId,
          bucket: intent.storageBucket,
          objectKey: intent.storageKey,
          reason: 'UPLOAD_REJECTED',
          lastError: err instanceof Error ? err.message : 'delete failed',
        });
      });
      throw new DesignJobValidationError(
        'Uploaded export file size or SHA-256 checksum does not match upload intent.'
      );
    }

    try {
      verifiedDims = await validateExportDeliverableBytes(
        input.format,
        actualBytes
      );
    } catch (err) {
      await prisma.creativeUploadIntent.updateMany({
        where: { id: intent.id, status: 'PENDING' },
        data: {
          status: 'REJECTED',
          verifiedByteSize: actualBytes.byteLength,
          verifiedSha256: actualSha256,
          rejectionReason: 'INVALID_EXPORT_BINARY',
        },
      });
      await storage.deleteObject(intent.storageKey).catch(async (delErr) => {
        await enqueueExportCleanup({
          organisationId: actor.organisationId,
          bucket: intent.storageBucket,
          objectKey: intent.storageKey,
          reason: 'UPLOAD_REJECTED',
          lastError: delErr instanceof Error ? delErr.message : 'delete failed',
        });
      });
      throw err;
    }
  } else if (intent.status !== 'VERIFIED') {
    throw new DesignExportConflictError(
      `Export upload intent is ${intent.status} and cannot be finalized.`,
      'UPLOAD_INTENT_NOT_REUSABLE'
    );
  }

  const finalized = await prisma.$transaction(
    async (tx) => {
      const finalNow = (deps.now ?? (() => new Date()))();

      await tx.$queryRaw<
        Array<{ id: string }>
      >`SELECT id FROM design_jobs WHERE id = ${input.designJobId} AND organisation_id = ${actor.organisationId} FOR UPDATE`;

      const job = await tx.designJob.findFirst({
        where: { id: input.designJobId, organisationId: actor.organisationId },
        select: { id: true, status: true, exportedAt: true },
      });
      if (!job) {
        throw new DesignJobNotFoundError();
      }

      const existingInsideTx = await tx.exportRecord.findFirst({
        where: {
          organisationId: actor.organisationId,
          designJobId: job.id,
          uploadIntentId: input.uploadIntentId,
        },
      });
      if (existingInsideTx) {
        return { record: existingInsideTx, idempotentReplay: true };
      }

      if (!actualBytes || !actualSha256) {
        throw new DesignExportConflictError(
          'Export upload intent was already consumed by another request.',
          'UPLOAD_INTENT_NOT_REUSABLE'
        );
      }

      const claimedIntent = await tx.creativeUploadIntent.updateMany({
        where: {
          id: intent.id,
          organisationId: actor.organisationId,
          status: 'PENDING',
        },
        data: {
          status: 'VERIFIED',
          verifiedByteSize: actualBytes.byteLength,
          verifiedSha256: actualSha256,
          verifiedAt: finalNow,
        },
      });
      if (claimedIntent.count !== 1) {
        throw new DesignExportConflictError(
          'Export upload intent was already consumed.',
          'UPLOAD_INTENT_NOT_REUSABLE'
        );
      }

      // If marked final for this variant, unset previous final flag on matching variant
      if (input.isFinal) {
        await tx.exportRecord.updateMany({
          where: {
            organisationId: actor.organisationId,
            designJobId: job.id,
            variantLabel: input.variantLabel ?? null,
            isFinal: true,
          },
          data: { isFinal: false },
        });
      }

      // ExportRecord is NEVER approved for publish or published automatically.
      const record = await tx.exportRecord.create({
        data: {
          organisationId: actor.organisationId,
          designJobId: job.id,
          uploadedByUserId: actor.userId,
          uploadIntentId: intent.id,
          format: input.format,
          storageBucket: intent.storageBucket,
          storageKey: intent.storageKey,
          mimeType: intent.expectedMimeType,
          byteSize: actualBytes.byteLength,
          sha256: actualSha256,
          widthPx: verifiedDims.widthPx ?? input.widthPx ?? null,
          heightPx: verifiedDims.heightPx ?? input.heightPx ?? null,
          resolutionDpi: input.resolutionDpi ?? null,
          isApprovedForPublish: false,
          ownerApprovedAt: null,
          ownerApprovedByUserId: null,
          publishedAt: null,
          variantLabel: input.variantLabel ?? null,
          revisionNote: input.revisionNote ?? null,
          isFinal: Boolean(input.isFinal),
        },
      });

      // Advance APPROVED -> EXPORTED (keeping PUBLISHED strictly separate!) or IN_PROGRESS -> AWAITING_REVIEW
      const currentStatus = job.status as DesignJobStatus;
      if (currentStatus === 'APPROVED') {
        await tx.designJob.update({
          where: { id: job.id },
          data: {
            status: 'EXPORTED',
            exportedAt: job.exportedAt ?? finalNow,
          },
        });
        await tx.designJobHistory.create({
          data: {
            organisationId: actor.organisationId,
            designJobId: job.id,
            previousStatus: 'APPROVED',
            newStatus: 'EXPORTED',
            note: `Verified ${input.format} flyer uploaded (SHA-256 ${actualSha256.slice(0, 12)}...). Publication still requires explicit owner confirmation.`,
            changedByUserId: actor.userId,
          },
        });
      } else if (currentStatus === 'IN_PROGRESS') {
        await tx.designJob.update({
          where: { id: job.id },
          data: { status: 'AWAITING_REVIEW' },
        });
        await tx.designJobHistory.create({
          data: {
            organisationId: actor.organisationId,
            designJobId: job.id,
            previousStatus: 'IN_PROGRESS',
            newStatus: 'AWAITING_REVIEW',
            note: `Verified ${input.format} flyer uploaded for owner review (SHA-256 ${actualSha256.slice(0, 12)}...).`,
            changedByUserId: actor.userId,
          },
        });
      }

      await auditService.recordAuditEvent(tx, {
        organisationId: actor.organisationId,
        actorUserId: actor.userId,
        action: auditService.AUDIT_ACTIONS.EXPORT_RECORD_CREATED,
        entityType: 'ExportRecord',
        entityId: record.id,
        metadata: {
          designJobId: job.id,
          format: input.format,
          byteSize: actualBytes.byteLength,
        },
      });

      return { record, idempotentReplay: false };
    },
    { maxWait: 10000, timeout: 15000 }
  );

  return {
    exportRecord: mapExportRecordSummary(finalized.record),
    idempotentReplay: finalized.idempotentReplay,
  };
}

export async function getExportDeliverableFile(
  organisationId: string,
  jobId: string,
  exportId: string,
  deps: DesignExportServiceDependencies = {}
): Promise<{
  body: Uint8Array;
  mimeType: string;
  byteSize: number;
  filename: string;
}> {
  const storage = deps.storage ?? createCreativeObjectStorageProvider();
  const record = await prisma.exportRecord.findFirst({
    where: { id: exportId, designJobId: jobId, organisationId },
  });
  if (!record) {
    throw new ExportRecordNotFoundError();
  }
  if (record.storageBucket !== storage.bucket) {
    throw new DesignJobValidationError('Export bucket mismatch.');
  }

  assertKeyMatchesExportDeliverableScope(record.storageKey, {
    envPrefix: storage.envPrefix,
    organisationId,
    designJobId: jobId,
  });

  const obj = await storage.getObjectBounded(
    record.storageKey,
    CREATIVE_BYTE_LIMITS.EXPORT_DELIVERABLE_MAX_BYTES
  );

  const ext = exportExtensionFromFormat(record.format as ExportFileFormat);
  return {
    body: obj.body,
    mimeType: record.mimeType,
    byteSize: obj.body.byteLength,
    filename: `design-${jobId}-export-${record.id}.${ext}`,
  };
}

export async function setExportPublishApproval(
  actor: DesignActorContext,
  jobId: string,
  exportId: string,
  input: ApproveExportForPublishInput
): Promise<ExportRecordSummary> {
  return prisma.$transaction(async (tx) => {
    const existing = await tx.exportRecord.findFirst({
      where: {
        id: exportId,
        designJobId: jobId,
        organisationId: actor.organisationId,
      },
    });
    if (!existing) {
      throw new ExportRecordNotFoundError();
    }

    const now = new Date();
    const updated = await tx.exportRecord.update({
      where: { id: existing.id },
      data: {
        isApprovedForPublish: input.isApprovedForPublish,
        ownerApprovedAt: input.isApprovedForPublish ? now : null,
        ownerApprovedByUserId: input.isApprovedForPublish ? actor.userId : null,
      },
    });

    await auditService.recordAuditEvent(tx, {
      organisationId: actor.organisationId,
      actorUserId: actor.userId,
      action: auditService.AUDIT_ACTIONS.EXPORT_OWNER_APPROVAL_CHANGED,
      entityType: 'ExportRecord',
      entityId: existing.id,
      metadata: {
        designJobId: jobId,
        isApprovedForPublish: input.isApprovedForPublish,
      },
    });

    return mapExportRecordSummary(updated);
  });
}

export async function updateExportMetadata(
  actor: DesignActorContext,
  jobId: string,
  exportId: string,
  input: UpdateExportMetadataInput
): Promise<ExportRecordSummary> {
  return prisma.$transaction(async (tx) => {
    const existing = await tx.exportRecord.findFirst({
      where: {
        id: exportId,
        designJobId: jobId,
        organisationId: actor.organisationId,
      },
    });
    if (!existing) {
      throw new ExportRecordNotFoundError();
    }

    const nextVariantLabel =
      input.variantLabel !== undefined
        ? input.variantLabel
        : existing.variantLabel;
    const nextIsFinal =
      input.isFinal !== undefined ? input.isFinal : existing.isFinal;

    if (nextIsFinal) {
      await tx.exportRecord.updateMany({
        where: {
          organisationId: actor.organisationId,
          designJobId: jobId,
          variantLabel: nextVariantLabel ?? null,
          isFinal: true,
          id: { not: existing.id },
        },
        data: { isFinal: false },
      });
    }

    const updated = await tx.exportRecord.update({
      where: { id: existing.id },
      data: {
        ...(input.variantLabel !== undefined
          ? { variantLabel: input.variantLabel }
          : {}),
        ...(input.revisionNote !== undefined
          ? { revisionNote: input.revisionNote }
          : {}),
        ...(input.isFinal !== undefined ? { isFinal: input.isFinal } : {}),
      },
    });

    await auditService.recordAuditEvent(tx, {
      organisationId: actor.organisationId,
      actorUserId: actor.userId,
      action: auditService.AUDIT_ACTIONS.EXPORT_METADATA_UPDATED,
      entityType: 'ExportRecord',
      entityId: existing.id,
      metadata: {
        designJobId: jobId,
        hasVariantLabel: Boolean(updated.variantLabel),
        isFinal: updated.isFinal,
      },
    });

    return mapExportRecordSummary(updated);
  });
}

export async function listFlyerGallery(
  organisationId: string,
  query: FlyerGalleryQuery
): Promise<FlyerGalleryResponse> {
  const jobWhere: Prisma.DesignJobWhereInput = { organisationId };
  if (query.category !== 'ALL') {
    jobWhere.category = query.category;
  }
  if (query.memberId) {
    jobWhere.memberId = query.memberId;
  }

  const where: Prisma.ExportRecordWhereInput = {
    organisationId,
    designJob: jobWhere,
  };

  if (query.approval === 'approved') {
    where.isApprovedForPublish = true;
  } else if (query.approval === 'unapproved') {
    where.isApprovedForPublish = false;
  }

  if (query.year !== undefined) {
    const start = new Date(Date.UTC(query.year, 0, 1));
    const end = new Date(Date.UTC(query.year + 1, 0, 1));
    where.createdAt = { gte: start, lt: end };
  }

  if (query.q) {
    where.OR = [
      { variantLabel: { contains: query.q, mode: 'insensitive' } },
      { revisionNote: { contains: query.q, mode: 'insensitive' } },
      { designJob: { title: { contains: query.q, mode: 'insensitive' } } },
      {
        designJob: {
          member: { fullName: { contains: query.q, mode: 'insensitive' } },
        },
      },
      {
        designJob: {
          event: { title: { contains: query.q, mode: 'insensitive' } },
        },
      },
    ];
  }

  const skip = (query.page - 1) * query.limit;

  const [total, rows] = await Promise.all([
    prisma.exportRecord.count({ where }),
    prisma.exportRecord.findMany({
      where,
      orderBy: [{ isFinal: 'desc' }, { createdAt: 'desc' }, { id: 'desc' }],
      skip,
      take: query.limit,
      select: {
        id: true,
        designJobId: true,
        format: true,
        mimeType: true,
        byteSize: true,
        widthPx: true,
        heightPx: true,
        variantLabel: true,
        revisionNote: true,
        isFinal: true,
        isApprovedForPublish: true,
        createdAt: true,
        designJob: {
          select: {
            title: true,
            category: true,
            status: true,
            memberId: true,
            member: { select: { fullName: true } },
            eventId: true,
            event: { select: { title: true } },
          },
        },
      },
    }),
  ]);

  const items: FlyerGalleryItem[] = rows.map((row) => ({
    exportId: row.id,
    designJobId: row.designJobId,
    jobTitle: row.designJob.title,
    category: row.designJob.category as DesignCategory,
    jobStatus: row.designJob.status as DesignJobStatus,
    memberId: row.designJob.memberId ?? null,
    memberName: row.designJob.member?.fullName ?? null,
    eventId: row.designJob.eventId ?? null,
    eventTitle: row.designJob.event?.title ?? null,
    format: row.format as ExportFileFormat,
    mimeType: row.mimeType,
    byteSize: row.byteSize,
    widthPx: row.widthPx,
    heightPx: row.heightPx,
    variantLabel: row.variantLabel ?? null,
    revisionNote: row.revisionNote ?? null,
    isFinal: row.isFinal,
    isApprovedForPublish: row.isApprovedForPublish,
    createdAt: row.createdAt.toISOString(),
  }));

  const totalPages = total === 0 ? 0 : Math.ceil(total / query.limit);

  return {
    items,
    pagination: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages,
      hasNextPage: query.page < totalPages,
      hasPreviousPage: query.page > 1 && total > 0,
    },
  };
}
