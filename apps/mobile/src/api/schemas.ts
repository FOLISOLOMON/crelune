/**
 * CRELUNE Mobile — Strict Zod Validators for Backend API Payloads
 *
 * Ensures every JSON response received over HTTPS is strictly validated at the
 * mobile client boundary before entering SecureStore, React Query cache, or UI.
 * Zero `z.any()` escape hatches.
 */

import {
  ALLOWED_MEMBER_PHOTO_MIME_TYPES,
  BIRTHDAY_PREP_STATUSES,
  CAPTION_TEMPLATE_CATEGORIES,
  DESIGN_CATEGORIES,
  DESIGN_JOB_STATUSES,
  DESIGN_PRIORITIES,
  EVENT_CATEGORIES,
  EVENT_MATERIAL_STATUSES,
  EVENT_MATERIAL_TYPES,
  EVENT_STATUSES,
  EXPORT_FILE_FORMATS,
  MOBILE_ACCESS_TOKEN_WIRE_PREFIX,
  MOBILE_PLATFORMS,
  MOBILE_REFRESH_TOKEN_REGEX,
  SUPPORTED_LEAP_DAY_POLICIES,
  type BatchCreateBirthdayFlyersResult,
  type BirthdayCalendarMemberItem,
  type BirthdayOverviewResponse,
  type BirthdaySyncSummary,
  type CaptionTemplateDto,
  type DashboardSnapshotResponse,
  type DesignJobDetail,
  type DesignJobSummary,
  type DuplicateCandidateSummary,
  type EventDetail,
  type EventLinkedDesignJobSummary,
  type EventListResponse,
  type EventMaterialItem,
  type EventMaterialsProgressSummary,
  type EventSummary,
  type ExportRecordSummary,
  type FlyerGalleryItem,
  type FlyerGalleryResponse,
  type LinkedEventSummary,
  type MemberDetail,
  type MemberDirectoryItem,
  type MemberPaginationMeta,
  type MemberPhotoSummary,
  type MobileAuthSessionResponse,
  type MobileDeviceSummary,
  type NotificationItem,
  type NotificationListResponse,
  type NotificationPreferencesDto,
  type OwnerBirthdayPreferencesDto,
} from '@crelune/shared';
import { z } from 'zod';

const isoDateTimeString = z.string().min(10).max(64);
const isoDateOnlyString = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

// ---------------------------------------------------------------------------
// Auth & Mobile Devices
// ---------------------------------------------------------------------------

export const mobileDeviceSummarySchema: z.ZodType<MobileDeviceSummary> = z.object({
  id: z.string().min(1),
  platform: z.enum(MOBILE_PLATFORMS),
  deviceName: z.string().nullable(),
  osVersion: z.string().nullable(),
  appVersion: z.string().nullable(),
  hasPushToken: z.boolean(),
  pushPermissionStatus: z.string().nullable(),
  pushEnabled: z.boolean(),
  status: z.enum(['ACTIVE', 'REVOKED']),
  activeSessionCount: z.number().int().min(0),
  lastSeenAt: isoDateTimeString,
  revokedAt: isoDateTimeString.nullable(),
  revocationReason: z.string().nullable(),
  createdAt: isoDateTimeString,
});

export const mobileAuthUserSchema = z.object({
  id: z.string().min(1),
  email: z.string().email(),
  firstName: z.string().min(1),
  lastName: z.string().min(1),
  role: z.string().min(1),
  organisationId: z.string().min(1),
  organisationName: z.string().min(1),
  timezone: z.string().min(1),
});

export const mobileAuthSessionResponseSchema: z.ZodType<MobileAuthSessionResponse> =
  z.object({
    accessToken: z
      .string()
      .refine(
        (v) => v.startsWith(`${MOBILE_ACCESS_TOKEN_WIRE_PREFIX}.`),
        'Invalid mobile access token format.'
      ),
    accessTokenExpiresAt: isoDateTimeString,
    refreshToken: z.string().regex(MOBILE_REFRESH_TOKEN_REGEX),
    refreshTokenExpiresAt: isoDateTimeString,
    tokenType: z.literal('Bearer'),
    device: mobileDeviceSummarySchema,
    user: mobileAuthUserSchema,
  });

export const mobileLogoutResponseSchema = z.object({
  success: z.boolean(),
  revokedSessions: z.number().int().min(0),
});

export const authMeResponseSchema = z.object({
  authenticated: z.literal(true),
  authMethod: z.enum(['cookie', 'mobile_bearer']).optional(),
  deviceId: z.string().optional(),
  user: z.object({
    userId: z.string().min(1),
    email: z.string().email(),
    firstName: z.string().min(1),
    lastName: z.string().min(1),
    role: z.string().min(1),
    organisationId: z.string().min(1),
    organisationName: z.string().min(1),
  }),
});

export const mobileDevicesListResponseSchema = z.object({
  devices: z.array(mobileDeviceSummarySchema),
  currentDeviceId: z.string().nullable(),
});

export const revokeMobileDeviceResponseSchema = z.object({
  device: mobileDeviceSummarySchema,
});

// ---------------------------------------------------------------------------
// Members & Photos
// ---------------------------------------------------------------------------

export const paginationMetaSchema: z.ZodType<MemberPaginationMeta> = z.object({
  page: z.number().int().min(1),
  limit: z.number().int().min(1),
  total: z.number().int().min(0),
  totalPages: z.number().int().min(0),
  hasNextPage: z.boolean(),
  hasPreviousPage: z.boolean(),
});

export const memberDirectoryItemSchema: z.ZodType<MemberDirectoryItem> = z.object({
  id: z.string().min(1),
  fullName: z.string().min(1),
  preferredName: z.string().nullable(),
  birthDay: z.number().int().min(1).max(31).nullable(),
  birthMonth: z.number().int().min(1).max(12).nullable(),
  birthYear: z.number().int().min(1900).max(2200).nullable(),
  phone: z.string().nullable(),
  email: z.string().nullable(),
  hasPhoto: z.boolean(),
  photoUpdatedAt: isoDateTimeString.nullable(),
  isActive: z.boolean(),
  archivedAt: isoDateTimeString.nullable(),
  createdAt: isoDateTimeString,
  updatedAt: isoDateTimeString,
});

export const memberDetailSchema: z.ZodType<MemberDetail> = z.object({
  id: z.string().min(1),
  fullName: z.string().min(1),
  preferredName: z.string().nullable(),
  birthDay: z.number().int().min(1).max(31).nullable(),
  birthMonth: z.number().int().min(1).max(12).nullable(),
  birthYear: z.number().int().min(1900).max(2200).nullable(),
  phone: z.string().nullable(),
  email: z.string().nullable(),
  notes: z.string().nullable(),
  hasPhoto: z.boolean(),
  photoUpdatedAt: isoDateTimeString.nullable(),
  isActive: z.boolean(),
  archivedAt: isoDateTimeString.nullable(),
  createdAt: isoDateTimeString,
  updatedAt: isoDateTimeString,
});

export const memberListResponseSchema = z.object({
  members: z.array(memberDirectoryItemSchema),
  pagination: paginationMetaSchema,
});

export const memberDetailResponseSchema = z.object({
  member: memberDetailSchema,
});

export const memberArchiveRestoreResponseSchema = z.object({
  member: memberDetailSchema,
  changed: z.boolean(),
});

export const memberPhotoSummarySchema: z.ZodType<MemberPhotoSummary> = z.object({
  url: z.string().min(1),
  mimeType: z.enum(ALLOWED_MEMBER_PHOTO_MIME_TYPES),
  byteSize: z.number().int().min(1),
  width: z.number().int().min(1),
  height: z.number().int().min(1),
  updatedAt: isoDateTimeString,
});

export const memberPhotoUploadResponseSchema = z.object({
  member: memberDetailSchema,
  photo: memberPhotoSummarySchema,
});

export const memberPhotoDeleteResponseSchema = z.object({
  member: memberDetailSchema,
  removed: z.boolean(),
});

export const duplicateCandidateSummarySchema: z.ZodType<DuplicateCandidateSummary> =
  z.object({
    id: z.string().min(1),
    fullName: z.string().min(1),
    preferredName: z.string().nullable(),
    birthMonth: z.number().int().min(1).max(12).nullable(),
    birthDay: z.number().int().min(1).max(31).nullable(),
    isArchived: z.boolean(),
    matchReason: z.enum(['PHONE', 'NAME', 'PHONE_AND_NAME']),
  });

export const duplicateMemberConflictSchema = z.object({
  error: z.string(),
  code: z.literal('POTENTIAL_DUPLICATE_MEMBER'),
  requiresConfirmation: z.literal(true),
  duplicateCandidates: z.array(duplicateCandidateSummarySchema),
});

// ---------------------------------------------------------------------------
// Birthdays & Notifications
// ---------------------------------------------------------------------------

export const birthdayCalendarMemberItemSchema: z.ZodType<BirthdayCalendarMemberItem> =
  z.object({
    memberId: z.string().min(1),
    fullName: z.string().min(1),
    preferredName: z.string().nullable(),
    birthDay: z.number().int().min(1).max(31),
    birthMonth: z.number().int().min(1).max(12),
    birthYear: z.number().int().min(1900).max(2200).nullable(),
    hasPhoto: z.boolean(),
    photoUpdatedAt: isoDateTimeString.nullable(),
    targetYear: z.number().int().min(2000).max(2200),
    celebratedDateIso: isoDateOnlyString,
    celebratedMonth: z.number().int().min(1).max(12),
    celebratedDay: z.number().int().min(1).max(31),
    daysUntil: z.number().int(),
    isToday: z.boolean(),
    isLeapDayAdjusted: z.boolean(),
    prepId: z.string().nullable(),
    prepStatus: z.enum(BIRTHDAY_PREP_STATUSES),
    prepNotes: z.string().nullable(),
    designJobId: z.string().nullable(),
    designJobTitle: z.string().nullable(),
    designJobStatus: z.enum(DESIGN_JOB_STATUSES).nullable(),
  });

export const birthdayOverviewCountsSchema = z.object({
  totalWithBirthday: z.number().int().min(0),
  todayCount: z.number().int().min(0),
  weekCount: z.number().int().min(0),
  monthCount: z.number().int().min(0),
  upcomingCount: z.number().int().min(0),
  awaitingPrepCount: z.number().int().min(0),
  missingPhotoUpcomingCount: z.number().int().min(0).optional(),
});

export const batchCreateBirthdayFlyersResultSchema: z.ZodType<BatchCreateBirthdayFlyersResult> =
  z.object({
    scope: z.enum(['upcoming30d', 'month']),
    eligibleCount: z.number().int().min(0),
    createdCount: z.number().int().min(0),
    skippedExistingCount: z.number().int().min(0),
    missingPhotoCount: z.number().int().min(0),
    createdJobIds: z.array(z.string().min(1)),
  });

export const batchCreateBirthdayFlyersResponseSchema = z.object({
  result: batchCreateBirthdayFlyersResultSchema,
});

export const ownerBirthdayPreferencesSchema: z.ZodType<OwnerBirthdayPreferencesDto> =
  z.object({
    timezone: z.string().min(1),
    leapDayPolicy: z.enum(SUPPORTED_LEAP_DAY_POLICIES),
    birthdayReminderDays: z.array(z.number().int().min(0).max(365)),
  });

export const birthdayOverviewResponseSchema: z.ZodType<BirthdayOverviewResponse> =
  z.object({
    timezone: z.string().min(1),
    leapDayPolicy: z.enum(SUPPORTED_LEAP_DAY_POLICIES),
    todayIso: isoDateOnlyString,
    selectedMonth: z.number().int().min(1).max(12),
    selectedYear: z.number().int().min(1900).max(2200),
    preferences: ownerBirthdayPreferencesSchema,
    counts: birthdayOverviewCountsSchema,
    today: z.array(birthdayCalendarMemberItemSchema),
    thisWeek: z.array(birthdayCalendarMemberItemSchema),
    thisMonth: z.array(birthdayCalendarMemberItemSchema),
    upcoming: z.array(birthdayCalendarMemberItemSchema),
    monthEntries: z.array(birthdayCalendarMemberItemSchema),
  });

export const birthdaySyncSummarySchema: z.ZodType<BirthdaySyncSummary> = z.object({
  schedulesCreated: z.number().int().min(0),
  schedulesUpdated: z.number().int().min(0),
  schedulesCancelled: z.number().int().min(0),
  preparationsSynced: z.number().int().min(0),
  remindersDue: z.number().int().min(0),
  notificationsCreated: z.number().int().min(0),
  remindersSkipped: z.number().int().min(0),
  remindersFailed: z.number().int().min(0),
  unreadNotificationCount: z.number().int().min(0),
});

export const birthdayPrepUpdateResponseSchema = z.object({
  preparation: z.object({
    id: z.string().min(1),
    memberId: z.string().min(1),
    targetYear: z.number().int(),
    status: z.enum(BIRTHDAY_PREP_STATUSES),
    notes: z.string().nullable(),
    statusUpdatedAt: isoDateTimeString,
  }),
});

export const birthdayPreferencesUpdateResponseSchema = z.object({
  preferences: ownerBirthdayPreferencesSchema,
  reconciliation: birthdaySyncSummarySchema,
});

export const notificationItemSchema: z.ZodType<NotificationItem> = z.object({
  id: z.string().min(1),
  memberId: z.string().nullable(),
  eventId: z.string().nullable().optional(),
  birthdayReminderId: z.string().nullable(),
  type: z.enum(['BIRTHDAY_REMINDER', 'EVENT_REMINDER', 'SYSTEM']),
  title: z.string(),
  body: z.string(),
  href: z.string().nullable(),
  isRead: z.boolean(),
  readAt: isoDateTimeString.nullable(),
  createdAt: isoDateTimeString,
});

export const notificationListResponseSchema: z.ZodType<NotificationListResponse> =
  z.object({
    notifications: z.array(notificationItemSchema),
    unreadCount: z.number().int().min(0),
    pagination: paginationMetaSchema,
  });

export const notificationMarkReadResponseSchema = z.object({
  notification: notificationItemSchema,
  changed: z.boolean(),
});

export const notificationReadAllResponseSchema = z.object({
  markedCount: z.number().int().min(0),
});

export const notificationPreferencesDtoSchema: z.ZodType<NotificationPreferencesDto> =
  z.object({
    pushNotificationsEnabled: z.boolean(),
    pushBirthdayReminders: z.boolean(),
    pushDesignUpdates: z.boolean(),
  });

export const notificationPreferencesResponseSchema = z.object({
  preferences: notificationPreferencesDtoSchema,
});

// ---------------------------------------------------------------------------
// Designs & Finished Flyer Exports
// ---------------------------------------------------------------------------

export const linkedMemberSummarySchema = z.object({
  id: z.string().min(1),
  fullName: z.string().min(1),
  preferredName: z.string().nullable(),
  hasPhoto: z.boolean(),
  photoUpdatedAt: isoDateTimeString.nullable(),
  isActive: z.boolean(),
});

export const linkedEventSummarySchema: z.ZodType<LinkedEventSummary> = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  category: z.enum(EVENT_CATEGORIES),
  status: z.enum(EVENT_STATUSES),
  startDate: isoDateOnlyString,
  endDate: isoDateOnlyString.nullable(),
  startTime: z.string().nullable(),
  location: z.string().nullable(),
  isActive: z.boolean(),
});

export const designJobSummarySchema: z.ZodType<DesignJobSummary> = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  category: z.enum(DESIGN_CATEGORIES),
  status: z.enum(DESIGN_JOB_STATUSES),
  priority: z.enum(DESIGN_PRIORITIES),
  memberId: z.string().nullable(),
  member: linkedMemberSummarySchema.nullable(),
  eventId: z.string().nullable().optional(),
  event: linkedEventSummarySchema.nullable().optional(),
  birthdayTargetYear: z.number().int().nullable(),
  targetPlatform: z.string().nullable(),
  dimensions: z.string().nullable(),
  dueDate: isoDateOnlyString.nullable(),
  approvedAt: isoDateTimeString.nullable(),
  exportedAt: isoDateTimeString.nullable(),
  publishedAt: isoDateTimeString.nullable(),
  cancelledAt: isoDateTimeString.nullable(),
  createdAt: isoDateTimeString,
  updatedAt: isoDateTimeString,
});

export const designJobHistoryEntrySchema = z.object({
  id: z.string().min(1),
  previousStatus: z.enum(DESIGN_JOB_STATUSES).nullable(),
  newStatus: z.enum(DESIGN_JOB_STATUSES),
  note: z.string().nullable(),
  changedByName: z.string().nullable(),
  createdAt: isoDateTimeString,
});

export const designJobDetailSchema: z.ZodType<DesignJobDetail> = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  category: z.enum(DESIGN_CATEGORIES),
  status: z.enum(DESIGN_JOB_STATUSES),
  priority: z.enum(DESIGN_PRIORITIES),
  memberId: z.string().nullable(),
  member: linkedMemberSummarySchema.nullable(),
  eventId: z.string().nullable().optional(),
  event: linkedEventSummarySchema.nullable().optional(),
  birthdayTargetYear: z.number().int().nullable(),
  targetPlatform: z.string().nullable(),
  dimensions: z.string().nullable(),
  dueDate: isoDateOnlyString.nullable(),
  approvedAt: isoDateTimeString.nullable(),
  exportedAt: isoDateTimeString.nullable(),
  publishedAt: isoDateTimeString.nullable(),
  cancelledAt: isoDateTimeString.nullable(),
  createdAt: isoDateTimeString,
  updatedAt: isoDateTimeString,
  requiredText: z.string().nullable(),
  referenceNotes: z.string().nullable(),
  notes: z.string().nullable(),
  history: z.array(designJobHistoryEntrySchema),
});

export const designJobStatusCountsSchema = z.object({
  DRAFT: z.number().int().min(0),
  PENDING: z.number().int().min(0),
  IN_PROGRESS: z.number().int().min(0),
  AWAITING_REVIEW: z.number().int().min(0),
  APPROVED: z.number().int().min(0),
  EXPORTED: z.number().int().min(0),
  PUBLISHED: z.number().int().min(0),
  CANCELLED: z.number().int().min(0),
});

export const designJobListResponseSchema = z.object({
  jobs: z.array(designJobSummarySchema),
  pagination: paginationMetaSchema,
  statusCounts: designJobStatusCountsSchema,
});

export const designJobDetailResponseSchema = z.object({
  job: designJobDetailSchema,
});

export const exportRecordSummarySchema: z.ZodType<ExportRecordSummary> = z.object({
  id: z.string().min(1),
  designJobId: z.string().min(1),
  format: z.enum(EXPORT_FILE_FORMATS),
  mimeType: z.string().min(1),
  byteSize: z.number().int().min(0),
  sha256: z.string().min(1),
  widthPx: z.number().int().nullable(),
  heightPx: z.number().int().nullable(),
  resolutionDpi: z.number().int().nullable(),
  isApprovedForPublish: z.boolean(),
  ownerApprovedAt: isoDateTimeString.nullable(),
  publishedAt: isoDateTimeString.nullable(),
  variantLabel: z.string().nullable().optional(),
  revisionNote: z.string().nullable().optional(),
  isFinal: z.boolean().optional(),
  createdAt: isoDateTimeString,
});

export const flyerGalleryItemSchema: z.ZodType<FlyerGalleryItem> = z.object({
  exportId: z.string().min(1),
  designJobId: z.string().min(1),
  jobTitle: z.string().min(1),
  category: z.enum(DESIGN_CATEGORIES),
  jobStatus: z.enum(DESIGN_JOB_STATUSES),
  memberId: z.string().nullable(),
  memberName: z.string().nullable(),
  eventId: z.string().nullable(),
  eventTitle: z.string().nullable(),
  format: z.enum(EXPORT_FILE_FORMATS),
  mimeType: z.string().min(1),
  byteSize: z.number().int().min(0),
  widthPx: z.number().int().nullable(),
  heightPx: z.number().int().nullable(),
  variantLabel: z.string().nullable(),
  revisionNote: z.string().nullable(),
  isFinal: z.boolean(),
  isApprovedForPublish: z.boolean(),
  createdAt: isoDateTimeString,
});

export const flyerGalleryResponseSchema: z.ZodType<FlyerGalleryResponse> = z.object({
  items: z.array(flyerGalleryItemSchema),
  pagination: paginationMetaSchema,
});

export const captionTemplateDtoSchema: z.ZodType<CaptionTemplateDto> = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  category: z.enum(CAPTION_TEMPLATE_CATEGORIES),
  body: z.string().min(1),
  isDefault: z.boolean(),
  createdAt: isoDateTimeString,
  updatedAt: isoDateTimeString,
});

export const captionTemplatesListResponseSchema = z.object({
  templates: z.array(captionTemplateDtoSchema),
});

export const designExportsListResponseSchema = z.object({
  exports: z.array(exportRecordSummarySchema),
});

export const exportApprovalResponseSchema = z.object({
  exportRecord: exportRecordSummarySchema,
});

// ---------------------------------------------------------------------------
// Stage 7.4 — Programmes & Events
// ---------------------------------------------------------------------------

export const eventMaterialsProgressSchema: z.ZodType<EventMaterialsProgressSummary> =
  z.object({
    total: z.number().int().min(0),
    readyCount: z.number().int().min(0),
    publishedCount: z.number().int().min(0),
    inProgressCount: z.number().int().min(0),
    pendingCount: z.number().int().min(0),
    skippedCount: z.number().int().min(0),
    activeCount: z.number().int().min(0),
    allActiveReady: z.boolean(),
  });

export const eventLinkedDesignJobSchema: z.ZodType<EventLinkedDesignJobSummary> =
  z.object({
    id: z.string().min(1),
    title: z.string().min(1),
    category: z.enum(DESIGN_CATEGORIES),
    status: z.enum(DESIGN_JOB_STATUSES),
    priority: z.enum(DESIGN_PRIORITIES),
    dueDate: isoDateOnlyString.nullable(),
    approvedAt: isoDateTimeString.nullable(),
    exportedAt: isoDateTimeString.nullable(),
    publishedAt: isoDateTimeString.nullable(),
  });

export const eventMaterialItemSchema: z.ZodType<EventMaterialItem> = z.object({
  id: z.string().min(1),
  eventId: z.string().min(1),
  title: z.string().min(1),
  materialType: z.enum(EVENT_MATERIAL_TYPES),
  status: z.enum(EVENT_MATERIAL_STATUSES),
  effectiveStatus: z.enum(EVENT_MATERIAL_STATUSES),
  dueDate: isoDateOnlyString.nullable(),
  notes: z.string().nullable(),
  sortOrder: z.number().int().min(0),
  designJobId: z.string().nullable(),
  designJob: eventLinkedDesignJobSchema.nullable(),
  createdAt: isoDateTimeString,
  updatedAt: isoDateTimeString,
});

export const eventSummarySchema: z.ZodType<EventSummary> = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  category: z.enum(EVENT_CATEGORIES),
  status: z.enum(EVENT_STATUSES),
  startDate: isoDateOnlyString,
  endDate: isoDateOnlyString.nullable(),
  startTime: z.string().nullable(),
  location: z.string().nullable(),
  theme: z.string().nullable(),
  isActive: z.boolean(),
  archivedAt: isoDateTimeString.nullable(),
  completedAt: isoDateTimeString.nullable(),
  cancelledAt: isoDateTimeString.nullable(),
  materialsProgress: eventMaterialsProgressSchema,
  designJobsCount: z.number().int().min(0),
  daysUntil: z.number().int().nullable(),
  createdAt: isoDateTimeString,
  updatedAt: isoDateTimeString,
});

export const eventDetailSchema: z.ZodType<EventDetail> = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  category: z.enum(EVENT_CATEGORIES),
  status: z.enum(EVENT_STATUSES),
  startDate: isoDateOnlyString,
  endDate: isoDateOnlyString.nullable(),
  startTime: z.string().nullable(),
  location: z.string().nullable(),
  theme: z.string().nullable(),
  description: z.string().nullable(),
  notes: z.string().nullable(),
  isActive: z.boolean(),
  archivedAt: isoDateTimeString.nullable(),
  completedAt: isoDateTimeString.nullable(),
  cancelledAt: isoDateTimeString.nullable(),
  materialsProgress: eventMaterialsProgressSchema,
  designJobsCount: z.number().int().min(0),
  daysUntil: z.number().int().nullable(),
  materials: z.array(eventMaterialItemSchema),
  designJobs: z.array(eventLinkedDesignJobSchema),
  createdAt: isoDateTimeString,
  updatedAt: isoDateTimeString,
});

export const eventListResponseSchema: z.ZodType<EventListResponse> = z.object({
  todayIso: isoDateOnlyString,
  events: z.array(eventSummarySchema),
  pagination: paginationMetaSchema,
  counts: z.object({
    upcomingCount: z.number().int().min(0),
    inProgressCount: z.number().int().min(0),
    completedCount: z.number().int().min(0),
    pastCount: z.number().int().min(0),
    archivedCount: z.number().int().min(0),
  }),
});

export const eventDetailResponseSchema = z.object({
  event: eventDetailSchema,
});

export const eventMaterialResponseSchema = z.object({
  material: eventMaterialItemSchema,
});

export const eventMaterialDeleteResponseSchema = z.object({
  deleted: z.boolean(),
});

export const eventCreateDesignResponseSchema = z.object({
  material: eventMaterialItemSchema,
  designJobId: z.string().min(1),
});

export const eventSyncRemindersResponseSchema = z.object({
  scheduledCount: z.number().int().min(0),
  sentCount: z.number().int().min(0),
  skippedCount: z.number().int().min(0),
});

// ---------------------------------------------------------------------------
// Dashboard Snapshot (Strict — zero z.any())
// ---------------------------------------------------------------------------

export const dashboardSnapshotResponseSchema: z.ZodType<DashboardSnapshotResponse> =
  z.object({
    activeMembersCount: z.number().int().min(0),
    birthdayCounts: birthdayOverviewCountsSchema,
    upcomingBirthdays: z.array(birthdayCalendarMemberItemSchema),
    unreadNotificationsCount: z.number().int().min(0),
    recentNotifications: z.array(notificationItemSchema),
    activeDesignJobsCount: z.number().int().min(0),
    awaitingReviewCount: z.number().int().min(0),
    recentDesignJobs: z.array(designJobSummarySchema),
    dbHealth: z.object({
      connected: z.boolean(),
      latencyMs: z.number().optional(),
    }),
  });

// ---------------------------------------------------------------------------
// Error Body
// ---------------------------------------------------------------------------

export const apiErrorBodySchema = z
  .object({
    error: z.string().optional(),
    code: z.string().optional(),
    requiresConfirmation: z.boolean().optional(),
    duplicateCandidates: z.array(duplicateCandidateSummarySchema).optional(),
    currentStatus: z.string().optional(),
    attemptedStatus: z.string().optional(),
    issues: z
      .array(
        z.object({
          path: z.union([z.string(), z.array(z.union([z.string(), z.number()]))]).optional(),
          message: z.string(),
        })
      )
      .optional(),
  })
  .passthrough();

export type ApiErrorBody = z.infer<typeof apiErrorBodySchema>;
