'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  BellRing,
  Calendar,
  ChevronLeft,
  ChevronRight,
  MapPin,
  Palette,
  Plus,
  Search,
} from 'lucide-react';
import {
  EVENT_CATEGORIES,
  EVENT_CATEGORY_LABELS,
  EVENT_STATUS_LABELS,
  type EventCategory,
  type EventListResponse,
  type EventSummary,
} from '@crelune/shared';
import {
  Badge,
  Button,
  Card,
  CardContent,
  EmptyState,
  Header,
  Input,
} from '@crelune/ui';
import { EventFormModal } from '@/components/events/EventFormModal';
import {
  buildEventMonthCells,
  formatEventCountdown,
  formatEventDateRange,
  getEventStatusBadgeVariant,
  getInitialPeriodFromIso,
  getMonthLabel,
  stepMonthPeriod,
} from '@/components/events/event-ui-utils';

type ScopeOption = 'upcoming' | 'week' | 'month' | 'past' | 'all';

const SCOPE_TABS: readonly { value: ScopeOption; label: string }[] = [
  { value: 'upcoming', label: 'Upcoming' },
  { value: 'week', label: 'This Week' },
  { value: 'month', label: 'Monthly Calendar' },
  { value: 'past', label: 'Past' },
  { value: 'all', label: 'All' },
];

const WEEKDAY_HEADERS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

export interface EventsWorkspaceClientProps {
  initialData: EventListResponse;
}

export function EventsWorkspaceClient({ initialData }: EventsWorkspaceClientProps) {
  const [data, setData] = useState<EventListResponse>(initialData);
  const [scope, setScope] = useState<ScopeOption>('upcoming');
  const [category, setCategory] = useState<'ALL' | EventCategory>('ALL');
  const [searchText, setSearchText] = useState('');
  const [includeArchived, setIncludeArchived] = useState(false);

  const initialPeriod = getInitialPeriodFromIso(initialData.todayIso);
  const [calendarPeriod, setCalendarPeriod] = useState(initialPeriod);
  const [selectedDayIso, setSelectedDayIso] = useState<string | null>(null);

  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [syncing, setSyncing] = useState(false);
  const [syncNotice, setSyncNotice] = useState<string | null>(null);
  const [createModalOpen, setCreateModalOpen] = useState(false);

  const didMountRef = useRef(false);

  const fetchEvents = useCallback(
    async (opts?: {
      nextScope?: ScopeOption;
      nextCategory?: 'ALL' | EventCategory;
      nextSearch?: string;
      nextArchived?: boolean;
      nextPeriod?: { year: number; month: number };
    }) => {
      const targetScope = opts?.nextScope ?? scope;
      const targetCategory = opts?.nextCategory ?? category;
      const targetSearch = opts?.nextSearch ?? searchText;
      const targetArchived = opts?.nextArchived ?? includeArchived;
      const targetPeriod = opts?.nextPeriod ?? calendarPeriod;

      setLoading(true);
      setErrorMessage(null);
      try {
        const params = new URLSearchParams();
        params.set('scope', targetScope);
        params.set('status', targetScope === 'all' || targetScope === 'past' ? 'all' : 'active');
        params.set('category', targetCategory);
        if (targetArchived) {
          params.set('includeArchived', 'true');
        }
        if (targetSearch.trim()) {
          params.set('q', targetSearch.trim());
        }
        if (targetScope === 'month') {
          params.set('year', String(targetPeriod.year));
          params.set('month', String(targetPeriod.month));
          params.set('limit', '100');
        }

        const res = await fetch(`/api/events?${params.toString()}`, {
          cache: 'no-store',
        });
        const body = (await res.json().catch(() => ({}))) as EventListResponse & {
          error?: string;
        };
        if (!res.ok) {
          setErrorMessage(body.error ?? 'Unable to load events right now.');
          return;
        }
        setData(body);
      } catch {
        setErrorMessage('Network error while loading events.');
      } finally {
        setLoading(false);
      }
    },
    [scope, category, searchText, includeArchived, calendarPeriod]
  );

  useEffect(() => {
    if (!didMountRef.current) {
      didMountRef.current = true;
      return;
    }
    const timer = setTimeout(() => {
      void fetchEvents();
    }, 220);
    return () => clearTimeout(timer);
  }, [fetchEvents]);

  const handleSyncReminders = async () => {
    if (syncing) return;
    setSyncing(true);
    setSyncNotice(null);
    setErrorMessage(null);
    try {
      const res = await fetch('/api/events/sync-reminders', {
        method: 'POST',
      });
      const body = (await res.json().catch(() => ({}))) as {
        scheduledCount?: number;
        sentCount?: number;
        skippedCount?: number;
        error?: string;
      };
      if (!res.ok) {
        setErrorMessage(body.error ?? 'Failed to sync programme reminders.');
        return;
      }
      setSyncNotice(
        `Reminders synced: ${body.scheduledCount ?? 0} scheduled, ${body.sentCount ?? 0} sent.`
      );
    } catch {
      setErrorMessage('Network error while syncing programme reminders.');
    } finally {
      setSyncing(false);
    }
  };

  const monthCells = useMemo(
    () => buildEventMonthCells(calendarPeriod.year, calendarPeriod.month),
    [calendarPeriod.year, calendarPeriod.month]
  );

  const eventsByDay = useMemo(() => {
    const map = new Map<string, EventSummary[]>();
    if (scope !== 'month') return map;
    for (const cell of monthCells) {
      if (!cell.isoDate) continue;
      const dayEvents = data.events.filter((evt) => {
        const end = evt.endDate ?? evt.startDate;
        return evt.startDate <= cell.isoDate! && end >= cell.isoDate!;
      });
      if (dayEvents.length > 0) {
        map.set(cell.isoDate, dayEvents);
      }
    }
    return map;
  }, [scope, monthCells, data.events]);

  const visibleEvents = useMemo(() => {
    if (scope === 'month' && selectedDayIso) {
      return eventsByDay.get(selectedDayIso) ?? [];
    }
    return data.events;
  }, [scope, selectedDayIso, eventsByDay, data.events]);

  const metricCards = [
    { label: 'Upcoming Programmes', value: data.counts.upcomingCount },
    { label: 'In Progress', value: data.counts.inProgressCount },
    { label: 'Completed', value: data.counts.completedCount },
    { label: 'Past Programmes', value: data.counts.pastCount },
  ];

  return (
    <div className="space-y-6">
      <Header
        title="Events & Programmes"
        description="Church calendar, special programmes, deliverables checklist, and linked creative jobs"
        badge={
          <Badge variant="primary" size="md">
            Milestone 7
          </Badge>
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              isLoading={syncing}
              onClick={handleSyncReminders}
            >
              <BellRing className="w-3.5 h-3.5" />
              <span>Sync Reminders</span>
            </Button>
            <Button
              type="button"
              variant="primary"
              size="sm"
              onClick={() => setCreateModalOpen(true)}
            >
              <Plus className="w-3.5 h-3.5" />
              <span>New Event</span>
            </Button>
          </div>
        }
      />

      {syncNotice && (
        <div
          role="status"
          className="rounded-lg border border-[#BBF7D0] bg-[#F0FDF4] px-4 py-2.5 text-xs text-[#166534] flex items-center justify-between"
        >
          <span>{syncNotice}</span>
          <button
            type="button"
            onClick={() => setSyncNotice(null)}
            className="font-medium underline"
          >
            Dismiss
          </button>
        </div>
      )}

      {errorMessage && (
        <div
          role="alert"
          className="rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-4 py-2.5 text-xs text-[#991B1B]"
        >
          {errorMessage}
        </div>
      )}

      {/* Summary KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {metricCards.map((m) => (
          <Card key={m.label} padding="sm">
            <span className="text-xs font-medium text-[#77727F]">{m.label}</span>
            <p className="mt-2 text-2xl font-bold text-[#24212B]">{m.value}</p>
          </Card>
        ))}
      </div>

      {/* Filters & Scope Switcher */}
      <Card padding="sm" className="space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          {SCOPE_TABS.map((tab) => {
            const active = scope === tab.value;
            return (
              <button
                key={tab.value}
                type="button"
                onClick={() => {
                  setScope(tab.value);
                  setSelectedDayIso(null);
                }}
                className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#6541A5] text-white'
                    : 'bg-[#F3F2F6] text-[#24212B] hover:bg-[#E8E5ED]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="flex flex-col md:flex-row md:items-center gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#77727F] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <Input
              aria-label="Search events"
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              placeholder="Search title, theme, or location..."
              className="pl-9"
            />
          </div>

          <select
            aria-label="Filter by event category"
            value={category}
            onChange={(e) => setCategory(e.target.value as 'ALL' | EventCategory)}
            className="rounded-lg border border-[#E8E5ED] bg-white px-3 py-2 text-xs text-[#24212B] focus:outline-none focus:ring-2 focus:ring-[#6541A5]"
          >
            <option value="ALL">All Categories</option>
            {EVENT_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {EVENT_CATEGORY_LABELS[cat]}
              </option>
            ))}
          </select>

          <label className="inline-flex items-center gap-2 text-xs text-[#77727F] cursor-pointer select-none">
            <input
              type="checkbox"
              checked={includeArchived}
              onChange={(e) => setIncludeArchived(e.target.checked)}
              className="rounded border-[#E8E5ED] text-[#6541A5] focus:ring-[#6541A5]"
            />
            <span>Include archived ({data.counts.archivedCount})</span>
          </label>
        </div>
      </Card>

      {/* Monthly Calendar Grid when in Month View */}
      {scope === 'month' && (
        <Card className="space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <h2 className="text-base font-semibold text-[#24212B]">
                {getMonthLabel(calendarPeriod.year, calendarPeriod.month)}
              </h2>
              {selectedDayIso && (
                <button
                  type="button"
                  onClick={() => setSelectedDayIso(null)}
                  className="text-xs font-medium text-[#6541A5] hover:underline"
                >
                  Clear day filter ({selectedDayIso})
                </button>
              )}
            </div>
            <div className="flex items-center gap-1.5">
              <Button
                type="button"
                variant="outline"
                size="sm"
                aria-label="Previous month"
                onClick={() => {
                  setCalendarPeriod((prev) =>
                    stepMonthPeriod(prev.year, prev.month, -1)
                  );
                  setSelectedDayIso(null);
                }}
              >
                <ChevronLeft className="w-4 h-4" />
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  setCalendarPeriod(getInitialPeriodFromIso(data.todayIso));
                  setSelectedDayIso(null);
                }}
              >
                Today
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                aria-label="Next month"
                onClick={() => {
                  setCalendarPeriod((prev) =>
                    stepMonthPeriod(prev.year, prev.month, 1)
                  );
                  setSelectedDayIso(null);
                }}
              >
                <ChevronRight className="w-4 h-4" />
              </Button>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-1.5 text-center">
            {WEEKDAY_HEADERS.map((wd) => (
              <div
                key={wd}
                className="py-1 text-[11px] font-semibold uppercase tracking-wide text-[#77727F]"
              >
                {wd}
              </div>
            ))}
            {monthCells.map((cell, idx) => {
              if (!cell.isoDate || cell.dayNumber === null) {
                return <div key={`blank-${idx}`} className="min-h-20 rounded-lg bg-[#F8F7FA]/60" />;
              }
              const dayEvents = eventsByDay.get(cell.isoDate) ?? [];
              const isToday = cell.isoDate === data.todayIso;
              const isSelected = cell.isoDate === selectedDayIso;

              return (
                <button
                  key={cell.isoDate}
                  type="button"
                  onClick={() =>
                    setSelectedDayIso(isSelected ? null : cell.isoDate)
                  }
                  className={`min-h-20 rounded-lg border p-1.5 text-left transition-colors flex flex-col gap-1 cursor-pointer ${
                    isSelected
                      ? 'border-[#6541A5] bg-[#EFEBF8]'
                      : isToday
                        ? 'border-[#A99AD1] bg-[#F8F7FA]'
                        : 'border-[#E8E5ED] bg-white hover:border-[#A99AD1]'
                  }`}
                >
                  <span
                    className={`text-xs font-semibold ${
                      isToday ? 'text-[#6541A5]' : 'text-[#24212B]'
                    }`}
                  >
                    {cell.dayNumber}
                  </span>
                  {dayEvents.slice(0, 2).map((evt) => (
                    <span
                      key={evt.id}
                      className="truncate rounded bg-[#EFEBF8] px-1.5 py-0.5 text-[10px] font-medium text-[#6541A5]"
                    >
                      {evt.title}
                    </span>
                  ))}
                  {dayEvents.length > 2 && (
                    <span className="text-[10px] text-[#77727F]">
                      +{dayEvents.length - 2} more
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </Card>
      )}

      {/* Event List */}
      {loading && visibleEvents.length === 0 ? (
        <Card>
          <p className="text-sm text-[#77727F]">Loading programmes &amp; events…</p>
        </Card>
      ) : visibleEvents.length === 0 ? (
        <EmptyState
          icon={<Calendar className="w-6 h-6" />}
          title={
            selectedDayIso
              ? `No events on ${selectedDayIso}`
              : 'No matching events or programmes'
          }
          description="Create a church service, special programme, or conference to track required flyers, slides, and projection assets."
          actionText="Create First Event"
          onAction={() => setCreateModalOpen(true)}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {visibleEvents.map((evt) => {
            const countdown = formatEventCountdown(evt.daysUntil);
            const readyTotal =
              evt.materialsProgress.readyCount +
              evt.materialsProgress.publishedCount;

            return (
              <Card
                key={evt.id}
                className="flex flex-col justify-between gap-4 hover:border-[#A99AD1] transition-colors"
              >
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge variant="default" size="sm">
                        {EVENT_CATEGORY_LABELS[evt.category]}
                      </Badge>
                      <Badge
                        variant={getEventStatusBadgeVariant(evt.status)}
                        size="sm"
                      >
                        {EVENT_STATUS_LABELS[evt.status]}
                      </Badge>
                      {!evt.isActive && (
                        <Badge variant="error" size="sm">
                          Archived
                        </Badge>
                      )}
                    </div>
                    {countdown && (
                      <span className="text-xs font-medium text-[#6541A5]">
                        {countdown}
                      </span>
                    )}
                  </div>

                  <div>
                    <Link
                      href={`/events/${evt.id}`}
                      className="text-base font-semibold text-[#24212B] hover:text-[#6541A5]"
                    >
                      {evt.title}
                    </Link>
                    {evt.theme && (
                      <p className="mt-0.5 text-xs text-[#77727F]">
                        Theme: {evt.theme}
                      </p>
                    )}
                  </div>

                  <div className="space-y-1 text-xs text-[#77727F]">
                    <div className="flex items-center gap-1.5">
                      <Calendar className="w-3.5 h-3.5 text-[#6541A5]" />
                      <span>
                        {formatEventDateRange(
                          evt.startDate,
                          evt.endDate,
                          evt.startTime
                        )}
                      </span>
                    </div>
                    {evt.location && (
                      <div className="flex items-center gap-1.5">
                        <MapPin className="w-3.5 h-3.5 text-[#77727F]" />
                        <span>{evt.location}</span>
                      </div>
                    )}
                  </div>
                </div>

                <CardContent className="border-t border-[#E8E5ED] pt-3 flex items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[#77727F]">
                    <span>
                      {evt.materialsProgress.activeCount > 0
                        ? `${readyTotal}/${evt.materialsProgress.activeCount} materials ready`
                        : 'No materials added'}
                    </span>
                    <span className="inline-flex items-center gap-1 text-[#6541A5] font-medium">
                      <Palette className="w-3.5 h-3.5" />
                      {evt.designJobsCount} design{evt.designJobsCount === 1 ? '' : 's'}
                    </span>
                  </div>

                  <Link
                    href={`/events/${evt.id}`}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#6541A5] hover:underline"
                  >
                    <span>Manage</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      <EventFormModal
        open={createModalOpen}
        mode="create"
        defaultStartDate={selectedDayIso ?? undefined}
        onClose={() => setCreateModalOpen(false)}
        onSuccess={() => {
          void fetchEvents();
        }}
      />
    </div>
  );
}
