/**
 * CRELUNE Mobile — Timezone-Safe Civil Calendar & Birthday Helpers
 *
 * Strictly operates on civil date tuples (`{ year, month, day }`) and ISO
 * `YYYY-MM-DD` strings via `@crelune/shared`. Never parses birthday strings
 * with `new Date(iso)` in host local timezone, eliminating ±1 day shifts.
 */

import {
  DEFAULT_TIMEZONE,
  formatCivilDateIso,
  getDaysInMonth,
  getTodayCivilDate,
  parseCivilDateIso,
  type BirthdayCalendarMemberItem,
  type BirthdaySyncSummary,
  type LeapDayPolicy,
} from '@crelune/shared';
import { ApiClientError } from '@/api/client';
import { TemporaryRefreshError } from '@/auth/session-manager';

export const MONTH_NAMES = [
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

export const MONTH_SHORT_NAMES = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
] as const;

export const WEEKDAY_LABELS = [
  'Sun',
  'Mon',
  'Tue',
  'Wed',
  'Thu',
  'Fri',
  'Sat',
] as const;

export const TIMEZONE_PRESETS = [
  'Africa/Accra',
  'UTC',
  'Europe/London',
  'America/New_York',
  'Africa/Lagos',
] as const;

export interface ReminderPresetOption {
  days: number;
  label: string;
  description: string;
}

export const REMINDER_LEAD_DAY_PRESETS: readonly ReminderPresetOption[] = [
  {
    days: 7,
    label: '7 days before',
    description: 'Start design planning and gather member portraits early.',
  },
  {
    days: 3,
    label: '3 days before',
    description: 'Check flyer progress and confirm artwork review.',
  },
  {
    days: 1,
    label: '1 day before',
    description: 'Final approval and export verification before celebration.',
  },
  {
    days: 0,
    label: 'On the birthday (0 days)',
    description: 'Same-day reminder to share the birthday greeting.',
  },
] as const;

export const STANDARD_REMINDER_PRESET_DAYS: ReadonlySet<number> = new Set(
  REMINDER_LEAD_DAY_PRESETS.map((option) => option.days)
);

export interface CalendarPeriod {
  year: number;
  month: number; // 1..12
}

export interface CalendarDayCell {
  key: string;
  isPadding: boolean;
  isoDate: string | null;
  day: number | null;
  isToday: boolean;
  entries: BirthdayCalendarMemberItem[];
}

/**
 * Pure integer civil month navigation handling year rollover cleanly
 * (`Dec 2026 -> Jan 2027`, `Jan 2026 -> Dec 2025`).
 */
export function stepCalendarMonth(
  year: number,
  month: number,
  delta: -1 | 1
): CalendarPeriod {
  const nextMonth = month + delta;
  if (nextMonth < 1) {
    return { year: year - 1, month: 12 };
  }
  if (nextMonth > 12) {
    return { year: year + 1, month: 1 };
  }
  return { year, month: nextMonth };
}

/**
 * Returns 0 (Sun) .. 6 (Sat) for the first day of the given civil month using UTC.
 */
export function getFirstWeekdayOfMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month - 1, 1)).getUTCDay();
}

/**
 * Safely resolves today's civil `(year, month)` in the specified IANA timezone.
 */
export function getTodayCalendarPeriod(timezone?: string): CalendarPeriod {
  try {
    const today = getTodayCivilDate(timezone ?? DEFAULT_TIMEZONE);
    return { year: today.year, month: today.month };
  } catch {
    const fallback = getTodayCivilDate(DEFAULT_TIMEZONE);
    return { year: fallback.year, month: fallback.month };
  }
}

/**
 * Safely parses `todayIso` (`YYYY-MM-DD`) into a civil `(year, month)` period,
 * falling back to `getTodayCalendarPeriod(timezone)`.
 */
export function resolvePeriodFromIso(
  isoDate: string | null | undefined,
  timezone?: string
): CalendarPeriod {
  if (isoDate) {
    try {
      const parsed = parseCivilDateIso(isoDate);
      return { year: parsed.year, month: parsed.month };
    } catch {
      // Fallback below
    }
  }
  return getTodayCalendarPeriod(timezone);
}

/**
 * Builds the 7-column Sun–Sat calendar cells for `(year, month)`, placing each
 * birthday strictly by civil coordinates (`celebratedDateIso` / `celebratedMonth` / `celebratedDay`).
 */
export function buildMonthGridCells(params: {
  year: number;
  month: number;
  todayIso: string | null;
  monthEntries: readonly BirthdayCalendarMemberItem[];
}): CalendarDayCell[] {
  const { year, month, todayIso, monthEntries } = params;
  const daysInMonth = getDaysInMonth(month, year);
  const leadingOffset = getFirstWeekdayOfMonth(year, month);

  const entriesByIso = new Map<string, BirthdayCalendarMemberItem[]>();
  for (const item of monthEntries) {
    let targetIso: string | null = null;
    try {
      const parsed = parseCivilDateIso(item.celebratedDateIso);
      if (parsed.year === year && parsed.month === month) {
        targetIso = formatCivilDateIso(parsed);
      }
    } catch {
      // Fallback to explicit civil month/day coordinates if ISO string is malformed
      if (
        item.celebratedMonth === month &&
        item.celebratedDay >= 1 &&
        item.celebratedDay <= daysInMonth
      ) {
        targetIso = formatCivilDateIso({
          year,
          month: item.celebratedMonth,
          day: item.celebratedDay,
        });
      }
    }

    if (!targetIso) continue;
    const bucket = entriesByIso.get(targetIso);
    if (bucket) {
      bucket.push(item);
    } else {
      entriesByIso.set(targetIso, [item]);
    }
  }

  const cells: CalendarDayCell[] = [];

  for (let i = 0; i < leadingOffset; i += 1) {
    cells.push({
      key: `pad-start-${year}-${month}-${i}`,
      isPadding: true,
      isoDate: null,
      day: null,
      isToday: false,
      entries: [],
    });
  }

  for (let day = 1; day <= daysInMonth; day += 1) {
    const isoDate = formatCivilDateIso({ year, month, day });
    cells.push({
      key: isoDate,
      isPadding: false,
      isoDate,
      day,
      isToday: todayIso === isoDate,
      entries: entriesByIso.get(isoDate) ?? [],
    });
  }

  const trailingCount = (7 - (cells.length % 7)) % 7;
  for (let i = 0; i < trailingCount; i += 1) {
    cells.push({
      key: `pad-end-${year}-${month}-${i}`,
      isPadding: true,
      isoDate: null,
      day: null,
      isToday: false,
      entries: [],
    });
  }

  return cells;
}

/**
 * Splits a flat calendar cell array into exact 7-day week rows.
 */
export function chunkCalendarWeeks(
  cells: readonly CalendarDayCell[]
): CalendarDayCell[][] {
  const weeks: CalendarDayCell[][] = [];
  for (let i = 0; i < cells.length; i += 7) {
    weeks.push(cells.slice(i, i + 7));
  }
  return weeks;
}

export function formatMonthYearLabel(year: number, month: number): string {
  const name = MONTH_NAMES[month - 1] ?? `Month ${month}`;
  return `${name} ${year}`;
}

/**
 * Formats a `YYYY-MM-DD` civil ISO date without creating a host-local Date object.
 */
export function formatCivilDateDisplay(
  isoDate: string,
  options?: { longMonth?: boolean; includeYear?: boolean }
): string {
  try {
    const parsed = parseCivilDateIso(isoDate);
    const monthLabel = options?.longMonth
      ? MONTH_NAMES[parsed.month - 1]
      : MONTH_SHORT_NAMES[parsed.month - 1];
    if (options?.includeYear === false) {
      return `${parsed.day} ${monthLabel}`;
    }
    return `${parsed.day} ${monthLabel} ${parsed.year}`;
  } catch {
    return isoDate;
  }
}

/**
 * Formats a member's date-only birthday headline (e.g., `26 Nov` or
 * `26 Nov (Turning 32)`). Strictly omits age when `birthYear === null`
 * and never fabricates unknown birth years.
 */
export function formatBirthdayHeadlineDate(
  item: Pick<
    BirthdayCalendarMemberItem,
    'celebratedMonth' | 'celebratedDay' | 'birthYear' | 'targetYear'
  >
): string {
  const monthShort =
    MONTH_SHORT_NAMES[item.celebratedMonth - 1] ?? String(item.celebratedMonth);
  const baseDate = `${item.celebratedDay} ${monthShort}`;
  if (item.birthYear !== null) {
    const turningAge = item.targetYear - item.birthYear;
    if (turningAge >= 0) {
      return `${baseDate} (Turning ${turningAge})`;
    }
  }
  return baseDate;
}

export function formatDaysUntilLabel(
  daysUntil: number,
  isToday: boolean
): string {
  if (isToday || daysUntil === 0) {
    return 'Today';
  }
  if (daysUntil === 1) {
    return 'In 1 day';
  }
  if (daysUntil > 1) {
    return `In ${daysUntil} days`;
  }
  if (daysUntil === -1) {
    return '1 day ago';
  }
  return `${Math.abs(daysUntil)} days ago`;
}

export function formatLeapDayPolicyCaption(policy: LeapDayPolicy): string {
  return policy === 'MAR_1'
    ? 'Feb 29 observed Mar 1'
    : 'Feb 29 observed Feb 28';
}

export function formatLeadDayLabel(days: number): string {
  if (days === 0) {
    return 'On the birthday (0 days)';
  }
  if (days === 1) {
    return '1 day before';
  }
  return `${days} days before`;
}

export function formatSyncSummaryMessage(summary: BirthdaySyncSummary): string {
  return `Reminder sync complete: ${summary.schedulesCreated} schedule${
    summary.schedulesCreated === 1 ? '' : 's'
  } created, ${summary.schedulesUpdated} updated, ${
    summary.preparationsSynced
  } prep${summary.preparationsSynced === 1 ? '' : 's'} synced, ${
    summary.notificationsCreated
  } notification${summary.notificationsCreated === 1 ? '' : 's'} generated.`;
}

export function formatReconciliationSummaryMessage(
  summary: BirthdaySyncSummary
): string {
  return `Preferences saved. Reconciled pending schedules (${summary.schedulesCreated} created, ${summary.schedulesUpdated} updated, ${summary.schedulesCancelled} cancelled, ${summary.preparationsSynced} prep${
    summary.preparationsSynced === 1 ? '' : 's'
  } synced).`;
}

export function areLeadDayArraysEqual(
  a: readonly number[],
  b: readonly number[]
): boolean {
  if (a.length !== b.length) return false;
  const sortedA = [...a].sort((x, y) => bFirst(x, y));
  const sortedB = [...b].sort((x, y) => bFirst(x, y));
  for (let i = 0; i < sortedA.length; i += 1) {
    if (sortedA[i] !== sortedB[i]) return false;
  }
  return true;
}

function bFirst(a: number, b: number): number {
  return b - a;
}

export function describeCalendarError(
  error: unknown,
  isOnline: boolean,
  fallback: string
): string {
  if (!isOnline) {
    return 'You appear to be offline. Reconnect and try again.';
  }
  if (error instanceof TemporaryRefreshError) {
    return error.message;
  }
  if (error instanceof ApiClientError) {
    return error.message;
  }
  return fallback;
}
