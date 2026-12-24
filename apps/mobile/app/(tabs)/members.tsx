import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { type Href, useRouter } from 'expo-router';
import type {
  MemberDirectoryItem,
  MemberPaginationMeta,
  MemberStatusFilter,
} from '@crelune/shared';
import {
  Cake,
  ChevronRight,
  Phone,
  SearchX,
  Users,
} from 'lucide-react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { queryKeys } from '@/api/query-keys';
import { mobileApiClient } from '@/auth/runtime';
import { AuthenticatedImage } from '@/components/ui/AuthenticatedImage';
import { EmptyState } from '@/components/ui/EmptyState';
import {
  FilterChipBar,
  type FilterChipOption,
} from '@/components/ui/FilterChipBar';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { SearchInput } from '@/components/ui/SearchInput';
import { ListSkeleton } from '@/components/ui/SkeletonBlock';
import { StatusBanner } from '@/components/ui/StatusBanner';
import { StatusChip } from '@/components/ui/StatusChip';
import { SurfaceCard } from '@/components/ui/SurfaceCard';
import {
  formatMemberBirthday,
  formatMemberDisplayName,
  formatMemberErrorMessage,
} from '@/features/members/member-formatters';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { useSafeTopEdges } from '@/hooks/useSafeTopEdges';
import { useAuth } from '@/providers/AuthProvider';
import { useNetworkStatus } from '@/providers/NetworkProvider';
import {
  colors,
  fontFamily,
  radii,
  spacing,
  touchTarget,
  typography,
} from '@/theme/tokens';

const MEMBERS_PAGE_LIMIT = 25;

type DirectorySortOption = 'name_asc' | 'birthday_asc' | 'recent';

const STATUS_FILTER_OPTIONS: readonly FilterChipOption<MemberStatusFilter>[] = [
  { value: 'active', label: 'Active' },
  { value: 'archived', label: 'Archived' },
  { value: 'all', label: 'All' },
];

const SORT_FILTER_OPTIONS: readonly FilterChipOption<DirectorySortOption>[] = [
  { value: 'name_asc', label: 'Name A–Z' },
  { value: 'birthday_asc', label: 'Birthday' },
  { value: 'recent', label: 'Recently Added' },
];

interface AccumulatedPagesState {
  signature: string;
  pagesByNumber: Record<number, MemberDirectoryItem[]>;
  latestPagination: MemberPaginationMeta | null;
}

function buildFilterSignature(
  q: string | undefined,
  status: MemberStatusFilter,
  sort: DirectorySortOption
): string {
  return `${q ?? ''}|${status}|${sort}`;
}

export default function MembersTabScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const safeTopEdges = useSafeTopEdges();
  const { isAuthenticated } = useAuth();
  const { isOnline } = useNetworkStatus();

  const [searchText, setSearchText] = useState('');
  const debouncedSearch = useDebouncedValue(searchText, 250);
  const [statusFilter, setStatusFilter] =
    useState<MemberStatusFilter>('active');
  const [sortBy, setSortBy] = useState<DirectorySortOption>('name_asc');
  const [page, setPage] = useState(1);

  const trimmedQuery = debouncedSearch.trim() || undefined;
  const filterSignature = buildFilterSignature(
    trimmedQuery,
    statusFilter,
    sortBy
  );

  const [pagesState, setPagesState] = useState<AccumulatedPagesState>(() => ({
    signature: filterSignature,
    pagesByNumber: {},
    latestPagination: null,
  }));

  useEffect(() => {
    setPage(1);
    setPagesState({
      signature: filterSignature,
      pagesByNumber: {},
      latestPagination: null,
    });
  }, [filterSignature]);

  const queryParams = useMemo(
    () => ({
      q: trimmedQuery,
      status: statusFilter,
      sort: sortBy,
      page,
      limit: MEMBERS_PAGE_LIMIT,
    }),
    [trimmedQuery, statusFilter, sortBy, page]
  );

  const membersQuery = useQuery({
    queryKey: queryKeys.members.list(queryParams),
    queryFn: () => mobileApiClient.fetchMembers(queryParams),
    enabled: isAuthenticated,
  });

  useEffect(() => {
    const data = membersQuery.data;
    if (!data) return;

    setPagesState((prev) => {
      const basePages =
        prev.signature === filterSignature ? prev.pagesByNumber : {};
      const nextPages =
        data.pagination.page === 1
          ? { 1: data.members }
          : { ...basePages, [data.pagination.page]: data.members };

      return {
        signature: filterSignature,
        pagesByNumber: nextPages,
        latestPagination: data.pagination,
      };
    });
  }, [membersQuery.data, filterSignature]);

  const displayedMembers = useMemo<MemberDirectoryItem[]>(() => {
    const mergedPages: Record<number, MemberDirectoryItem[]> =
      pagesState.signature === filterSignature
        ? { ...pagesState.pagesByNumber }
        : {};

    if (membersQuery.data) {
      mergedPages[membersQuery.data.pagination.page] =
        membersQuery.data.members;
    }

    const pageNumbers = Object.keys(mergedPages)
      .map(Number)
      .sort((a, b) => a - b);

    const seenIds = new Set<string>();
    const combined: MemberDirectoryItem[] = [];
    for (const num of pageNumbers) {
      const batch = mergedPages[num] ?? [];
      for (const member of batch) {
        if (!seenIds.has(member.id)) {
          seenIds.add(member.id);
          combined.push(member);
        }
      }
    }
    return combined;
  }, [pagesState, filterSignature, membersQuery.data]);

  const activePagination: MemberPaginationMeta | null =
    membersQuery.data?.pagination ??
    (pagesState.signature === filterSignature
      ? pagesState.latestPagination
      : null);

  const isInitialLoading =
    membersQuery.isPending && displayedMembers.length === 0;
  const isLoadingMore = page > 1 && membersQuery.isFetching;
  const hasFilterOrSearch =
    Boolean(trimmedQuery) || statusFilter !== 'active';

  const subtitleText = useMemo(() => {
    if (!activePagination) {
      return 'Private church directory';
    }
    const count = activePagination.total;
    const noun = count === 1 ? 'member' : 'members';
    if (trimmedQuery) {
      return `${count} matching ${noun}`;
    }
    if (statusFilter === 'active') {
      return `${count} active ${noun}`;
    }
    if (statusFilter === 'archived') {
      return `${count} archived ${noun}`;
    }
    return `${count} total ${noun}`;
  }, [activePagination, trimmedQuery, statusFilter]);

  const handleRefresh = useCallback(() => {
    if (page !== 1) {
      setPage(1);
      setPagesState({
        signature: filterSignature,
        pagesByNumber: {},
        latestPagination: null,
      });
      void queryClient.invalidateQueries({
        queryKey: queryKeys.members.lists(),
      });
      return;
    }
    void membersQuery.refetch();
  }, [page, filterSignature, queryClient, membersQuery]);

  const handleResetFilters = useCallback(() => {
    setSearchText('');
    setStatusFilter('active');
    setSortBy('name_asc');
  }, []);

  const renderMemberItem = useCallback(
    ({ item }: { item: MemberDirectoryItem }) => {
      const displayName = formatMemberDisplayName(item);
      const birthdayLabel = formatMemberBirthday(item, { style: 'short' });
      const accessibilitySummary = [
        displayName,
        birthdayLabel,
        item.phone ?? null,
        item.isActive ? null : 'Archived',
      ]
        .filter(Boolean)
        .join(', ');

      return (
        <SurfaceCard padded={false} style={styles.memberCard}>
          <Pressable
            testID={`member-row-${item.id}`}
            accessibilityRole="button"
            accessibilityLabel={accessibilitySummary}
            accessibilityHint="Opens member profile"
            onPress={() => {
              router.push({
                pathname: '/members/[id]',
                params: { id: item.id },
              } as Href);
            }}
            style={({ pressed }) => [
              styles.memberRow,
              pressed && styles.memberRowPressed,
            ]}
          >
            <AuthenticatedImage
              testID={`member-avatar-${item.id}`}
              path={item.hasPhoto ? `/api/members/${item.id}/photo` : null}
              versionKey={item.photoUpdatedAt}
              fallbackName={item.fullName}
              shape="avatar"
              size={46}
              accessibilityLabel={
                item.hasPhoto
                  ? `Portrait of ${item.fullName}`
                  : `Initials avatar for ${item.fullName}`
              }
            />

            <View style={styles.memberInfo}>
              <View style={styles.memberNameRow}>
                <Text style={[typography.cardTitle, styles.memberName]} numberOfLines={1}>
                  {displayName}
                </Text>
                {!item.isActive ? (
                  <StatusChip
                    testID={`member-archived-chip-${item.id}`}
                    label="Archived"
                    tone="neutral"
                  />
                ) : null}
              </View>

              <View style={styles.metaRow}>
                <Cake size={13} color={colors.text.secondary} />
                <Text
                  testID={`member-birthday-${item.id}`}
                  style={typography.caption}
                  numberOfLines={1}
                >
                  {birthdayLabel}
                </Text>
              </View>

              {item.phone ? (
                <View style={styles.metaRow}>
                  <Phone size={12} color={colors.text.secondary} />
                  <Text style={typography.caption} numberOfLines={1}>
                    {item.phone}
                  </Text>
                </View>
              ) : null}
            </View>

            <ChevronRight size={18} color={colors.text.secondary} />
          </Pressable>
        </SurfaceCard>
      );
    },
    [router]
  );

  const renderFooter = () => {
    if (page > 1 && membersQuery.isError) {
      return (
        <View style={styles.footerBlock}>
          <StatusBanner
            testID="members-load-more-error"
            tone={isOnline ? 'error' : 'warning'}
            message={formatMemberErrorMessage(
              membersQuery.error,
              'Could not load additional members.',
              isOnline
            )}
            actionLabel="Retry"
            onAction={() => {
              void membersQuery.refetch();
            }}
          />
        </View>
      );
    }

    if (!activePagination?.hasNextPage) {
      return null;
    }

    return (
      <View style={styles.footerBlock}>
        <PrimaryButton
          testID="members-load-more-button"
          label={isLoadingMore ? 'Loading more…' : 'Load more'}
          variant="secondary"
          isLoading={isLoadingMore}
          disabled={isLoadingMore}
          onPress={() => setPage((prev) => prev + 1)}
          accessibilityHint="Loads the next page of members"
        />
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={safeTopEdges}>
      {/* Top Directory Header & Controls */}
      <View style={styles.headerShell}>
        <View style={styles.titleRow}>
          <View style={styles.titleBlock}>
            <Text accessibilityRole="header" style={typography.display}>
              Members
            </Text>
            <Text testID="members-count-subtitle" style={typography.secondary}>
              {subtitleText}
            </Text>
          </View>
          <PrimaryButton
            testID="members-add-button"
            label="+ Add Member"
            size="sm"
            onPress={() => {
              router.push('/members/new' as Href);
            }}
            accessibilityLabel="Add member"
            accessibilityHint="Opens the form to create a new member"
          />
        </View>

        <SearchInput
          testID="members-search-input"
          value={searchText}
          onChangeText={setSearchText}
          placeholder="Search by name or phone…"
          accessibilityLabel="Search members"
        />
      </View>

      {/* Main List Area (keeps filter header mounted while loading/switching filters) */}
      <FlatList
        testID="members-flat-list"
        data={isInitialLoading ? [] : displayedMembers}
        keyExtractor={(item) => item.id}
        renderItem={renderMemberItem}
        contentContainerStyle={[
          styles.listContent,
          (isInitialLoading || displayedMembers.length === 0) &&
            styles.emptyListContent,
        ]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        onEndReachedThreshold={0.4}
        onEndReached={() => {
          if (
            activePagination?.hasNextPage &&
            !isLoadingMore &&
            !membersQuery.isError
          ) {
            setPage((prev) => prev + 1);
          }
        }}
        ListHeaderComponent={
          <View style={styles.filtersStack}>
            <FilterChipBar
              testIDPrefix="members-status-filter"
              accessibilityLabel="Filter members by status"
              options={STATUS_FILTER_OPTIONS}
              selectedValue={statusFilter}
              onSelect={(nextStatus) => setStatusFilter(nextStatus)}
            />

            <View style={styles.sortRow}>
              <Text style={styles.sortLabel}>Sort:</Text>
              <View style={styles.sortChipsWrap}>
                <FilterChipBar
                  testIDPrefix="members-sort-filter"
                  accessibilityLabel="Sort members"
                  options={SORT_FILTER_OPTIONS}
                  selectedValue={sortBy}
                  onSelect={(nextSort) => setSortBy(nextSort)}
                />
              </View>
            </View>
          </View>
        }
        refreshControl={
          <RefreshControl
            refreshing={membersQuery.isRefetching && page === 1}
            onRefresh={handleRefresh}
            tintColor={colors.primary.DEFAULT}
            colors={[colors.primary.DEFAULT]}
          />
        }
        ListEmptyComponent={
          isInitialLoading ? (
            <ListSkeleton testID="members-list-skeleton" count={5} />
          ) : membersQuery.isError && displayedMembers.length === 0 ? (
            <View style={styles.stateContainer}>
              <StatusBanner
                testID="members-error-banner"
                tone={isOnline ? 'error' : 'warning'}
                title={isOnline ? 'Unable to load members' : 'Offline mode'}
                message={formatMemberErrorMessage(
                  membersQuery.error,
                  'Could not load the member directory right now.',
                  isOnline
                )}
              />
              <PrimaryButton
                testID="members-retry-button"
                label="Retry"
                variant="secondary"
                isLoading={membersQuery.isFetching}
                onPress={() => {
                  void membersQuery.refetch();
                }}
              />
            </View>
          ) : hasFilterOrSearch ? (
            <EmptyState
              testID="members-empty-filtered"
              icon={<SearchX size={22} color={colors.primary.DEFAULT} />}
              title={
                trimmedQuery
                  ? 'No matching members'
                  : statusFilter === 'archived'
                    ? 'No archived members'
                    : 'No members found'
              }
              description={
                trimmedQuery
                  ? `No members matched "${trimmedQuery}". Try a different name, phone number, or status filter.`
                  : statusFilter === 'archived'
                    ? 'Archived members appear here whenever a record is deactivated.'
                    : 'Try switching your status filter or add a new member.'
              }
              actionLabel="Reset Filters"
              actionVariant="secondary"
              onAction={handleResetFilters}
            />
          ) : (
            <EmptyState
              testID="members-empty-workspace"
              icon={<Users size={22} color={colors.primary.DEFAULT} />}
              title="No members yet"
              description="Add your first member to start tracking birthdays, private portraits, and creative design requests."
              actionLabel="Add Member"
              onAction={() => {
                router.push('/members/new' as Href);
              }}
            />
          )
        }
        ListFooterComponent={renderFooter}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  headerShell: {
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.md,
    paddingBottom: spacing.sm,
    gap: spacing.md,
    backgroundColor: colors.background,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  titleBlock: {
    flex: 1,
    gap: 2,
  },
  filtersStack: {
    gap: spacing.xs,
  },
  sortRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  sortLabel: {
    ...typography.caption,
    fontFamily: fontFamily.semiBold,
  },
  sortChipsWrap: {
    flex: 1,
  },
  stateContainer: {
    gap: spacing.md,
  },
  listContent: {
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.md,
    gap: spacing.md,
    paddingBottom: 112,
  },
  emptyListContent: {
    flexGrow: 1,
  },
  memberCard: {
    overflow: 'hidden',
  },
  memberRow: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: Math.max(touchTarget.min, 68),
    paddingHorizontal: spacing.md + 2,
    paddingVertical: spacing.md + 2,
    gap: spacing.md,
    borderRadius: radii.lg,
  },
  memberRowPressed: {
    backgroundColor: colors.surface.tonal,
  },
  memberInfo: {
    flex: 1,
    gap: 3,
  },
  memberNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  memberName: {
    flexShrink: 1,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  footerBlock: {
    paddingTop: spacing.sm,
    gap: spacing.sm,
  },
});
