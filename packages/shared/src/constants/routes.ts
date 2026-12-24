/**
 * CRELUNE — Canonical Route Definitions
 */

import { NavItem } from '../types/navigation.js';

export const APP_ROUTES = {
  HOME: '/',
  LOGIN: '/login',
  LOGOUT: '/logout',
  DASHBOARD: '/',
  MEMBERS: '/members',
  BIRTHDAYS: '/birthdays',
  DESIGNS: '/designs',
  EVENTS: '/events',
  NOTIFICATIONS: '/notifications',
  SETTINGS: '/settings',
} as const;

export const PUBLIC_ROUTES = [APP_ROUTES.LOGIN, APP_ROUTES.LOGOUT] as const;

export const NAVIGATION_ITEMS: readonly NavItem[] = [
  {
    key: 'dashboard',
    label: 'Dashboard',
    href: APP_ROUTES.DASHBOARD,
    icon: 'layout-dashboard',
    description: 'Workspace overview, upcoming activity, and operations center',
  },
  {
    key: 'members',
    label: 'Members',
    href: APP_ROUTES.MEMBERS,
    icon: 'users',
    description: 'Member directory, contact details, and pastoral milestones',
  },
  {
    key: 'birthdays',
    label: 'Birthdays',
    href: APP_ROUTES.BIRTHDAYS,
    icon: 'cake',
    description: 'Birthday calendar, date-only records, and automated lead-time reminders',
  },
  {
    key: 'designs',
    label: 'Design Management',
    href: APP_ROUTES.DESIGNS,
    icon: 'palette',
    description: 'Flyer job queue, status pipeline, finished uploads, and publish approvals',
  },
  {
    key: 'events',
    label: 'Events & Programmes',
    href: APP_ROUTES.EVENTS,
    icon: 'calendar',
    description: 'Church event calendar, special programmes, and flyer links',
  },
  {
    key: 'notifications',
    label: 'Notifications',
    href: APP_ROUTES.NOTIFICATIONS,
    icon: 'bell',
    description: 'Reminder delivery history and channel alert preferences',
  },
  {
    key: 'settings',
    label: 'Settings',
    href: APP_ROUTES.SETTINGS,
    icon: 'settings',
    description: 'Workspace configuration, security credentials, and preferences',
  },
] as const;
