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
  DESIGN_CATEGORIES,
  DESIGN_CATEGORY_LABELS,
  DESIGN_JOB_STATUS_LABELS,
  type DesignCategory,
  type DesignJobListQuery,
  type DesignJobSummary,
  type FlyerGalleryItem,
} from '@crelune/shared';
import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import {
  Calendar,
  CheckCircle2,
  FileText,
  FolderOpen,
  LayoutGrid,
  LayoutList,
  PackageCheck,
  Palette,
  Plus,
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
  describeDesignApiError,
  formatCivilDateDisplay,
  formatIsoTimestamp,
  getActiveDesignCount,
  getTotalDesignCount,
} from '@/features/designs/design-helpers';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { useSafeTopEdges } from '@/hooks/useSafeTopEdges';
import { useAuth } from '@/providers/AuthProvider';
import { useNetworkStatus } from '@/providers/NetworkProvider';
import {
  getDesignJobStatusMeta,
  getDesignPriorityMeta,
} from '@/theme/status-tones';
import {
  colors,
  fontFamily,
  radii,
  shadows,
  spacing,
  typography,
} from '@/theme/tokens';

type DesignStatusFilter = DesignJobListQuery['status'];
type DesignCategoryFilter = 'ALL' | DesignCategory;

const PAGE_LIMIT = 25;

const CATEGORY_FILTER_OPTIONS: readonly FilterChipOption<DesignCategoryFilter>[] = [
  { value: 'ALL', label: 'All Categories' },
  ...DESIGN_CATEGORIES.map((category) => ({
    value: category,
    label: DESIGN_CATEGORY_LABELS[category],
  })),
];

export default function DesignsTabScreen() {
  const router = useRouter();
  const safeTopEdges = useSafeTopEdges();
  const { isAuthenticated } = useAuth();
  const { isOnline } = useNetworkStatus();

  const [searchText, setSearchText] = useState('');
  const [viewMode, setViewMode] = useState<'jobs' | 'gallery'>('jobs');
  const [statusFilter, setStatusFilter] =
    useState<DesignStatusFilter>('active');
  const [categoryFilter, setCategoryFilter] =
    useState<DesignCategoryFilter>('ALL');

  const debouncedQuery = useDebouncedValue(searchText.trim(), 250);

  const galleryQuery = useQuery({
    queryKey: queryKeys.designs.gallery({
      q: debouncedQuery || undefined,
      category: categoryFilter,
      approval: 'all',
      limit: 30,
    }),
    queryFn: () =>
      mobileApiClient.fetchFlyerGallery({
        q: debouncedQuery || undefined,
        category: categoryFilter,
        approval: 'all',
        page: 1,
        limit: 30,
      }),
    enabled: isAuthenticated && viewMode === 'gallery',
  });
  const galleryItems: FlyerGalleryItem[] = galleryQuery.data?.items ?? [];

  const listQuery = useInfiniteQuery({
    queryKey: queryKeys.designs.list({
      q: debouncedQuery || undefined,
      status: statusFilter,
      category: categoryFilter,
      limit: PAGE_LIMIT,
    }),
    initialPageParam: 1,
    queryFn: ({ pageParam }) =>
      mobileApiClient.fetchDesignJobs({
        q: debouncedQuery || undefined,
        status: statusFilter,
        category: categoryFilter,
        page: pageParam,
        limit: PAGE_LIMIT,
      }),
    getNextPageParam: (lastPage) =>
      lastPage.pagination.hasNextPage
        ? lastPage.pagination.page + 1
        : undefined,
    enabled: isAuthenticated,
  });

  const firstPage = listQuery.data?.pages[0];
  const statusCounts = firstPage?.statusCounts;
  const activeCount = getActiveDesignCount(statusCounts);
  const awaitingReviewCount = statusCounts?.AWAITING_REVIEW ?? 0;
  const totalCount = getTotalDesignCount(statusCounts);

  const jobs = useMemo<DesignJobSummary[]>(() => {
    if (!listQuery.data) return [];
    const seen = new Set<string>();
    const combined: DesignJobSummary[] = [];
    for (const page of listQuery.data.pages) {
      for (const job of page.jobs) {
        if (!seen.has(job.id)) {
          seen.add(job.id);
          combined.push(job);
        }
      }
    }
    return combined;
  }, [listQuery.data]);

  const statusFilterOptions = useMemo<
    readonly FilterChipOption<DesignStatusFilter>[]
  >(
    () => [
      {
        value: 'active',
        label: 'Active',
        count: statusCounts ? activeCount : undefined,
      },
      {
        value: 'AWAITING_REVIEW',
        label: DESIGN_JOB_STATUS_LABELS.AWAITING_REVIEW,
        count: statusCounts?.AWAITING_REVIEW,
      },
      {
        value: 'IN_PROGRESS',
        label: DESIGN_JOB_STATUS_LABELS.IN_PROGRESS,
        count: statusCounts?.IN_PROGRESS,
      },
      {
        value: 'APPROVED',
        label: DESIGN_JOB_STATUS_LABELS.APPROVED,
        count: statusCounts?.APPROVED,
      },
      {
        value: 'EXPORTED',
        label: DESIGN_JOB_STATUS_LABELS.EXPORTED,
        count: statusCounts?.EXPORTED,
      },
      {
        value: 'PUBLISHED',
        label: DESIGN_JOB_STATUS_LABELS.PUBLISHED,
        count: statusCounts?.PUBLISHED,
      },
      {
        value: 'DRAFT',
        label: DESIGN_JOB_STATUS_LABELS.DRAFT,
        count: statusCounts?.DRAFT,
      },
      {
        value: 'PENDING',
        label: DESIGN_JOB_STATUS_LABELS.PENDING,
        count: statusCounts?.PENDING,
      },
      {
        value: 'CANCELLED',
        label: DESIGN_JOB_STATUS_LABELS.CANCELLED,
        count: statusCounts?.CANCELLED,
      },
      {
        value: 'all',
        label: 'All',
        count: statusCounts ? totalCount : undefined,
      },
    ],
    [statusCounts, activeCount, totalCount]
  );

  const hasActiveFilters =
    debouncedQuery.length > 0 ||
    statusFilter !== 'active' ||
    categoryFilter !== 'ALL';

  const resetFilters = () => {
    setSearchText('');
    setStatusFilter('active');
    setCategoryFilter('ALL');
  };

  const isInitialLoading = listQuery.isPending && jobs.length === 0;
  const errorDescribed = listQuery.isError
    ? describeDesignApiError(
        listQuery.error,
        'Unable to load design jobs right now. Pull down or tap Retry.',
        isOnline
      )
    : null;

  const renderDesignCard = ({ item }: { item: DesignJobSummary }) => {
    const statusMeta = getDesignJobStatusMeta(item.status);
    const priorityMeta = getDesignPriorityMeta(item.priority);
    const showPriorityPill =
      item.priority === 'HIGH' || item.priority === 'URGENT';
    const dueLabel = formatCivilDateDisplay(item.dueDate);
    const memberName = item.member
      ? item.member.preferredName || item.member.fullName
      : null;

    return (
      <Pressable
        testID={`design-job-card-${item.id}`}
        accessibilityRole="button"
        accessibilityLabel={`${item.title}, ${DESIGN_CATEGORY_LABELS[item.category]}, status ${statusMeta.label}, priority ${priorityMeta.label}`}
        accessibilityHint="Opens design job details, exports, and status workflow."
        onPress={() =>
          router.push({ pathname: '/designs/[id]', params: { id: item.id } })
        }
        style={({ pressed }) => [pressed && styles.pressed]}
      >
        <SurfaceCard style={styles.card}>
          {/* Top metadata row */}
          <View style={styles.cardTopRow}>
            <Text style={styles.categoryLabel} numberOfLines={1}>
              {DESIGN_CATEGORY_LABELS[item.category]}
              {!showPriorityPill ? ` · ${priorityMeta.label}` : ''}
            </Text>
            <View style={styles.badgesRow}>
              {showPriorityPill ? (
                <StatusChip
                  testID={`design-card-priority-${item.id}`}
                  label={priorityMeta.label}
                  tone={priorityMeta.tone}
                  accessibilityLabel={`Priority: ${priorityMeta.label}`}
                />
              ) : null}
              <StatusChip
                testID={`design-card-status-${item.id}`}
                label={statusMeta.label}
                tone={statusMeta.tone}
                accessibilityLabel={`Status: ${statusMeta.label}`}
              />
            </View>
          </View>

          {/* Job Title */}
          <Text style={typography.cardTitle} numberOfLines={2}>
            {item.title}
          </Text>

          {/* Linked Member */}
          {item.member && memberName ? (
            <View style={styles.memberRow}>
              <AuthenticatedImage
                path={
                  item.member.hasPhoto
                    ? `/api/members/${encodeURIComponent(item.member.id)}/photo`
                    : null
                }
                versionKey={item.member.photoUpdatedAt}
                fallbackName={memberName}
                size={28}
                accessibilityLabel={memberName}
              />
              <Text style={typography.secondary} numberOfLines={1}>
                {memberName}
                {item.birthdayTargetYear ? ` · ${item.birthdayTargetYear}` : ''}
              </Text>
            </View>
          ) : null}

          {/* Footer Hints: Civil Due Date & Export/Publish Timestamp */}
          {(dueLabel || item.publishedAt || item.exportedAt || item.targetPlatform) ? (
            <View style={styles.cardFooter}>
              {dueLabel ? (
                <View style={styles.metaPill}>
                  <Calendar size={13} color={colors.text.secondary} />
                  <Text style={typography.caption}>Due {dueLabel}</Text>
                </View>
              ) : null}

              {item.publishedAt ? (
                <View style={styles.metaPill}>
                  <CheckCircle2
                    size={13}
                    color={colors.status.success.DEFAULT}
                  />
                  <Text style={styles.publishedHint}>
                    Published {formatIsoTimestamp(item.publishedAt)}
                  </Text>
                </View>
              ) : item.exportedAt ? (
                <View style={styles.metaPill}>
                  <PackageCheck
                    size={13}
                    color={colors.status.info.DEFAULT}
                  />
                  <Text style={styles.exportedHint}>
                    Exported {formatIsoTimestamp(item.exportedAt)}
                  </Text>
                </View>
              ) : null}

              {item.targetPlatform ? (
                <Text style={typography.caption} numberOfLines={1}>
                  {item.targetPlatform}
                </Text>
              ) : null}
            </View>
          ) : null}
        </SurfaceCard>
      </Pressable>
    );
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={safeTopEdges}>
      {/* Top Studio Header */}
      <View style={styles.headerBlock}>
        <View style={styles.headerTopRow}>
          <View style={styles.headerTitleCol}>
            <Text accessibilityRole="header" style={typography.display}>
              Designs
            </Text>
            <Text testID="designs-summary-counts" style={typography.secondary}>
              {statusCounts
                ? `${activeCount} active · ${awaitingReviewCount} awaiting review`
                : 'Creative jobs, deliverables & approvals'}
            </Text>
          </View>

          <View style={styles.headerActions}>
            <PrimaryButton
              testID="designs-new-button"
              label="New Design"
              size="sm"
              icon={<Plus size={15} color={colors.text.inverted} />}
              accessibilityLabel="New Design Job"
              onPress={() => router.push('/designs/new')}
            />
          </View>
        </View>

        <SearchInput
          testID="designs-search-input"
          value={searchText}
          onChangeText={setSearchText}
          placeholder={
            viewMode === 'gallery'
              ? 'Search flyers, member, or variant…'
              : 'Search design jobs, text, or platform…'
          }
          accessibilityLabel="Search design jobs"
        />

        <View
          accessibilityRole="tablist"
          accessibilityLabel="Designs view mode"
          style={styles.modeToggleRow}
        >
          <Pressable
            testID="designs-mode-jobs"
            accessibilityRole="tab"
            accessibilityState={{ selected: viewMode === 'jobs' }}
            onPress={() => setViewMode('jobs')}
            style={[
              styles.modeToggleBtn,
              viewMode === 'jobs' && styles.modeToggleBtnActive,
            ]}
          >
            <LayoutList
              size={14}
              color={
                viewMode === 'jobs'
                  ? colors.primary.DEFAULT
                  : colors.text.secondary
              }
            />
            <Text
              style={[
                styles.modeToggleText,
                viewMode === 'jobs' && styles.modeToggleTextActive,
              ]}
            >
              Jobs
            </Text>
          </Pressable>
          <Pressable
            testID="designs-mode-gallery"
            accessibilityRole="tab"
            accessibilityState={{ selected: viewMode === 'gallery' }}
            onPress={() => setViewMode('gallery')}
            style={[
              styles.modeToggleBtn,
              viewMode === 'gallery' && styles.modeToggleBtnActive,
            ]}
          >
            <LayoutGrid
              size={14}
              color={
                viewMode === 'gallery'
                  ? colors.primary.DEFAULT
                  : colors.text.secondary
              }
            />
            <Text
              style={[
                styles.modeToggleText,
                viewMode === 'gallery' && styles.modeToggleTextActive,
              ]}
            >
              Gallery
            </Text>
          </Pressable>
        </View>
      </View>

      {/* Main List or Visual Flyer Gallery */}
      {viewMode === 'gallery' ? (
        <FlatList
          key="gallery-grid"
          testID="designs-gallery-list"
          numColumns={2}
          data={galleryQuery.isPending && galleryItems.length === 0 ? [] : galleryItems}
          keyExtractor={(item) => item.exportId}
          columnWrapperStyle={styles.galleryRow}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={galleryQuery.isRefetching}
              onRefresh={() => {
                void galleryQuery.refetch();
              }}
              tintColor={colors.primary.DEFAULT}
              colors={[colors.primary.DEFAULT]}
            />
          }
          ListHeaderComponent={
            <FilterChipBar
              testIDPrefix="designs-gallery-category-chip"
              accessibilityLabel="Filter flyer gallery by category"
              options={CATEGORY_FILTER_OPTIONS}
              selectedValue={categoryFilter}
              onSelect={setCategoryFilter}
            />
          }
          renderItem={({ item }) => {
            const isImg = item.format === 'PNG' || item.format === 'JPEG';
            const imgPath = `/api/designs/${encodeURIComponent(item.designJobId)}/exports/${encodeURIComponent(item.exportId)}/file`;
            return (
              <Pressable
                testID={`gallery-item-${item.exportId}`}
                accessibilityRole="button"
                accessibilityLabel={`${item.jobTitle}, ${item.format}${item.isApprovedForPublish ? ', approved' : ', needs approval'}`}
                onPress={() =>
                  router.push({
                    pathname: '/designs/[id]',
                    params: { id: item.designJobId },
                  })
                }
                style={({ pressed }) => [
                  styles.galleryCardWrap,
                  pressed && styles.pressed,
                ]}
              >
                <SurfaceCard style={styles.galleryCard} padding="sm">
                  {isImg ? (
                    <AuthenticatedImage
                      path={imgPath}
                      versionKey={item.exportId}
                      shape="rect"
                      height={160}
                      contentFit="cover"
                      accessibilityLabel={`${item.jobTitle} thumbnail`}
                    />
                  ) : (
                    <View style={styles.galleryPdfThumb}>
                      <FileText size={28} color={colors.primary.DEFAULT} />
                      <Text style={styles.galleryPdfLabel}>PDF Flyer</Text>
                    </View>
                  )}
                  <Text style={typography.bodyStrong} numberOfLines={1}>
                    {item.jobTitle}
                  </Text>
                  <Text style={typography.caption} numberOfLines={1}>
                    {item.variantLabel || item.memberName || item.format}
                  </Text>
                  <StatusChip
                    label={
                      item.isFinal
                        ? 'Final'
                        : item.isApprovedForPublish
                          ? 'Approved'
                          : 'Needs Approval'
                    }
                    tone={
                      item.isFinal || item.isApprovedForPublish
                        ? 'success'
                        : 'warning'
                    }
                  />
                </SurfaceCard>
              </Pressable>
            );
          }}
          ListEmptyComponent={
            galleryQuery.isPending ? (
              <ListSkeleton count={4} testID="designs-gallery-skeleton" />
            ) : (
              <EmptyState
                testID="designs-gallery-empty"
                icon={<LayoutGrid size={22} color={colors.primary.DEFAULT} />}
                title="No finished flyers yet"
                description="Upload completed PNG, JPEG, or PDF flyers in CRELUNE Web to browse them visually here."
              />
            )
          }
        />
      ) : (
      <FlatList
        key="jobs-list"
        testID="designs-list"
        data={isInitialLoading ? [] : jobs}
        keyExtractor={(item) => item.id}
        renderItem={renderDesignCard}
        contentContainerStyle={styles.listContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={listQuery.isRefetching && !listQuery.isFetchingNextPage}
            onRefresh={() => {
              void listQuery.refetch();
            }}
            tintColor={colors.primary.DEFAULT}
            colors={[colors.primary.DEFAULT]}
          />
        }
        ListHeaderComponent={
          <View style={styles.listHeaderFilters}>
            <FilterChipBar
              testIDPrefix="designs-status-chip"
              accessibilityLabel="Filter designs by status"
              options={statusFilterOptions}
              selectedValue={statusFilter}
              onSelect={setStatusFilter}
            />

            <FilterChipBar
              testIDPrefix="designs-category-chip"
              accessibilityLabel="Filter designs by category"
              options={CATEGORY_FILTER_OPTIONS}
              selectedValue={categoryFilter}
              onSelect={setCategoryFilter}
            />

            {errorDescribed ? (
              <StatusBanner
                testID="designs-error-banner"
                tone={isOnline ? 'error' : 'warning'}
                title={errorDescribed.title}
                message={errorDescribed.message}
                actionLabel="Retry"
                onAction={() => {
                  void listQuery.refetch();
                }}
                style={styles.errorBanner}
              />
            ) : null}
          </View>
        }
        ListEmptyComponent={
          isInitialLoading ? (
            <ListSkeleton count={4} testID="designs-loading-skeleton" />
          ) : errorDescribed ? undefined : (
            <EmptyState
              testID="designs-empty-state"
              icon={
                hasActiveFilters ? (
                  <FolderOpen size={22} color={colors.primary.DEFAULT} />
                ) : (
                  <Palette size={22} color={colors.primary.DEFAULT} />
                )
              }
              title={
                hasActiveFilters
                  ? 'No matching design jobs'
                  : 'No active design jobs yet'
              }
              description={
                hasActiveFilters
                  ? 'Adjust your search query, status, or category filter to view other creative jobs.'
                  : 'Create your first design brief for a birthday flyer, programme, or service graphic.'
              }
              actionLabel={
                hasActiveFilters ? 'Reset Filters' : '+ New Design'
              }
              actionVariant={hasActiveFilters ? 'secondary' : 'primary'}
              onAction={
                hasActiveFilters
                  ? resetFilters
                  : () => router.push('/designs/new')
              }
            />
          )
        }
        ListFooterComponent={
          !isInitialLoading && listQuery.hasNextPage ? (
            <PrimaryButton
              testID="designs-load-more-button"
              label="Load more"
              variant="secondary"
              fullWidth
              isLoading={listQuery.isFetchingNextPage}
              disabled={listQuery.isFetchingNextPage}
              onPress={() => {
                void listQuery.fetchNextPage();
              }}
              style={styles.loadMoreBtn}
            />
          ) : undefined
        }
      />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  headerBlock: {
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.md,
    paddingBottom: spacing.sm,
    gap: spacing.md,
    backgroundColor: colors.background,
  },
  listHeaderFilters: {
    gap: spacing.sm + 2,
  },
  headerTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  headerTitleCol: {
    flex: 1,
    gap: 2,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  templatesLinkBtn: {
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
  templatesLinkText: {
    fontFamily: fontFamily.semiBold,
    fontSize: 13,
    color: colors.text.primary,
  },
  listPadding: {
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.lg,
  },
  listContent: {
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.md,
    gap: spacing.md,
    paddingBottom: 112,
    flexGrow: 1,
  },
  errorBanner: {
    marginBottom: spacing.xs,
  },
  card: {
    gap: spacing.sm + 2,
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
    letterSpacing: 0.1,
  },
  badgesRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  memberRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  cardFooter: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: spacing.md,
    paddingTop: spacing.xs + 2,
    borderTopWidth: 1,
    borderTopColor: '#F1F0F5',
  },
  metaPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  exportedHint: {
    fontFamily: fontFamily.semiBold,
    fontSize: 12,
    color: colors.status.info.text,
  },
  publishedHint: {
    fontFamily: fontFamily.semiBold,
    fontSize: 12,
    color: colors.status.success.text,
  },
  loadMoreBtn: {
    marginTop: spacing.sm,
  },
  modeToggleRow: {
    flexDirection: 'row',
    backgroundColor: colors.surface.tonal,
    borderRadius: radii.md,
    padding: 3,
    gap: 4,
  },
  modeToggleBtn: {
    flex: 1,
    minHeight: 34,
    borderRadius: radii.sm,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  modeToggleBtnActive: {
    backgroundColor: colors.surface.DEFAULT,
    ...shadows.xs,
  },
  modeToggleText: {
    fontFamily: fontFamily.medium,
    fontSize: 13,
    color: colors.text.secondary,
  },
  modeToggleTextActive: {
    fontFamily: fontFamily.semiBold,
    color: colors.primary.DEFAULT,
  },
  galleryRow: {
    gap: spacing.md,
  },
  galleryCardWrap: {
    flex: 1,
  },
  galleryCard: {
    gap: spacing.xs,
  },
  galleryPdfThumb: {
    height: 160,
    borderRadius: radii.md,
    backgroundColor: colors.surface.tonal,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
  },
  galleryPdfLabel: {
    fontFamily: fontFamily.semiBold,
    fontSize: 12,
    color: colors.primary.DEFAULT,
  },
  pressed: {
    opacity: 0.8,
  },
});
