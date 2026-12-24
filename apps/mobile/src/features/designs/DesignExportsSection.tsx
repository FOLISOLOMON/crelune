import { useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {
  canTransitionDesignJobStatus,
  type DesignJobStatus,
  type ExportRecordSummary,
} from '@crelune/shared';
import {
  CheckCircle2,
  Download,
  FileText,
  Maximize2,
  Share2,
  ShieldCheck,
  X,
} from 'lucide-react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { mobileApiClient, mobileSessionManager } from '@/auth/runtime';
import { AuthenticatedImage } from '@/components/ui/AuthenticatedImage';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { StatusBanner, type BannerTone } from '@/components/ui/StatusBanner';
import { StatusChip } from '@/components/ui/StatusChip';
import { SurfaceCard } from '@/components/ui/SurfaceCard';
import {
  buildExportFileName,
  describeDesignApiError,
  formatByteSize,
  formatExportDimensions,
  formatIsoTimestamp,
  getDesignExportFilePath,
  isImageExportFormat,
} from '@/features/designs/design-helpers';
import {
  downloadAndPreviewPrivateExport,
  isNativeExportPreviewAvailable,
  sharePrivateExport,
} from '@/platform/file-system';
import {
  colors,
  fontFamily,
  radii,
  shadows,
  spacing,
  touchTarget,
  typography,
} from '@/theme/tokens';

export interface DesignExportsSectionProps {
  designJobId: string;
  jobTitle: string;
  jobStatus: DesignJobStatus;
  exports: ExportRecordSummary[] | undefined;
  isLoading: boolean;
  isError: boolean;
  errorMessage: string | null;
  onRetry: () => void;
  isOnline: boolean;
  approvingExportId: string | null;
  approvalError: string | null;
  onDismissApprovalError: () => void;
  onToggleExportApproval: (exportId: string, nextApproved: boolean) => void;
  shareCaption?: string | null;
  onConfirmPublishAfterShare?: () => void;
}

interface ViewerNoticeState {
  exportId: string;
  tone: BannerTone;
  message: string;
}

export function DesignExportsSection({
  designJobId,
  jobTitle,
  jobStatus,
  exports: exportsProp,
  isLoading,
  isError,
  errorMessage,
  onRetry,
  isOnline,
  approvingExportId,
  approvalError,
  onDismissApprovalError,
  onToggleExportApproval,
  shareCaption,
  onConfirmPublishAfterShare,
}: DesignExportsSectionProps) {
  const [previewModalExport, setPreviewModalExport] =
    useState<ExportRecordSummary | null>(null);
  const [openingExportId, setOpeningExportId] = useState<string | null>(null);
  const [sharingExportId, setSharingExportId] = useState<string | null>(null);
  const [showPublishPrompt, setShowPublishPrompt] = useState(false);
  const [viewerNotice, setViewerNotice] = useState<ViewerNoticeState | null>(
    null
  );

  const canModifyApproval =
    isOnline && jobStatus !== 'PUBLISHED' && jobStatus !== 'CANCELLED';
  const nativeViewerAvailable = isNativeExportPreviewAvailable();

  const handleOpenExport = async (exp: ExportRecordSummary) => {
    if (openingExportId) return;

    if (!isOnline) {
      setViewerNotice({
        exportId: exp.id,
        tone: 'warning',
        message: 'You are offline. Reconnect to download and preview this file.',
      });
      return;
    }

    setOpeningExportId(exp.id);
    setViewerNotice(null);

    try {
      const creds =
        await mobileSessionManager.ensureFreshCredentials('proactive');
      const filePath = getDesignExportFilePath(designJobId, exp.id);
      const outcome = await downloadAndPreviewPrivateExport({
        url: `${mobileApiClient.getBaseUrl()}${filePath}`,
        accessToken: creds.accessToken,
        fileName: buildExportFileName(jobTitle, exp),
        mimeType: exp.mimeType,
        title: `${jobTitle} (${exp.format})`,
      });

      if (outcome.status === 'cannot_preview') {
        setViewerNotice({
          exportId: exp.id,
          tone: 'warning',
          message: outcome.message,
        });
      } else if (outcome.status === 'unavailable') {
        setViewerNotice({
          exportId: exp.id,
          tone: 'info',
          message: outcome.message,
        });
      } else if (outcome.status === 'error') {
        setViewerNotice({
          exportId: exp.id,
          tone: 'error',
          message: outcome.message,
        });
      }
    } catch (err) {
      const described = describeDesignApiError(
        err,
        'Unable to authenticate download for this deliverable. Please retry.',
        isOnline
      );
      setViewerNotice({
        exportId: exp.id,
        tone: 'error',
        message: described.message,
      });
    } finally {
      setOpeningExportId(null);
    }
  };

  const handleShareExport = async (exp: ExportRecordSummary) => {
    if (sharingExportId) return;

    if (!isOnline) {
      setViewerNotice({
        exportId: exp.id,
        tone: 'warning',
        message: 'You are offline. Reconnect to download and share this flyer.',
      });
      return;
    }

    setSharingExportId(exp.id);
    setViewerNotice(null);

    try {
      const creds =
        await mobileSessionManager.ensureFreshCredentials('proactive');
      const filePath = getDesignExportFilePath(designJobId, exp.id);
      const outcome = await sharePrivateExport({
        url: `${mobileApiClient.getBaseUrl()}${filePath}`,
        accessToken: creds.accessToken,
        fileName: buildExportFileName(jobTitle, exp),
        mimeType: exp.mimeType,
        title: `${jobTitle} (${exp.format})`,
        caption: shareCaption ?? null,
      });

      if (outcome.status === 'shared') {
        if (
          onConfirmPublishAfterShare &&
          canTransitionDesignJobStatus(jobStatus, 'PUBLISHED')
        ) {
          setShowPublishPrompt(true);
        } else {
          setViewerNotice({
            exportId: exp.id,
            tone: 'info',
            message: 'Flyer shared. Status was not changed automatically.',
          });
        }
      } else if (outcome.status === 'unavailable') {
        setViewerNotice({
          exportId: exp.id,
          tone: 'info',
          message: outcome.message,
        });
      } else if (outcome.status === 'error') {
        setViewerNotice({
          exportId: exp.id,
          tone: 'error',
          message: outcome.message,
        });
      }
    } catch (err) {
      const described = describeDesignApiError(
        err,
        'Unable to authenticate download for sharing. Please retry.',
        isOnline
      );
      setViewerNotice({
        exportId: exp.id,
        tone: 'error',
        message: described.message,
      });
    } finally {
      setSharingExportId(null);
    }
  };

  const exportsList = exportsProp ?? [];
  const hasLoadedExports = exportsProp !== undefined;

  return (
    <View style={styles.rootStack}>
      {/* Deliverables & Publish Approval */}
      <View style={styles.sectionBlock} testID="design-exports-section">
        <SectionHeader
          title="Finished Flyers & Deliverables"
          meta={
            hasLoadedExports
              ? `${exportsList.length} file${exportsList.length === 1 ? '' : 's'}`
              : undefined
          }
        />

        {approvalError ? (
          <StatusBanner
            testID="design-export-approval-error"
            tone="error"
            title="Approval update failed"
            message={approvalError}
            onDismiss={onDismissApprovalError}
          />
        ) : null}

        {isLoading && !hasLoadedExports ? (
          <SurfaceCard style={styles.loadingCard}>
            <ActivityIndicator size="small" color={colors.primary.DEFAULT} />
            <Text style={typography.secondary}>
              Loading finished flyer deliverables…
            </Text>
          </SurfaceCard>
        ) : isError && !hasLoadedExports ? (
          <StatusBanner
            testID="design-exports-error"
            tone={isOnline ? 'error' : 'warning'}
            title="Unable to load finished flyers"
            message={
              errorMessage ?? 'Could not load uploaded flyer deliverables.'
            }
            actionLabel="Retry"
            onAction={onRetry}
          />
        ) : exportsList.length === 0 ? (
          <SurfaceCard style={styles.emptyCard} testID="design-exports-empty">
            <Text style={typography.bodyStrong}>No flyers uploaded yet</Text>
            <Text style={typography.secondary}>
              Upload finished PNG, JPEG, or PDF flyers in CRELUNE Web to preview
              them privately and approve them for publishing here.
            </Text>
          </SurfaceCard>
        ) : (
          <View style={styles.cardsStack}>
            {exportsList.map((exp) => {
              const isImage = isImageExportFormat(exp.format);
              const dimsText = formatExportDimensions(
                exp.widthPx,
                exp.heightPx,
                exp.resolutionDpi
              );
              const filePath = getDesignExportFilePath(designJobId, exp.id);
              const isApprovingThis = approvingExportId === exp.id;
              const isOpeningThis = openingExportId === exp.id;
              const itemViewerNotice =
                viewerNotice?.exportId === exp.id ? viewerNotice : null;

              return (
                <SurfaceCard
                  key={exp.id}
                  testID={`design-export-card-${exp.id}`}
                  style={styles.exportCard}
                >
                  <View style={styles.exportTopRow}>
                    <View style={styles.formatRow}>
                      <View style={styles.formatBadge}>
                        <Text style={styles.formatBadgeText}>{exp.format}</Text>
                      </View>
                      {exp.variantLabel ? (
                        <StatusChip
                          testID={`design-export-variant-chip-${exp.id}`}
                          label={exp.variantLabel}
                          tone="neutral"
                        />
                      ) : null}
                      {exp.isFinal ? (
                        <StatusChip
                          testID={`design-export-final-chip-${exp.id}`}
                          label="Final"
                          tone="success"
                        />
                      ) : null}
                      <Text style={typography.caption}>
                        {formatByteSize(exp.byteSize)}
                      </Text>
                    </View>

                    <StatusChip
                      testID={`design-export-approval-chip-${exp.id}`}
                      label={
                        exp.isApprovedForPublish
                          ? 'Approved for Publish'
                          : 'Not Approved'
                      }
                      tone={exp.isApprovedForPublish ? 'success' : 'neutral'}
                    />
                  </View>

                  {dimsText ? (
                    <Text style={typography.secondary}>{dimsText}</Text>
                  ) : null}
                  {exp.revisionNote ? (
                    <Text style={typography.caption}>
                      Note: {exp.revisionNote}
                    </Text>
                  ) : null}

                  {/* Preview Surface */}
                  {isImage ? (
                    <Pressable
                      testID={`design-export-zoom-trigger-${exp.id}`}
                      accessibilityRole="button"
                      accessibilityLabel={`Open full-screen preview of ${exp.format} deliverable`}
                      accessibilityHint="Enlarges the artwork for detailed review."
                      onPress={() => setPreviewModalExport(exp)}
                      style={({ pressed }) => [
                        styles.imagePreviewWrap,
                        pressed && styles.pressed,
                      ]}
                    >
                      <AuthenticatedImage
                        testID={`design-export-image-${exp.id}`}
                        path={filePath}
                        versionKey={exp.id}
                        shape="rect"
                        height={210}
                        contentFit="contain"
                        accessibilityLabel={`${jobTitle} ${exp.format} export`}
                      />
                      <View style={styles.zoomHintPill}>
                        <Maximize2 size={12} color={colors.text.primary} />
                        <Text style={styles.zoomHintText}>Tap to enlarge</Text>
                      </View>
                    </Pressable>
                  ) : (
                    <View
                      testID={`design-export-pdf-card-${exp.id}`}
                      style={styles.pdfPreviewBox}
                    >
                      <View style={styles.pdfIconWrap}>
                        <FileText size={24} color={colors.primary.DEFAULT} />
                      </View>
                      <View style={styles.flex}>
                        <Text style={typography.cardTitle}>
                          PDF Deliverable ({formatByteSize(exp.byteSize)})
                        </Text>
                        <Text style={typography.caption}>
                          {dimsText
                            ? `${dimsText} · Open in native viewer to inspect layout.`
                            : 'Open in your device’s native PDF viewer to inspect print bleed and typography.'}
                        </Text>
                      </View>
                    </View>
                  )}

                  {/* Timestamps */}
                  <View style={styles.metaStack}>
                    <Text style={typography.caption}>
                      Exported {formatIsoTimestamp(exp.createdAt)}
                    </Text>
                    {exp.isApprovedForPublish && exp.ownerApprovedAt ? (
                      <View style={styles.approvedMetaRow}>
                        <CheckCircle2
                          size={14}
                          color={colors.status.success.DEFAULT}
                        />
                        <Text style={styles.approvedMetaText}>
                          Owner approved{' '}
                          {formatIsoTimestamp(exp.ownerApprovedAt)}
                        </Text>
                      </View>
                    ) : null}
                    {exp.isApprovedForPublish && jobStatus !== 'PUBLISHED' ? (
                      <Text style={typography.caption}>
                        Approved for publish — confirm Published separately once
                        released.
                      </Text>
                    ) : null}
                  </View>

                  {itemViewerNotice ? (
                    <StatusBanner
                      testID="design-export-viewer-banner"
                      tone={itemViewerNotice.tone}
                      message={itemViewerNotice.message}
                      onDismiss={() => setViewerNotice(null)}
                    />
                  ) : null}

                  {/* Deliverable Actions */}
                  <View style={styles.exportActions}>
                    <PrimaryButton
                      testID={`design-export-open-btn-${exp.id}`}
                      label={
                        exp.format === 'PDF'
                          ? 'Open PDF'
                          : 'Open / Download'
                      }
                      variant="secondary"
                      size="sm"
                      icon={
                        <Download size={15} color={colors.text.primary} />
                      }
                      isLoading={isOpeningThis}
                      disabled={!isOnline || Boolean(openingExportId)}
                      accessibilityHint={
                        nativeViewerAvailable
                          ? 'Downloads privately and opens in your device viewer.'
                          : 'Checks native viewer availability on this runtime.'
                      }
                      onPress={() => {
                        void handleOpenExport(exp);
                      }}
                      style={styles.flexBtn}
                    />

                    <PrimaryButton
                      testID={`design-export-share-btn-${exp.id}`}
                      label="Share Flyer"
                      variant="secondary"
                      size="sm"
                      icon={<Share2 size={15} color={colors.text.primary} />}
                      isLoading={sharingExportId === exp.id}
                      disabled={!isOnline || Boolean(sharingExportId)}
                      accessibilityHint="Shares this finished flyer via WhatsApp or other apps without automatically marking it published."
                      onPress={() => {
                        void handleShareExport(exp);
                      }}
                      style={styles.flexBtn}
                    />

                    <PrimaryButton
                      testID={`design-export-approve-btn-${exp.id}`}
                      label={
                        exp.isApprovedForPublish
                          ? 'Revoke Approval'
                          : 'Approve for Publish'
                      }
                      variant={
                        exp.isApprovedForPublish ? 'secondary' : 'primary'
                      }
                      size="sm"
                      icon={
                        <ShieldCheck
                          size={15}
                          color={
                            exp.isApprovedForPublish
                              ? colors.text.primary
                              : colors.text.inverted
                          }
                        />
                      }
                      isLoading={isApprovingThis}
                      disabled={!canModifyApproval || Boolean(approvingExportId)}
                      accessibilityHint="Marks this deliverable ready for publication without automatically publishing the design job."
                      onPress={() =>
                        onToggleExportApproval(
                          exp.id,
                          !exp.isApprovedForPublish
                        )
                      }
                      style={styles.flexBtn}
                    />
                  </View>
                </SurfaceCard>
              );
            })}
          </View>
        )}
      </View>

      {/* Full-Screen Zoomable Image Preview Modal */}
      <Modal
        visible={previewModalExport !== null}
        animationType="fade"
        statusBarTranslucent
        onRequestClose={() => setPreviewModalExport(null)}
      >
        <SafeAreaView
          testID="design-export-fullscreen-modal"
          style={styles.fullscreenBackdrop}
          edges={['top', 'bottom']}
        >
          <View style={styles.fullscreenHeader}>
            <View style={styles.flex}>
              <Text style={styles.fullscreenTitle} numberOfLines={1}>
                {jobTitle}
              </Text>
              {previewModalExport ? (
                <Text style={styles.fullscreenSubtitle} numberOfLines={1}>
                  {previewModalExport.format} ·{' '}
                  {formatByteSize(previewModalExport.byteSize)}
                  {formatExportDimensions(
                    previewModalExport.widthPx,
                    previewModalExport.heightPx,
                    previewModalExport.resolutionDpi
                  )
                    ? ` · ${formatExportDimensions(
                        previewModalExport.widthPx,
                        previewModalExport.heightPx,
                        previewModalExport.resolutionDpi
                      )}`
                    : ''}
                </Text>
              ) : null}
            </View>
            <Pressable
              testID="design-export-fullscreen-close"
              accessibilityRole="button"
              accessibilityLabel="Close full-screen preview"
              onPress={() => setPreviewModalExport(null)}
              style={styles.fullscreenCloseBtn}
            >
              <X size={22} color={colors.text.inverted} />
            </Pressable>
          </View>

          {previewModalExport ? (
            <ScrollView
              contentContainerStyle={styles.fullscreenScrollContent}
              maximumZoomScale={4}
              minimumZoomScale={1}
              centerContent
              showsHorizontalScrollIndicator={false}
              showsVerticalScrollIndicator={false}
            >
              <AuthenticatedImage
                testID={`design-export-fullscreen-image-${previewModalExport.id}`}
                path={getDesignExportFilePath(
                  designJobId,
                  previewModalExport.id
                )}
                versionKey={previewModalExport.id}
                shape="rect"
                width="100%"
                height={480}
                contentFit="contain"
                accessibilityLabel={`Full-screen ${previewModalExport.format} preview for ${jobTitle}`}
                style={styles.fullscreenImageBox}
              />
            </ScrollView>
          ) : null}
        </SafeAreaView>
      </Modal>

      <ConfirmDialog
        testID="design-export-post-share-publish-dialog"
        visible={showPublishPrompt}
        title="Flyer Shared — Mark as Published?"
        message="Sharing never changes a job's status automatically. Confirm if you have finished posting this flyer and want to mark the job as Published."
        confirmLabel="Mark as Published"
        cancelLabel="Keep Current Status"
        onConfirm={() => {
          setShowPublishPrompt(false);
          onConfirmPublishAfterShare?.();
        }}
        onCancel={() => setShowPublishPrompt(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  rootStack: {
    gap: spacing.lg,
  },
  sectionBlock: {
    gap: spacing.sm,
  },
  flex: {
    flex: 1,
  },
  loadingCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  emptyCard: {
    gap: spacing.xs,
  },
  cardsStack: {
    gap: spacing.md,
  },
  exportCard: {
    gap: spacing.md,
  },
  exportTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  formatRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  formatBadge: {
    backgroundColor: colors.primary.light,
    borderRadius: radii.sm,
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
  },
  formatBadgeText: {
    fontFamily: fontFamily.bold,
    fontSize: 12,
    color: colors.primary.DEFAULT,
    letterSpacing: 0.4,
  },
  imagePreviewWrap: {
    position: 'relative',
    borderRadius: 20,
    backgroundColor: colors.surface.muted,
    overflow: 'hidden',
  },
  zoomHintPill: {
    position: 'absolute',
    right: spacing.sm,
    bottom: spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.surface.DEFAULT,
    borderRadius: radii.pill,
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: 5,
    ...shadows.xs,
  },
  zoomHintText: {
    fontFamily: fontFamily.semiBold,
    fontSize: 11,
    color: colors.text.primary,
  },
  pdfPreviewBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radii.md,
    backgroundColor: colors.surface.tonal,
  },
  pdfIconWrap: {
    width: 48,
    height: 48,
    borderRadius: radii.md,
    backgroundColor: '#F3F3F6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  metaStack: {
    gap: 4,
  },
  approvedMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  approvedMetaText: {
    fontFamily: fontFamily.semiBold,
    fontSize: 12,
    color: colors.status.success.text,
  },
  exportActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  flexBtn: {
    flex: 1,
    minWidth: 136,
  },
  pressed: {
    opacity: 0.85,
  },
  studioCard: {
    gap: spacing.md,
  },
  studioHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  studioIconWrap: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: '#F3F3F6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  issueGroup: {
    gap: spacing.xs,
  },
  issueRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.xs,
  },
  issueErrorText: {
    flex: 1,
    fontFamily: fontFamily.regular,
    fontSize: 13,
    lineHeight: 19,
    color: colors.status.error.text,
  },
  dispatchSection: {
    gap: spacing.sm,
  },
  dispatchList: {
    gap: spacing.sm,
  },
  dispatchRow: {
    padding: spacing.md,
    borderRadius: radii.md,
    backgroundColor: colors.surface.tonal,
    gap: spacing.xs,
  },
  dispatchTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  fullscreenBackdrop: {
    flex: 1,
    backgroundColor: '#18151F',
  },
  fullscreenHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    gap: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.12)',
  },
  fullscreenTitle: {
    fontFamily: fontFamily.bold,
    fontSize: 16,
    color: colors.text.inverted,
  },
  fullscreenSubtitle: {
    fontFamily: fontFamily.regular,
    fontSize: 12,
    color: colors.lavender.light,
  },
  fullscreenCloseBtn: {
    width: touchTarget.min,
    height: touchTarget.min,
    borderRadius: radii.pill,
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  fullscreenScrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: spacing.lg,
  },
  fullscreenImageBox: {
    backgroundColor: '#24212B',
    borderColor: 'rgba(255, 255, 255, 0.12)',
  },
});
