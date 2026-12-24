'use client';

import React, { useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  FileUp,
  Image as ImageIcon,
  Info,
  Loader2,
  ShieldCheck,
  Star,
} from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@crelune/ui';
import {
  CREATIVE_BYTE_LIMITS,
  EXPORT_VARIANT_PRESETS,
  type ExportFileFormat,
  type ExportRecordSummary,
} from '@crelune/shared';
import {
  completeExportRecordRequest,
  createExportUploadIntentRequest,
  DesignApiError,
  fetchDesignExportsRequest,
  setExportPublishApprovalRequest,
  updateExportMetadataRequest,
  uploadBytesToPresignedUrl,
} from '@/lib/designs/design-api-client';
import {
  computeBufferSha256Hex,
  formatByteSize,
  formatDateTimeDisplay,
} from '@/lib/designs/design-form-utils';

export interface DesignExportsPanelProps {
  jobId: string;
  initialExports: ExportRecordSummary[];
  onJobUpdated?: () => void;
}

function detectExportFormat(file: File): {
  format: ExportFileFormat;
  mimeType: string;
} | null {
  const name = file.name.toLowerCase();
  if (name.endsWith('.png') || file.type === 'image/png') {
    return { format: 'PNG', mimeType: 'image/png' };
  }
  if (
    name.endsWith('.jpg') ||
    name.endsWith('.jpeg') ||
    file.type === 'image/jpeg'
  ) {
    return { format: 'JPEG', mimeType: 'image/jpeg' };
  }
  if (name.endsWith('.pdf') || file.type === 'application/pdf') {
    return { format: 'PDF', mimeType: 'application/pdf' };
  }
  return null;
}

export function DesignExportsPanel({
  jobId,
  initialExports,
  onJobUpdated,
}: DesignExportsPanelProps) {
  const [exportsList, setExportsList] =
    useState<ExportRecordSummary[]>(initialExports);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [togglingExportId, setTogglingExportId] = useState<string | null>(null);
  const [markingFinalId, setMarkingFinalId] = useState<string | null>(null);
  const [selectedVariant, setSelectedVariant] = useState('');
  const [customVariant, setCustomVariant] = useState('');
  const [revisionNote, setRevisionNote] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [banner, setBanner] = useState<string | null>(null);

  const refreshExports = async () => {
    setIsRefreshing(true);
    try {
      const fresh = await fetchDesignExportsRequest(jobId);
      setExportsList(fresh);
    } catch (err) {
      setError(
        err instanceof DesignApiError
          ? err.message
          : 'Unable to refresh finished flyers.'
      );
    } finally {
      setIsRefreshing(false);
    }
  };

  const handleUploadFile = async (
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    const detected = detectExportFormat(file);
    if (!detected) {
      setError('Unsupported file format. Please upload a PNG, JPEG, or PDF flyer.');
      return;
    }

    if (file.size === 0) {
      setError('Selected flyer file is empty.');
      return;
    }

    if (file.size > CREATIVE_BYTE_LIMITS.EXPORT_DELIVERABLE_MAX_BYTES) {
      setError('Flyer file exceeds the 50 MB upload limit.');
      return;
    }

    setIsUploading(true);
    setError(null);
    setBanner(null);

    try {
      const buffer = await file.arrayBuffer();
      const sha256 = await computeBufferSha256Hex(buffer);
      const safeName = file.name
        .replace(/[^a-zA-Z0-9._-]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 120);
      const ext =
        detected.format === 'PNG'
          ? 'png'
          : detected.format === 'JPEG'
            ? 'jpg'
            : 'pdf';
      const originalFilename = safeName.includes('.')
        ? safeName
        : `${safeName || 'flyer'}.${ext}`;

      const idempotencyKey = `exp-${jobId.slice(0, 16)}-${crypto.randomUUID()}`;
      const intentRes = await createExportUploadIntentRequest(jobId, {
        designJobId: jobId,
        format: detected.format,
        originalFilename,
        mimeType: detected.mimeType,
        byteSize: file.size,
        sha256,
        idempotencyKey,
      });

      await uploadBytesToPresignedUrl(intentRes.upload, buffer);

      const resolvedVariant =
        selectedVariant === '__custom__'
          ? customVariant.trim() || null
          : selectedVariant.trim() || null;

      const completed = await completeExportRecordRequest(jobId, {
        designJobId: jobId,
        uploadIntentId: intentRes.intent.id,
        format: detected.format,
        mimeType: detected.mimeType,
        variantLabel: resolvedVariant,
        revisionNote: revisionNote.trim() || null,
      });

      setExportsList((prev) => {
        const filtered = prev.filter((item) => item.id !== completed.exportRecord.id);
        return [completed.exportRecord, ...filtered];
      });
      setRevisionNote('');
      setCustomVariant('');
      setBanner(
        `Uploaded and verified ${completed.exportRecord.format} flyer. Confirm publish approval explicitly when ready to share.`
      );
      onJobUpdated?.();
    } catch (err) {
      setError(
        err instanceof DesignApiError
          ? err.message
          : 'Unable to upload flyer deliverable right now.'
      );
    } finally {
      setIsUploading(false);
    }
  };

  const handleToggleApproval = async (
    exportId: string,
    nextApproved: boolean
  ) => {
    setTogglingExportId(exportId);
    setError(null);
    setBanner(null);

    try {
      const updated = await setExportPublishApprovalRequest(jobId, exportId, {
        isApprovedForPublish: nextApproved,
      });
      setExportsList((prev) =>
        prev.map((item) => (item.id === exportId ? updated : item))
      );
      setBanner(
        nextApproved
          ? 'Flyer approved for publishing.'
          : 'Flyer publish approval revoked.'
      );
    } catch (err) {
      setError(
        err instanceof DesignApiError
          ? err.message
          : 'Unable to update publish approval right now.'
      );
    } finally {
      setTogglingExportId(null);
    }
  };

  const handleToggleFinal = async (exp: ExportRecordSummary) => {
    const nextIsFinal = !exp.isFinal;
    setMarkingFinalId(exp.id);
    setError(null);
    setBanner(null);

    try {
      const updated = await updateExportMetadataRequest(jobId, exp.id, {
        isFinal: nextIsFinal,
      });
      setExportsList((prev) =>
        prev.map((item) => {
          if (item.id === exp.id) return updated;
          if (
            nextIsFinal &&
            (item.variantLabel ?? null) === (updated.variantLabel ?? null)
          ) {
            return { ...item, isFinal: false };
          }
          return item;
        })
      );
      setBanner(
        nextIsFinal
          ? 'Marked this flyer as Final for its size/channel.'
          : 'Removed Final flag from this flyer.'
      );
    } catch (err) {
      setError(
        err instanceof DesignApiError
          ? err.message
          : 'Unable to update Final status right now.'
      );
    } finally {
      setMarkingFinalId(null);
    }
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <ImageIcon className="h-4 w-4 text-[#6541A5]" />
              <CardTitle>Finished Flyers &amp; Deliverables</CardTitle>
            </div>
            <CardDescription>
              Upload completed PNG, JPEG, or PDF flyers, preview them privately, and approve them for publishing.
            </CardDescription>
          </div>

          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              isLoading={isRefreshing}
              onClick={refreshExports}
            >
              Refresh
            </Button>
            <label className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg bg-[#6541A5] px-3 text-xs font-medium text-white hover:bg-[#54348C]">
              {isUploading ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <FileUp className="h-3.5 w-3.5" />
              )}
              <span>{isUploading ? 'Uploading...' : 'Upload Flyer'}</span>
              <input
                type="file"
                accept=".png,.jpg,.jpeg,.pdf,image/png,image/jpeg,application/pdf"
                onChange={handleUploadFile}
                disabled={isUploading}
                className="hidden"
              />
            </label>
          </div>
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        {banner && (
          <div
            role="status"
            className="flex items-center gap-2 rounded-lg border border-[#BBF7D0] bg-[#F0FDF4] px-3.5 py-2.5 text-xs font-medium text-[#166534]"
          >
            <CheckCircle2 className="h-4 w-4 shrink-0 text-[#16A34A]" />
            <span>{banner}</span>
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-3.5 py-2.5 text-xs text-[#991B1B]"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#DC2626]" />
            <span>{error}</span>
          </div>
        )}

        <div className="flex items-start gap-2 rounded-lg border border-[#D3CAEC] bg-[#EFEBF8]/50 px-3 py-2 text-[11px] text-[#24212B]">
          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#6541A5]" />
          <span>
            Uploaded flyers are stored privately and never published automatically. Approve each file and mark the job <strong>Published</strong> in the Production Pipeline after sharing.
          </span>
        </div>

        {/* Optional Variant & Revision Metadata for Next Upload */}
        <div className="grid grid-cols-1 gap-3 rounded-lg border border-[#E8E5ED] bg-[#F8F7FA]/70 p-3 sm:grid-cols-2">
          <div className="space-y-1">
            <label
              htmlFor="export-variant-select"
              className="block text-[11px] font-medium text-[#24212B]"
            >
              Size / Channel (Optional)
            </label>
            <select
              id="export-variant-select"
              value={selectedVariant}
              onChange={(e) => setSelectedVariant(e.target.value)}
              disabled={isUploading}
              className="h-8 w-full rounded-lg border border-[#E8E5ED] bg-white px-2.5 text-xs text-[#24212B]"
            >
              <option value="">General / Unspecified</option>
              {EXPORT_VARIANT_PRESETS.map((preset) => (
                <option key={preset} value={preset}>
                  {preset}
                </option>
              ))}
              <option value="__custom__">Custom label...</option>
            </select>
            {selectedVariant === '__custom__' && (
              <input
                type="text"
                aria-label="Custom size or channel label"
                placeholder="e.g., Church Bulletin Insert"
                maxLength={60}
                value={customVariant}
                onChange={(e) => setCustomVariant(e.target.value)}
                disabled={isUploading}
                className="mt-1.5 h-8 w-full rounded-lg border border-[#E8E5ED] bg-white px-2.5 text-xs text-[#24212B]"
              />
            )}
          </div>

          <div className="space-y-1">
            <label
              htmlFor="export-revision-note"
              className="block text-[11px] font-medium text-[#24212B]"
            >
              Revision Note (Optional)
            </label>
            <input
              id="export-revision-note"
              type="text"
              placeholder="e.g., Fixed surname spelling, brightened portrait"
              maxLength={240}
              value={revisionNote}
              onChange={(e) => setRevisionNote(e.target.value)}
              disabled={isUploading}
              className="h-8 w-full rounded-lg border border-[#E8E5ED] bg-white px-2.5 text-xs text-[#24212B]"
            />
          </div>
        </div>

        {exportsList.length === 0 ? (
          <p className="text-xs text-[#77727F]">
            No finished flyer files uploaded for this design job yet.
          </p>
        ) : (
          <ul className="space-y-3">
            {exportsList.map((exp) => {
              const fileHref = `/api/designs/${encodeURIComponent(jobId)}/exports/${encodeURIComponent(exp.id)}/file`;
              const isImage = exp.format === 'PNG' || exp.format === 'JPEG';

              return (
                <li
                  key={exp.id}
                  className="flex flex-col gap-3 rounded-xl border border-[#E8E5ED] bg-white p-3.5 text-xs sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex items-center gap-3">
                    {isImage ? (
                      <a
                        href={fileHref}
                        target="_blank"
                        rel="noreferrer"
                        className="h-14 w-14 shrink-0 overflow-hidden rounded-lg border border-[#E8E5ED] bg-[#F8F7FA]"
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={fileHref}
                          alt={`${exp.format} flyer deliverable`}
                          className="h-full w-full object-cover"
                        />
                      </a>
                    ) : (
                      <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-lg border border-[#E8E5ED] bg-[#F8F7FA] text-[10px] font-semibold text-[#6541A5]">
                        PDF
                      </div>
                    )}

                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant="primary" size="sm">
                          {exp.format}
                        </Badge>
                        {exp.variantLabel && (
                          <Badge variant="default" size="sm">
                            {exp.variantLabel}
                          </Badge>
                        )}
                        {exp.isFinal && (
                          <Badge variant="success" size="sm">
                            <Star className="mr-0.5 h-3 w-3" />
                            Final
                          </Badge>
                        )}
                        <span className="font-medium text-[#24212B]">
                          {formatByteSize(exp.byteSize)}
                        </span>
                        {exp.widthPx && exp.heightPx && (
                          <span className="text-[11px] text-[#77727F]">
                            {exp.widthPx} × {exp.heightPx} px
                          </span>
                        )}
                        <Badge
                          variant={exp.isApprovedForPublish ? 'success' : 'default'}
                          size="sm"
                        >
                          {exp.isApprovedForPublish
                            ? 'Approved for Publish'
                            : 'Awaiting Publish Approval'}
                        </Badge>
                      </div>
                      {exp.revisionNote && (
                        <p className="text-[11px] font-medium text-[#24212B]">
                          Note: {exp.revisionNote}
                        </p>
                      )}
                      <p className="text-[11px] text-[#77727F]">
                        SHA-256 <code className="font-mono">{exp.sha256.slice(0, 14)}…</code> ·{' '}
                        {formatDateTimeDisplay(exp.createdAt)}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      type="button"
                      variant={exp.isFinal ? 'primary' : 'outline'}
                      size="sm"
                      isLoading={markingFinalId === exp.id}
                      disabled={markingFinalId !== null}
                      onClick={() => handleToggleFinal(exp)}
                    >
                      <Star className="mr-1 h-3 w-3" />
                      {exp.isFinal ? 'Final' : 'Mark Final'}
                    </Button>
                    <a
                      href={fileHref}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 rounded-lg border border-[#E8E5ED] px-2.5 py-1 text-xs font-medium text-[#6541A5] hover:bg-[#F8F7FA]"
                    >
                      <Download className="h-3 w-3" />
                      Preview
                    </a>
                    <Button
                      type="button"
                      variant={exp.isApprovedForPublish ? 'outline' : 'secondary'}
                      size="sm"
                      isLoading={togglingExportId === exp.id}
                      onClick={() =>
                        handleToggleApproval(exp.id, !exp.isApprovedForPublish)
                      }
                    >
                      <ShieldCheck className="mr-1 h-3.5 w-3.5" />
                      {exp.isApprovedForPublish
                        ? 'Revoke Approval'
                        : 'Approve Flyer'}
                    </Button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
