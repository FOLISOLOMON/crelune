import { useState } from 'react';
import {
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {
  DESIGN_CATEGORY_LABELS,
  DESIGN_JOB_STATUS_LABELS,
  type DesignJobPreparationSnapshot,
  type TransitionDesignJobInput,
} from '@crelune/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import {
  ArrowRight,
  Calendar,
  Clock,
  FileCode2,
  Layers,
  Pencil,
  Ruler,
  Share2,
} from 'lucide-react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  invalidateAfterDesignMutation,
  invalidateAfterExportApprovalMutation,
} from '@/api/cache-invalidation';
import { ApiClientError } from '@/api/client';
import { queryKeys } from '@/api/query-keys';
import { mobileApiClient } from '@/auth/runtime';
import { AuthenticatedImage } from '@/components/ui/AuthenticatedImage';
import { ListRow } from '@/components/ui/ListRow';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { DetailSkeleton } from '@/components/ui/SkeletonBlock';
import { StatusBanner } from '@/components/ui/StatusBanner';
import { StatusChip } from '@/components/ui/StatusChip';
import { SurfaceCard } from '@/components/ui/SurfaceCard';
import { DesignExportsSection } from '@/features/designs/DesignExportsSection';
import { DesignTransitionSection } from '@/features/designs/DesignTransitionSection';
import {
  canEditDesignJob,
  describeDesignApiError,
  formatByteSize,
  formatCivilDateDisplay,
  formatIsoTimestamp,
  formatTemplateFormatLabel,
  formatTemplateStudioLabel,
  getTemplateInspectionMeta,
} from '@/features/designs/design-helpers';
import { useSafeTopEdges } from '@/hooks/useSafeTopEdges';
import { useAuth } from '@/providers/AuthProvider';
import { useNetworkStatus } from '@/providers/NetworkProvider';
import {
  getDesignJobStatusMeta,
  getDesignPriorityMeta,
} from '@/theme/status-tones';
import { colors, fontFamily, radii, shadows, spacing, typography } from '@/theme/tokens';

function firstParam(value: string | string[] | undefined): string {
  if (Array.isArray(value)) return value[0] ?? '';
  return value ?? '';
}

export default function DesignJobDetailScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const safeTopEdges = useSafeTopEdges();
  const { isAuthenticated } = useAuth();
  const { isOnline } = useNetworkStatus();

  const rawParams = useLocalSearchParams<{ id?: string | string[] }>();
  const jobId = firstParam(rawParams.id).trim();

  const [transitionError, setTransitionError] = useState<string | null>(null);
  const [transitionSuccess, setTransitionSuccess] = useState<string | null>(
    null
  );
  const [approvingExportId, setApprovingExportId] = useState<string | null>(
    null
  );
  const [approvalError, setApprovalError] = useState<string | null>(null);

  const jobQuery = useQuery({
    queryKey: queryKeys.designs.detail(jobId),
    queryFn: () => mobileApiClient.fetchDesignJob(jobId),
    enabled: isAuthenticated && jobId.length > 0,
  });

  const prepQuery = useQuery({
    queryKey: queryKeys.designs.preparation(jobId),
    queryFn: () => mobileApiClient.fetchDesignPreparation(jobId),
    enabled: isAuthenticated && jobId.length > 0,
  });

  const transitionMutation = useMutation({
    mutationFn: (input: TransitionDesignJobInput) =>
      mobileApiClient.transitionDesignJob(jobId, input),
    onSuccess: async (result) => {
      setTransitionError(null);
      setTransitionSuccess(
        `Status updated to ${DESIGN_JOB_STATUS_LABELS[result.job.status]}.`
      );
      queryClient.setQueryData(queryKeys.designs.detail(jobId), result);
      await invalidateAfterDesignMutation(
        queryClient,
        jobId,
        result.job.memberId
      );
    },
    onError: (err) => {
      setTransitionSuccess(null);
      const described = describeDesignApiError(
        err,
        'Unable to update workflow status right now. Please try again.',
        isOnline
      );
      setTransitionError(described.message);

      if (
        err instanceof ApiClientError &&
        err.serverCode === 'INVALID_STATUS_TRANSITION'
      ) {
        void jobQuery.refetch();
        void prepQuery.refetch();
      }
    },
  });

  const approvalMutation = useMutation({
    mutationFn: ({
      exportId,
      isApprovedForPublish,
    }: {
      exportId: string;
      isApprovedForPublish: boolean;
    }) =>
      mobileApiClient.updateExportApproval(jobId, exportId, {
        isApprovedForPublish,
      }),
    onMutate: ({ exportId }) => {
      setApprovalError(null);
      setApprovingExportId(exportId);
    },
    onSuccess: async (result) => {
      // Strictly update only the export record — NEVER alter job.status to PUBLISHED
      queryClient.setQueryData<{ preparation: DesignJobPreparationSnapshot }>(
        queryKeys.designs.preparation(jobId),
        (prev) => {
          if (!prev) return prev;
          return {
            preparation: {
              ...prev.preparation,
              exports: prev.preparation.exports.map((exp) =>
                exp.id === result.exportRecord.id ? result.exportRecord : exp
              ),
            },
          };
        }
      );
      await invalidateAfterExportApprovalMutation(queryClient, jobId);
    },
    onError: (err) => {
      const described = describeDesignApiError(
        err,
        'Unable to update export approval state right now.',
        isOnline
      );
      setApprovalError(described.message);
    },
    onSettled: () => {
      setApprovingExportId(null);
    },
  });

  const job = jobQuery.data?.job;
  const preparation = prepQuery.data?.preparation;
  const templateBinding = job?.templateBinding ?? preparation?.binding ?? null;

  const canEdit = Boolean(job && canEditDesignJob(job.status));
  const isRefreshing = jobQuery.isRefetching || prepQuery.isRefetching;

  const handleRefresh = () => {
    void Promise.all([jobQuery.refetch(), prepQuery.refetch()]);
  };

  if (!jobId) {
    return (
      <SafeAreaView style={styles.safeArea} edges={safeTopEdges}>
        <ScreenHeader title="Design Job" fallbackHref="/(tabs)/designs" />
        <View style={styles.content}>
          <StatusBanner
            tone="error"
            title="Invalid design job link"
            message="No design job identifier was provided."
          />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={safeTopEdges}>
      <ScreenHeader
        testID="design-detail-header"
        title="Design Job"
        subtitle={job ? DESIGN_CATEGORY_LABELS[job.category] : undefined}
        fallbackHref="/(tabs)/designs"
        rightAction={
          canEdit && job ? (
            <Pressable
              testID="design-detail-edit-button"
              accessibilityRole="button"
              accessibilityLabel="Edit design job"
              onPress={() =>
                router.push({
                  pathname: '/designs/[id]/edit',
                  params: { id: job.id },
                })
              }
              style={({ pressed }) => [
                styles.editHeaderBtn,
                pressed && styles.pressed,
              ]}
            >
              <Pencil size={14} strokeWidth={1.75} color={colors.text.primary} />
              <Text style={styles.editHeaderBtnText}>Edit</Text>
            </Pressable>
          ) : null
        }
      />

      <ScrollView
        testID="design-detail-scroll"
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={handleRefresh}
            tintColor={colors.primary.DEFAULT}
            colors={[colors.primary.DEFAULT]}
          />
        }
      >
        {jobQuery.isPending && !job ? (
          <DetailSkeleton testID="design-detail-skeleton" />
        ) : null}

        {jobQuery.isError && !job ? (
          <StatusBanner
            testID="design-detail-error"
            tone={isOnline ? 'error' : 'warning'}
            title={
              describeDesignApiError(
                jobQuery.error,
                'Unable to load this design job.',
                isOnline
              ).title
            }
            message={
              describeDesignApiError(
                jobQuery.error,
                'Unable to load this design job right now.',
                isOnline
              ).message
            }
            actionLabel="Retry"
            onAction={handleRefresh}
          />
        ) : null}

        {job ? (
          (() => {
            const hasExports = (preparation?.exports?.length ?? 0) > 0;
            const prioritizeProofing =
              hasExports ||
              job.status === 'AWAITING_REVIEW' ||
              job.status === 'APPROVED' ||
              job.status === 'EXPORTED' ||
              job.status === 'PUBLISHED';

            const exportsSection = (
              <DesignExportsSection
                designJobId={job.id}
                jobTitle={job.title}
                jobStatus={job.status}
                preparation={preparation}
                isLoading={prepQuery.isPending}
                isError={prepQuery.isError}
                errorMessage={
                  prepQuery.isError
                    ? describeDesignApiError(
                        prepQuery.error,
                        'Unable to load design preparation and exports.',
                        isOnline
                      ).message
                    : null
                }
                onRetry={() => {
                  void prepQuery.refetch();
                }}
                isOnline={isOnline}
                approvingExportId={approvingExportId}
                approvalError={approvalError}
                onDismissApprovalError={() => setApprovalError(null)}
                onToggleExportApproval={(exportId, isApprovedForPublish) =>
                  approvalMutation.mutate({ exportId, isApprovedForPublish })
                }
              />
            );

            const transitionSection = (
              <DesignTransitionSection
                job={job}
                isOnline={isOnline}
                isPending={transitionMutation.isPending}
                errorMessage={transitionError}
                successMessage={transitionSuccess}
                onDismissError={() => setTransitionError(null)}
                onDismissSuccess={() => setTransitionSuccess(null)}
                onTransition={(input) => transitionMutation.mutate(input)}
              />
            );

            const briefMetadataSection = (
              <SurfaceCard
                style={styles.overviewCard}
                testID="design-brief-metadata-card"
              >
                <Text accessibilityRole="header" style={typography.sectionTitle}>
                  Brief, Template & Specifications
                </Text>

                {/* Specs metadata */}
                {(job.dueDate ||
                  job.targetPlatform ||
                  job.dimensions ||
                  job.preferredTemplateNote) ? (
                  <View style={styles.specsList}>
                    {job.dueDate ? (
                      <View style={styles.specRow}>
                        <Calendar size={15} color={colors.text.secondary} />
                        <Text style={typography.label}>Due Date:</Text>
                        <Text style={typography.body}>
                          {formatCivilDateDisplay(job.dueDate)}
                        </Text>
                      </View>
                    ) : null}
                    {job.targetPlatform ? (
                      <View style={styles.specRow}>
                        <Share2 size={15} color={colors.text.secondary} />
                        <Text style={typography.label}>Platform:</Text>
                        <Text style={[typography.body, styles.flex]}>
                          {job.targetPlatform}
                        </Text>
                      </View>
                    ) : null}
                    {job.dimensions ? (
                      <View style={styles.specRow}>
                        <Ruler size={15} color={colors.text.secondary} />
                        <Text style={typography.label}>Dimensions:</Text>
                        <Text style={[typography.body, styles.flex]}>
                          {job.dimensions}
                        </Text>
                      </View>
                    ) : null}
                    {job.preferredTemplateNote ? (
                      <View style={styles.specRow}>
                        <Layers size={15} color={colors.text.secondary} />
                        <Text style={typography.label}>Template Note:</Text>
                        <Text style={[typography.body, styles.flex]}>
                          {job.preferredTemplateNote}
                        </Text>
                      </View>
                    ) : null}
                  </View>
                ) : null}

                {/* Pinned Template Summary (borderless tonal well) */}
                {templateBinding ? (
                  <View
                    testID="design-detail-template-binding"
                    style={styles.templateBindingBox}
                  >
                    <View style={styles.templateBindingHeader}>
                      <FileCode2 size={16} color={colors.primary.DEFAULT} />
                      <Text style={[typography.cardTitle, styles.flex]}>
                        {templateBinding.templateName}
                      </Text>
                      <StatusChip
                        label={
                          getTemplateInspectionMeta(
                            templateBinding.inspectionStatus
                          ).label
                        }
                        tone={
                          getTemplateInspectionMeta(
                            templateBinding.inspectionStatus
                          ).tone
                        }
                      />
                    </View>
                    <Text style={typography.caption}>
                      v{templateBinding.versionNumber} ·{' '}
                      {formatTemplateFormatLabel(templateBinding.format)} ·{' '}
                      {formatTemplateStudioLabel(
                        templateBinding.templateStudioType
                      )}{' '}
                      · {formatByteSize(templateBinding.byteSize)}
                    </Text>

                    {templateBinding.isPinnedToOlderVersion ? (
                      <StatusBanner
                        testID="design-detail-older-template-warning"
                        tone="warning"
                        title="Pinned to an older template version"
                        message="A newer version of this template is active. Review or update version pinning in CRELUNE Web before dispatching if needed."
                      />
                    ) : null}
                  </View>
                ) : null}

                {/* Creative Brief Text Blocks */}
                {(job.requiredText || job.referenceNotes || job.notes) ? (
                  <View style={styles.briefStack}>
                    {job.requiredText ? (
                      <View style={styles.briefBlock}>
                        <Text style={typography.label}>Required Text</Text>
                        <Text style={typography.body}>{job.requiredText}</Text>
                      </View>
                    ) : null}
                    {job.referenceNotes ? (
                      <View style={styles.briefBlock}>
                        <Text style={typography.label}>Reference Notes</Text>
                        <Text style={typography.body}>{job.referenceNotes}</Text>
                      </View>
                    ) : null}
                    {job.notes ? (
                      <View style={styles.briefBlock}>
                        <Text style={typography.label}>Production Notes</Text>
                        <Text style={typography.body}>{job.notes}</Text>
                      </View>
                    ) : null}
                  </View>
                ) : null}

                {/* Key lifecycle timestamps */}
                <View style={styles.timestampsBox}>
                  <Text style={typography.caption}>
                    Created {formatIsoTimestamp(job.createdAt)}
                  </Text>
                  {job.approvedAt ? (
                    <Text style={typography.caption}>
                      Approved {formatIsoTimestamp(job.approvedAt)}
                    </Text>
                  ) : null}
                  {job.exportedAt ? (
                    <Text style={styles.exportedMetaText}>
                      Exported {formatIsoTimestamp(job.exportedAt)}
                    </Text>
                  ) : null}
                  {job.publishedAt ? (
                    <Text style={styles.publishedMetaText}>
                      Published {formatIsoTimestamp(job.publishedAt)}
                    </Text>
                  ) : null}
                  {job.cancelledAt ? (
                    <Text style={styles.cancelledMetaText}>
                      Cancelled {formatIsoTimestamp(job.cancelledAt)}
                    </Text>
                  ) : null}
                </View>
              </SurfaceCard>
            );

            return (
              <>
                {/* Compact Hero Summary Card */}
                <SurfaceCard
                  style={styles.overviewCard}
                  testID="design-overview-card"
                >
                  <View style={styles.badgesRow}>
                    <StatusChip
                      testID="design-detail-status-chip"
                      label={getDesignJobStatusMeta(job.status).label}
                      tone={getDesignJobStatusMeta(job.status).tone}
                    />
                    <StatusChip
                      testID="design-detail-priority-chip"
                      label={`${getDesignPriorityMeta(job.priority).label} Priority`}
                      tone={getDesignPriorityMeta(job.priority).tone}
                      accessibilityLabel={`Priority: ${getDesignPriorityMeta(job.priority).label}`}
                    />
                  </View>

                  <Text
                    testID="design-detail-title"
                    accessibilityRole="header"
                    style={typography.title}
                  >
                    {job.title}
                  </Text>

                  <Text style={styles.categorySubtitle}>
                    {DESIGN_CATEGORY_LABELS[job.category]}
                    {job.birthdayTargetYear
                      ? ` · ${job.birthdayTargetYear}`
                      : ''}
                    {job.dueDate
                      ? ` · Due ${formatCivilDateDisplay(job.dueDate)}`
                      : ''}
                  </Text>

                  {/* Linked Member Row */}
                  {job.member ? (
                    <View style={styles.linkedMemberBox}>
                      <ListRow
                        testID="design-detail-member-link"
                        title={job.member.preferredName || job.member.fullName}
                        subtitle={
                          job.birthdayTargetYear
                            ? `Linked member · Birthday ${job.birthdayTargetYear}`
                            : job.member.isActive
                              ? 'Linked member'
                              : 'Archived member'
                        }
                        leading={
                          <AuthenticatedImage
                            path={
                              job.member.hasPhoto
                                ? `/api/members/${encodeURIComponent(job.member.id)}/photo`
                                : null
                            }
                            versionKey={job.member.photoUpdatedAt}
                            fallbackName={
                              job.member.preferredName || job.member.fullName
                            }
                            size={40}
                            accessibilityLabel={
                              job.member.preferredName || job.member.fullName
                            }
                          />
                        }
                        showChevron
                        onPress={() =>
                          router.push({
                            pathname: '/members/[id]',
                            params: { id: job.member!.id },
                          })
                        }
                      />
                    </View>
                  ) : null}
                </SurfaceCard>

                {prioritizeProofing ? (
                  <>
                    {exportsSection}
                    {transitionSection}
                    {briefMetadataSection}
                  </>
                ) : (
                  <>
                    {briefMetadataSection}
                    {transitionSection}
                    {exportsSection}
                  </>
                )}

            {/* Status History Timeline */}
            <View style={styles.sectionBlock} testID="design-history-section">
              <SectionHeader
                title="Status History"
                meta={`${job.history.length} entr${job.history.length === 1 ? 'y' : 'ies'}`}
              />
              <SurfaceCard style={styles.historyCard}>
                {job.history.length === 0 ? (
                  <Text style={typography.secondary}>
                    No status transitions recorded yet.
                  </Text>
                ) : (
                  <View style={styles.historyList}>
                    {job.history.map((entry, idx) => (
                      <View
                        key={entry.id}
                        testID={`design-history-entry-${entry.id}`}
                        style={[
                          styles.historyItem,
                          idx > 0 && styles.historyItemBorder,
                        ]}
                      >
                        <View style={styles.historyTopRow}>
                          {entry.previousStatus ? (
                            <View style={styles.historyTransitionRow}>
                              <Text style={typography.label}>
                                {DESIGN_JOB_STATUS_LABELS[entry.previousStatus]}
                              </Text>
                              <ArrowRight
                                size={13}
                                color={colors.text.secondary}
                              />
                              <Text style={styles.historyNewStatus}>
                                {DESIGN_JOB_STATUS_LABELS[entry.newStatus]}
                              </Text>
                            </View>
                          ) : (
                            <Text style={styles.historyNewStatus}>
                              Created as{' '}
                              {DESIGN_JOB_STATUS_LABELS[entry.newStatus]}
                            </Text>
                          )}
                        </View>

                        <View style={styles.historyMetaRow}>
                          <Clock size={12} color={colors.text.secondary} />
                          <Text style={typography.caption}>
                            {formatIsoTimestamp(entry.createdAt)}
                            {entry.changedByName
                              ? ` · ${entry.changedByName}`
                              : ''}
                          </Text>
                        </View>

                        {entry.note ? (
                          <Text style={typography.secondary}>{entry.note}</Text>
                        ) : null}
                      </View>
                    ))}
                  </View>
                )}
              </SurfaceCard>
            </View>
          </>
            );
          })()
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  flex: {
    flex: 1,
  },
  content: {
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.md,
    gap: spacing.lg,
    paddingBottom: spacing['3xl'],
  },
  editHeaderBtn: {
    minHeight: 38,
    paddingHorizontal: spacing.md,
    borderRadius: radii.pill,
    backgroundColor: colors.surface.DEFAULT,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    ...shadows.xs,
  },
  editHeaderBtnText: {
    fontFamily: fontFamily.semiBold,
    fontSize: 13,
    color: colors.text.primary,
  },
  pressed: {
    opacity: 0.72,
  },
  overviewCard: {
    gap: spacing.md,
  },
  badgesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  categorySubtitle: {
    fontFamily: fontFamily.medium,
    fontSize: 13,
    color: colors.text.secondary,
  },
  timestampsBox: {
    gap: 3,
    paddingTop: spacing.xs + 2,
    borderTopWidth: 1,
    borderTopColor: '#F1F0F5',
  },
  exportedMetaText: {
    fontFamily: fontFamily.semiBold,
    fontSize: 12,
    color: colors.status.info.text,
  },
  publishedMetaText: {
    fontFamily: fontFamily.semiBold,
    fontSize: 12,
    color: colors.status.success.text,
  },
  cancelledMetaText: {
    fontFamily: fontFamily.semiBold,
    fontSize: 12,
    color: colors.status.error.text,
  },
  linkedMemberBox: {
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: '#F1F0F5',
  },
  specsList: {
    gap: spacing.sm,
  },
  specRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.xs,
  },
  templateBindingBox: {
    padding: spacing.md,
    borderRadius: radii.md,
    backgroundColor: colors.surface.tonal,
    gap: spacing.sm,
  },
  templateBindingHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  briefStack: {
    gap: spacing.md,
    paddingTop: spacing.xs + 2,
    borderTopWidth: 1,
    borderTopColor: '#F1F0F5',
  },
  briefBlock: {
    gap: 4,
  },
  sectionBlock: {
    gap: spacing.sm,
  },
  historyCard: {
    gap: spacing.sm,
  },
  historyList: {
    gap: spacing.md,
  },
  historyItem: {
    gap: 4,
  },
  historyItemBorder: {
    borderTopWidth: 1,
    borderTopColor: '#F1F0F5',
    paddingTop: spacing.md,
  },
  historyTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  historyTransitionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
  },
  historyNewStatus: {
    fontFamily: fontFamily.semiBold,
    fontSize: 13,
    color: colors.primary.DEFAULT,
  },
  historyMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
});
