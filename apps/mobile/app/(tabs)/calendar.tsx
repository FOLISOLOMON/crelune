import { useCallback, useMemo, useState } from 'react';
import {
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {
  BIRTHDAY_PREP_STATUSES,
  BIRTHDAY_PREP_STATUS_LABELS,
  type BirthdayCalendarMemberItem,
  type BirthdayOverviewQuery,
  type BirthdayPrepStatus,
  type BirthdayPrepStatusUpdateInput,
} from '@crelune/shared';
import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { type Href, useRouter } from 'expo-router';
import {
  Cake,
  CalendarDays,
  ChevronRight,
  Layers,
  RefreshCw,
  SlidersHorizontal,
} from 'lucide-react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  invalidateAfterBirthdayPrepMutation,
  invalidateAfterBirthdaySync,
} from '@/api/cache-invalidation';
import { queryKeys } from '@/api/query-keys';
import { mobileApiClient } from '@/auth/runtime';
import { EmptyState } from '@/components/ui/EmptyState';
import {
  FilterChipBar,
  type FilterChipOption,
} from '@/components/ui/FilterChipBar';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { EVENT_CATEGORY_LABELS } from '@crelune/shared';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { StatusChip } from '@/components/ui/StatusChip';
import { getEventStatusMeta } from '@/theme/status-tones';
import { ListSkeleton } from '@/components/ui/SkeletonBlock';
import { StatusBanner } from '@/components/ui/StatusBanner';
import { SurfaceCard } from '@/components/ui/SurfaceCard';
import { BirthdayMemberCard } from '@/features/calendar/BirthdayMemberCard';
import {
  describeCalendarError,
  formatCivilDateDisplay,
  formatLeapDayPolicyCaption,
  formatSyncSummaryMessage,
  getTodayCalendarPeriod,
  resolvePeriodFromIso,
  stepCalendarMonth,
  type CalendarPeriod,
} from '@/features/calendar/calendar-helpers';
import { MonthCalendarGrid } from '@/features/calendar/MonthCalendarGrid';
import { PrepStatusSheet } from '@/features/calendar/PrepStatusSheet';
import { useSafeTopEdges } from '@/hooks/useSafeTopEdges';
import { useAuth } from '@/providers/AuthProvider';
import { useNetworkStatus } from '@/providers/NetworkProvider';
import { colors, fontFamily, radii, shadows, spacing, typography } from '@/theme/tokens';

const WEEKDAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

function buildSevenDayStrip(todayIso: string, entries: readonly BirthdayCalendarMemberItem[]) {
  const parts = todayIso.split('-').map(Number);
  const year = parts[0] || new Date().getUTCFullYear();
  const month = parts[1] || new Date().getUTCMonth() + 1;
  const day = parts[2] || new Date().getUTCDate();
  const countMap = new Map<string, number>();
  for (const item of entries) {
    countMap.set(item.celebratedDateIso, (countMap.get(item.celebratedDateIso) ?? 0) + 1);
  }
  const result: { iso: string; weekday: string; dayNumber: number; isToday: boolean; count: number }[] = [];
  for (let offset = 0; offset < 7; offset += 1) {
    const dt = new Date(Date.UTC(year, month - 1, day + offset));
    const y = dt.getUTCFullYear();
    const m = String(dt.getUTCMonth() + 1).padStart(2, '0');
    const d = String(dt.getUTCDate()).padStart(2, '0');
    const iso = `${y}-${m}-${d}`;
    result.push({
      iso,
      weekday: WEEKDAY_SHORT[dt.getUTCDay()] ?? '',
      dayNumber: dt.getUTCDate(),
      isToday: offset === 0,
      count: countMap.get(iso) ?? 0,
    });
  }
  return result;
}

type BirthdayScope = 'today' | 'week' | 'month' | 'upcoming';
type PrepFilterValue = 'ALL' | BirthdayPrepStatus;

const PREP_FILTER_OPTIONS: readonly FilterChipOption<PrepFilterValue>[] = [
  { value: 'ALL', label: 'All Statuses' },
  ...BIRTHDAY_PREP_STATUSES.map((status) => ({
    value: status as PrepFilterValue,
    label: BIRTHDAY_PREP_STATUS_LABELS[status],
  })),
];

export default function CalendarTabScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { isAuthenticated, user } = useAuth();
  const { isOnline } = useNetworkStatus();
  const safeTopEdges = useSafeTopEdges();

  const [viewPeriod, setViewPeriod] = useState<CalendarPeriod | null>(null);
  const [selectedDateIso, setSelectedDateIso] = useState<string | null>(null);
  const [scope, setScope] = useState<BirthdayScope>('upcoming');
  const [prepFilter, setPrepFilter] = useState<PrepFilterValue>('ALL');

  const [syncSuccessMessage, setSyncSuccessMessage] = useState<string | null>(
    null
  );
  const [batchMessage, setBatchMessage] = useState<string | null>(null);
  const [prepSuccessMessage, setPrepSuccessMessage] = useState<string | null>(
    null
  );
  const [actionErrorMessage, setActionErrorMessage] = useState<string | null>(
    null
  );

  const [prepTarget, setPrepTarget] =
    useState<BirthdayCalendarMemberItem | null>(null);
  const [prepSheetError, setPrepSheetError] = useState<string | null>(null);
  const [gridCollapsed, setGridCollapsed] = useState(false);

  const overviewQueryParams = useMemo<Partial<BirthdayOverviewQuery>>(() => {
    const params: Partial<BirthdayOverviewQuery> = {
      prepStatus: prepFilter,
    };
    if (viewPeriod) {
      params.month = viewPeriod.month;
      params.year = viewPeriod.year;
    }
    return params;
  }, [prepFilter, viewPeriod]);

  const overviewQuery = useQuery({
    queryKey: queryKeys.birthdays.overview(overviewQueryParams),
    queryFn: () => mobileApiClient.fetchBirthdayOverview(overviewQueryParams),
    enabled: isAuthenticated,
    placeholderData: keepPreviousData,
  });

  const data = overviewQuery.data;
  const isInitialLoading = overviewQuery.isPending && !data;

  const eventsQuery = useQuery({
    queryKey: queryKeys.events.list({
      scope: 'upcoming',
      status: 'active',
      limit: 5,
    }),
    queryFn: () =>
      mobileApiClient.fetchEvents({
        scope: 'upcoming',
        status: 'active',
        limit: 5,
      }),
    enabled: isAuthenticated,
  });
  const upcomingEvents = eventsQuery.data?.events ?? [];

  const fallbackPeriod = useMemo(
    () => getTodayCalendarPeriod(user?.timezone),
    [user?.timezone]
  );

  const activeYear =
    viewPeriod?.year ?? data?.selectedYear ?? fallbackPeriod.year;
  const activeMonth =
    viewPeriod?.month ?? data?.selectedMonth ?? fallbackPeriod.month;

  const syncMutation = useMutation({
    mutationFn: () => mobileApiClient.syncBirthdays(),
    onMutate: () => {
      setActionErrorMessage(null);
      setSyncSuccessMessage(null);
    },
    onSuccess: async (summary) => {
      await invalidateAfterBirthdaySync(queryClient);
      setSyncSuccessMessage(formatSyncSummaryMessage(summary));
    },
    onError: (error) => {
      setActionErrorMessage(
        describeCalendarError(
          error,
          isOnline,
          'Unable to synchronize birthday reminders right now.'
        )
      );
    },
  });

  const prepMutation = useMutation({
    mutationFn: (variables: {
      memberId: string;
      targetYear: number;
      input: BirthdayPrepStatusUpdateInput;
      displayName: string;
    }) =>
      mobileApiClient.updateBirthdayPreparationStatus(
        variables.memberId,
        variables.targetYear,
        variables.input
      ),
    onMutate: () => {
      setPrepSheetError(null);
      setPrepSuccessMessage(null);
    },
    onSuccess: async (result, variables) => {
      await invalidateAfterBirthdayPrepMutation(
        queryClient,
        variables.memberId
      );
      setPrepTarget(null);
      setPrepSheetError(null);
      const nextLabel = BIRTHDAY_PREP_STATUS_LABELS[result.preparation.status];
      setPrepSuccessMessage(
        `Updated ${variables.displayName}'s ${variables.targetYear} birthday prep to ${nextLabel}.`
      );
    },
    onError: (error) => {
      setPrepSheetError(
        describeCalendarError(
          error,
          isOnline,
          'Unable to update birthday preparation status.'
        )
      );
    },
  });

  const handlePrevMonth = useCallback(() => {
    setViewPeriod(stepCalendarMonth(activeYear, activeMonth, -1));
    setSelectedDateIso(null);
  }, [activeYear, activeMonth]);

  const handleNextMonth = useCallback(() => {
    setViewPeriod(stepCalendarMonth(activeYear, activeMonth, 1));
    setSelectedDateIso(null);
  }, [activeYear, activeMonth]);

  const handleJumpToday = useCallback(() => {
    const todayPeriod = resolvePeriodFromIso(
      data?.todayIso,
      data?.timezone ?? user?.timezone
    );
    setViewPeriod(todayPeriod);
    setSelectedDateIso(null);
  }, [data?.todayIso, data?.timezone, user?.timezone]);

  const batchFlyersMutation = useMutation({
    mutationFn: () =>
      mobileApiClient.batchCreateBirthdayFlyers({
        scope: 'upcoming30d',
        priority: 'NORMAL',
        initialStatus: 'PENDING',
      }),
    onMutate: () => {
      setActionErrorMessage(null);
      setBatchMessage(null);
    },
    onSuccess: async (res) => {
      await invalidateAfterBirthdaySync(queryClient);
      await queryClient.invalidateQueries({ queryKey: queryKeys.designs.all });
      const { createdCount, skippedExistingCount, missingPhotoCount } =
        res.result;
      const missingNote =
        missingPhotoCount > 0 ? ` ${missingPhotoCount} missing photo(s).` : '';
      setBatchMessage(
        `Created ${createdCount} flyer job(s), skipped ${skippedExistingCount} existing.${missingNote}`
      );
    },
    onError: (error) => {
      setActionErrorMessage(
        describeCalendarError(
          error,
          isOnline,
          'Unable to batch-create birthday flyers right now.'
        )
      );
    },
  });

  const handleBatchFlyers = useCallback(() => {
    if (!isOnline) {
      setActionErrorMessage(
        'You are offline. Reconnect to batch-create birthday flyers.'
      );
      return;
    }
    if (batchFlyersMutation.isPending) return;
    batchFlyersMutation.mutate();
  }, [batchFlyersMutation, isOnline]);

  const handleSyncReminders = useCallback(() => {
    if (!isOnline) {
      setActionErrorMessage(
        'You are offline. Reconnect to sync birthday reminders.'
      );
      return;
    }
    if (syncMutation.isPending) return;
    syncMutation.mutate();
  }, [isOnline, syncMutation]);

  const handleOpenPreferences = useCallback(() => {
    router.push('/settings/birthdays' as Href);
  }, [router]);

  const handlePressMember = useCallback(
    (item: BirthdayCalendarMemberItem) => {
      router.push({
        pathname: '/members/[id]',
        params: { id: item.memberId },
      } as Href);
    },
    [router]
  );

  const handlePressLinkedDesign = useCallback(
    (designJobId: string) => {
      router.push({
        pathname: '/designs/[id]',
        params: { id: designJobId },
      } as Href);
    },
    [router]
  );

  const handlePressCreateFlyer = useCallback(
    (item: BirthdayCalendarMemberItem) => {
      router.push({
        pathname: '/designs/new',
        params: {
          memberId: item.memberId,
          category: 'BIRTHDAY_FLYER',
          birthdayTargetYear: String(item.targetYear),
        },
      } as Href);
    },
    [router]
  );

  const handleOpenPrepSheet = useCallback(
    (item: BirthdayCalendarMemberItem) => {
      setPrepSheetError(null);
      setPrepTarget(item);
    },
    []
  );

  const handleSubmitPrepStatus = useCallback(
    (input: BirthdayPrepStatusUpdateInput) => {
      if (!prepTarget) return;
      prepMutation.mutate({
        memberId: prepTarget.memberId,
        targetYear: prepTarget.targetYear,
        input,
        displayName: prepTarget.preferredName || prepTarget.fullName,
      });
    },
    [prepMutation, prepTarget]
  );

  const scopeOptions = useMemo<FilterChipOption<BirthdayScope>[]>(
    () => [
      { value: 'today', label: 'Today', count: data?.counts.todayCount },
      { value: 'week', label: 'This Week', count: data?.counts.weekCount },
      { value: 'month', label: 'This Month', count: data?.counts.monthCount },
      { value: 'upcoming', label: 'Upcoming', count: data?.counts.upcomingCount },
    ],
    [data?.counts]
  );

  const selectedDayEntries = useMemo(() => {
    if (!selectedDateIso || !data) return [];
    return data.monthEntries.filter(
      (entry) => entry.celebratedDateIso === selectedDateIso
    );
  }, [data, selectedDateIso]);

  const scopedBirthdays = useMemo<BirthdayCalendarMemberItem[]>(() => {
    if (!data) return [];
    switch (scope) {
      case 'today':
        return data.today;
      case 'week':
        return data.thisWeek;
      case 'month':
        return data.thisMonth;
      case 'upcoming':
        return data.upcoming;
    }
  }, [data, scope]);

  const headerSubtitle = data
    ? `${data.timezone} · ${formatLeapDayPolicyCaption(data.leapDayPolicy)}`
    : 'Birthdays and upcoming schedule';

  const emptyScopeTitle =
    prepFilter !== 'ALL'
      ? `No ${BIRTHDAY_PREP_STATUS_LABELS[prepFilter].toLowerCase()} birthdays`
      : scope === 'today'
        ? 'No birthdays today'
        : scope === 'week'
          ? 'No birthdays this week'
          : scope === 'month'
            ? 'No remaining birthdays this month'
            : 'No upcoming birthdays in the next 30 days';

  const emptyScopeDescription =
    prepFilter !== 'ALL'
      ? 'Try switching back to All Statuses or choosing another time window.'
      : 'Use the monthly calendar above to browse other months or add birth dates on member profiles.';

  return (
    <SafeAreaView style={styles.safeArea} edges={safeTopEdges}>
      <ScrollView
        testID="calendar-scroll-view"
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={overviewQuery.isRefetching && !overviewQuery.isPending}
            onRefresh={() => {
              void overviewQuery.refetch();
            }}
            tintColor={colors.primary.DEFAULT}
            colors={[colors.primary.DEFAULT]}
          />
        }
      >
        {/* Top Studio Tab Header & Compact Operational Actions */}
        <View testID="calendar-header" style={styles.headerBlock}>
          <View style={styles.headerTopRow}>
            <View style={styles.headerTitleCol}>
              <Text accessibilityRole="header" style={typography.display}>
                Calendar
              </Text>
              <Text style={typography.secondary} numberOfLines={2}>
                {headerSubtitle}
              </Text>
            </View>

            <View style={styles.quickActionsRow}>
              <Pressable
                testID="calendar-preferences-button"
                accessibilityRole="button"
                accessibilityLabel="Open birthday and reminder preferences"
                onPress={handleOpenPreferences}
                style={({ pressed }) => [
                  styles.circularActionButton,
                  pressed && styles.pressed,
                ]}
              >
                <SlidersHorizontal
                  size={18}
                  strokeWidth={1.75}
                  color={colors.text.primary}
                />
              </Pressable>
              <PrimaryButton
                testID="calendar-batch-flyers-button"
                label="Batch Flyers"
                variant="secondary"
                size="sm"
                icon={<Layers size={14} strokeWidth={1.75} color={colors.text.primary} />}
                isLoading={batchFlyersMutation.isPending}
                disabled={!isOnline || batchFlyersMutation.isPending}
                accessibilityLabel="Batch create missing birthday flyer jobs"
                onPress={handleBatchFlyers}
              />
              <PrimaryButton
                testID="calendar-sync-button"
                label="Sync"
                variant="primary"
                size="sm"
                icon={<RefreshCw size={15} strokeWidth={1.75} color={colors.text.inverted} />}
                isLoading={syncMutation.isPending}
                disabled={!isOnline || syncMutation.isPending}
                accessibilityLabel="Sync birthday reminders now"
                onPress={handleSyncReminders}
              />
            </View>
          </View>
        </View>

        {/* Inline Feedback Banners */}
        {batchMessage ? (
          <StatusBanner
            testID="calendar-batch-success-banner"
            tone="success"
            title="Batch flyer prep complete"
            message={batchMessage}
            onDismiss={() => setBatchMessage(null)}
          />
        ) : null}

        {syncSuccessMessage ? (
          <StatusBanner
            testID="calendar-sync-success-banner"
            tone="success"
            title="Birthday reminders synced"
            message={syncSuccessMessage}
            onDismiss={() => setSyncSuccessMessage(null)}
          />
        ) : null}

        {prepSuccessMessage ? (
          <StatusBanner
            testID="calendar-prep-success-banner"
            tone="success"
            title="Preparation updated"
            message={prepSuccessMessage}
            onDismiss={() => setPrepSuccessMessage(null)}
          />
        ) : null}

        {actionErrorMessage ? (
          <StatusBanner
            testID="calendar-action-error-banner"
            tone="error"
            title="Action could not be completed"
            message={actionErrorMessage}
            onDismiss={() => setActionErrorMessage(null)}
          />
        ) : null}

        {/* Query Error State */}
        {overviewQuery.isError ? (
          <View style={styles.errorStack}>
            <StatusBanner
              testID="calendar-error-banner"
              tone={isOnline ? 'error' : 'warning'}
              title={
                isOnline ? 'Unable to load birthday calendar' : 'Offline mode'
              }
              message={describeCalendarError(
                overviewQuery.error,
                isOnline,
                'Could not fetch birthday overview. Pull down or tap Retry.'
              )}
              actionLabel="Retry"
              onAction={() => {
                void overviewQuery.refetch();
              }}
            />
            {!data ? (
              <PrimaryButton
                testID="calendar-retry-button"
                label="Retry Loading Calendar"
                variant="secondary"
                isLoading={overviewQuery.isFetching}
                onPress={() => {
                  void overviewQuery.refetch();
                }}
              />
            ) : null}
          </View>
        ) : null}

        {/* Initial Loading Skeleton */}
        {isInitialLoading ? (
          <ListSkeleton count={4} testID="calendar-loading-skeleton" />
        ) : null}

        {/* Main Calendar Content */}
        {data ? (
          <>
            {(data.counts.missingPhotoUpcomingCount ?? 0) > 0 ? (
              <StatusBanner
                testID="calendar-missing-photo-banner"
                tone="warning"
                title="Photos needed soon"
                message={`${data.counts.missingPhotoUpcomingCount} upcoming birthday member${
                  data.counts.missingPhotoUpcomingCount === 1 ? ' is' : 's are'
                } missing a profile photo (next 30 days).`}
              />
            ) : null}

            <SectionHeader
              title="Monthly View"
              actionLabel={gridCollapsed ? 'Show Grid' : 'Hide Grid'}
              actionTestID="calendar-toggle-grid-button"
              onAction={() => setGridCollapsed((prev) => !prev)}
            />

            {!gridCollapsed ? (
              <MonthCalendarGrid
                year={activeYear}
                month={activeMonth}
                todayIso={data.todayIso}
                selectedDateIso={selectedDateIso}
                monthEntries={data.monthEntries}
                isLoading={overviewQuery.isFetching}
                onPrevMonth={handlePrevMonth}
                onNextMonth={handleNextMonth}
                onJumpToday={handleJumpToday}
                onSelectDate={setSelectedDateIso}
              />
            ) : (
              <SurfaceCard style={styles.weekStripCard} padding="lg">
                <View style={styles.weekStripRow}>
                  {buildSevenDayStrip(data.todayIso, data.thisWeek).map((day) => {
                    const selected = selectedDateIso === day.iso;
                    const hasBday = day.count > 0;
                    return (
                      <Pressable
                        key={day.iso}
                        accessibilityRole="button"
                        accessibilityLabel={`Select ${day.iso}`}
                        onPress={() =>
                          setSelectedDateIso(selected ? null : day.iso)
                        }
                        style={styles.weekDayCell}
                      >
                        <Text
                          style={[
                            styles.weekDayName,
                            (day.isToday || selected) && styles.weekDayNameActive,
                          ]}
                        >
                          {day.weekday}
                        </Text>
                        <View
                          style={[
                            styles.weekDayCircle,
                            selected && styles.weekDayCircleSelected,
                            !selected && day.isToday && styles.weekDayCircleToday,
                            !selected && !day.isToday && hasBday && styles.weekDayCircleBday,
                          ]}
                        >
                          <Text
                            style={[
                              styles.weekDayNum,
                              selected && styles.weekDayNumSelected,
                              !selected && day.isToday && styles.weekDayNumToday,
                            ]}
                          >
                            {day.dayNumber}
                          </Text>
                        </View>
                        <View
                          style={[
                            styles.weekDayDot,
                            hasBday ? styles.weekDayDotVisible : styles.weekDayDotHidden,
                          ]}
                        />
                      </Pressable>
                    );
                  })}
                </View>
              </SurfaceCard>
            )}

            {/* Selected Day Detail Card */}
            {selectedDateIso ? (
              <SurfaceCard
                testID="calendar-selected-day-card"
                style={styles.selectedDayCard}
              >
                <SectionHeader
                  title={`Selected Day · ${formatCivilDateDisplay(
                    selectedDateIso,
                    { longMonth: true }
                  )}`}
                  actionLabel="Clear"
                  actionTestID="calendar-clear-selected-day"
                  onAction={() => setSelectedDateIso(null)}
                />

                {selectedDayEntries.length === 0 ? (
                  <View style={styles.selectedDayEmpty}>
                    <Text style={typography.secondary}>
                      No birthdays scheduled on{' '}
                      {formatCivilDateDisplay(selectedDateIso, {
                        longMonth: true,
                      })}
                      .
                    </Text>
                    <PrimaryButton
                      testID="calendar-clear-selected-day-button"
                      label="Clear Selection"
                      variant="secondary"
                      onPress={() => setSelectedDateIso(null)}
                    />
                  </View>
                ) : (
                  <View style={styles.cardList}>
                    {selectedDayEntries.map((item) => (
                      <BirthdayMemberCard
                        key={`selected-${item.memberId}-${item.targetYear}`}
                        item={item}
                        testIDPrefix="selected-day-card"
                        onPressMember={handlePressMember}
                        onPressUpdatePrep={handleOpenPrepSheet}
                        onPressCreateFlyer={handlePressCreateFlyer}
                        onPressLinkedDesign={handlePressLinkedDesign}
                      />
                    ))}
                  </View>
                )}
              </SurfaceCard>
            ) : null}

            {/* Upcoming Filter Bars & Birthday Queue */}
            <View style={styles.queueSection}>
              <SectionHeader
                title="Upcoming Birthdays"
                meta={`${scopedBirthdays.length} shown · ${data.counts.awaitingPrepCount} awaiting prep`}
              />

              <FilterChipBar
                options={scopeOptions}
                selectedValue={scope}
                onSelect={setScope}
                testIDPrefix="calendar-scope"
                accessibilityLabel="Birthday time window filter"
              />

              <FilterChipBar
                options={PREP_FILTER_OPTIONS}
                selectedValue={prepFilter}
                onSelect={setPrepFilter}
                testIDPrefix="calendar-prep-filter"
                accessibilityLabel="Birthday preparation status filter"
              />

              {scopedBirthdays.length === 0 ? (
                <EmptyState
                  testID="calendar-empty-state"
                  icon={<Cake size={22} color={colors.primary.DEFAULT} />}
                  title={emptyScopeTitle}
                  description={emptyScopeDescription}
                  actionLabel={
                    prepFilter !== 'ALL' ? 'Show All Statuses' : undefined
                  }
                  onAction={
                    prepFilter !== 'ALL'
                      ? () => setPrepFilter('ALL')
                      : undefined
                  }
                  actionVariant="secondary"
                />
              ) : (
                <View style={styles.cardList}>
                  {scopedBirthdays.map((item) => (
                    <BirthdayMemberCard
                      key={`${scope}-${item.memberId}-${item.targetYear}`}
                      item={item}
                      testIDPrefix="birthday-card"
                      onPressMember={handlePressMember}
                      onPressUpdatePrep={handleOpenPrepSheet}
                      onPressCreateFlyer={handlePressCreateFlyer}
                      onPressLinkedDesign={handlePressLinkedDesign}
                    />
                  ))}
                </View>
              )}
            </View>
          </>
        ) : null}

        {/* Live Events & Programmes (Milestone 7) */}
        <View testID="calendar-events-section" style={styles.queueSection}>
          <SectionHeader
            title="Events & Programmes"
            meta={
              eventsQuery.data
                ? `${eventsQuery.data.counts.upcomingCount} upcoming`
                : 'Church calendar'
            }
            actionLabel="View All"
            actionTestID="calendar-open-events-link"
            onAction={() => router.push('/events' as Href)}
          />

          {eventsQuery.isError ? (
            <SurfaceCard style={styles.eventsFallbackCard}>
              <Text style={styles.eventMeta}>
                Unable to load upcoming events right now.
              </Text>
              <Pressable
                testID="calendar-events-retry"
                accessibilityRole="button"
                accessibilityLabel="Retry loading events"
                onPress={() => {
                  void eventsQuery.refetch();
                }}
                style={({ pressed }) => [
                  styles.eventRetryPill,
                  pressed && styles.pressed,
                ]}
              >
                <Text style={styles.eventRetryPillLabel}>Retry Events</Text>
              </Pressable>
            </SurfaceCard>
          ) : upcomingEvents.length === 0 ? (
            <EmptyState
              testID="calendar-events-empty"
              icon={
                <CalendarDays
                  size={20}
                  strokeWidth={1.75}
                  color={colors.text.primary}
                />
              }
              title="No upcoming events"
              description="Track church services, special programmes, and linked event artwork."
              actionLabel="Add Event"
              onAction={() => router.push('/events/new' as Href)}
            />
          ) : (
            <View style={styles.cardList}>
              {upcomingEvents.map((evt) => {
                const statusMeta = getEventStatusMeta(evt.status);
                const categoryLabel =
                  EVENT_CATEGORY_LABELS[evt.category] ?? evt.category;
                const readyTotal =
                  evt.materialsProgress.readyCount +
                  evt.materialsProgress.publishedCount;
                const progressText =
                  evt.materialsProgress.activeCount > 0
                    ? `${readyTotal}/${evt.materialsProgress.activeCount} ready`
                    : 'No materials';
                return (
                  <Pressable
                    key={evt.id}
                    testID={`calendar-event-card-${evt.id}`}
                    accessibilityRole="button"
                    accessibilityLabel={`${evt.title}, ${evt.startDate}`}
                    onPress={() => router.push(`/events/${evt.id}` as Href)}
                    style={({ pressed }) => [pressed && styles.pressed]}
                  >
                    <SurfaceCard style={styles.eventItemCard}>
                      <View style={styles.eventRow}>
                        <View style={styles.eventIconTile}>
                          <CalendarDays
                            size={18}
                            strokeWidth={1.75}
                            color={colors.text.primary}
                          />
                        </View>
                        <View style={styles.eventTextCol}>
                          <Text style={styles.eventTitle} numberOfLines={1}>
                            {evt.title}
                          </Text>
                          <Text style={styles.eventMeta} numberOfLines={1}>
                            {evt.startDate}
                            {evt.startTime ? ` · ${evt.startTime}` : ''} ·{' '}
                            {categoryLabel}
                          </Text>
                          <View style={styles.eventFooterRow}>
                            <StatusChip
                              label={statusMeta.label}
                              tone={statusMeta.tone}
                            />
                            <Text style={styles.eventProgressText}>
                              {progressText}
                            </Text>
                          </View>
                        </View>
                        <ChevronRight
                          size={18}
                          strokeWidth={1.75}
                          color={colors.text.muted}
                        />
                      </View>
                    </SurfaceCard>
                  </Pressable>
                );
              })}
            </View>
          )}
        </View>
      </ScrollView>

      <PrepStatusSheet
        visible={prepTarget !== null}
        item={prepTarget}
        isSubmitting={prepMutation.isPending}
        isOnline={isOnline}
        errorMessage={prepSheetError}
        onClose={() => {
          if (!prepMutation.isPending) {
            setPrepTarget(null);
            setPrepSheetError(null);
          }
        }}
        onSubmit={handleSubmitPrepStatus}
      />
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
    gap: spacing.md + 2,
    paddingBottom: 112,
  },
  headerBlock: {
    gap: spacing.xs,
  },
  headerTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  headerTitleCol: {
    flex: 1,
    minWidth: 160,
    gap: 2,
  },
  quickActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  circularActionButton: {
    width: 40,
    height: 40,
    borderRadius: radii.pill,
    backgroundColor: colors.surface.DEFAULT,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadows.xs,
  },
  weekStripCard: {
    borderRadius: radii.xl - 4,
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
  weekDayNameActive: {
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
  weekDayCircleSelected: {
    backgroundColor: colors.primary.DEFAULT,
  },
  weekDayCircleToday: {
    backgroundColor: colors.primary.light,
  },
  weekDayCircleBday: {
    backgroundColor: colors.lavender.subtle,
  },
  weekDayNum: {
    fontFamily: fontFamily.medium,
    fontSize: 13,
    color: colors.text.primary,
  },
  weekDayNumSelected: {
    fontFamily: fontFamily.semiBold,
    color: colors.text.inverted,
  },
  weekDayNumToday: {
    fontFamily: fontFamily.semiBold,
    color: colors.primary.DEFAULT,
  },
  weekDayDot: {
    width: 5,
    height: 5,
    borderRadius: radii.pill,
  },
  weekDayDotVisible: {
    backgroundColor: colors.primary.DEFAULT,
  },
  weekDayDotHidden: {
    backgroundColor: 'transparent',
  },
  errorStack: {
    gap: spacing.md,
  },
  selectedDayCard: {
    gap: spacing.md,
    backgroundColor: colors.surface.DEFAULT,
    borderWidth: 1.5,
    borderColor: colors.lavender.DEFAULT,
  },
  selectedDayEmpty: {
    gap: spacing.md,
    alignItems: 'flex-start',
  },
  queueSection: {
    gap: spacing.md,
  },
  cardList: {
    gap: spacing.md,
  },
  eventsFallbackCard: {
    gap: spacing.sm,
    alignItems: 'flex-start',
  },
  eventRetryPill: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 2,
    borderRadius: radii.pill,
    backgroundColor: colors.surface.tonal,
  },
  eventRetryPillLabel: {
    fontFamily: fontFamily.semiBold,
    fontSize: 13,
    color: colors.text.primary,
  },
  eventItemCard: {
    borderRadius: radii.xl - 4,
  },
  eventRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  eventIconTile: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: colors.surface.tonal,
    alignItems: 'center',
    justifyContent: 'center',
  },
  eventTextCol: {
    flex: 1,
    gap: 3,
  },
  eventTitle: {
    fontFamily: fontFamily.semiBold,
    fontSize: 15,
    color: colors.text.primary,
  },
  eventMeta: {
    fontFamily: fontFamily.regular,
    fontSize: 13,
    color: colors.text.secondary,
  },
  eventFooterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginTop: 2,
  },
  eventProgressText: {
    fontFamily: fontFamily.medium,
    fontSize: 12,
    color: colors.text.secondary,
  },
  pressed: {
    opacity: 0.78,
  },
});
