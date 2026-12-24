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
  DESIGN_JOB_STATUS_LABELS,
  EVENT_CATEGORY_LABELS,
  EVENT_MATERIAL_TYPES,
  EVENT_MATERIAL_TYPE_LABELS,
  type EventMaterialItem,
  type EventMaterialType,
} from '@crelune/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { type Href, useLocalSearchParams, useRouter } from 'expo-router';
import {
  Archive,
  Calendar,
  CheckCircle2,
  MapPin,
  Palette,
  Plus,
  RotateCcw,
  Trash2,
} from 'lucide-react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { invalidateAfterEventMutation } from '@/api/cache-invalidation';
import { queryKeys } from '@/api/query-keys';
import { mobileApiClient } from '@/auth/runtime';
import { ListRow } from '@/components/ui/ListRow';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { DetailSkeleton } from '@/components/ui/SkeletonBlock';
import { StatusBanner } from '@/components/ui/StatusBanner';
import { StatusChip } from '@/components/ui/StatusChip';
import { SurfaceCard } from '@/components/ui/SurfaceCard';
import { TextField } from '@/components/ui/TextField';
import { formatCivilDateDisplay } from '@/features/calendar/calendar-helpers';
import { describeOperationalError } from '@/features/more/notification-formatters';
import { useSafeTopEdges } from '@/hooks/useSafeTopEdges';
import { useAuth } from '@/providers/AuthProvider';
import { useNetworkStatus } from '@/providers/NetworkProvider';
import {
  getDesignJobStatusMeta,
  getEventMaterialStatusMeta,
  getEventStatusMeta,
} from '@/theme/status-tones';
import {
  colors,
  fontFamily,
  radii,
  spacing,
  typography,
} from '@/theme/tokens';

function firstParam(raw: string | string[] | undefined): string {
  if (Array.isArray(raw)) return (raw[0] ?? '').trim();
  return (raw ?? '').trim();
}

export default function EventDetailScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const safeTopEdges = useSafeTopEdges();
  const { isAuthenticated } = useAuth();
  const { isOnline } = useNetworkStatus();
  const params = useLocalSearchParams<{ id?: string | string[] }>();
  const eventId = firstParam(params.id);

  const [newMatTitle, setNewMatTitle] = useState('');
  const [newMatType, setNewMatType] =
    useState<EventMaterialType>('PROGRAMME_FLYER');
  const [feedbackSuccess, setFeedbackSuccess] = useState<string | null>(null);
  const [feedbackError, setFeedbackError] = useState<string | null>(null);

  const detailQuery = useQuery({
    queryKey: queryKeys.events.detail(eventId),
    queryFn: () => mobileApiClient.fetchEventDetail(eventId),
    enabled: isAuthenticated && Boolean(eventId),
  });

  const event = detailQuery.data?.event;

  const completeMutation = useMutation({
    mutationFn: () =>
      mobileApiClient.updateEvent(eventId, { status: 'COMPLETED' }),
    onSuccess: async () => {
      await invalidateAfterEventMutation(queryClient, eventId);
      setFeedbackSuccess('Programme marked Completed.');
      setFeedbackError(null);
    },
    onError: (err) => {
      setFeedbackError(
        describeOperationalError(err, isOnline, 'Failed to update status.')
      );
    },
  });

  const archiveMutation = useMutation({
    mutationFn: (shouldArchive: boolean) =>
      shouldArchive
        ? mobileApiClient.archiveEvent(eventId)
        : mobileApiClient.restoreEvent(eventId),
    onSuccess: async (_res, shouldArchive) => {
      await invalidateAfterEventMutation(queryClient, eventId);
      setFeedbackSuccess(
        shouldArchive ? 'Event archived.' : 'Event restored to active schedule.'
      );
      setFeedbackError(null);
    },
    onError: (err) => {
      setFeedbackError(
        describeOperationalError(err, isOnline, 'Failed to update archive state.')
      );
    },
  });

  const addMaterialMutation = useMutation({
    mutationFn: () =>
      mobileApiClient.createEventMaterial(eventId, {
        title: newMatTitle.trim(),
        materialType: newMatType,
        status: 'PENDING',
      }),
    onSuccess: async (res) => {
      setNewMatTitle('');
      await invalidateAfterEventMutation(queryClient, eventId);
      setFeedbackSuccess(`Added "${res.material.title}" to checklist.`);
      setFeedbackError(null);
    },
    onError: (err) => {
      setFeedbackError(
        describeOperationalError(err, isOnline, 'Unable to add material item.')
      );
    },
  });

  const createDesignMutation = useMutation({
    mutationFn: (material: EventMaterialItem) =>
      mobileApiClient.createDesignForEventMaterial(eventId, material.id, {
        priority: 'NORMAL',
      }),
    onSuccess: async (res) => {
      await invalidateAfterEventMutation(queryClient, eventId);
      setFeedbackSuccess(
        `Created Design Job for "${res.material.title}". Readiness now tracks its workflow.`
      );
      setFeedbackError(null);
    },
    onError: (err) => {
      setFeedbackError(
        describeOperationalError(err, isOnline, 'Unable to create design job.')
      );
    },
  });

  const deleteMaterialMutation = useMutation({
    mutationFn: (materialId: string) =>
      mobileApiClient.deleteEventMaterial(eventId, materialId),
    onSuccess: async () => {
      await invalidateAfterEventMutation(queryClient, eventId);
      setFeedbackError(null);
    },
    onError: (err) => {
      setFeedbackError(
        describeOperationalError(err, isOnline, 'Unable to delete material item.')
      );
    },
  });

  const statusMeta = event ? getEventStatusMeta(event.status) : null;
  const readyTotal = event
    ? event.materialsProgress.readyCount + event.materialsProgress.publishedCount
    : 0;

  return (
    <SafeAreaView style={styles.safeArea} edges={safeTopEdges}>
      <ScreenHeader
        testID="event-detail-header"
        title="Programme Details"
        subtitle={event ? EVENT_CATEGORY_LABELS[event.category] : undefined}
        fallbackHref={'/events' as Href}
      />

      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={detailQuery.isRefetching}
            onRefresh={() => {
              void detailQuery.refetch();
            }}
            tintColor={colors.primary.DEFAULT}
            colors={[colors.primary.DEFAULT]}
          />
        }
      >
        {detailQuery.isPending && !event ? (
          <DetailSkeleton testID="event-detail-skeleton" />
        ) : null}

        {detailQuery.isError && !event ? (
          <StatusBanner
            testID="event-detail-error"
            tone={isOnline ? 'error' : 'warning'}
            title="Unable to load event"
            message={describeOperationalError(
              detailQuery.error,
              isOnline,
              'Could not load this programme.'
            )}
            actionLabel="Retry"
            onAction={() => {
              void detailQuery.refetch();
            }}
          />
        ) : null}

        {feedbackSuccess ? (
          <StatusBanner
            testID="event-detail-success-banner"
            tone="success"
            message={feedbackSuccess}
            onDismiss={() => setFeedbackSuccess(null)}
          />
        ) : null}

        {feedbackError ? (
          <StatusBanner
            testID="event-detail-action-error-banner"
            tone="error"
            message={feedbackError}
            onDismiss={() => setFeedbackError(null)}
          />
        ) : null}

        {event && statusMeta ? (
          <>
            <SurfaceCard style={styles.heroCard}>
              <View style={styles.badgeRow}>
                <StatusChip label={statusMeta.label} tone={statusMeta.tone} />
                {!event.isActive ? (
                  <StatusChip label="Archived" tone="error" />
                ) : null}
              </View>

              <Text
                testID="event-detail-title"
                accessibilityRole="header"
                style={typography.title}
              >
                {event.title}
              </Text>

              {event.theme ? (
                <Text style={typography.secondary}>Theme: {event.theme}</Text>
              ) : null}

              <View style={styles.divider} />

              <View style={styles.metaStack}>
                <View style={styles.metaRow}>
                  <View style={styles.iconTile}>
                    <Calendar
                      size={16}
                      strokeWidth={1.75}
                      color={colors.text.primary}
                    />
                  </View>
                  <View style={styles.flex}>
                    <Text style={typography.label}>Schedule</Text>
                    <Text style={typography.secondary}>
                      {event.endDate && event.endDate !== event.startDate
                        ? `${formatCivilDateDisplay(event.startDate, {
                            longMonth: true,
                          })} – ${formatCivilDateDisplay(event.endDate, {
                            longMonth: true,
                          })}`
                        : formatCivilDateDisplay(event.startDate, {
                            longMonth: true,
                          })}
                      {event.startTime ? ` at ${event.startTime}` : ''}
                    </Text>
                  </View>
                </View>

                <View style={styles.metaRow}>
                  <View style={styles.iconTile}>
                    <MapPin
                      size={16}
                      strokeWidth={1.75}
                      color={colors.text.primary}
                    />
                  </View>
                  <View style={styles.flex}>
                    <Text style={typography.label}>Location</Text>
                    <Text style={typography.secondary}>
                      {event.location ?? 'No location specified'}
                    </Text>
                  </View>
                </View>
              </View>

              {event.description ? (
                <View style={styles.notesBlock}>
                  <Text style={typography.label}>Description</Text>
                  <Text style={typography.secondary}>{event.description}</Text>
                </View>
              ) : null}

              {event.notes ? (
                <View style={styles.notesBlock}>
                  <Text style={typography.label}>Creative & Media Notes</Text>
                  <Text style={typography.secondary}>{event.notes}</Text>
                </View>
              ) : null}

              <View style={styles.heroActions}>
                {event.isActive && event.status !== 'COMPLETED' ? (
                  <PrimaryButton
                    testID="event-mark-completed-button"
                    label="Mark Completed"
                    size="sm"
                    variant="secondary"
                    icon={
                      <CheckCircle2
                        size={14}
                        strokeWidth={1.75}
                        color={colors.text.primary}
                      />
                    }
                    isLoading={completeMutation.isPending}
                    disabled={!isOnline || completeMutation.isPending}
                    onPress={() => completeMutation.mutate()}
                    style={styles.flex}
                  />
                ) : null}

                <PrimaryButton
                  testID="event-archive-toggle-button"
                  label={event.isActive ? 'Archive' : 'Restore'}
                  size="sm"
                  variant={event.isActive ? 'ghost' : 'primary'}
                  icon={
                    event.isActive ? (
                      <Archive
                        size={14}
                        strokeWidth={1.75}
                        color={colors.primary.DEFAULT}
                      />
                    ) : (
                      <RotateCcw
                        size={14}
                        strokeWidth={1.75}
                        color={colors.text.inverted}
                      />
                    )
                  }
                  isLoading={archiveMutation.isPending}
                  disabled={!isOnline || archiveMutation.isPending}
                  onPress={() => archiveMutation.mutate(event.isActive)}
                />
              </View>
            </SurfaceCard>

            {/* Programme Materials Checklist */}
            <View style={styles.sectionBlock}>
              <SectionHeader
                title="Programme Materials"
                meta={
                  event.materialsProgress.activeCount > 0
                    ? `${readyTotal}/${event.materialsProgress.activeCount} ready`
                    : 'Checklist'
                }
              />

              <SurfaceCard style={styles.card}>
                {event.isActive ? (
                  <View style={styles.addMaterialBox}>
                    <TextField
                      testID="event-add-material-input"
                      label="Add Deliverable"
                      placeholder="e.g. Projection Welcome Slide"
                      value={newMatTitle}
                      onChangeText={setNewMatTitle}
                      editable={!addMaterialMutation.isPending}
                    />
                    <View style={styles.matTypeRow}>
                      {EVENT_MATERIAL_TYPES.slice(0, 4).map((t) => {
                        const selected = newMatType === t;
                        return (
                          <Pressable
                            key={t}
                            onPress={() => setNewMatType(t)}
                            style={[
                              styles.matTypePill,
                              selected && styles.matTypePillSelected,
                            ]}
                          >
                            <Text
                              style={[
                                styles.matTypeText,
                                selected && styles.matTypeTextSelected,
                              ]}
                            >
                              {EVENT_MATERIAL_TYPE_LABELS[t]}
                            </Text>
                          </Pressable>
                        );
                      })}
                    </View>
                    <PrimaryButton
                      testID="event-add-material-button"
                      label="Add Material"
                      size="sm"
                      variant="primary"
                      icon={
                        <Plus
                          size={14}
                          strokeWidth={2}
                          color={colors.text.inverted}
                        />
                      }
                      isLoading={addMaterialMutation.isPending}
                      disabled={
                        !isOnline ||
                        !newMatTitle.trim() ||
                        addMaterialMutation.isPending
                      }
                      onPress={() => addMaterialMutation.mutate()}
                    />
                  </View>
                ) : null}

                {event.materials.length === 0 ? (
                  <Text style={typography.secondary}>
                    No required materials recorded yet.
                  </Text>
                ) : (
                  <View style={styles.materialsList}>
                    {event.materials.map((mat, idx) => {
                      const matMeta = getEventMaterialStatusMeta(
                        mat.effectiveStatus
                      );
                      return (
                        <View
                          key={mat.id}
                          testID={`event-material-row-${mat.id}`}
                          style={[
                            styles.materialRow,
                            idx > 0 && styles.materialRowBorder,
                          ]}
                        >
                          <View style={styles.materialHeader}>
                            <View style={styles.flex}>
                              <Text style={typography.cardTitle}>{mat.title}</Text>
                              <Text style={typography.caption}>
                                {EVENT_MATERIAL_TYPE_LABELS[mat.materialType]}
                              </Text>
                            </View>
                            <StatusChip
                              testID={`event-material-status-${mat.id}`}
                              label={matMeta.label}
                              tone={matMeta.tone}
                            />
                          </View>

                          <View style={styles.materialActions}>
                            {mat.designJob ? (
                              <Pressable
                                testID={`event-material-open-design-${mat.id}`}
                                onPress={() =>
                                  router.push({
                                    pathname: '/designs/[id]',
                                    params: { id: mat.designJob!.id },
                                  } as Href)
                                }
                                style={styles.linkedJobPill}
                              >
                                <Palette
                                  size={14}
                                  strokeWidth={1.75}
                                  color={colors.text.primary}
                                />
                                <Text style={styles.linkedJobText} numberOfLines={1}>
                                  {DESIGN_JOB_STATUS_LABELS[mat.designJob.status]} · Open Design
                                </Text>
                              </Pressable>
                            ) : event.isActive ? (
                              <PrimaryButton
                                testID={`event-material-create-design-${mat.id}`}
                                label="Create Design"
                                size="sm"
                                variant="secondary"
                                icon={
                                  <Palette
                                    size={14}
                                    strokeWidth={1.75}
                                    color={colors.text.primary}
                                  />
                                }
                                isLoading={createDesignMutation.isPending}
                                disabled={!isOnline || createDesignMutation.isPending}
                                onPress={() => createDesignMutation.mutate(mat)}
                                style={styles.flex}
                              />
                            ) : null}

                            <Pressable
                              accessibilityRole="button"
                              accessibilityLabel={`Remove ${mat.title}`}
                              disabled={
                                !isOnline || deleteMaterialMutation.isPending
                              }
                              onPress={() => deleteMaterialMutation.mutate(mat.id)}
                              style={styles.removeBtn}
                            >
                              <Trash2
                                size={16}
                                strokeWidth={1.75}
                                color={colors.text.secondary}
                              />
                            </Pressable>
                          </View>
                        </View>
                      );
                    })}
                  </View>
                )}
              </SurfaceCard>
            </View>

            {/* Linked Design Jobs */}
            <View style={styles.sectionBlock}>
              <SectionHeader
                title="Linked Design Jobs"
                meta={`${event.designJobs.length} total`}
              />
              <SurfaceCard>
                {event.designJobs.length === 0 ? (
                  <Text style={typography.secondary}>
                    No linked design jobs yet.
                  </Text>
                ) : (
                  <View>
                    {event.designJobs.map((job, idx) => {
                      const jobMeta = getDesignJobStatusMeta(job.status);
                      return (
                        <ListRow
                          key={job.id}
                          testID={`event-design-job-${job.id}`}
                          title={job.title}
                          subtitle={
                            job.dueDate
                              ? `Due ${formatCivilDateDisplay(job.dueDate)}`
                              : undefined
                          }
                          showDivider={idx > 0}
                          showChevron
                          leading={
                            <View style={styles.iconTile}>
                              <Palette
                                size={16}
                                strokeWidth={1.75}
                                color={colors.text.primary}
                              />
                            </View>
                          }
                          trailing={
                            <StatusChip
                              label={jobMeta.label}
                              tone={jobMeta.tone}
                            />
                          }
                          onPress={() =>
                            router.push({
                              pathname: '/designs/[id]',
                              params: { id: job.id },
                            } as Href)
                          }
                        />
                      );
                    })}
                  </View>
                )}
              </SurfaceCard>
            </View>
          </>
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
  heroCard: {
    gap: spacing.md,
    borderRadius: radii.xl - 4,
  },
  card: {
    gap: spacing.md,
  },
  badgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  divider: {
    height: 1,
    backgroundColor: '#F1F0F5',
  },
  metaStack: {
    gap: spacing.md,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  iconTile: {
    width: 36,
    height: 36,
    borderRadius: radii.sm,
    backgroundColor: '#F3F3F6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  notesBlock: {
    borderTopWidth: 1,
    borderTopColor: '#F1F0F5',
    paddingTop: spacing.md,
    gap: 4,
  },
  heroActions: {
    flexDirection: 'row',
    gap: spacing.sm,
    paddingTop: spacing.xs,
  },
  sectionBlock: {
    gap: spacing.sm,
  },
  addMaterialBox: {
    padding: spacing.md,
    borderRadius: radii.md,
    backgroundColor: colors.surface.tonal,
    gap: spacing.sm,
  },
  matTypeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  matTypePill: {
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: 5,
    borderRadius: radii.pill,
    backgroundColor: colors.surface.DEFAULT,
  },
  matTypePillSelected: {
    backgroundColor: colors.primary.DEFAULT,
  },
  matTypeText: {
    fontFamily: fontFamily.medium,
    fontSize: 11,
    color: colors.text.primary,
  },
  matTypeTextSelected: {
    fontFamily: fontFamily.semiBold,
    color: colors.text.inverted,
  },
  materialsList: {
    gap: spacing.md,
  },
  materialRow: {
    gap: spacing.sm,
  },
  materialRowBorder: {
    borderTopWidth: 1,
    borderTopColor: '#F1F0F5',
    paddingTop: spacing.md,
  },
  materialHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  materialActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  linkedJobPill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: spacing.md,
    paddingVertical: 8,
    borderRadius: radii.pill,
    backgroundColor: colors.surface.tonal,
  },
  linkedJobText: {
    fontFamily: fontFamily.semiBold,
    fontSize: 12,
    color: colors.text.primary,
  },
  removeBtn: {
    width: 38,
    height: 38,
    borderRadius: radii.pill,
    backgroundColor: colors.surface.tonal,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
