/**
 * CRELUNE Mobile — Semantic Status Color & Label Mappings
 *
 * Ensures consistent, accessible, non-color-only status pills across all tabs.
 * Enforces visible distinction between EXPORTED (info blue) and PUBLISHED (success green).
 */

import {
  BIRTHDAY_PREP_STATUS_LABELS,
  DESIGN_JOB_STATUS_LABELS,
  DESIGN_PRIORITY_LABELS,
  EVENT_MATERIAL_STATUS_LABELS,
  EVENT_STATUS_LABELS,
  type BirthdayPrepStatus,
  type DesignJobStatus,
  type DesignPriority,
  type EventMaterialStatus,
  type EventStatus,
} from '@crelune/shared';
import { colors } from '@/theme/tokens';

export type StatusTone =
  | 'neutral'
  | 'primary'
  | 'info'
  | 'warning'
  | 'success'
  | 'error';

export interface StatusToneStyle {
  bg: string;
  border: string;
  text: string;
  dot: string;
}

export const STATUS_TONE_PALETTE: Record<StatusTone, StatusToneStyle> = {
  neutral: {
    bg: colors.surface.muted,
    border: colors.border.DEFAULT,
    text: colors.text.primary,
    dot: colors.text.secondary,
  },
  primary: {
    bg: colors.primary.light,
    border: colors.lavender.light,
    text: colors.primary.DEFAULT,
    dot: colors.primary.DEFAULT,
  },
  info: {
    bg: colors.status.info.background,
    border: colors.status.info.border,
    text: colors.status.info.text,
    dot: colors.status.info.DEFAULT,
  },
  warning: {
    bg: colors.status.warning.background,
    border: colors.status.warning.border,
    text: colors.status.warning.text,
    dot: colors.status.warning.DEFAULT,
  },
  success: {
    bg: colors.status.success.background,
    border: colors.status.success.border,
    text: colors.status.success.text,
    dot: colors.status.success.DEFAULT,
  },
  error: {
    bg: colors.status.error.background,
    border: colors.status.error.border,
    text: colors.status.error.text,
    dot: colors.status.error.DEFAULT,
  },
};

export function getBirthdayPrepStatusMeta(status: BirthdayPrepStatus): {
  label: string;
  tone: StatusTone;
} {
  const label = BIRTHDAY_PREP_STATUS_LABELS[status];
  switch (status) {
    case 'UPCOMING':
      return { label, tone: 'neutral' };
    case 'PREPARATION_PENDING':
      return { label, tone: 'warning' };
    case 'DESIGN_IN_PROGRESS':
      return { label, tone: 'primary' };
    case 'AWAITING_APPROVAL':
      return { label, tone: 'info' };
    case 'PUBLISHED':
      return { label, tone: 'success' };
    case 'SKIPPED':
      return { label, tone: 'neutral' };
  }
}

export function getDesignJobStatusMeta(status: DesignJobStatus): {
  label: string;
  tone: StatusTone;
} {
  const label = DESIGN_JOB_STATUS_LABELS[status];
  switch (status) {
    case 'DRAFT':
      return { label, tone: 'neutral' };
    case 'PENDING':
      return { label, tone: 'warning' };
    case 'IN_PROGRESS':
      return { label, tone: 'primary' };
    case 'AWAITING_REVIEW':
      return { label, tone: 'warning' };
    case 'APPROVED':
      return { label, tone: 'primary' };
    case 'EXPORTED':
      return { label, tone: 'info' };
    case 'PUBLISHED':
      return { label, tone: 'success' };
    case 'CANCELLED':
      return { label, tone: 'error' };
  }
}

export function getDesignPriorityMeta(priority: DesignPriority): {
  label: string;
  tone: StatusTone;
} {
  const label = DESIGN_PRIORITY_LABELS[priority];
  switch (priority) {
    case 'LOW':
      return { label, tone: 'neutral' };
    case 'NORMAL':
      return { label, tone: 'neutral' };
    case 'HIGH':
      return { label, tone: 'warning' };
    case 'URGENT':
      return { label, tone: 'error' };
  }
}

export function getDeviceStatusMeta(status: 'ACTIVE' | 'REVOKED'): {
  label: string;
  tone: StatusTone;
} {
  if (status === 'ACTIVE') {
    return { label: 'Active', tone: 'success' };
  }
  return { label: 'Revoked', tone: 'error' };
}

export const getDeviceOrAgentStatusMeta = getDeviceStatusMeta;

export function getEventStatusMeta(status: EventStatus): {
  label: string;
  tone: StatusTone;
} {
  const label = EVENT_STATUS_LABELS[status];
  switch (status) {
    case 'UPCOMING':
      return { label, tone: 'primary' };
    case 'IN_PROGRESS':
      return { label, tone: 'warning' };
    case 'COMPLETED':
      return { label, tone: 'success' };
    case 'CANCELLED':
      return { label, tone: 'error' };
  }
}

export function getEventMaterialStatusMeta(status: EventMaterialStatus): {
  label: string;
  tone: StatusTone;
} {
  const label = EVENT_MATERIAL_STATUS_LABELS[status];
  switch (status) {
    case 'PENDING':
      return { label, tone: 'info' };
    case 'IN_PROGRESS':
      return { label, tone: 'warning' };
    case 'READY':
      return { label, tone: 'primary' };
    case 'PUBLISHED':
      return { label, tone: 'success' };
    case 'SKIPPED':
      return { label, tone: 'neutral' };
  }
}
