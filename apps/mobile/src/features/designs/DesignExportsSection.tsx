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
import type {
  DesignJobPreparationSnapshot,
  DesignJobStatus,
  ExportRecordSummary,
} from '@crelune/shared';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Download,
  FileText,
  Maximize2,
  Monitor,
  ShieldCheck,
  X,
} from 'lucide-react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { mobileApiClient, mobileSessionManager } from '@/auth/runtime';
import { AuthenticatedImage } from '@/components/ui/AuthenticatedImage';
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
} from '@/platform/file-system';
import { getCreativeDispatchStatusMeta } from '@/theme/status-tones';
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
  preparation: DesignJobPreparationSnapshot | undefined;
  isLoading: boolean;
  isError: boolean;
  errorMessage: string | null;
  onRetry: () => void;
  isOnline: boolean;
  approvingExportId: string | null;
  approvalError: string | null;
  onDismissApprovalError: () => void;
  onToggleExportApproval: (exportId: string, nextApproved: boolean) => void;
}

interface ViewerNoticeState {
  exportId: string;
  tone: BannerTone;
  message: string;
}

const DEFAULT_DESKTOP_STUDIO_NOTICE =
  'Affinity 3.3 editing, PSD and native .afdesign layer editing, template uploads, and Windows Creative Agent execution run on your Windows studio workstation or CRELUNE Web.';

export function DesignExportsSection({
  designJobId,
  jobTitle,
  jobStatus,
  preparation,
  isLoading,
  isError,
  errorMessage,
  onRetry,
  isOnline,
  approvingExportId,
  approvalError,
  onDismissApprovalError,
  onToggleExportApproval,
}: DesignExportsSectionProps) {
  const [previewModalExport, setPreviewModalExport] =
    useState<ExportRecordSummary | null>(null);
  const [openingExportId, setOpeningExportId] = useState<string | null>(null);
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

  const exportsList = preparation?.exports ?? [];
  const dispatches = preparation?.dispatches ?? [];
  const issues = preparation?.issues ?? [];
  const warnings = preparation?.warnings ?? [];
  const desktopNoticeText =
    preparation?.manualFallback.notice?.trim() || DEFAULT_DESKTOP_STUDIO_NOTICE;

  return (
    <View style={styles.rootStack}>
      {/* Deliverables & Publish Approval */}
      <View style={styles.sectionBlock} testID="design-exports-section">
        <SectionHeader
          title="Exported Deliverables"
          meta={
            preparation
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

        {isLoading && !preparation ? (
          <SurfaceCard style={styles.loadingCard}>
            <ActivityIndicator size="small" color={colors.primary.DEFAULT} />
            <Text style={typography.secondary}>
              Loading exports and studio preparation status…
            </Text>
          </SurfaceCard>
        ) : isError && !preparation ? (
          <StatusBanner
            testID="design-preparation-error"
            tone={isOnline ? 'error' : 'warning'}
            title="Unable to load exports & preparation"
            message={
              errorMessage ??
              'Could not load export deliverables or preparation snapshot.'
            }
            actionLabel="Retry"
            onAction={onRetry}
          />
        ) : exportsList.length === 0 ? (
          <SurfaceCard style={styles.emptyCard} testID="design-exports-empty">
            <Text style={typography.bodyStrong}>No exports uploaded yet</Text>
            <Text style={typography.secondary}>
              Deliverables exported from Affinity on your Windows studio
              workstation will appear here for private inspection and owner
              publish approval.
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

      {/* Truthful Read-Only Desktop Studio & Agent Preparation */}
      <View style={styles.sectionBlock} testID="design-desktop-studio-section">
        <SectionHeader
          title="Desktop Studio & Agent"
          meta="Read-only on mobile"
        />
        <SurfaceCard style={styles.studioCard}>
          <View style={styles.studioHeaderRow}>
            <View style={styles.studioIconWrap}>
              <Monitor size={18} color={colors.primary.DEFAULT} />
            </View>
            <View style={styles.flex}>
              <Text style={typography.cardTitle}>
                Windows Studio Workstation
              </Text>
              <Text style={typography.caption}>
                Desktop creative execution
              </Text>
            </View>
          </View>

          <StatusBanner
            testID="design-desktop-only-notice"
            tone="info"
            message={desktopNoticeText}
          />

          {/* Preparation Validation Issues & Warnings */}
          {issues.length > 0 ? (
            <View style={styles.issueGroup}>
              <Text style={typography.label}>Preparation Blockers</Text>
              {issues.map((issue, idx) => (
                <View
                  key={`${issue.code}-${idx}`}
                  style={styles.issueRow}
                >
                  <AlertCircle
                    size={15}
                    color={colors.status.error.DEFAULT}
                  />
                  <Text style={styles.issueErrorText}>{issue.message}</Text>
                </View>
              ))}
            </View>
          ) : null}

          {warnings.length > 0 ? (
            <View style={styles.issueGroup}>
              <Text style={typography.label}>Preparation Notes</Text>
              {warnings.map((warn, idx) => (
                <View
                  key={`${warn.code}-${idx}`}
                  style={styles.issueRow}
                >
                  <AlertTriangle
                    size={15}
                    color={colors.status.warning.DEFAULT}
                  />
                  <Text style={typography.secondary}>{warn.message}</Text>
                </View>
              ))}
            </View>
          ) : null}

          {/* Read-only Dispatches */}
          <View style={styles.dispatchSection}>
            <Text style={typography.label}>
              Windows Agent Dispatches ({dispatches.length})
            </Text>

            {dispatches.length === 0 ? (
              <Text style={typography.secondary}>
                No Windows Creative Agent dispatches recorded for this job yet.
                Manage template pinning and dispatches from CRELUNE Web.
              </Text>
            ) : (
              <View style={styles.dispatchList}>
                {dispatches.map((dispatch) => {
                  const statusMeta = getCreativeDispatchStatusMeta(
                    dispatch.status
                  );
                  return (
                    <View
                      key={dispatch.id}
                      testID={`design-dispatch-item-${dispatch.id}`}
                      style={styles.dispatchRow}
                    >
                      <View style={styles.dispatchTopRow}>
                        <Text style={typography.bodyStrong}>
                          Manifest v{dispatch.manifestVersion}
                        </Text>
                        <StatusChip
                          label={statusMeta.label}
                          tone={statusMeta.tone}
                        />
                      </View>

                      <Text style={typography.caption}>
                        Updated {formatIsoTimestamp(dispatch.updatedAt)}
                      </Text>

                      {dispatch.requiresOwnerIntervention ? (
                        <StatusBanner
                          testID={`design-dispatch-intervention-${dispatch.id}`}
                          tone="warning"
                          title="Owner attention required on desktop"
                          message={
                            dispatch.interventionReason ||
                            'This dispatch requires review on your Windows workstation or in CRELUNE Web before continuing.'
                          }
                        />
                      ) : null}

                      {dispatch.errorMessage ? (
                        <StatusBanner
                          tone="error"
                          message={dispatch.errorMessage}
                        />
                      ) : null}
                    </View>
                  );
                })}
              </View>
            )}
          </View>
        </SurfaceCard>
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
