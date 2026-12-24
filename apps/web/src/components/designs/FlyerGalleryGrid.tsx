'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  FileText,
  Image as ImageIcon,
  Search,
  Star,
  X,
} from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  CardContent,
  EmptyState,
} from '@crelune/ui';
import {
  DESIGN_CATEGORIES,
  DESIGN_CATEGORY_LABELS,
  type DesignCategory,
  type FlyerGalleryItem,
  type FlyerGalleryResponse,
} from '@crelune/shared';
import {
  DesignApiError,
  fetchFlyerGalleryRequest,
} from '@/lib/designs/design-api-client';
import { formatDateTimeDisplay } from '@/lib/designs/design-form-utils';

export interface FlyerGalleryGridProps {
  initialGallery?: FlyerGalleryResponse;
}

export function FlyerGalleryGrid({ initialGallery }: FlyerGalleryGridProps) {
  const [items, setItems] = useState<FlyerGalleryItem[]>(
    initialGallery?.items ?? []
  );
  const [pagination, setPagination] = useState(
    initialGallery?.pagination ?? {
      page: 1,
      limit: 24,
      total: 0,
      totalPages: 1,
      hasNextPage: false,
      hasPreviousPage: false,
    }
  );
  const [searchInput, setSearchInput] = useState('');
  const [appliedQuery, setAppliedQuery] = useState('');
  const [category, setCategory] = useState<'ALL' | DesignCategory>('ALL');
  const [approval, setApproval] = useState<'all' | 'approved' | 'unapproved'>(
    'all'
  );
  const [page, setPage] = useState(1);
  const [isLoading, setIsLoading] = useState(!initialGallery);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    setIsLoading(true);
    setError(null);

    fetchFlyerGalleryRequest(
      {
        q: appliedQuery || undefined,
        category,
        approval,
        page,
        limit: 24,
      },
      controller.signal
    )
      .then((res) => {
        setItems(res.items);
        setPagination(res.pagination);
      })
      .catch((err) => {
        if ((err as { name?: string })?.name === 'AbortError') return;
        setError(
          err instanceof DesignApiError
            ? err.message
            : 'Unable to load flyer gallery.'
        );
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      });

    return () => controller.abort();
  }, [appliedQuery, approval, category, page]);

  return (
    <div className="space-y-4">
      <Card padding="sm">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setPage(1);
              setAppliedQuery(searchInput.trim());
            }}
            className="flex flex-1 flex-wrap items-center gap-2"
          >
            <div className="relative min-w-52 flex-1 sm:max-w-xs">
              <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-[#77727F]" />
              <input
                type="search"
                aria-label="Search flyer gallery"
                placeholder="Search title, member, or variant..."
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                className="h-8 w-full rounded-lg border border-[#E8E5ED] bg-white pl-8 pr-7 text-xs text-[#24212B] placeholder:text-[#9B96A4] focus:border-[#6541A5] focus:outline-none"
              />
              {searchInput && (
                <button
                  type="button"
                  aria-label="Clear gallery search"
                  onClick={() => {
                    setSearchInput('');
                    setAppliedQuery('');
                    setPage(1);
                  }}
                  className="absolute right-2 top-2 text-[#77727F]"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            <select
              aria-label="Gallery category filter"
              value={category}
              onChange={(e) => {
                setCategory(e.target.value as 'ALL' | DesignCategory);
                setPage(1);
              }}
              className="h-8 rounded-lg border border-[#E8E5ED] bg-white px-2.5 text-xs text-[#24212B]"
            >
              <option value="ALL">All Categories</option>
              {DESIGN_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {DESIGN_CATEGORY_LABELS[cat]}
                </option>
              ))}
            </select>

            <select
              aria-label="Gallery approval filter"
              value={approval}
              onChange={(e) => {
                setApproval(
                  e.target.value as 'all' | 'approved' | 'unapproved'
                );
                setPage(1);
              }}
              className="h-8 rounded-lg border border-[#E8E5ED] bg-white px-2.5 text-xs text-[#24212B]"
            >
              <option value="all">All Flyers</option>
              <option value="approved">Approved Only</option>
              <option value="unapproved">Needs Approval</option>
            </select>
          </form>

          <span className="text-xs text-[#77727F]">
            {pagination.total} finished flyer{pagination.total === 1 ? '' : 's'}
          </span>
        </div>
      </Card>

      {error && (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-xs text-[#991B1B]"
        >
          <AlertCircle className="h-4 w-4 shrink-0 text-[#DC2626]" />
          <span>{error}</span>
        </div>
      )}

      {isLoading ? (
        <Card>
          <CardContent className="py-12 text-center text-sm text-[#77727F]">
            Loading finished flyer gallery...
          </CardContent>
        </Card>
      ) : items.length === 0 ? (
        <EmptyState
          icon={<ImageIcon className="h-6 w-6" />}
          title="No Finished Flyers Found"
          description="Upload completed PNG, JPEG, or PDF flyers inside any Design Job to browse them visually here."
        />
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {items.map((item) => {
              const fileHref = `/api/designs/${encodeURIComponent(item.designJobId)}/exports/${encodeURIComponent(item.exportId)}/file`;
              const isImage = item.format === 'PNG' || item.format === 'JPEG';

              return (
                <Link
                  key={item.exportId}
                  href={`/designs/${item.designJobId}`}
                  className="group overflow-hidden rounded-xl border border-[#E8E5ED] bg-white transition-colors hover:border-[#A99AD1]"
                >
                  <div className="relative aspect-[4/5] w-full overflow-hidden bg-[#F8F7FA]">
                    {isImage ? (
                      /* eslint-disable-next-line @next/next/no-img-element */
                      <img
                        src={fileHref}
                        alt={`${item.jobTitle} (${item.format})`}
                        className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-[1.02]"
                        loading="lazy"
                      />
                    ) : (
                      <div className="flex h-full w-full flex-col items-center justify-center gap-2 text-[#6541A5]">
                        <FileText className="h-10 w-10" />
                        <span className="text-xs font-semibold">PDF Flyer</span>
                      </div>
                    )}

                    <div className="absolute left-2 top-2 flex flex-wrap gap-1">
                      <Badge variant="primary" size="sm">
                        {item.format}
                      </Badge>
                      {item.isFinal && (
                        <Badge variant="success" size="sm">
                          <Star className="mr-0.5 h-3 w-3" />
                          Final
                        </Badge>
                      )}
                    </div>
                  </div>

                  <div className="space-y-1.5 p-3">
                    <p className="truncate text-sm font-semibold text-[#24212B] group-hover:text-[#6541A5]">
                      {item.jobTitle}
                    </p>
                    <p className="truncate text-xs text-[#77727F]">
                      {item.memberName ??
                        item.eventTitle ??
                        DESIGN_CATEGORY_LABELS[item.category]}
                    </p>
                    <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                      {item.variantLabel && (
                        <Badge variant="default" size="sm">
                          {item.variantLabel}
                        </Badge>
                      )}
                      <Badge
                        variant={item.isApprovedForPublish ? 'success' : 'warning'}
                        size="sm"
                      >
                        {item.isApprovedForPublish ? 'Approved' : 'Needs Approval'}
                      </Badge>
                    </div>
                    <p className="text-[11px] text-[#77727F]">
                      {formatDateTimeDisplay(item.createdAt)}
                    </p>
                  </div>
                </Link>
              );
            })}
          </div>

          {pagination.totalPages > 1 && (
            <div className="flex items-center justify-between rounded-xl border border-[#E8E5ED] bg-white px-4 py-3 text-xs text-[#77727F]">
              <span>
                Page {pagination.page} of {pagination.totalPages}
              </span>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={!pagination.hasPreviousPage}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  Previous
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={!pagination.hasNextPage}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Next
                </Button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
