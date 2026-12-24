import {
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import {
  Bell,
  Cake,
  ChevronRight,
  LayoutTemplate,
  Palette,
  Plus,
  Users,
} from 'lucide-react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  DEFAULT_TIMEZONE,
  DESIGN_CATEGORY_LABELS,
  DESIGN_PRIORITY_LABELS,
  getTodayCivilDate,
} from '@crelune/shared';
import { ApiClientError } from '@/api/client';
import { queryKeys } from '@/api/query-keys';
import { mobileApiClient } from '@/auth/runtime';
import { TemporaryRefreshError } from '@/auth/session-manager';
import { AuthenticatedImage } from '@/components/ui/AuthenticatedImage';
import { BrandMark } from '@/components/ui/BrandMark';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { DashboardSkeleton } from '@/components/ui/SkeletonBlock';
import { StatusBanner } from '@/components/ui/StatusBanner';
import { StatusChip } from '@/components/ui/StatusChip';
import { SurfaceCard } from '@/components/ui/SurfaceCard';
import {
  formatBirthdayHeadlineDate,
  formatCivilDateDisplay,
  formatDaysUntilLabel,
} from '@/features/calendar/calendar-helpers';
import { useSafeTopEdges } from '@/hooks/useSafeTopEdges';
import { useAuth } from '@/providers/AuthProvider';
import { useNetworkStatus } from '@/providers/NetworkProvider';
import {
  getBirthdayPrepStatusMeta,
  getDesignJobStatusMeta,
} from '@/theme/status-tones';
import {
  colors,
  fontFamily,
  radii,
  shadows,
  spacing,
  touchTarget,
  typography,
} from '@/theme/tokens';

const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
] as const;

const WEEKDAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

interface WeekStripDay {
  iso: string;
  weekday: string;
  dayNumber: number;
  isToday: boolean;
  birthdayCount: number;
}

function buildUpcomingWeekStrip(
  timezone: string,
  birthdayIsos: string[],
): WeekStripDay[] {
  const countMap = new Map<string, number>();
  for (const iso of birthdayIsos) {
    countMap.set(iso, (countMap.get(iso) ?? 0) + 1);
  }
  const today = (() => {
    try {
      return getTodayCivilDate(timezone);
    } catch {
      return getTodayCivilDate(DEFAULT_TIMEZONE);
    }
  })();

  const days: WeekStripDay[] = [];
  for (let offset = 0; offset < 7; offset += 1) {
    const dt = new Date(Date.UTC(today.year, today.month - 1, today.day + offset));
    const y = dt.getUTCFullYear();
    const m = String(dt.getUTCMonth() + 1).padStart(2, '0');
    const d = String(dt.getUTCDate()).padStart(2, '0');
    const iso = `${y}-${m}-${d}`;
    days.push({
      iso,
      weekday: WEEKDAY_SHORT[dt.getUTCDay()] ?? '',
      dayNumber: dt.getUTCDate(),
      isToday: offset === 0,
      birthdayCount: countMap.get(iso) ?? 0,
    });
  }
  return days;
}

function getOwnerInitials(firstName?: string | null, lastName?: string | null): string {
  const f = firstName?.trim()?.[0] ?? '';
  const l = lastName?.trim()?.[0] ?? '';
  const initials = `${f}${l}`.toUpperCase();
  return initials || 'CR';
}

function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

function formatTodayCivilLabel(timezone: string): string {
  try {
    const today = getTodayCivilDate(timezone);
    const utcDate = new Date(Date.UTC(today.year, today.month - 1, today.day));
    const weekday = new Intl.DateTimeFormat('en-GB', {
      weekday: 'long',
      timeZone: 'UTC',
    }).format(utcDate);
    return `${weekday}, ${today.day} ${MONTH_NAMES[today.month - 1]}`;
  } catch {
    const today = getTodayCivilDate(DEFAULT_TIMEZONE);
    return `${today.day} ${MONTH_NAMES[today.month - 1]} ${today.year}`;
  }
}

function describeDashboardError(error: unknown, isOnline: boolean): string {
  if (!isOnline) {
    return 'You are offline. Reconnect and pull to refresh your CRELUNE overview.';
  }
  if (error instanceof TemporaryRefreshError) {
    return error.message;
  }
  if (error instanceof ApiClientError) {
    return error.message;
  }
  return 'Unable to load your studio overview right now. Pull down or tap Retry.';
}

export default function HomeScreen() {
  const router = useRouter();
  const safeTopEdges = useSafeTopEdges();
  const { user, isAuthenticated } = useAuth();
  const { isOnline } = useNetworkStatus();

  const dashboardQuery = useQuery({
    queryKey: queryKeys.dashboard,
    queryFn: () => mobileApiClient.fetchDashboardSnapshot(),
    enabled: isAuthenticated,
  });

  const data = dashboardQuery.data;
  const isInitialLoading =
    dashboardQuery.isPending && !data && dashboardQuery.fetchStatus !== 'paused';
  const isOfflinePaused =
    dashboardQuery.isPending && !data && dashboardQuery.fetchStatus === 'paused';

  const activeTimezone = user?.timezone ?? DEFAULT_TIMEZONE;
  const weekDays = buildUpcomingWeekStrip(
    activeTimezone,
    (data?.upcomingBirthdays ?? []).map((item) => item.celebratedDateIso),
  );
  const unreadCount = data?.unreadNotificationsCount ?? 0;

  return (
    <SafeAreaView style={styles.safeArea} edges={safeTopEdges}>
      <ScrollView
        testID="home-scroll-view"
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={dashboardQuery.isRefetching}
            onRefresh={() => {
              void dashboardQuery.refetch();
            }}
            tintColor={colors.primary.DEFAULT}
            colors={[colors.primary.DEFAULT]}
          />
        }
      >
        {/* Top Ref 5 Utility Bar */}
        <View style={styles.topUtilityBar}>
          <View style={styles.workspacePill}>
            <BrandMark size={18} showWordmark={false} />
            <Text style={styles.workspacePillText} numberOfLines={1}>
              {user?.organisationName ?? 'CRELUNE Studio'}
            </Text>
          </View>

          <View style={styles.topUtilityActions}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={
                unreadCount > 0
                  ? `Open notifications inbox, ${unreadCount} unread`
                  : 'Open notifications inbox'
              }
              onPress={() => router.push('/notifications')}
              style={({ pressed }) => [
                styles.topIconButton,
                pressed && styles.pressed,
              ]}
            >
              <Bell size={18} strokeWidth={1.75} color={colors.text.primary} />
              {unreadCount > 0 ? <View style={styles.bellUnreadDot} /> : null}
            </Pressable>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Open More and owner settings"
              onPress={() => router.push('/(tabs)/more')}
              style={({ pressed }) => [
                styles.ownerInitialsBadge,
                pressed && styles.pressed,
              ]}
            >
              <Text style={styles.ownerInitialsText}>
                {getOwnerInitials(user?.firstName, user?.lastName)}
              </Text>
            </Pressable>
          </View>
        </View>

        {/* Editorial Greeting */}
        <View style={styles.greetingBlock}>
          <Text style={styles.dateCaption}>
            {formatTodayCivilLabel(activeTimezone)}
          </Text>
          <Text accessibilityRole="header" style={styles.greetingTitle}>
            {getGreeting()}, {user?.firstName ?? 'Owner'}
          </Text>
        </View>

        {/* Ref 4 Compact 7-Day Birthday Strip */}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Open birthday calendar for the next 7 days"
          onPress={() => router.push('/(tabs)/calendar')}
          style={({ pressed }) => [pressed && styles.pressed]}
        >
          <SurfaceCard style={styles.weekStripCard} padding="lg">
            <View style={styles.weekStripHeader}>
              <Text style={styles.weekStripHeading}>This Week</Text>
              <Text style={styles.weekStripSub}>
                {data
                  ? `${data.birthdayCounts.weekCount} birthday${
                      data.birthdayCounts.weekCount === 1 ? '' : 's'
                    } ahead`
                  : 'Upcoming 7 days'}
              </Text>
            </View>
            <View style={styles.weekStripRow}>
              {weekDays.map((day) => {
                const hasBday = day.birthdayCount > 0;
                return (
                  <View key={day.iso} style={styles.weekDayCell}>
                    <Text
                      style={[
                        styles.weekDayName,
                        day.isToday && styles.weekDayNameToday,
                      ]}
                    >
                      {day.weekday}
                    </Text>
                    <View
                      style={[
                        styles.weekDayCircle,
                        day.isToday && styles.weekDayCircleToday,
                        !day.isToday && hasBday && styles.weekDayCircleBirthday,
                      ]}
                    >
                      <Text
                        style={[
                          styles.weekDayNumber,
                          day.isToday && styles.weekDayNumberToday,
                          !day.isToday && hasBday && styles.weekDayNumberBirthday,
                        ]}
                      >
                        {day.dayNumber}
                      </Text>
                    </View>
                    <View
                      style={[
                        styles.weekDayDot,
                        hasBday ? styles.weekDayDotActive : styles.weekDayDotHidden,
                      ]}
                    />
                  </View>
                );
              })}
            </View>
          </SurfaceCard>
        </Pressable>

        {/* Pill Quick Actions */}
        <View style={styles.quickActionsRow}>
          <PrimaryButton
            testID="home-quick-add-member"
            label="Add Member"
            size="sm"
            icon={<Plus size={16} strokeWidth={2} color={colors.text.inverted} />}
            onPress={() => router.push('/members/new')}
            style={styles.quickActionButton}
          />
          <PrimaryButton
            testID="home-quick-new-design"
            label="New Design"
            variant="secondary"
            size="sm"
            icon={<Plus size={16} strokeWidth={2} color={colors.primary.DEFAULT} />}
            onPress={() => router.push('/designs/new')}
            style={styles.quickActionButton}
          />
        </View>

        {/* Loading State */}
        {isInitialLoading ? (
          <DashboardSkeleton testID="home-loading-skeleton" />
        ) : null}

        {/* Offline Paused Initial State */}
        {isOfflinePaused ? (
          <StatusBanner
            testID="home-offline-paused-banner"
            tone="warning"
            title="Waiting for connection"
            message="Connect to the internet to load your live CRELUNE studio briefing."
          />
        ) : null}

        {/* Error / Offline State */}
        {dashboardQuery.isError ? (
          <View style={styles.errorStack}>
            <StatusBanner
              testID="home-error-banner"
              tone={isOnline ? 'error' : 'warning'}
              title={isOnline ? 'Unable to sync studio overview' : 'Offline mode'}
              message={describeDashboardError(dashboardQuery.error, isOnline)}
            />
            <PrimaryButton
              testID="home-retry-button"
              label="Retry Sync"
              variant="secondary"
              onPress={() => {
                void dashboardQuery.refetch();
              }}
              isLoading={dashboardQuery.isFetching}
            />
          </View>
        ) : null}

        {/* Live Studio Overview */}
        {data ? (
          <>
            {/* Notifications Strip (Tappable -> /notifications) */}
            <Pressable
              testID="home-notifications-card"
              accessibilityRole="button"
              accessibilityLabel={
                data.unreadNotificationsCount === 0
                  ? 'Notifications inbox, all caught up'
                  : `Notifications inbox, ${data.unreadNotificationsCount} unread`
              }
              onPress={() => router.push('/notifications')}
              style={({ pressed }) => [pressed && styles.pressed]}
            >
              <SurfaceCard style={styles.alertStrip} padding="lg">
                <View style={styles.alertLeft}>
                  <View style={styles.iconTile}>
                    <Bell size={18} strokeWidth={1.75} color={colors.text.primary} />
                    {data.unreadNotificationsCount > 0 ? (
                      <View style={styles.tileUnreadDot} />
                    ) : null}
                  </View>
                  <View style={styles.flex}>
                    <Text style={typography.cardTitle}>
                      {data.unreadNotificationsCount === 0
                        ? 'All caught up'
                        : `${data.unreadNotificationsCount} unread notification${
                            data.unreadNotificationsCount === 1 ? '' : 's'
                          }`}
                    </Text>
                    <Text style={typography.caption} numberOfLines={1}>
                      {data.recentNotifications[0]?.title ??
                        'Birthday reminders and studio activity updates'}
                    </Text>
                  </View>
                  <ChevronRight size={18} strokeWidth={1.75} color={colors.text.secondary} />
                </View>
              </SurfaceCard>
            </Pressable>

            {/* Ref 2 2x2 Operational Metrics (Tappable -> Modules) */}
            <View style={styles.metricsGrid}>
              <Pressable
                testID="home-metric-birthdays"
                accessibilityRole="button"
                accessibilityLabel={`Next 7 days birthdays: ${data.birthdayCounts.weekCount}`}
                onPress={() => router.push('/(tabs)/calendar')}
                style={({ pressed }) => [
                  styles.metricPressable,
                  pressed && styles.pressed,
                ]}
              >
                <SurfaceCard style={styles.metricCard} padding="lg">
                  <View style={styles.metricTop}>
                    <View style={styles.iconTile}>
                      <Cake size={18} strokeWidth={1.75} color={colors.text.primary} />
                    </View>
                    <Text style={styles.metricLabel}>Next 7 Days</Text>
                  </View>
                  <Text style={styles.metricNumber}>
                    {data.birthdayCounts.weekCount}
                  </Text>
                  <Text style={styles.metricSub} numberOfLines={1}>
                    {data.birthdayCounts.todayCount} today ·{' '}
                    {data.birthdayCounts.upcomingCount} upcoming
                  </Text>
                </SurfaceCard>
              </Pressable>

              <Pressable
                testID="home-metric-designs"
                accessibilityRole="button"
                accessibilityLabel={`Active designs: ${data.activeDesignJobsCount}`}
                onPress={() => router.push('/(tabs)/designs')}
                style={({ pressed }) => [
                  styles.metricPressable,
                  pressed && styles.pressed,
                ]}
              >
                <SurfaceCard style={styles.metricCard} padding="lg">
                  <View style={styles.metricTop}>
                    <View style={styles.iconTile}>
                      <Palette size={18} strokeWidth={1.75} color={colors.text.primary} />
                    </View>
                    <Text style={styles.metricLabel}>Active Designs</Text>
                  </View>
                  <Text style={styles.metricNumber}>
                    {data.activeDesignJobsCount}
                  </Text>
                  <Text style={styles.metricSub} numberOfLines={1}>
                    {data.awaitingReviewCount} awaiting review
                  </Text>
                </SurfaceCard>
              </Pressable>

              <Pressable
                testID="home-metric-members"
                accessibilityRole="button"
                accessibilityLabel={`Active members: ${data.activeMembersCount}`}
                onPress={() => router.push('/(tabs)/members')}
                style={({ pressed }) => [
                  styles.metricPressable,
                  pressed && styles.pressed,
                ]}
              >
                <SurfaceCard style={styles.metricCard} padding="lg">
                  <View style={styles.metricTop}>
                    <View style={styles.iconTile}>
                      <Users size={18} strokeWidth={1.75} color={colors.text.primary} />
                    </View>
                    <Text style={styles.metricLabel}>Members</Text>
                  </View>
                  <Text style={styles.metricNumber}>
                    {data.activeMembersCount}
                  </Text>
                  <Text style={styles.metricSub} numberOfLines={1}>
                    Active records
                  </Text>
                </SurfaceCard>
              </Pressable>

              <Pressable
                testID="home-metric-templates"
                accessibilityRole="button"
                accessibilityLabel={`Templates: ${data.activeTemplatesCount}`}
                onPress={() => router.push('/templates')}
                style={({ pressed }) => [
                  styles.metricPressable,
                  pressed && styles.pressed,
                ]}
              >
                <SurfaceCard style={styles.metricCard} padding="lg">
                  <View style={styles.metricTop}>
                    <View style={styles.iconTile}>
                      <LayoutTemplate
                        size={18}
                        strokeWidth={1.75}
                        color={colors.text.primary}
                      />
                    </View>
                    <Text style={styles.metricLabel}>Templates</Text>
                  </View>
                  <Text style={styles.metricNumber}>
                    {data.activeTemplatesCount}
                  </Text>
                  <Text style={styles.metricSub} numberOfLines={1}>
                    Registered masters
                  </Text>
                </SurfaceCard>
              </Pressable>
            </View>

            {/* Horizontal Design Queue Visual Shelf (Ref 2 Shelf) */}
            <View style={styles.sectionBlock}>
              <SectionHeader
                title="Design Queue"
                actionLabel="View All"
                onAction={() => router.push('/(tabs)/designs')}
                actionTestID="home-view-designs-link"
              />
              {data.recentDesignJobs.length === 0 ? (
                <SurfaceCard>
                  <Text style={typography.secondary}>
                    No active design jobs right now.
                  </Text>
                </SurfaceCard>
              ) : (
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.designShelfScroll}
                >
                  {data.recentDesignJobs.slice(0, 6).map((job) => {
                    const statusMeta = getDesignJobStatusMeta(job.status);
                    const memberName = job.member
                      ? job.member.preferredName || job.member.fullName
                      : null;
                    const dueLabel = job.dueDate
                      ? `Due ${formatCivilDateDisplay(job.dueDate, {
                          includeYear: false,
                        })}`
                      : null;
                    const priorityLabel =
                      job.priority === 'HIGH' || job.priority === 'URGENT'
                        ? `${DESIGN_PRIORITY_LABELS[job.priority]} priority`
                        : null;
                    const metaParts = [
                      memberName,
                      DESIGN_CATEGORY_LABELS[job.category],
                      dueLabel,
                      priorityLabel,
                    ].filter(Boolean);

                    return (
                      <Pressable
                        key={job.id}
                        testID={`home-design-row-${job.id}`}
                        accessibilityRole="button"
                        accessibilityLabel={`Open design job ${job.title}, status ${statusMeta.label}`}
                        onPress={() =>
                          router.push({
                            pathname: '/designs/[id]',
                            params: { id: job.id },
                          })
                        }
                        style={({ pressed }) => [
                          styles.designShelfPressable,
                          pressed && styles.pressed,
                        ]}
                      >
                        <SurfaceCard style={styles.designShelfCard} padding="lg">
                          <View style={styles.designShelfTop}>
                            {job.member ? (
                              <AuthenticatedImage
                                path={
                                  job.member.hasPhoto
                                    ? `/api/members/${job.member.id}/photo`
                                    : null
                                }
                                versionKey={job.member.photoUpdatedAt}
                                fallbackName={job.member.fullName}
                                size={40}
                                accessibilityLabel={`${job.member.fullName} portrait`}
                              />
                            ) : (
                              <View style={styles.iconTile}>
                                <Palette
                                  size={18}
                                  strokeWidth={1.75}
                                  color={colors.text.primary}
                                />
                              </View>
                            )}
                            <StatusChip
                              label={statusMeta.label}
                              tone={statusMeta.tone}
                            />
                          </View>

                          <View style={styles.designShelfBody}>
                            <Text style={styles.designShelfTitle} numberOfLines={2}>
                              {job.title}
                            </Text>
                          </View>

                          <Text style={styles.designShelfMeta} numberOfLines={2}>
                            {metaParts.join(' · ')}
                          </Text>
                        </SurfaceCard>
                      </Pressable>
                    );
                  })}
                </ScrollView>
              )}
            </View>

            {/* Upcoming Birthdays */}
            <View style={styles.sectionBlock}>
              <SectionHeader
                title="Upcoming Birthdays"
                actionLabel="Open Calendar"
                onAction={() => router.push('/(tabs)/calendar')}
                actionTestID="home-view-calendar-link"
              />
              <SurfaceCard>
                {data.upcomingBirthdays.length === 0 ? (
                  <Text style={typography.secondary}>
                    No upcoming member birthdays in the next 30 days.
                  </Text>
                ) : (
                  <View style={styles.previewList}>
                    {data.upcomingBirthdays.slice(0, 4).map((item, idx) => {
                      const prepMeta = getBirthdayPrepStatusMeta(item.prepStatus);
                      return (
                        <Pressable
                          key={`${item.memberId}-${item.targetYear}`}
                          testID={`home-birthday-row-${item.memberId}`}
                          accessibilityRole="button"
                          accessibilityLabel={`View ${item.preferredName || item.fullName}, birthday ${item.celebratedDateIso}`}
                          onPress={() =>
                            router.push({
                              pathname: '/members/[id]',
                              params: { id: item.memberId },
                            })
                          }
                          style={({ pressed }) => [
                            styles.previewRow,
                            idx > 0 && styles.previewRowBorder,
                            pressed && styles.pressed,
                          ]}
                        >
                          <AuthenticatedImage
                            path={
                              item.hasPhoto
                                ? `/api/members/${item.memberId}/photo`
                                : null
                            }
                            versionKey={item.photoUpdatedAt}
                            fallbackName={item.fullName}
                            size={40}
                            accessibilityLabel={`${item.fullName} portrait`}
                          />
                          <View style={styles.flex}>
                            <Text style={typography.cardTitle} numberOfLines={1}>
                              {item.preferredName || item.fullName}
                            </Text>
                            <Text style={typography.caption}>
                              {formatBirthdayHeadlineDate(item)} ·{' '}
                              {formatDaysUntilLabel(item.daysUntil, item.isToday)}
                            </Text>
                          </View>
                          <StatusChip
                            label={prepMeta.label}
                            tone={prepMeta.tone}
                          />
                        </Pressable>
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
  content: {
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.md,
    gap: spacing.lg + 2,
    paddingBottom: 112,
  },
  flex: {
    flex: 1,
  },
  topUtilityBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  workspacePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.surface.DEFAULT,
    paddingVertical: 8,
    paddingLeft: 10,
    paddingRight: 14,
    borderRadius: radii.pill,
    maxWidth: '64%',
    ...shadows.xs,
  },
  workspacePillText: {
    fontFamily: fontFamily.medium,
    fontSize: 13,
    color: colors.text.primary,
  },
  topUtilityActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  topIconButton: {
    width: 40,
    height: 40,
    borderRadius: radii.pill,
    backgroundColor: colors.surface.DEFAULT,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    ...shadows.xs,
  },
  bellUnreadDot: {
    position: 'absolute',
    top: 9,
    right: 9,
    width: 8,
    height: 8,
    borderRadius: radii.pill,
    backgroundColor: colors.primary.DEFAULT,
    borderWidth: 1.5,
    borderColor: colors.surface.DEFAULT,
  },
  ownerInitialsBadge: {
    width: 40,
    height: 40,
    borderRadius: radii.pill,
    backgroundColor: colors.text.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ownerInitialsText: {
    fontFamily: fontFamily.semiBold,
    fontSize: 13,
    color: colors.text.inverted,
    letterSpacing: 0.4,
  },
  greetingBlock: {
    gap: 3,
    paddingTop: 2,
  },
  dateCaption: {
    ...typography.tag,
    textTransform: 'uppercase',
    color: colors.text.secondary,
  },
  greetingTitle: {
    ...typography.display,
    fontSize: 27,
    lineHeight: 33,
  },
  weekStripCard: {
    borderRadius: radii.xl - 4,
    gap: spacing.md,
  },
  weekStripHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  weekStripHeading: {
    fontFamily: fontFamily.semiBold,
    fontSize: 14,
    color: colors.text.primary,
  },
  weekStripSub: {
    fontFamily: fontFamily.medium,
    fontSize: 12,
    color: colors.text.secondary,
  },
  weekStripRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: spacing.xs,
  },
  weekDayCell: {
    flex: 1,
    alignItems: 'center',
    gap: 6,
  },
  weekDayName: {
    fontFamily: fontFamily.medium,
    fontSize: 11,
    color: colors.text.secondary,
  },
  weekDayNameToday: {
    fontFamily: fontFamily.semiBold,
    color: colors.primary.DEFAULT,
  },
  weekDayCircle: {
    width: 34,
    height: 34,
    borderRadius: radii.pill,
    backgroundColor: colors.surface.tonal,
    alignItems: 'center',
    justifyContent: 'center',
  },
  weekDayCircleToday: {
    backgroundColor: colors.primary.DEFAULT,
  },
  weekDayCircleBirthday: {
    backgroundColor: colors.primary.light,
  },
  weekDayNumber: {
    fontFamily: fontFamily.medium,
    fontSize: 13,
    color: colors.text.primary,
  },
  weekDayNumberToday: {
    fontFamily: fontFamily.semiBold,
    color: colors.text.inverted,
  },
  weekDayNumberBirthday: {
    fontFamily: fontFamily.semiBold,
    color: colors.primary.DEFAULT,
  },
  weekDayDot: {
    width: 5,
    height: 5,
    borderRadius: radii.pill,
  },
  weekDayDotActive: {
    backgroundColor: colors.primary.DEFAULT,
  },
  weekDayDotHidden: {
    backgroundColor: 'transparent',
  },
  quickActionsRow: {
    flexDirection: 'row',
    gap: spacing.sm + 2,
  },
  quickActionButton: {
    flex: 1,
  },
  errorStack: {
    gap: spacing.md,
  },
  alertStrip: {
    borderRadius: radii.lg,
  },
  alertLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  iconTile: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: '#F3F3F6',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  tileUnreadDot: {
    position: 'absolute',
    top: 7,
    right: 7,
    width: 7,
    height: 7,
    borderRadius: radii.pill,
    backgroundColor: colors.primary.DEFAULT,
  },
  metricsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.md,
  },
  metricPressable: {
    flexBasis: '46%',
    flexGrow: 1,
    minWidth: 136,
  },
  metricCard: {
    gap: spacing.sm,
    minHeight: 124,
    justifyContent: 'space-between',
  },
  metricTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  metricLabel: {
    flex: 1,
    fontFamily: fontFamily.medium,
    fontSize: 12,
    color: colors.text.secondary,
  },
  metricNumber: {
    fontFamily: fontFamily.semiBold,
    fontSize: 30,
    lineHeight: 36,
    letterSpacing: -0.6,
    color: colors.text.primary,
  },
  metricSub: {
    fontFamily: fontFamily.regular,
    fontSize: 12,
    color: colors.text.secondary,
  },
  sectionBlock: {
    gap: spacing.sm + 2,
  },
  designShelfScroll: {
    gap: spacing.md,
    paddingRight: spacing.xs,
  },
  designShelfPressable: {
    width: 224,
  },
  designShelfCard: {
    gap: spacing.md,
    minHeight: 158,
    justifyContent: 'space-between',
  },
  designShelfTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  designShelfBody: {
    gap: 3,
  },
  designShelfTitle: {
    fontFamily: fontFamily.semiBold,
    fontSize: 15,
    lineHeight: 21,
    color: colors.text.primary,
  },
  designShelfMember: {
    fontFamily: fontFamily.medium,
    fontSize: 13,
    color: colors.text.secondary,
  },
  designShelfMeta: {
    fontFamily: fontFamily.regular,
    fontSize: 12,
    color: colors.text.secondary,
  },
  previewList: {
    gap: spacing.md,
  },
  previewRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
    minHeight: touchTarget.min,
  },
  previewRowBorder: {
    borderTopWidth: 1,
    borderTopColor: '#F1F0F5',
    paddingTop: spacing.md,
  },
  pressed: {
    opacity: 0.78,
  },
});
