import { useCallback, useMemo, useState } from 'react';
import {
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {
  useInfiniteQuery,
  useMutation,
  useQueryClient,
} from '@tanstack/react-query';
import * as Haptics from 'expo-haptics';
import { type Href, useRouter } from 'expo-router';
import { Bell, Check, ChevronRight } from 'lucide-react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { NotificationItem } from '@crelune/shared';
import { invalidateAfterNotificationReadMutation } from '@/api/cache-invalidation';
import { queryKeys } from '@/api/query-keys';
import { mobileApiClient } from '@/auth/runtime';
import { EmptyState } from '@/components/ui/EmptyState';
import {
  FilterChipBar,
  type FilterChipOption,
} from '@/components/ui/FilterChipBar';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { ListSkeleton } from '@/components/ui/SkeletonBlock';
import { StatusBanner, type BannerTone } from '@/components/ui/StatusBanner';
import { StatusChip } from '@/components/ui/StatusChip';
import { SurfaceCard } from '@/components/ui/SurfaceCard';
import {
  describeOperationalError,
  formatRelativeTimestamp,
  getNotificationTypeMeta,
} from '@/features/more/notification-formatters';
import { useSafeTopEdges } from '@/hooks/useSafeTopEdges';
import {
  resolveNotificationNavigation,
  type SafeMobileRoute,
} from '@/notifications/deep-link';
import { useAuth } from '@/providers/AuthProvider';
import { useNetworkStatus } from '@/providers/NetworkProvider';
import { colors, fontFamily, radii, spacing, typography } from '@/theme/tokens';

type NotificationFilter = 'all' | 'unread';

const PAGE_LIMIT = 25;

interface FeedbackNotice {
  tone: BannerTone;
  message: string;
  testID?: string;
}

function getDestinationHintLabel(route: SafeMobileRoute | null): string | null {
  if (!route) return null;
  switch (route.pathname) {
    case '/members/[id]':
      return 'Open member profile';
    case '/designs/[id]':
      return 'Open design job';
    case '/events/[id]':
      return 'Open programme details';
    case '/events':
      return 'Open events & programmes';
    case '/(tabs)/calendar':
      return 'Open birthday calendar';
    case '/(tabs)/members':
      return 'Open members directory';
    case '/(tabs)/designs':
      return 'Open design queue';
    case '/notifications':
      return null;
  }
}

export default function NotificationsInboxScreen() {
  const router = useRouter();
  const topEdges = useSafeTopEdges();
  const queryClient = useQueryClient();
  const { isAuthenticated } = useAuth();
  const { isOnline } = useNetworkStatus();

  const [filter, setFilter] = useState<NotificationFilter>('all');
  const [pendingReadIds, setPendingReadIds] = useState<ReadonlySet<string>>(
    () => new Set()
  );
  const [feedback, setFeedback] = useState<FeedbackNotice | null>(null);

  const unreadOnly = filter === 'unread';

  const notificationsQuery = useInfiniteQuery({
    queryKey: queryKeys.notifications.list({ unreadOnly, limit: PAGE_LIMIT }),
    initialPageParam: 1,
    queryFn: ({ pageParam }) =>
      mobileApiClient.fetchNotifications({
        unreadOnly,
        page: pageParam,
        limit: PAGE_LIMIT,
      }),
    getNextPageParam: (lastPage) =>
      lastPage.pagination.hasNextPage ? lastPage.pagination.page + 1 : undefined,
    enabled: isAuthenticated,
  });

  const notifications = useMemo<NotificationItem[]>(() => {
    const pages = notificationsQuery.data?.pages ?? [];
    const seen = new Set<string>();
    const combined: NotificationItem[] = [];
    for (const page of pages) {
      for (const item of page.notifications) {
        if (!seen.has(item.id)) {
          seen.add(item.id);
          combined.push(item);
        }
      }
    }
    return combined;
  }, [notificationsQuery.data]);

  const unreadCount = notificationsQuery.data?.pages[0]?.unreadCount ?? 0;
  const isInitialLoading = notificationsQuery.isPending && notifications.length === 0;

  const markSingleMutation = useMutation({
    mutationFn: (id: string) => mobileApiClient.markNotificationRead(id),
    onMutate: (id) => {
      setPendingReadIds((prev) => {
        const next = new Set(prev);
        next.add(id);
        return next;
      });
    },
    onSuccess: async () => {
      await invalidateAfterNotificationReadMutation(queryClient);
    },
    onError: (err) => {
      setFeedback({
        tone: 'error',
        message: describeOperationalError(
          err,
          isOnline,
          'Could not mark that notification as read. Please retry.'
        ),
        testID: 'notifications-mutation-error',
      });
    },
    onSettled: (_data, _error, id) => {
      setPendingReadIds((prev) => {
        if (!prev.has(id)) return prev;
        const next = new Set(prev);
        next.delete(id);
        return next;
      });
    },
  });

  const markAllMutation = useMutation({
    mutationFn: () => mobileApiClient.markAllNotificationsRead(),
    onSuccess: async (result) => {
      await invalidateAfterNotificationReadMutation(queryClient);
      void Haptics.notificationAsync(
        Haptics.NotificationFeedbackType.Success
      ).catch(() => {});
      setFeedback({
        tone: 'success',
        message:
          result.markedCount === 0
            ? 'All notifications are already read.'
            : result.markedCount === 1
              ? '1 notification marked as read.'
              : `${result.markedCount} notifications marked as read.`,
        testID: 'notifications-read-all-success',
      });
    },
    onError: (err) => {
      setFeedback({
        tone: 'error',
        message: describeOperationalError(
          err,
          isOnline,
          'Unable to mark all notifications as read right now.'
        ),
        testID: 'notifications-mutation-error',
      });
    },
  });

  const filterOptions = useMemo<FilterChipOption<NotificationFilter>[]>(
    () => [
      { value: 'all', label: 'All' },
      {
        value: 'unread',
        label: 'Unread',
        count: notificationsQuery.data ? unreadCount : undefined,
      },
    ],
    [notificationsQuery.data, unreadCount]
  );

  const handleMarkSingleRead = useCallback(
    (item: NotificationItem) => {
      if (item.isRead || !isOnline || pendingReadIds.has(item.id)) return;
      setFeedback(null);
      markSingleMutation.mutate(item.id);
    },
    [isOnline, pendingReadIds, markSingleMutation]
  );

  const handleNotificationPress = useCallback(
    (item: NotificationItem) => {
      if (!item.isRead && isOnline && !pendingReadIds.has(item.id)) {
        markSingleMutation.mutate(item.id);
      }

      const safeRoute = resolveNotificationNavigation(item);
      if (safeRoute && safeRoute.pathname !== '/notifications') {
        setFeedback(null);
        router.push(safeRoute as unknown as Href);
        return;
      }

      setFeedback({
        tone: 'info',
        message: item.href
          ? 'This notification does not link to a supported in-app CRELUNE screen.'
          : 'This notice has no linked screen to open.',
        testID: 'notifications-no-destination-banner',
      });
    },
    [isOnline, pendingReadIds, markSingleMutation, router]
  );

  const subtitle = isInitialLoading
    ? 'Loading reminders & updates'
    : unreadCount === 0
      ? 'All caught up'
      : `${unreadCount} unread`;

  const renderItem = useCallback(
    ({ item }: { item: NotificationItem }) => {
      const typeMeta = getNotificationTypeMeta(item.type);
      const timestamp = formatRelativeTimestamp(item.createdAt);
      const safeRoute = resolveNotificationNavigation(item);
      const destinationLabel = getDestinationHintLabel(safeRoute);
      const isMarkingRead = pendingReadIds.has(item.id);

      return (
        <SurfaceCard
          testID={`notification-card-${item.id}`}
          padded={false}
          style={[
            styles.itemCard,
            item.isRead ? styles.itemCardRead : styles.itemCardUnread,
          ]}
        >
          <Pressable
            testID={`notification-item-${item.id}`}
            accessibilityRole="button"
            accessibilityLabel={`${item.isRead ? 'Read' : 'Unread'} ${typeMeta.label}: ${item.title}. ${item.body}`}
            accessibilityHint={
              destinationLabel
                ? `${destinationLabel}${item.isRead ? '' : ' and mark as read'}`
                : item.isRead
                  ? 'Notification details'
                  : 'Marks notification as read'
            }
            onPress={() => handleNotificationPress(item)}
            style={({ pressed }) => [
              styles.itemPressable,
              pressed && styles.itemPressed,
            ]}
          >
            {/* Top Metadata Strip */}
            <View style={styles.metaTopRow}>
              <View style={styles.metaBadges}>
                <View style={styles.iconTile}>
                  <Bell size={16} strokeWidth={1.75} color={colors.text.primary} />
                  {!item.isRead ? (
                    <View
                      testID={`notification-unread-indicator-${item.id}`}
                      accessibilityLabel="Unread"
                      style={styles.unreadDot}
                    />
                  ) : null}
                </View>
                <StatusChip label={typeMeta.label} tone={typeMeta.tone} />
              </View>
              <Text style={typography.caption}>{timestamp}</Text>
            </View>

            {/* Title & Body */}
            <View style={styles.copyBlock}>
              <Text
                style={item.isRead ? styles.readTitle : styles.unreadTitle}
              >
                {item.title}
              </Text>
              <Text style={typography.secondary}>{item.body}</Text>
            </View>
          </Pressable>

          {/* Compact Footer: Destination Hint & Individual Mark-Read */}
          {(destinationLabel || !item.isRead) ? (
            <View style={styles.itemFooter}>
              {destinationLabel ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={destinationLabel}
                  onPress={() => handleNotificationPress(item)}
                  style={styles.destinationRow}
                >
                  <Text style={styles.destinationText}>{destinationLabel}</Text>
                  <ChevronRight size={15} color={colors.primary.DEFAULT} />
                </Pressable>
              ) : (
                <View />
              )}
              {!item.isRead ? (
                <PrimaryButton
                  testID={`notification-mark-read-${item.id}`}
                  label="Mark read"
                  variant="ghost"
                  size="sm"
                  icon={<Check size={14} color={colors.primary.DEFAULT} />}
                  isLoading={isMarkingRead}
                  disabled={!isOnline || isMarkingRead}
                  accessibilityLabel={`Mark "${item.title}" as read`}
                  onPress={() => handleMarkSingleRead(item)}
                />
              ) : null}
            </View>
          ) : null}
        </SurfaceCard>
      );
    },
    [handleMarkSingleRead, handleNotificationPress, isOnline, pendingReadIds]
  );

  return (
    <SafeAreaView style={styles.safeArea} edges={topEdges}>
      <ScreenHeader
        testID="notifications-header"
        title="Notifications"
        subtitle={subtitle}
        fallbackHref="/(tabs)/more"
        rightAction={
          <PrimaryButton
            testID="notifications-mark-all-button"
            label="Mark all read"
            variant="ghost"
            size="sm"
            disabled={
              unreadCount === 0 ||
              !isOnline ||
              markAllMutation.isPending ||
              isInitialLoading
            }
            isLoading={markAllMutation.isPending}
            accessibilityLabel="Mark all notifications as read"
            onPress={() => {
              setFeedback(null);
              markAllMutation.mutate();
            }}
          />
        }
      />

      {feedback ? (
        <View style={styles.pinnedFeedbackWrap}>
          <StatusBanner
            testID={feedback.testID}
            tone={feedback.tone}
            message={feedback.message}
            onDismiss={() => setFeedback(null)}
          />
        </View>
      ) : null}

      <FlatList
        testID="notifications-list"
        data={isInitialLoading ? [] : notifications}
        keyExtractor={(item) => item.id}
        renderItem={renderItem}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={notificationsQuery.isRefetching && !notificationsQuery.isFetchingNextPage}
            onRefresh={() => {
              void notificationsQuery.refetch();
            }}
            tintColor={colors.primary.DEFAULT}
            colors={[colors.primary.DEFAULT]}
          />
        }
        ListHeaderComponent={
          <View style={styles.listHeader}>
            <FilterChipBar
              testIDPrefix="notifications-filter"
              accessibilityLabel="Filter notifications"
              options={filterOptions}
              selectedValue={filter}
              onSelect={(next) => {
                setFeedback(null);
                setFilter(next);
              }}
            />

            {notificationsQuery.isError ? (
              <StatusBanner
                testID="notifications-error-banner"
                tone={isOnline ? 'error' : 'warning'}
                title={
                  isOnline ? 'Unable to load notifications' : 'Offline mode'
                }
                message={describeOperationalError(
                  notificationsQuery.error,
                  isOnline,
                  'Could not load notifications right now. Tap Retry to try again.'
                )}
                actionLabel="Retry"
                onAction={() => {
                  void notificationsQuery.refetch();
                }}
              />
            ) : null}
          </View>
        }
        ListEmptyComponent={
          isInitialLoading ? (
            <ListSkeleton count={4} testID="notifications-loading-skeleton" />
          ) : notificationsQuery.isError ? (
            <PrimaryButton
              testID="notifications-retry-button"
              label="Retry"
              variant="secondary"
              isLoading={notificationsQuery.isFetching}
              onPress={() => {
                void notificationsQuery.refetch();
              }}
            />
          ) : (
            <EmptyState
              testID="notifications-empty-state"
              icon={<Bell size={22} color={colors.primary.DEFAULT} />}
              title={
                filter === 'unread'
                  ? 'No unread notifications'
                  : 'No notifications yet'
              }
              description={
                filter === 'unread'
                  ? 'You are all caught up. Switch to All to review earlier birthday reminders and system notices.'
                  : 'Birthday reminders and studio updates will appear here as they are generated.'
              }
              actionLabel={
                filter === 'unread' ? 'Show All Notifications' : undefined
              }
              actionVariant="secondary"
              onAction={
                filter === 'unread' ? () => setFilter('all') : undefined
              }
            />
          )
        }
        ListFooterComponent={
          notificationsQuery.hasNextPage ? (
            <View style={styles.footerWrap}>
              <PrimaryButton
                testID="notifications-load-more"
                label="Load More"
                variant="secondary"
                isLoading={notificationsQuery.isFetchingNextPage}
                disabled={notificationsQuery.isFetchingNextPage || !isOnline}
                onPress={() => {
                  void notificationsQuery.fetchNextPage();
                }}
              />
            </View>
          ) : undefined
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
  listContent: {
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.md,
    gap: spacing.md,
    paddingBottom: spacing['3xl'],
  },
  pinnedFeedbackWrap: {
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.md,
  },
  listHeader: {
    gap: spacing.md,
    marginBottom: spacing.xs,
  },
  itemCard: {
    overflow: 'hidden',
    borderRadius: radii.lg,
  },
  itemCardUnread: {
    backgroundColor: colors.surface.DEFAULT,
  },
  itemCardRead: {
    backgroundColor: colors.surface.subtle,
  },
  itemPressable: {
    padding: spacing.lg,
    gap: spacing.sm + 2,
  },
  itemPressed: {
    opacity: 0.78,
  },
  metaTopRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  metaBadges: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: spacing.sm,
  },
  iconTile: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: '#F3F3F6',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  unreadDot: {
    position: 'absolute',
    top: 6,
    right: 6,
    width: 7,
    height: 7,
    borderRadius: radii.pill,
    backgroundColor: colors.primary.DEFAULT,
  },
  copyBlock: {
    gap: spacing.xs,
  },
  unreadTitle: {
    ...typography.cardTitle,
    fontFamily: fontFamily.semiBold,
  },
  readTitle: {
    ...typography.body,
    fontFamily: fontFamily.medium,
    color: colors.text.secondary,
  },
  destinationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    minHeight: 40,
  },
  destinationText: {
    fontFamily: fontFamily.semiBold,
    fontSize: 13,
    color: colors.primary.DEFAULT,
  },
  itemFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.xs,
    borderTopWidth: 1,
    borderTopColor: '#F1F0F5',
  },
  footerWrap: {
    paddingTop: spacing.sm,
  },
});
