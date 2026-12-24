/**
 * CRELUNE Mobile — Fail-Closed Notification & Deep-Link Route Resolver
 *
 * Validates every notification target or incoming deep-link payload before
 * navigating. Rejects external URLs, protocol-relative URLs, path traversal,
 * and unexpected schemes fail-closed.
 */

import {
  MOBILE_SAFE_ID_REGEX,
  mobileDeepLinkPayloadSchema,
  type NotificationItem,
} from '@crelune/shared';

export type SafeMobileRoute =
  | { pathname: '/members/[id]'; params: { id: string } }
  | { pathname: '/designs/[id]'; params: { id: string } }
  | { pathname: '/events/[id]'; params: { id: string } }
  | { pathname: '/events' }
  | { pathname: '/notifications' }
  | { pathname: '/(tabs)/calendar' }
  | { pathname: '/(tabs)/members' }
  | { pathname: '/(tabs)/designs' };

const SAFE_PATH_ID_PATTERN = /^[a-zA-Z0-9_-]{1,80}$/;

function isSafeInternalPath(href: string): boolean {
  const trimmed = href.trim();
  if (!trimmed.startsWith('/')) return false;
  if (trimmed.startsWith('//') || trimmed.startsWith('/\\')) return false;
  if (trimmed.includes('..') || trimmed.includes('\\')) return false;
  if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed)) return false;
  return true;
}

/**
 * Validates a structured v1 push/deep-link payload using `@crelune/shared`'s
 * strict discriminated union schema.
 */
export function resolveDeepLinkPayload(payload: unknown): SafeMobileRoute | null {
  const parsed = mobileDeepLinkPayloadSchema.safeParse(payload);
  if (!parsed.success) {
    return null;
  }

  switch (parsed.data.target) {
    case 'member':
      return { pathname: '/members/[id]', params: { id: parsed.data.memberId } };
    case 'design':
      return { pathname: '/designs/[id]', params: { id: parsed.data.designJobId } };
    case 'notifications':
      return { pathname: '/notifications' };
  }
}

/**
 * Parses an internal CRELUNE relative path (e.g., from `NotificationItem.href`)
 * into a safe, allowlisted Expo Router destination. Returns `null` fail-closed
 * for any external URL, traversal attempt, or unknown path.
 */
export function resolveSafeInternalHref(href: string | null | undefined): SafeMobileRoute | null {
  if (!href || !isSafeInternalPath(href)) {
    return null;
  }

  // Strip query/hash before matching exact allowlisted internal paths
  const cleanPath = href.trim().split(/[?#]/)[0] ?? '';

  const memberMatch = /^\/members\/([a-zA-Z0-9_-]{1,80})\/?$/.exec(cleanPath);
  if (memberMatch?.[1] && SAFE_PATH_ID_PATTERN.test(memberMatch[1])) {
    return { pathname: '/members/[id]', params: { id: memberMatch[1] } };
  }

  const designMatch = /^\/designs\/([a-zA-Z0-9_-]{1,80})\/?$/.exec(cleanPath);
  if (designMatch?.[1] && SAFE_PATH_ID_PATTERN.test(designMatch[1])) {
    return { pathname: '/designs/[id]', params: { id: designMatch[1] } };
  }

  const eventMatch = /^\/events\/([a-zA-Z0-9_-]{1,80})\/?$/.exec(cleanPath);
  if (eventMatch?.[1] && SAFE_PATH_ID_PATTERN.test(eventMatch[1])) {
    return { pathname: '/events/[id]', params: { id: eventMatch[1] } };
  }

  if (cleanPath === '/events') {
    return { pathname: '/events' };
  }

  if (cleanPath === '/birthdays' || cleanPath === '/calendar') {
    return { pathname: '/(tabs)/calendar' };
  }
  if (cleanPath === '/members') {
    return { pathname: '/(tabs)/members' };
  }
  if (cleanPath === '/designs') {
    return { pathname: '/(tabs)/designs' };
  }
  if (cleanPath === '/notifications') {
    return { pathname: '/notifications' };
  }

  return null;
}

/**
 * Resolves the safest contextual navigation target for an in-app NotificationItem.
 * Checks validated `href` first, then falls back to `memberId` if safe.
 */
export function resolveNotificationNavigation(
  item: Pick<NotificationItem, 'href' | 'memberId' | 'type'>
): SafeMobileRoute | null {
  if (item.href) {
    const fromHref = resolveSafeInternalHref(item.href);
    if (fromHref) {
      return fromHref;
    }
    // If `href` was supplied explicitly and failed validation (e.g. external URL),
    // fail closed rather than ignoring the untrusted target!
    return null;
  }

  if (item.memberId && MOBILE_SAFE_ID_REGEX.test(item.memberId)) {
    return { pathname: '/members/[id]', params: { id: item.memberId } };
  }

  if (item.type === 'BIRTHDAY_REMINDER' || item.type === 'EVENT_REMINDER') {
    return { pathname: '/(tabs)/calendar' };
  }

  return null;
}
