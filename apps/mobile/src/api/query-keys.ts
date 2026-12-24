/**
 * CRELUNE Mobile — Canonical React Query Key Taxonomy
 */

import type {
  BirthdayOverviewQuery,
  DesignJobListQuery,
  EventListQuery,
  MemberListQuery,
  NotificationListQuery,
  TemplateListQuery,
} from '@crelune/shared';

export const queryKeys = {
  dashboard: ['dashboard'] as const,
  ownerMe: ['auth', 'me'] as const,
  members: {
    all: ['members'] as const,
    lists: () => ['members', 'list'] as const,
    list: (filters: Partial<MemberListQuery>) =>
      ['members', 'list', filters] as const,
    details: () => ['members', 'detail'] as const,
    detail: (id: string) => ['members', 'detail', id] as const,
  },
  birthdays: {
    all: ['birthdays'] as const,
    overview: (params: Partial<BirthdayOverviewQuery>) =>
      ['birthdays', 'overview', params] as const,
  },
  designs: {
    all: ['designs'] as const,
    lists: () => ['designs', 'list'] as const,
    list: (filters: Partial<DesignJobListQuery>) =>
      ['designs', 'list', filters] as const,
    details: () => ['designs', 'detail'] as const,
    detail: (id: string) => ['designs', 'detail', id] as const,
    preparation: (id: string) => ['designs', 'preparation', id] as const,
  },
  notifications: {
    all: ['notifications'] as const,
    list: (params: Partial<NotificationListQuery>) =>
      ['notifications', 'list', params] as const,
  },
  templates: {
    all: ['templates'] as const,
    list: (params: Partial<TemplateListQuery> = {}) =>
      ['templates', 'list', params] as const,
  },
  settings: {
    notifications: ['settings', 'notifications'] as const,
    devices: ['settings', 'devices'] as const,
    agents: ['settings', 'agents'] as const,
  },
  events: {
    all: ['events'] as const,
    lists: () => ['events', 'list'] as const,
    list: (filters: Partial<EventListQuery> = {}) =>
      ['events', 'list', filters] as const,
    details: () => ['events', 'detail'] as const,
    detail: (id: string) => ['events', 'detail', id] as const,
  },
} as const;
