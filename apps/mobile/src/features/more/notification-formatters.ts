/**
 * CRELUNE Mobile — Formatting & Error Helpers for Notifications, Devices & More Hub
 *
 * Pure, deterministic helpers with safe fallbacks for timestamps, platform labels,
 * push registration state, owner initials, and sanitized API error messages.
 */

import type {
  MobileDeviceSummary,
  MobilePlatform,
  NotificationType,
} from '@crelune/shared';
import { ApiClientError } from '@/api/client';
import { TemporaryRefreshError } from '@/auth/session-manager';
import type { StatusTone } from '@/theme/status-tones';

export function formatRelativeTimestamp(
  iso: string | null | undefined,
  nowMs: number = Date.now()
): string {
  if (!iso) return 'Unknown time';
  const parsedMs = Date.parse(iso);
  if (Number.isNaN(parsedMs)) return 'Unknown time';

  const diffSeconds = Math.floor((nowMs - parsedMs) / 1000);
  if (diffSeconds < 45 && diffSeconds > -60) {
    return 'Just now';
  }

  if (diffSeconds >= 45 && diffSeconds < 3600) {
    const minutes = Math.max(1, Math.floor(diffSeconds / 60));
    return `${minutes}m ago`;
  }

  if (diffSeconds >= 3600 && diffSeconds < 86_400) {
    const hours = Math.floor(diffSeconds / 3600);
    return `${hours}h ago`;
  }

  if (diffSeconds >= 86_400 && diffSeconds < 7 * 86_400) {
    const days = Math.floor(diffSeconds / 86_400);
    return `${days}d ago`;
  }

  const date = new Date(parsedMs);
  const nowDate = new Date(nowMs);
  const sameYear = date.getUTCFullYear() === nowDate.getUTCFullYear();

  try {
    return new Intl.DateTimeFormat('en-GB', {
      day: 'numeric',
      month: 'short',
      ...(sameYear ? {} : { year: 'numeric' }),
    }).format(date);
  } catch {
    return iso.slice(0, 10);
  }
}

export function formatDateTimeLabel(iso: string | null | undefined): string {
  if (!iso) return 'Unknown';
  const parsedMs = Date.parse(iso);
  if (Number.isNaN(parsedMs)) return 'Unknown';

  try {
    return new Intl.DateTimeFormat('en-GB', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).format(new Date(parsedMs));
  } catch {
    return iso.slice(0, 16).replace('T', ' ');
  }
}

export function formatHeartbeatLabel(
  iso: string | null | undefined,
  nowMs: number = Date.now()
): string {
  if (!iso) return 'No heartbeat recorded yet';
  const relative = formatRelativeTimestamp(iso, nowMs);
  if (relative === 'Unknown time') return 'Heartbeat time unavailable';
  return `Last heartbeat ${relative}`;
}

export function getNotificationTypeMeta(type: NotificationType): {
  label: string;
  tone: StatusTone;
} {
  if (type === 'BIRTHDAY_REMINDER') {
    return { label: 'Birthday Reminder', tone: 'primary' };
  }
  if (type === 'EVENT_REMINDER') {
    return { label: 'Programme Reminder', tone: 'info' };
  }
  return { label: 'System', tone: 'info' };
}

export function formatMobilePlatformLabel(platform: MobilePlatform): string {
  return platform === 'IOS' ? 'iOS' : 'Android';
}

export function formatPushRegistrationLabel(
  device: Pick<
    MobileDeviceSummary,
    'hasPushToken' | 'pushEnabled' | 'pushPermissionStatus'
  >
): string {
  if (!device.hasPushToken) {
    return 'Not registered';
  }
  if (!device.pushEnabled) {
    return 'Registered (paused)';
  }
  return 'Registered';
}

export function getOwnerInitials(
  user: { firstName: string; lastName: string } | null
): string {
  if (!user) return 'CR';
  const first = user.firstName.trim().charAt(0).toUpperCase();
  const last = user.lastName.trim().charAt(0).toUpperCase();
  const combined = `${first}${last}`.trim();
  return combined.length > 0 ? combined : 'CR';
}

export function describeOperationalError(
  error: unknown,
  isOnline: boolean,
  fallback: string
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
