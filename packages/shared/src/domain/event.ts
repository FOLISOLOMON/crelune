/**
 * CRELUNE — Programmes & Events Domain Rules (Milestone 7)
 *
 * Aligns with PRODUCT_MASTER_SPECIFICATION.md Module 8 and Product Owner
 * decisions: linked Design Jobs mark EventMaterials `READY` upon reaching
 * `APPROVED` or `EXPORTED`, while keeping `PUBLISHED` explicitly distinct.
 */

import type { DesignCategory, DesignJobStatus } from './design-job.js';

export const EVENT_CATEGORIES = [
  'SUNDAY_SERVICE',
  'PRAYER_MEETING',
  'CONFERENCE',
  'SPECIAL_PROGRAMME',
  'YOUTH_PROGRAMME',
  'OUTREACH',
  'OTHER',
] as const;

export type EventCategory = (typeof EVENT_CATEGORIES)[number];

export const EVENT_CATEGORY_LABELS: Record<EventCategory, string> = {
  SUNDAY_SERVICE: 'Sunday Service',
  PRAYER_MEETING: 'Prayer Meeting',
  CONFERENCE: 'Conference',
  SPECIAL_PROGRAMME: 'Special Programme',
  YOUTH_PROGRAMME: 'Youth Programme',
  OUTREACH: 'Outreach',
  OTHER: 'Other',
};

export const EVENT_STATUSES = [
  'UPCOMING',
  'IN_PROGRESS',
  'COMPLETED',
  'CANCELLED',
] as const;

export type EventStatus = (typeof EVENT_STATUSES)[number];

export const EVENT_STATUS_LABELS: Record<EventStatus, string> = {
  UPCOMING: 'Upcoming',
  IN_PROGRESS: 'In Progress',
  COMPLETED: 'Completed',
  CANCELLED: 'Cancelled',
};

export const EVENT_MATERIAL_TYPES = [
  'PROGRAMME_FLYER',
  'ANNOUNCEMENT_SLIDE',
  'PROJECTION_ASSET',
  'SOCIAL_MEDIA_GRAPHIC',
  'SERVICE_BANNER',
  'INVITATION_CARD',
  'OTHER',
] as const;

export type EventMaterialType = (typeof EVENT_MATERIAL_TYPES)[number];

export const EVENT_MATERIAL_TYPE_LABELS: Record<EventMaterialType, string> = {
  PROGRAMME_FLYER: 'Programme Flyer',
  ANNOUNCEMENT_SLIDE: 'Announcement Slide',
  PROJECTION_ASSET: 'Projection Asset',
  SOCIAL_MEDIA_GRAPHIC: 'Social Media Graphic',
  SERVICE_BANNER: 'Service Banner',
  INVITATION_CARD: 'Invitation Card',
  OTHER: 'Other Material',
};

export const EVENT_MATERIAL_DEFAULT_DESIGN_CATEGORY: Record<
  EventMaterialType,
  DesignCategory
> = {
  PROGRAMME_FLYER: 'CHURCH_PROGRAMME_FLYER',
  ANNOUNCEMENT_SLIDE: 'EVENT_ANNOUNCEMENT',
  PROJECTION_ASSET: 'SPECIAL_EVENT_ARTWORK',
  SOCIAL_MEDIA_GRAPHIC: 'SOCIAL_MEDIA_GRAPHIC',
  SERVICE_BANNER: 'SERVICE_FLYER',
  INVITATION_CARD: 'SPECIAL_EVENT_ARTWORK',
  OTHER: 'GENERAL_GRAPHIC_DESIGN',
};

export const EVENT_MATERIAL_STATUSES = [
  'PENDING',
  'IN_PROGRESS',
  'READY',
  'PUBLISHED',
  'SKIPPED',
] as const;

export type EventMaterialStatus = (typeof EVENT_MATERIAL_STATUSES)[number];

export const EVENT_MATERIAL_STATUS_LABELS: Record<EventMaterialStatus, string> = {
  PENDING: 'Pending',
  IN_PROGRESS: 'In Progress',
  READY: 'Ready',
  PUBLISHED: 'Published',
  SKIPPED: 'Skipped',
};

/**
 * Derives an EventMaterial's readiness state from a linked DesignJob's lifecycle.
 * APPROVED and EXPORTED mark the material READY; only explicit DesignJob PUBLICATION
 * advances the material to PUBLISHED.
 */
export function deriveEventMaterialStatusFromDesignJob(
  designJobStatus: DesignJobStatus
): EventMaterialStatus {
  switch (designJobStatus) {
    case 'PUBLISHED':
      return 'PUBLISHED';
    case 'APPROVED':
    case 'EXPORTED':
      return 'READY';
    case 'IN_PROGRESS':
    case 'AWAITING_REVIEW':
      return 'IN_PROGRESS';
    case 'CANCELLED':
      return 'SKIPPED';
    case 'DRAFT':
    case 'PENDING':
    default:
      return 'PENDING';
  }
}

export function resolveEffectiveEventMaterialStatus(
  manualStatus: EventMaterialStatus,
  linkedDesignJobStatus?: DesignJobStatus | null
): EventMaterialStatus {
  if (linkedDesignJobStatus) {
    return deriveEventMaterialStatusFromDesignJob(linkedDesignJobStatus);
  }
  return manualStatus;
}

export interface EventMaterialsProgressSummary {
  total: number;
  readyCount: number;
  publishedCount: number;
  inProgressCount: number;
  pendingCount: number;
  skippedCount: number;
  activeCount: number;
  allActiveReady: boolean;
}

export function computeEventMaterialsProgress(
  materials: readonly { effectiveStatus: EventMaterialStatus }[]
): EventMaterialsProgressSummary {
  let readyCount = 0;
  let publishedCount = 0;
  let inProgressCount = 0;
  let pendingCount = 0;
  let skippedCount = 0;

  for (const item of materials) {
    switch (item.effectiveStatus) {
      case 'READY':
        readyCount += 1;
        break;
      case 'PUBLISHED':
        publishedCount += 1;
        break;
      case 'IN_PROGRESS':
        inProgressCount += 1;
        break;
      case 'PENDING':
        pendingCount += 1;
        break;
      case 'SKIPPED':
        skippedCount += 1;
        break;
    }
  }

  const total = materials.length;
  const activeCount = total - skippedCount;
  const completedReadyOrPublished = readyCount + publishedCount;

  return {
    total,
    readyCount,
    publishedCount,
    inProgressCount,
    pendingCount,
    skippedCount,
    activeCount,
    allActiveReady: activeCount > 0 && completedReadyOrPublished === activeCount,
  };
}
