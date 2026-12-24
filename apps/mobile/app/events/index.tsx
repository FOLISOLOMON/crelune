import { useMemo, useState } from 'react';
import {
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {
  EVENT_CATEGORY_LABELS,
  type EventSummary,
} from '@crelune/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { type Href, useRouter } from 'expo-router';
import {
  BellRing,
  Calendar,
  MapPin,
  Palette,
  Plus,
} from 'lucide-react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { invalidateAfterEventMutation } from '@/api/cache-invalidation';
import { queryKeys } from '@/api/query-keys';
import { mobileApiClient } from '@/auth/runtime';
import { EmptyState } from '@/components/ui/EmptyState';
import {
  FilterChipBar,
  type FilterChipOption,
} from '@/components/ui/FilterChipBar';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { SearchInput } from '@/components/ui/SearchInput';
import { ListSkeleton } from '@/components/ui/SkeletonBlock';
import { StatusBanner } from '@/components/ui/StatusBanner';
import { StatusChip } from '@/components/ui/StatusChip';
import { SurfaceCard } from '@/components/ui/SurfaceCard';
import { formatCivilDateDisplay } from '@/features/calendar/calendar-helpers';
import { describeOperationalError } from '@/features/more/notification-formatters';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { useSafeTopEdges } from '@/hooks/useSafeTopEdges';
import { useAuth } from '@/providers/AuthProvider';
import { useNetworkStatus } from '@/providers/NetworkProvider';
import { getEventStatusMeta } from '@/theme/status-tones';
import {
  colors,
  fontFamily,
  spacing,
  typography,
} from '@/theme/tokens';

type EventScopeFilter = 'upcoming' | 'week' | 'past' | 'all';

function formatCountdown(daysUntil: number | null): string | null {
  if (daysUntil === null) return null;
  if (daysUntil === 0) return 'Today';
  if (daysUntil === 1) return 'Tomorrow';
  if (daysUntil > 1) return `In ${daysUntil} days`;
  if (daysUntil === -1) return 'Yesterday';
  return `${Math.abs(daysUntil)}d ago`;
}

export default function EventsCatalogScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const safeTopEdges = useSafeTopEdges();
  const { isAuthenticated } = useAuth();
  const { isOnline } = useNetworkStatus();

  const [searchText, setSearchText] = useState('');
  const [scope, setScope] = useState<EventScopeFilter>('upcoming');
  const [syncNotice, setSyncNotice] = useState<string | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);

  const debouncedQuery = useDebouncedValue(searchText.trim(), 250);

  const listQuery = useQuery({
    queryKey: queryKeys.events.list({
      q: debouncedQuery || undefined,
      scope,
      status: scope === 'all' || scope === 'past' ? 'all' : 'active',
      limit: 50,
    }),
    queryFn: () =>
      mobileApiClient.fetchEvents({
        q: debouncedQuery || undefined,
        scope,
        status: scope === 'all' || scope === 'past' ? 'all' : 'active',
        limit: 50,
      }),
    enabled: isAuthenticated,
  });

  const syncMutation = useMutation({
    mutationFn: () => mobileApiClient.syncEventReminders(),
    onMutate: () => {
      setSyncError(null);
      setSyncNotice(null);
    },
    onSuccess: async (res) => {
      await invalidateAfterEventMutation(queryClient);
      setSyncNotice(
        `Reminders synced: ${res.scheduledCount} scheduled, ${res.sentCount} sent.`
      );
    },
    onError: (err) => {
      setSyncError(
        describeOperationalError(
          err,
          isOnline,
          'Unable to sync programme reminders.'
        )
      );
    },
  });

  const data = listQuery.data;
  const events = data?.events ?? [];
  const isInitialLoading = listQuery.isPending && !data;

  const scopeOptions = useMemo<FilterChipOption<EventScopeFilter>[]>(
    () => [
      { value: 'upcoming', label: 'Upcoming', count: data?.counts.upcomingCount },
      { value: 'week', label: 'This Week' },
      { value: 'past', label: 'Past', count: data?.counts.pastCount },
      { value: 'all', label: 'All' },
    ],
    [data?.counts]
  );

  const renderEventCard = ({ item }: { item: EventSummary }) => {
    const statusMeta = getEventStatusMeta(item.status);
    const countdown = formatCountdown(item.daysUntil);
    const readyTotal =
      item.materialsProgress.readyCount + item.materialsProgress.publishedCount;
    const scheduleLabel =
      item.endDate && item.endDate !== item.startDate
        ? `${formatCivilDateDisplay(item.startDate)} – ${formatCivilDateDisplay(item.endDate)}`
        : formatCivilDateDisplay(item.startDate);

    return (
      <Pressable
        testID={`event-card-${item.id}`}
        accessibilityRole="button"
        accessibilityLabel={`${item.title}, ${EVENT_CATEGORY_LABELS[item.category]}, ${statusMeta.label}`}
        onPress={() => router.push(`/events/${item.id}` as Href)}
        style={({ pressed }) => [pressed && styles.pressed]}
      >
        <SurfaceCard style={styles.card}>
          <View style={styles.cardTopRow}>
            <Text style={styles.categoryLabel} numberOfLines={1}>
              {EVENT_CATEGORY_LABELS[item.category]}
            </Text>
            <View style={styles.chipsRow}>
              <StatusChip label={statusMeta.label} tone={statusMeta.tone} />
              {countdown ? (
                <Text style={styles.countdownText}>{countdown}</Text>
              ) : null}
            </View>
          </View>

          <Text style={typography.cardTitle} numberOfLines={2}>
            {item.title}
          </Text>

          {item.theme ? (
            <Text style={typography.caption} numberOfLines={1}>
              Theme: {item.theme}
            </Text>
          ) : null}

          <View style={styles.metaStack}>
            <View style={styles.metaRow}>
              <Calendar size={14} strokeWidth={1.75} color={colors.text.primary} />
              <Text style={typography.secondary} numberOfLines={1}>
                {scheduleLabel}
                {item.startTime ? ` at ${item.startTime}` : ''}
              </Text>
            </View>
            {item.location ? (
              <View style={styles.metaRow}>
                <MapPin size={14} strokeWidth={1.75} color={colors.text.secondary} />
                <Text style={typography.caption} numberOfLines={1}>
                  {item.location}
                </Text>
              </View>
            ) : null}
          </View>

          <View style={styles.cardFooter}>
            <Text style={styles.readinessText}>
              {item.materialsProgress.activeCount > 0
                ? `${readyTotal}/${item.materialsProgress.activeCount} materials ready`
                : 'No checklist materials yet'}
            </Text>
            <View style={styles.metaRow}>
              <Palette size={13} strokeWidth={1.75} color={colors.primary.DEFAULT} />
              <Text style={styles.designCountText}>
                {item.designJobsCount} design{item.designJobsCount === 1 ? '' : 's'}
              </Text>
            </View>
          </View>
        </SurfaceCard>
      </Pressable>
    );
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={safeTopEdges}>
      <ScreenHeader
        testID="events-header"
        title="Events & Programmes"
        subtitle={
          data
            ? `${data.counts.upcomingCount} upcoming · ${data.counts.inProgressCount} in progress`
            : 'Church services, programmes & deliverables'
        }
        fallbackHref="/(tabs)/calendar"
        rightAction={
          <PrimaryButton
            testID="events-new-button"
            label="New"
            size="sm"
            icon={<Plus size={15} strokeWidth={2} color={colors.text.inverted} />}
            accessibilityLabel="Create new event or programme"
            onPress={() => router.push('/events/new' as Href)}
          />
        }
      />

      <View style={styles.controlsBlock}>
        <SearchInput
          testID="events-search-input"
          value={searchText}
          onChangeText={setSearchText}
          placeholder="Search title, theme, or location…"
          accessibilityLabel="Search events and programmes"
        />
      </View>

      <FlatList
        testID="events-list"
        data={isInitialLoading ? [] : events}
        keyExtractor={(item) => item.id}
        renderItem={renderEventCard}
        contentContainerStyle={styles.listContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={listQuery.isRefetching}
            onRefresh={() => {
              void listQuery.refetch();
            }}
            tintColor={colors.primary.DEFAULT}
            colors={[colors.primary.DEFAULT]}
          />
        }
        ListHeaderComponent={
          <View style={styles.listHeaderStack}>
            <View style={styles.scopeAndSyncRow}>
              <View style={styles.flex}>
                <FilterChipBar
                  testIDPrefix="events-scope-chip"
                  accessibilityLabel="Filter events by time scope"
                  options={scopeOptions}
                  selectedValue={scope}
                  onSelect={setScope}
                />
              </View>
              <PrimaryButton
                testID="events-sync-reminders-button"
                label="Sync"
                variant="secondary"
                size="sm"
                icon={<BellRing size={14} strokeWidth={1.75} color={colors.text.primary} />}
                isLoading={syncMutation.isPending}
                disabled={!isOnline || syncMutation.isPending}
                onPress={() => syncMutation.mutate()}
              />
            </View>

            {syncNotice ? (
              <StatusBanner
                testID="events-sync-success-banner"
                tone="success"
                message={syncNotice}
                onDismiss={() => setSyncNotice(null)}
              />
            ) : null}

            {syncError ? (
              <StatusBanner
                testID="events-sync-error-banner"
                tone="error"
                message={syncError}
                onDismiss={() => setSyncError(null)}
              />
            ) : null}

            {listQuery.isError ? (
              <StatusBanner
                testID="events-error-banner"
                tone={isOnline ? 'error' : 'warning'}
                title="Unable to load events"
                message={describeOperationalError(
                  listQuery.error,
                  isOnline,
                  'Could not fetch events right now.'
                )}
                actionLabel="Retry"
                onAction={() => {
                  void listQuery.refetch();
                }}
              />
            ) : null}
          </View>
        }
        ListEmptyComponent={
          isInitialLoading ? (
            <ListSkeleton count={4} testID="events-loading-skeleton" />
          ) : listQuery.isError ? undefined : (
            <EmptyState
              testID="events-empty-state"
              icon={<Calendar size={22} strokeWidth={1.75} color={colors.text.primary} />}
              title="No matching programmes or events"
              description="Create a church service, special programme, or conference to track required flyers and projection assets."
              actionLabel="New Event"
              onAction={() => router.push('/events/new' as Href)}
            />
          )
        }
      />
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
  controlsBlock: {
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.sm,
    paddingBottom: spacing.sm,
  },
  listContent: {
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.sm,
    gap: spacing.md,
    paddingBottom: spacing['3xl'],
    flexGrow: 1,
  },
  listHeaderStack: {
    gap: spacing.sm,
  },
  scopeAndSyncRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  card: {
    gap: spacing.sm,
  },
  cardTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  categoryLabel: {
    fontFamily: fontFamily.medium,
    fontSize: 12,
    color: colors.text.secondary,
  },
  chipsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  countdownText: {
    fontFamily: fontFamily.semiBold,
    fontSize: 11,
    color: colors.primary.DEFAULT,
  },
  metaStack: {
    gap: 4,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  cardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    paddingTop: spacing.xs + 2,
    borderTopWidth: 1,
    borderTopColor: '#F1F0F5',
  },
  readinessText: {
    fontFamily: fontFamily.regular,
    fontSize: 12,
    color: colors.text.secondary,
  },
  designCountText: {
    fontFamily: fontFamily.semiBold,
    fontSize: 12,
    color: colors.primary.DEFAULT,
  },
  pressed: {
    opacity: 0.78,
  },
});
