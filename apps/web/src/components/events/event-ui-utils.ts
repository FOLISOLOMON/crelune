import {
  getDaysInMonth,
  parseCivilDateIso,
  type EventMaterialStatus,
  type EventStatus,
} from '@crelune/shared';
import {
  formatCivilIsoDisplay,
  type DesignBadgeVariant,
} from '@/lib/designs/design-form-utils';

export function getEventStatusBadgeVariant(
  status: EventStatus
): DesignBadgeVariant {
  switch (status) {
    case 'COMPLETED':
      return 'success';
    case 'IN_PROGRESS':
      return 'warning';
    case 'UPCOMING':
      return 'primary';
    case 'CANCELLED':
      return 'error';
    default:
      return 'default';
  }
}

export function getEventMaterialStatusBadgeVariant(
  status: EventMaterialStatus
): DesignBadgeVariant {
  switch (status) {
    case 'PUBLISHED':
      return 'success';
    case 'READY':
      return 'primary';
    case 'IN_PROGRESS':
      return 'warning';
    case 'PENDING':
      return 'info';
    case 'SKIPPED':
    default:
      return 'default';
  }
}

export function formatEventDateRange(
  startDate: string,
  endDate: string | null,
  startTime: string | null
): string {
  const startText = formatCivilIsoDisplay(startDate);
  const datePart =
    endDate && endDate !== startDate
      ? `${startText} – ${formatCivilIsoDisplay(endDate)}`
      : startText;

  return startTime ? `${datePart} at ${startTime}` : datePart;
}

export function formatEventCountdown(daysUntil: number | null): string | null {
  if (daysUntil === null) return null;
  if (daysUntil === 0) return 'Today';
  if (daysUntil === 1) return 'Tomorrow';
  if (daysUntil > 1) return `In ${daysUntil} days`;
  if (daysUntil === -1) return 'Yesterday';
  return `${Math.abs(daysUntil)} days ago`;
}

export interface EventCalendarDayCell {
  isoDate: string | null;
  dayNumber: number | null;
}

export function buildEventMonthCells(
  year: number,
  month: number
): EventCalendarDayCell[] {
  const daysInMonth = getDaysInMonth(month, year);
  const firstWeekday = new Date(Date.UTC(year, month - 1, 1)).getUTCDay();
  const cells: EventCalendarDayCell[] = [];

  for (let i = 0; i < firstWeekday; i += 1) {
    cells.push({ isoDate: null, dayNumber: null });
  }

  const y = String(year).padStart(4, '0');
  const m = String(month).padStart(2, '0');
  for (let day = 1; day <= daysInMonth; day += 1) {
    const d = String(day).padStart(2, '0');
    cells.push({
      isoDate: `${y}-${m}-${d}`,
      dayNumber: day,
    });
  }

  while (cells.length % 7 !== 0) {
    cells.push({ isoDate: null, dayNumber: null });
  }

  return cells;
}

export function getMonthLabel(year: number, month: number): string {
  const date = new Date(Date.UTC(year, month - 1, 1));
  return new Intl.DateTimeFormat('en-GB', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(date);
}

export function stepMonthPeriod(
  year: number,
  month: number,
  delta: number
): { year: number; month: number } {
  const d = new Date(Date.UTC(year, month - 1 + delta, 1));
  return {
    year: d.getUTCFullYear(),
    month: d.getUTCMonth() + 1,
  };
}

export function getInitialPeriodFromIso(todayIso: string): {
  year: number;
  month: number;
} {
  try {
    const parsed = parseCivilDateIso(todayIso);
    return { year: parsed.year, month: parsed.month };
  } catch {
    const now = new Date();
    return {
      year: now.getUTCFullYear(),
      month: now.getUTCMonth() + 1,
    };
  }
}
