/**
 * CRELUNE — Programmes & Events Zod Contracts & DTOs (Milestone 7)
 */

import { z } from 'zod';
import {
  DESIGN_CATEGORIES,
  DESIGN_PRIORITIES,
  type DesignJobStatus,
} from '../domain/design-job.js';
import { parseCivilDateIso } from '../domain/birthday-date.js';
import {
  EVENT_CATEGORIES,
  EVENT_MATERIAL_STATUSES,
  EVENT_MATERIAL_TYPES,
  EVENT_STATUSES,
  type EventCategory,
  type EventMaterialStatus,
  type EventMaterialType,
  type EventMaterialsProgressSummary,
  type EventStatus,
} from '../domain/event.js';
import { memberIdParamSchema } from './member.js';

export const EVENT_TITLE_MAX_LENGTH = 160;
export const EVENT_DESCRIPTION_MAX_LENGTH = 4000;
export const EVENT_THEME_MAX_LENGTH = 200;
export const EVENT_LOCATION_MAX_LENGTH = 200;
export const EVENT_NOTES_MAX_LENGTH = 4000;
export const EVENT_MATERIAL_TITLE_MAX_LENGTH = 160;
export const EVENT_MATERIAL_NOTES_MAX_LENGTH = 1000;
export const EVENT_LIST_DEFAULT_LIMIT = 25;
export const EVENT_LIST_MAX_LIMIT = 100;

export const EVENT_START_TIME_REGEX = /^([01]\d|2[0-3]):[0-5]\d$/;

export const eventIdParamSchema = memberIdParamSchema;
export const eventMaterialIdParamSchema = memberIdParamSchema;

function preprocessOptionalTrimmedString(maxLength: number, fieldLabel: string) {
  return z.preprocess(
    (val) => {
      if (val === undefined) return undefined;
      if (val === null) return null;
      if (typeof val === 'string') {
        const trimmed = val.trim();
        return trimmed.length === 0 ? null : trimmed;
      }
      return val;
    },
    z
      .string()
      .max(maxLength, `${fieldLabel} must not exceed ${maxLength} characters`)
      .nullable()
      .optional()
  );
}

function makeCivilDateSchema(fieldLabel: string) {
  return z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, `${fieldLabel} must use YYYY-MM-DD format`)
    .refine((value) => {
      try {
        parseCivilDateIso(value);
        return true;
      } catch {
        return false;
      }
    }, `${fieldLabel} is not a valid calendar date`);
}

const requiredStartDateSchema = makeCivilDateSchema('Start date');

const optionalEndDateSchema = z.preprocess(
  (val) => {
    if (val === undefined) return undefined;
    if (val === null) return null;
    if (typeof val === 'string') {
      const trimmed = val.trim();
      return trimmed.length === 0 ? null : trimmed;
    }
    return val;
  },
  makeCivilDateSchema('End date').nullable().optional()
);

const optionalStartTimeSchema = z.preprocess(
  (val) => {
    if (val === undefined) return undefined;
    if (val === null) return null;
    if (typeof val === 'string') {
      const trimmed = val.trim();
      return trimmed.length === 0 ? null : trimmed;
    }
    return val;
  },
  z
    .string()
    .regex(
      EVENT_START_TIME_REGEX,
      'Start time must use 24-hour HH:MM format (e.g. 09:30)'
    )
    .nullable()
    .optional()
);

const optionalLinkedIdSchema = z.preprocess(
  (val) => {
    if (val === undefined) return undefined;
    if (val === null || val === '') return null;
    return val;
  },
  memberIdParamSchema.nullable().optional()
);

export const createEventSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(1, 'Event title is required')
      .max(
        EVENT_TITLE_MAX_LENGTH,
        `Event title must not exceed ${EVENT_TITLE_MAX_LENGTH} characters`
      ),
    category: z.enum(EVENT_CATEGORIES).default('SPECIAL_PROGRAMME'),
    status: z.enum(EVENT_STATUSES).default('UPCOMING'),
    startDate: requiredStartDateSchema,
    endDate: optionalEndDateSchema,
    startTime: optionalStartTimeSchema,
    location: preprocessOptionalTrimmedString(
      EVENT_LOCATION_MAX_LENGTH,
      'Location'
    ),
    theme: preprocessOptionalTrimmedString(EVENT_THEME_MAX_LENGTH, 'Theme'),
    description: preprocessOptionalTrimmedString(
      EVENT_DESCRIPTION_MAX_LENGTH,
      'Description'
    ),
    notes: preprocessOptionalTrimmedString(EVENT_NOTES_MAX_LENGTH, 'Notes'),
  })
  .strict()
  .superRefine((data, ctx) => {
    if (data.endDate && data.endDate < data.startDate) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['endDate'],
        message: 'End date cannot be earlier than start date.',
      });
    }
  });

export type CreateEventInput = z.infer<typeof createEventSchema>;

export const updateEventSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(1, 'Event title is required')
      .max(
        EVENT_TITLE_MAX_LENGTH,
        `Event title must not exceed ${EVENT_TITLE_MAX_LENGTH} characters`
      )
      .optional(),
    category: z.enum(EVENT_CATEGORIES).optional(),
    status: z.enum(EVENT_STATUSES).optional(),
    startDate: requiredStartDateSchema.optional(),
    endDate: optionalEndDateSchema,
    startTime: optionalStartTimeSchema,
    location: preprocessOptionalTrimmedString(
      EVENT_LOCATION_MAX_LENGTH,
      'Location'
    ),
    theme: preprocessOptionalTrimmedString(EVENT_THEME_MAX_LENGTH, 'Theme'),
    description: preprocessOptionalTrimmedString(
      EVENT_DESCRIPTION_MAX_LENGTH,
      'Description'
    ),
    notes: preprocessOptionalTrimmedString(EVENT_NOTES_MAX_LENGTH, 'Notes'),
  })
  .strict()
  .superRefine((data, ctx) => {
    if (Object.keys(data).length === 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'At least one event field must be updated.',
      });
    }
    if (data.startDate && data.endDate && data.endDate < data.startDate) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['endDate'],
        message: 'End date cannot be earlier than start date.',
      });
    }
  });

export type UpdateEventInput = z.infer<typeof updateEventSchema>;

export const eventListQuerySchema = z
  .object({
    q: z.preprocess(
      (val) => {
        if (typeof val !== 'string') return undefined;
        const trimmed = val.trim();
        return trimmed.length === 0 ? undefined : trimmed;
      },
      z.string().max(120, 'Search query is too long').optional()
    ),
    status: z.enum(['active', 'all', ...EVENT_STATUSES]).default('active'),
    category: z.enum(['ALL', ...EVENT_CATEGORIES]).default('ALL'),
    scope: z
      .enum(['upcoming', 'past', 'month', 'week', 'all'])
      .default('all'),
    includeArchived: z.preprocess(
      (val) => val === true || val === 'true' || val === '1',
      z.boolean().default(false)
    ),
    year: z.preprocess(
      (val) => (val === '' || val === undefined || val === null ? undefined : Number(val)),
      z.number().int().min(2000).max(2200).optional()
    ),
    month: z.preprocess(
      (val) => (val === '' || val === undefined || val === null ? undefined : Number(val)),
      z.number().int().min(1).max(12).optional()
    ),
    page: z.preprocess(
      (val) => (val === '' || val === undefined || val === null ? 1 : Number(val)),
      z.number().int().min(1)
    ),
    limit: z.preprocess(
      (val) =>
        val === '' || val === undefined || val === null
          ? EVENT_LIST_DEFAULT_LIMIT
          : Number(val),
      z.number().int().min(1).max(EVENT_LIST_MAX_LIMIT)
    ),
  })
  .strict();

export type EventListQuery = z.infer<typeof eventListQuerySchema>;

export const createEventMaterialSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(1, 'Material title is required')
      .max(
        EVENT_MATERIAL_TITLE_MAX_LENGTH,
        `Material title must not exceed ${EVENT_MATERIAL_TITLE_MAX_LENGTH} characters`
      ),
    materialType: z.enum(EVENT_MATERIAL_TYPES).default('PROGRAMME_FLYER'),
    status: z.enum(EVENT_MATERIAL_STATUSES).default('PENDING'),
    dueDate: optionalEndDateSchema,
    notes: preprocessOptionalTrimmedString(
      EVENT_MATERIAL_NOTES_MAX_LENGTH,
      'Material notes'
    ),
    designJobId: optionalLinkedIdSchema,
    sortOrder: z.number().int().min(0).max(500).optional(),
  })
  .strict();

export type CreateEventMaterialInput = z.infer<typeof createEventMaterialSchema>;

export const updateEventMaterialSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(1, 'Material title is required')
      .max(
        EVENT_MATERIAL_TITLE_MAX_LENGTH,
        `Material title must not exceed ${EVENT_MATERIAL_TITLE_MAX_LENGTH} characters`
      )
      .optional(),
    materialType: z.enum(EVENT_MATERIAL_TYPES).optional(),
    status: z.enum(EVENT_MATERIAL_STATUSES).optional(),
    dueDate: optionalEndDateSchema,
    notes: preprocessOptionalTrimmedString(
      EVENT_MATERIAL_NOTES_MAX_LENGTH,
      'Material notes'
    ),
    designJobId: optionalLinkedIdSchema,
    sortOrder: z.number().int().min(0).max(500).optional(),
  })
  .strict()
  .superRefine((data, ctx) => {
    if (Object.keys(data).length === 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'At least one material field must be updated.',
      });
    }
  });

export type UpdateEventMaterialInput = z.infer<typeof updateEventMaterialSchema>;

export const createDesignFromMaterialSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(1, 'Design title is required')
      .max(160, 'Design title must not exceed 160 characters')
      .optional(),
    category: z.enum(DESIGN_CATEGORIES).optional(),
    priority: z.enum(DESIGN_PRIORITIES).default('NORMAL'),
    dueDate: optionalEndDateSchema,
  })
  .strict();

export type CreateDesignFromMaterialInput = z.infer<
  typeof createDesignFromMaterialSchema
>;

export interface LinkedEventSummary {
  id: string;
  title: string;
  category: EventCategory;
  status: EventStatus;
  startDate: string;
  endDate: string | null;
  startTime: string | null;
  location: string | null;
  isActive: boolean;
}

export interface EventLinkedDesignJobSummary {
  id: string;
  title: string;
  category: (typeof DESIGN_CATEGORIES)[number];
  status: DesignJobStatus;
  priority: (typeof DESIGN_PRIORITIES)[number];
  dueDate: string | null;
  approvedAt: string | null;
  exportedAt: string | null;
  publishedAt: string | null;
}

export interface EventMaterialItem {
  id: string;
  eventId: string;
  title: string;
  materialType: EventMaterialType;
  status: EventMaterialStatus;
  effectiveStatus: EventMaterialStatus;
  dueDate: string | null;
  notes: string | null;
  sortOrder: number;
  designJobId: string | null;
  designJob: EventLinkedDesignJobSummary | null;
  createdAt: string;
  updatedAt: string;
}

export interface EventSummary {
  id: string;
  title: string;
  category: EventCategory;
  status: EventStatus;
  startDate: string;
  endDate: string | null;
  startTime: string | null;
  location: string | null;
  theme: string | null;
  isActive: boolean;
  archivedAt: string | null;
  completedAt: string | null;
  cancelledAt: string | null;
  materialsProgress: EventMaterialsProgressSummary;
  designJobsCount: number;
  daysUntil: number | null;
  createdAt: string;
  updatedAt: string;
}

export interface EventDetail extends EventSummary {
  description: string | null;
  notes: string | null;
  materials: EventMaterialItem[];
  designJobs: EventLinkedDesignJobSummary[];
}

export interface EventPaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPreviousPage: boolean;
}

export interface EventListResponse {
  todayIso: string;
  events: EventSummary[];
  pagination: EventPaginationMeta;
  counts: {
    upcomingCount: number;
    inProgressCount: number;
    completedCount: number;
    pastCount: number;
    archivedCount: number;
  };
}
