import { useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as Linking from 'expo-linking';
import { type Href, useLocalSearchParams, useRouter } from 'expo-router';
import { DESIGN_CATEGORY_LABELS } from '@crelune/shared';
import {
  Archive,
  Cake,
  Mail,
  Palette,
  Pencil,
  Phone,
  RotateCcw,
  Sparkles,
  UserX,
} from 'lucide-react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { invalidateAfterMemberMutation } from '@/api/cache-invalidation';
import { ApiClientError } from '@/api/client';
import { queryKeys } from '@/api/query-keys';
import { mobileApiClient } from '@/auth/runtime';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { EmptyState } from '@/components/ui/EmptyState';
import { ListRow } from '@/components/ui/ListRow';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { DetailSkeleton } from '@/components/ui/SkeletonBlock';
import { StatusBanner } from '@/components/ui/StatusBanner';
import { StatusChip } from '@/components/ui/StatusChip';
import { SurfaceCard } from '@/components/ui/SurfaceCard';
import { MemberPhotoSection } from '@/features/members/MemberPhotoSection';
import {
  formatIsoDateShort,
  formatMemberBirthday,
  formatMemberErrorMessage,
  isLeapDayBirthday,
} from '@/features/members/member-formatters';
import { useSafeTopEdges } from '@/hooks/useSafeTopEdges';
import { useAuth } from '@/providers/AuthProvider';
import { useNetworkStatus } from '@/providers/NetworkProvider';
import { getDesignJobStatusMeta } from '@/theme/status-tones';
import { colors, fontFamily, radii, shadows, spacing, typography } from '@/theme/tokens';

function normalizeParamId(raw: string | string[] | undefined): string {
  if (Array.isArray(raw)) {
    return (raw[0] ?? '').trim();
  }
  return (raw ?? '').trim();
}

export default function MemberProfileScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const safeTopEdges = useSafeTopEdges();
  const { isAuthenticated } = useAuth();
  const { isOnline } = useNetworkStatus();
  const { id } = useLocalSearchParams<{ id?: string | string[] }>();

  const memberId = normalizeParamId(id);

  const [statusDialogVisible, setStatusDialogVisible] = useState(false);
  const [statusBanner, setStatusBanner] = useState<{
    tone: 'success' | 'error';
    message: string;
  } | null>(null);

  const memberQuery = useQuery({
    queryKey: queryKeys.members.detail(memberId),
    queryFn: () => mobileApiClient.fetchMember(memberId),
    enabled: isAuthenticated && memberId.length > 0,
  });

  const linkedJobsQuery = useQuery({
    queryKey: queryKeys.designs.list({
      memberId,
      status: 'all',
      limit: 10,
    }),
    queryFn: () =>
      mobileApiClient.fetchDesignJobs({
        memberId,
        status: 'all',
        limit: 10,
      }),
    enabled: isAuthenticated && memberId.length > 0,
  });

  const archiveRestoreMutation = useMutation({
    mutationFn: async (action: 'archive' | 'restore') => {
      if (action === 'archive') {
        return mobileApiClient.archiveMember(memberId);
      }
      return mobileApiClient.restoreMember(memberId);
    },
    onSuccess: async (result, action) => {
      setStatusDialogVisible(false);
      queryClient.setQueryData(queryKeys.members.detail(memberId), {
        member: result.member,
      });
      await invalidateAfterMemberMutation(queryClient, memberId);
      setStatusBanner({
        tone: 'success',
        message:
          action === 'archive'
            ? `${result.member.fullName} has been archived.`
            : `${result.member.fullName} has been restored to Active members.`,
      });
    },
    onError: (err, action) => {
      setStatusDialogVisible(false);
      setStatusBanner({
        tone: 'error',
        message: formatMemberErrorMessage(
          err,
          action === 'archive'
            ? 'Could not archive this member right now.'
            : 'Could not restore this member right now.',
          isOnline
        ),
      });
    },
  });

  const member = memberQuery.data?.member ?? null;
  const isInitialLoading =
    memberId.length > 0 && memberQuery.isPending && !member;
  const isNotFound =
    memberId.length === 0 ||
    (memberQuery.isError &&
      memberQuery.error instanceof ApiClientError &&
      memberQuery.error.kind === 'NOT_FOUND');

  const hasBirthday =
    member !== null && member.birthMonth !== null && member.birthDay !== null;
  const leapDay = member !== null && isLeapDayBirthday(member);
  const archivedDateLabel = formatIsoDateShort(member?.archivedAt);

  const handleRefresh = () => {
    void memberQuery.refetch();
    void linkedJobsQuery.refetch();
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={safeTopEdges}>
      <ScreenHeader
        testID="member-profile-header"
        title="Member Profile"
        subtitle={
          member
            ? member.preferredName
              ? member.preferredName
              : member.isActive
                ? undefined
                : 'Archived member'
            : undefined
        }
        fallbackHref="/(tabs)/members"
        rightAction={
          member ? (
            <Pressable
              testID="member-profile-edit-button"
              accessibilityRole="button"
              accessibilityLabel={`Edit ${member.fullName}`}
              onPress={() => {
                router.push({
                  pathname: '/members/[id]/edit',
                  params: { id: member.id },
                } as Href);
              }}
              style={({ pressed }) => [
                styles.editHeaderBtn,
                pressed && styles.pressed,
              ]}
            >
              <Pencil size={14} strokeWidth={1.75} color={colors.text.primary} />
              <Text style={styles.editHeaderBtnText}>Edit</Text>
            </Pressable>
          ) : undefined
        }
      />

      {isInitialLoading ? (
        <ScrollView contentContainerStyle={styles.scrollContent}>
          <DetailSkeleton testID="member-profile-skeleton" />
        </ScrollView>
      ) : isNotFound ? (
        <View style={styles.stateContainer}>
          <EmptyState
            testID="member-not-found-state"
            icon={<UserX size={22} color={colors.primary.DEFAULT} />}
            title="Member not found"
            description="This member record could not be found. It may have been removed or the link may be outdated."
            actionLabel="Back to Members"
            onAction={() => {
              router.replace('/(tabs)/members' as Href);
            }}
          />
        </View>
      ) : memberQuery.isError && !member ? (
        <View style={styles.stateContainer}>
          <StatusBanner
            testID="member-profile-error-banner"
            tone={isOnline ? 'error' : 'warning'}
            title={isOnline ? 'Unable to load member profile' : 'Offline mode'}
            message={formatMemberErrorMessage(
              memberQuery.error,
              'Could not load this member profile right now.',
              isOnline
            )}
          />
          <PrimaryButton
            testID="member-profile-retry-button"
            label="Retry"
            variant="secondary"
            isLoading={memberQuery.isFetching}
            onPress={() => {
              void memberQuery.refetch();
            }}
          />
        </View>
      ) : member ? (
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={memberQuery.isRefetching}
              onRefresh={handleRefresh}
              tintColor={colors.primary.DEFAULT}
              colors={[colors.primary.DEFAULT]}
            />
          }
        >
          {statusBanner ? (
            <StatusBanner
              testID="member-status-feedback-banner"
              tone={statusBanner.tone}
              message={statusBanner.message}
              onDismiss={() => setStatusBanner(null)}
            />
          ) : null}

          {/* Identity & Photo Card */}
          <SurfaceCard style={styles.heroCard}>
            <View style={styles.identityHeader}>
              <View style={styles.identityTitleBlock}>
                <Text
                  testID="member-profile-full-name"
                  accessibilityRole="header"
                  style={typography.title}
                >
                  {member.fullName}
                </Text>
                {member.preferredName ? (
                  <Text
                    testID="member-profile-preferred-name"
                    style={typography.secondary}
                  >
                    Preferred name: {member.preferredName}
                  </Text>
                ) : null}
              </View>
              <StatusChip
                testID="member-status-chip"
                label={member.isActive ? 'Active' : 'Archived'}
                tone={member.isActive ? 'success' : 'neutral'}
              />
            </View>

            <View style={styles.divider} />

            <MemberPhotoSection member={member} isOnline={isOnline} />
          </SurfaceCard>

          {/* Quick Action: Create Birthday Flyer */}
          {member.isActive && hasBirthday ? (
            <PrimaryButton
              testID="create-birthday-flyer-button"
              label="Create Birthday Flyer"
              variant="primary"
              fullWidth
              icon={<Sparkles size={16} color={colors.text.inverted} />}
              onPress={() => {
                router.push({
                  pathname: '/designs/new',
                  params: {
                    memberId: member.id,
                    category: 'BIRTHDAY_FLYER',
                  },
                } as unknown as Href);
              }}
              accessibilityHint="Starts a new birthday flyer design job linked to this member"
            />
          ) : null}

          {/* Birthday Card */}
          <SurfaceCard style={styles.card}>
            <SectionHeader title="Birthday" />
            <View style={styles.detailRow}>
              <View style={styles.iconTile}>
                <Cake size={18} strokeWidth={1.75} color={colors.text.primary} />
              </View>
              <View style={styles.detailBody}>
                <Text
                  testID="member-profile-birthday"
                  style={typography.bodyStrong}
                >
                  {formatMemberBirthday(member, { style: 'long' })}
                </Text>

                {hasBirthday && member.birthYear === null ? (
                  <Text
                    testID="member-birth-year-missing"
                    style={typography.caption}
                  >
                    Birth year not recorded
                  </Text>
                ) : null}

                {leapDay ? (
                  <View style={styles.leapDayBlock}>
                    <StatusChip
                      testID="member-leap-day-indicator"
                      label="Leap day (Feb 29)"
                      tone="info"
                    />
                    <Text style={typography.caption}>
                      Observed according to your workspace leap-day policy in
                      non-leap years.
                    </Text>
                  </View>
                ) : null}
              </View>
            </View>
          </SurfaceCard>

          {/* Contact & Notes Card */}
          <SurfaceCard style={styles.card}>
            <SectionHeader title="Contact & Notes" />

            <ListRow
              testID="member-contact-phone"
              title={member.phone ?? 'No phone number'}
              subtitle="Phone"
              leading={
                <View style={styles.iconTile}>
                  <Phone
                    size={17}
                    strokeWidth={1.75}
                    color={
                      member.phone
                        ? colors.text.primary
                        : colors.text.secondary
                    }
                  />
                </View>
              }
              showChevron={Boolean(member.phone)}
              onPress={
                member.phone
                  ? () => {
                      void Linking.openURL(`tel:${member.phone}`).catch(
                        () => {}
                      );
                    }
                  : undefined
              }
              accessibilityLabel={
                member.phone
                  ? `Call ${member.fullName} at ${member.phone}`
                  : 'No phone number recorded'
              }
            />

            <ListRow
              testID="member-contact-email"
              title={member.email ?? 'No email address'}
              subtitle="Email"
              leading={
                <View style={styles.iconTile}>
                  <Mail
                    size={17}
                    strokeWidth={1.75}
                    color={
                      member.email
                        ? colors.text.primary
                        : colors.text.secondary
                    }
                  />
                </View>
              }
              showDivider
              showChevron={Boolean(member.email)}
              onPress={
                member.email
                  ? () => {
                      void Linking.openURL(`mailto:${member.email}`).catch(
                        () => {}
                      );
                    }
                  : undefined
              }
              accessibilityLabel={
                member.email
                  ? `Email ${member.fullName} at ${member.email}`
                  : 'No email address recorded'
              }
            />

            <View style={styles.notesBlock}>
              <Text style={typography.label}>Notes</Text>
              <Text
                testID="member-profile-notes"
                style={
                  member.notes ? typography.body : typography.secondary
                }
              >
                {member.notes ?? 'No notes recorded for this member.'}
              </Text>
            </View>
          </SurfaceCard>

          {/* Linked Design Jobs Card */}
          <SurfaceCard style={styles.card}>
            <SectionHeader
              title="Linked Design Jobs"
              meta={
                linkedJobsQuery.data
                  ? `${linkedJobsQuery.data.pagination.total} total`
                  : undefined
              }
            />

            {linkedJobsQuery.isPending ? (
              <View style={styles.inlineLoading}>
                <ActivityIndicator size="small" color={colors.primary.DEFAULT} />
                <Text style={typography.secondary}>
                  Loading linked design jobs…
                </Text>
              </View>
            ) : linkedJobsQuery.isError ? (
              <StatusBanner
                testID="member-linked-jobs-error"
                tone="warning"
                message={formatMemberErrorMessage(
                  linkedJobsQuery.error,
                  'Could not load linked design jobs right now.',
                  isOnline
                )}
                actionLabel="Retry"
                onAction={() => {
                  void linkedJobsQuery.refetch();
                }}
              />
            ) : linkedJobsQuery.data && linkedJobsQuery.data.jobs.length > 0 ? (
              <View>
                {linkedJobsQuery.data.jobs.map((job, idx) => {
                  const statusMeta = getDesignJobStatusMeta(job.status);
                  const subtitle = [
                    DESIGN_CATEGORY_LABELS[job.category],
                    job.dueDate ? `Due ${job.dueDate}` : null,
                  ]
                    .filter(Boolean)
                    .join(' · ');

                  return (
                    <ListRow
                      key={job.id}
                      testID={`member-design-job-${job.id}`}
                      title={job.title}
                      subtitle={subtitle}
                      leading={
                        <View style={styles.iconTile}>
                          <Palette
                            size={17}
                            strokeWidth={1.75}
                            color={colors.text.primary}
                          />
                        </View>
                      }
                      trailing={
                        <StatusChip
                          label={statusMeta.label}
                          tone={statusMeta.tone}
                        />
                      }
                      showChevron
                      showDivider={idx > 0}
                      onPress={() => {
                        router.push({
                          pathname: '/designs/[id]',
                          params: { id: job.id },
                        } as unknown as Href);
                      }}
                      accessibilityHint="Opens design job details"
                    />
                  );
                })}
              </View>
            ) : (
              <Text
                testID="member-linked-jobs-empty"
                style={typography.secondary}
              >
                No design jobs linked to this member yet.
              </Text>
            )}
          </SurfaceCard>

          {/* Record Status (Archive / Restore) Card */}
          <SurfaceCard style={styles.card}>
            <SectionHeader title="Record Status" />
            <Text style={typography.secondary}>
              {member.isActive
                ? 'Archiving moves this member out of active lists and pauses future birthday reminders without deleting their history.'
                : archivedDateLabel
                  ? `Archived on ${archivedDateLabel}. Restore this member to resume birthday reminders, photo updates, and new design jobs.`
                  : 'This member is archived. Restore them to resume birthday reminders, photo updates, and new design jobs.'}
            </Text>

            {member.isActive ? (
              <PrimaryButton
                testID="member-archive-button"
                label="Archive Member"
                variant="danger"
                icon={<Archive size={16} color={colors.text.inverted} />}
                disabled={!isOnline || archiveRestoreMutation.isPending}
                onPress={() => setStatusDialogVisible(true)}
              />
            ) : (
              <PrimaryButton
                testID="member-restore-button"
                label="Restore Member"
                variant="primary"
                icon={<RotateCcw size={16} color={colors.text.inverted} />}
                disabled={!isOnline || archiveRestoreMutation.isPending}
                onPress={() => setStatusDialogVisible(true)}
              />
            )}
          </SurfaceCard>
        </ScrollView>
      ) : null}

      {/* Archive / Restore Confirmation Dialog */}
      {member ? (
        <ConfirmDialog
          testID="member-archive-restore-dialog"
          visible={statusDialogVisible}
          title={member.isActive ? 'Archive Member?' : 'Restore Member?'}
          message={
            member.isActive
              ? `${member.fullName} will be moved to Archived members and excluded from active birthday reminders. You can restore them at any time.`
              : `${member.fullName} will return to the Active directory and resume birthday reminder tracking.`
          }
          confirmLabel={member.isActive ? 'Archive Member' : 'Restore Member'}
          cancelLabel="Cancel"
          confirmVariant={member.isActive ? 'danger' : 'primary'}
          isLoading={archiveRestoreMutation.isPending}
          onConfirm={() => {
            archiveRestoreMutation.mutate(
              member.isActive ? 'archive' : 'restore'
            );
          }}
          onCancel={() => setStatusDialogVisible(false)}
        />
      ) : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  scrollContent: {
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.md,
    gap: spacing.lg,
    paddingBottom: spacing['3xl'],
  },
  stateContainer: {
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.lg,
    gap: spacing.md,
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
  heroCard: {
    gap: spacing.md,
    borderRadius: radii.xl - 4,
  },
  card: {
    gap: spacing.md,
  },
  identityHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  identityTitleBlock: {
    flex: 1,
    gap: 2,
  },
  divider: {
    height: 1,
    backgroundColor: '#F1F0F5',
  },
  iconTile: {
    width: 36,
    height: 36,
    borderRadius: radii.sm,
    backgroundColor: '#F3F3F6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  detailBody: {
    flex: 1,
    gap: spacing.xs,
  },
  leapDayBlock: {
    marginTop: spacing.xs,
    gap: spacing.xs,
  },
  notesBlock: {
    borderTopWidth: 1,
    borderTopColor: '#F1F0F5',
    paddingTop: spacing.md,
    gap: spacing.xs,
  },
  inlineLoading: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.sm,
  },
});
