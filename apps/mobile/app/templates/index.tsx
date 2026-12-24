import { useState } from 'react';
import {
  FlatList,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {
  DESIGN_CATEGORIES,
  DESIGN_CATEGORY_LABELS,
  type DesignCategory,
  type TemplateSummary,
} from '@crelune/shared';
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { Layers, Monitor, Plus } from 'lucide-react-native';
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
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { SearchInput } from '@/components/ui/SearchInput';
import { ListSkeleton } from '@/components/ui/SkeletonBlock';
import { StatusBanner } from '@/components/ui/StatusBanner';
import { StatusChip } from '@/components/ui/StatusChip';
import { SurfaceCard } from '@/components/ui/SurfaceCard';
import {
  describeDesignApiError,
  formatByteSize,
  formatExportDimensions,
  formatTemplateFormatLabel,
  formatTemplateStudioLabel,
  getTemplateInspectionMeta,
  getTemplatePreviewPath,
} from '@/features/designs/design-helpers';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { useSafeTopEdges } from '@/hooks/useSafeTopEdges';
import { useAuth } from '@/providers/AuthProvider';
import { useNetworkStatus } from '@/providers/NetworkProvider';
import { colors, fontFamily, radii, shadows, spacing, typography } from '@/theme/tokens';

type TemplateCategoryFilter = 'ALL' | DesignCategory;

const TEMPLATE_CATEGORY_OPTIONS: readonly FilterChipOption<TemplateCategoryFilter>[] = [
  { value: 'ALL', label: 'All Categories' },
  ...DESIGN_CATEGORIES.map((category) => ({
    value: category,
    label: DESIGN_CATEGORY_LABELS[category],
  })),
];

export default function TemplatesCatalogScreen() {
  const router = useRouter();
  const safeTopEdges = useSafeTopEdges();
  const { isAuthenticated } = useAuth();
  const { isOnline } = useNetworkStatus();

  const [searchText, setSearchText] = useState('');
  const [categoryFilter, setCategoryFilter] =
    useState<TemplateCategoryFilter>('ALL');

  const debouncedQuery = useDebouncedValue(searchText.trim(), 250);

  // Deliberately omit `includeArchived` (never send includeArchived=false)
  const queryParams = {
    ...(debouncedQuery ? { q: debouncedQuery } : {}),
    ...(categoryFilter !== 'ALL' ? { category: categoryFilter } : {}),
    pageSize: 24,
  };

  const templatesQuery = useQuery({
    queryKey: queryKeys.templates.list(queryParams),
    queryFn: () => mobileApiClient.fetchTemplates(queryParams),
    enabled: isAuthenticated,
  });

  const items = templatesQuery.data?.items ?? [];
  const total = templatesQuery.data?.total ?? 0;
  const isInitialLoading = templatesQuery.isPending && !templatesQuery.data;
  const hasFilters = debouncedQuery.length > 0 || categoryFilter !== 'ALL';

  const errorDescribed = templatesQuery.isError
    ? describeDesignApiError(
        templatesQuery.error,
        'Unable to load the template catalog right now. Pull down or tap Retry.',
        isOnline
      )
    : null;

  const renderTemplateCard = ({ item }: { item: TemplateSummary }) => {
    const activeVersion = item.activeVersion;
    const dims = activeVersion
      ? formatExportDimensions(activeVersion.widthPx, activeVersion.heightPx)
      : null;
    const inspectionMeta = activeVersion
      ? getTemplateInspectionMeta(activeVersion.inspectionStatus)
      : null;

    return (
      <View style={styles.gridItem}>
        <SurfaceCard
          testID={`template-card-${item.id}`}
          style={styles.templateCard}
          padding="md"
        >
          {/* Visual Preview Mat */}
          <View style={styles.previewFrame}>
            {activeVersion?.hasPreview ? (
              <AuthenticatedImage
                testID={`template-preview-${item.id}`}
                path={getTemplatePreviewPath(item.id, activeVersion.id)}
                versionKey={activeVersion.id}
                shape="rect"
                height={172}
                contentFit="contain"
                accessibilityLabel={`${item.name} template preview`}
              />
            ) : (
              <View
                testID={`template-preview-placeholder-${item.id}`}
                style={styles.noPreviewBox}
              >
                <Layers size={22} strokeWidth={1.75} color={colors.text.secondary} />
                <Text style={styles.noPreviewText}>No preview</Text>
              </View>
            )}

            {activeVersion ? (
              <View style={styles.floatingVersionBadge}>
                <Text style={styles.floatingVersionText}>
                  v{activeVersion.versionNumber} ·{' '}
                  {formatTemplateFormatLabel(activeVersion.format)}
                </Text>
              </View>
            ) : null}
          </View>

          {/* Header & Category */}
          <View style={styles.cardBody}>
            <Text style={styles.categoryTag} numberOfLines={1}>
              {DESIGN_CATEGORY_LABELS[item.category]}
            </Text>
            <Text style={styles.cardTitle} numberOfLines={2}>
              {item.name}
            </Text>

            <View style={styles.statusRow}>
              {inspectionMeta ? (
                <StatusChip
                  label={inspectionMeta.label}
                  tone={inspectionMeta.tone}
                />
              ) : (
                <StatusChip label="No Active Version" tone="neutral" />
              )}
            </View>

            {/* Studio & Dimensions */}
            <View style={styles.metaBar}>
              <View style={styles.metaChip}>
                <Monitor size={12} strokeWidth={1.75} color={colors.text.primary} />
                <Text style={styles.metaChipText} numberOfLines={1}>
                  {formatTemplateStudioLabel(item.studioType)}
                </Text>
              </View>
              {activeVersion && dims ? (
                <Text style={styles.specCaption} numberOfLines={1}>
                  {dims} · {formatByteSize(activeVersion.byteSize)}
                </Text>
              ) : activeVersion ? (
                <Text style={styles.specCaption} numberOfLines={1}>
                  {formatByteSize(activeVersion.byteSize)}
                </Text>
              ) : (
                <Text style={styles.specCaption} numberOfLines={2}>
                  Upload master in Web
                </Text>
              )}
            </View>
          </View>

          {item.isActive && !item.archivedAt ? (
            <PrimaryButton
              testID={`template-use-${item.id}`}
              label="Use Template"
              variant="primary"
              size="sm"
              icon={<Plus size={14} strokeWidth={2} color={colors.text.inverted} />}
              accessibilityLabel={`Use template ${item.name} in a new design job`}
              onPress={() =>
                router.push({
                  pathname: '/designs/new',
                  params: {
                    templateId: item.id,
                    ...(activeVersion
                      ? { templateVersionId: activeVersion.id }
                      : {}),
                    category: item.category,
                  },
                })
              }
            />
          ) : null}
        </SurfaceCard>
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={safeTopEdges}>
      <ScreenHeader
        testID="templates-header"
        title="Templates"
        subtitle={
          templatesQuery.data
            ? `${total} registered master${total === 1 ? '' : 's'} · Studio catalog`
            : 'Studio template catalog'
        }
        fallbackHref="/(tabs)/designs"
      />

      <View style={styles.controlsBlock}>
        <SearchInput
          testID="templates-search-input"
          value={searchText}
          onChangeText={setSearchText}
          placeholder="Search registered templates…"
          accessibilityLabel="Search templates"
        />
      </View>

      <FlatList
        testID="templates-list"
        data={isInitialLoading ? [] : items}
        keyExtractor={(item) => item.id}
        renderItem={renderTemplateCard}
        numColumns={2}
        columnWrapperStyle={styles.columnWrapper}
        contentContainerStyle={styles.listContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={templatesQuery.isRefetching}
            onRefresh={() => {
              void templatesQuery.refetch();
            }}
            tintColor={colors.primary.DEFAULT}
            colors={[colors.primary.DEFAULT]}
          />
        }
        ListHeaderComponent={
          <View style={styles.listHeaderStack}>
            <FilterChipBar
              testIDPrefix="templates-category-chip"
              accessibilityLabel="Filter templates by category"
              options={TEMPLATE_CATEGORY_OPTIONS}
              selectedValue={categoryFilter}
              onSelect={setCategoryFilter}
            />

            <StatusBanner
              testID="templates-desktop-notice"
              tone="info"
              title="Managed on desktop"
              message="Template uploading, PSD and Affinity version inspection, and layer field mapping are managed in CRELUNE Web with Affinity on your desktop workstation."
            />

            {errorDescribed ? (
              <StatusBanner
                testID="templates-error-banner"
                tone={isOnline ? 'error' : 'warning'}
                title={errorDescribed.title}
                message={errorDescribed.message}
                actionLabel="Retry"
                onAction={() => {
                  void templatesQuery.refetch();
                }}
              />
            ) : null}
          </View>
        }
        ListEmptyComponent={
          isInitialLoading ? (
            <ListSkeleton count={3} testID="templates-loading-skeleton" />
          ) : errorDescribed ? undefined : (
            <EmptyState
              testID="templates-empty-state"
              icon={<Layers size={22} color={colors.primary.DEFAULT} />}
              title={
                hasFilters
                  ? 'No matching templates'
                  : 'No registered templates yet'
              }
              description={
                hasFilters
                  ? 'Try clearing your search or selecting another category.'
                  : 'Register PSD or native Affinity templates in CRELUNE Web to reference them here.'
              }
              actionLabel={hasFilters ? 'Reset Filters' : undefined}
              actionVariant="secondary"
              onAction={
                hasFilters
                  ? () => {
                      setSearchText('');
                      setCategoryFilter('ALL');
                    }
                  : undefined
              }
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
    backgroundColor: colors.background,
  },
  listHeaderStack: {
    gap: spacing.sm + 2,
    marginBottom: spacing.xs,
  },
  padded: {
    padding: spacing.lg,
  },
  listContent: {
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.sm,
    gap: spacing.md,
    paddingBottom: spacing['3xl'],
    flexGrow: 1,
  },
  columnWrapper: {
    gap: spacing.md,
    alignItems: 'stretch',
  },
  gridItem: {
    flex: 1,
    maxWidth: '48.5%',
  },
  templateCard: {
    flex: 1,
    justifyContent: 'space-between',
    gap: spacing.sm + 2,
    borderRadius: 20,
  },
  previewFrame: {
    position: 'relative',
    borderRadius: radii.md,
    overflow: 'hidden',
    backgroundColor: colors.surface.muted,
  },
  noPreviewBox: {
    height: 172,
    borderRadius: radii.md,
    backgroundColor: colors.surface.muted,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
  },
  noPreviewText: {
    ...typography.caption,
  },
  floatingVersionBadge: {
    position: 'absolute',
    top: spacing.sm,
    right: spacing.sm,
    backgroundColor: colors.surface.DEFAULT,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: radii.pill,
    ...shadows.xs,
  },
  floatingVersionText: {
    fontFamily: fontFamily.semiBold,
    fontSize: 10,
    color: colors.text.primary,
  },
  cardBody: {
    gap: 4,
  },
  categoryTag: {
    fontFamily: fontFamily.medium,
    fontSize: 11,
    color: colors.text.secondary,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  cardTitle: {
    fontFamily: fontFamily.semiBold,
    fontSize: 15,
    lineHeight: 20,
    color: colors.text.primary,
  },
  statusRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginTop: 2,
  },
  metaBar: {
    flexDirection: 'column',
    gap: 4,
    paddingTop: spacing.xs + 2,
    borderTopWidth: 1,
    borderTopColor: '#F1F0F5',
    marginTop: 2,
  },
  metaChip: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 5,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radii.pill,
    backgroundColor: colors.surface.tonal,
  },
  metaChipText: {
    fontFamily: fontFamily.medium,
    fontSize: 11,
    color: colors.text.primary,
  },
  specCaption: {
    fontFamily: fontFamily.regular,
    fontSize: 11,
    color: colors.text.secondary,
  },
});
