/**
 * CRELUNE Mobile — Pure Member Display, Date-Only Birthday & Error Formatters
 *
 * Strictly enforces CRELUNE date-only birthday semantics:
 * - Never constructs timezone-sensitive `Date` objects for birthdays.
 * - Never fabricates a birth year when `birthYear === null`.
 * - Surfaces leap-day (Feb 29) and duplicate conflict reasons explicitly.
 */

import type {
  DuplicateCandidateSummary,
  DuplicateMatchReason,
} from '@crelune/shared';
import { ApiClientError } from '@/api/client';
import { TemporaryRefreshError } from '@/auth/session-manager';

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

export const MONTH_FULL_NAMES = [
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

export function formatMemberDisplayName(member: {
  fullName: string;
  preferredName: string | null;
}): string {
  const preferred = member.preferredName?.trim();
  if (preferred && preferred.toLowerCase() !== member.fullName.trim().toLowerCase()) {
    return `${preferred} (${member.fullName})`;
  }
  return member.fullName;
}

export function formatMemberBirthday(
  member: {
    birthMonth: number | null;
    birthDay: number | null;
    birthYear?: number | null;
  },
  options?: {
    style?: 'short' | 'long';
    fallback?: string;
  }
): string {
  const fallback = options?.fallback ?? 'No birthday recorded';
  const { birthMonth, birthDay, birthYear } = member;

  if (
    birthMonth === null ||
    birthDay === null ||
    birthMonth < 1 ||
    birthMonth > 12 ||
    birthDay < 1 ||
    birthDay > 31
  ) {
    return fallback;
  }

  const monthNames =
    options?.style === 'long' ? MONTH_FULL_NAMES : MONTH_SHORT_NAMES;
  const monthLabel = monthNames[birthMonth - 1];
  if (!monthLabel) {
    return fallback;
  }

  if (typeof birthYear === 'number' && Number.isInteger(birthYear)) {
    return `${birthDay} ${monthLabel} ${birthYear}`;
  }

  return `${birthDay} ${monthLabel}`;
}

export function isLeapDayBirthday(member: {
  birthMonth: number | null;
  birthDay: number | null;
}): boolean {
  return member.birthMonth === 2 && member.birthDay === 29;
}

export function formatDuplicateMatchReason(reason: DuplicateMatchReason): string {
  switch (reason) {
    case 'PHONE':
      return 'Matching phone number';
    case 'NAME':
      return 'Matching full name';
    case 'PHONE_AND_NAME':
      return 'Matching name and phone number';
  }
}

export function formatPhotoByteSize(bytes: number | null): string | null {
  if (bytes === null || !Number.isFinite(bytes) || bytes < 0) {
    return null;
  }
  if (bytes < 1024) {
    return `${bytes} B`;
  }
  if (bytes < 1024 * 1024) {
    return `${Math.round(bytes / 1024)} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function formatIsoDateShort(iso: string | null | undefined): string | null {
  if (!iso) return null;
  try {
    const parsed = new Date(iso);
    if (Number.isNaN(parsed.getTime())) return null;
    return new Intl.DateTimeFormat('en-GB', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    }).format(parsed);
  } catch {
    return null;
  }
}

export function formatMemberErrorMessage(
  error: unknown,
  fallback: string,
  isOnline = true
): string {
  if (!isOnline) {
    return 'You are offline. Reconnect to the internet and try again.';
  }
  if (error instanceof TemporaryRefreshError) {
    return error.message;
  }
  if (error instanceof ApiClientError) {
    return error.message;
  }
  return fallback;
}

export function extractDuplicateCandidates(
  error: unknown
): DuplicateCandidateSummary[] | null {
  if (
    error instanceof ApiClientError &&
    error.statusCode === 409 &&
    error.serverCode === 'POTENTIAL_DUPLICATE_MEMBER' &&
    Array.isArray(error.details?.duplicateCandidates) &&
    error.details.duplicateCandidates.length > 0
  ) {
    return error.details.duplicateCandidates;
  }
  return null;
}
