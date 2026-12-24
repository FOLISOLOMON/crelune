/**
 * CRELUNE — Organisation-Scoped Programmes & Events Service (Milestone 7)
 *
 * Manages church Events & Programmes, Programme Material checklists, linked
 * DesignJob readiness (APPROVED / EXPORTED -> READY, PUBLISHED distinct),
 * and duplicate-safe EventReminder notification dispatch.
 */

import {
  Prisma,
  prisma,
  type DesignCategory,
  type EventCategory as PrismaEventCategory,
  type EventMaterialStatus as PrismaEventMaterialStatus,
  type EventMaterialType as PrismaEventMaterialType,
  type EventStatus as PrismaEventStatus,
} from '@crelune/database';
import {
  EVENT_MATERIAL_DEFAULT_DESIGN_CATEGORY,
  addCalendarDays,
  civilDateToUtcMidnight,
  computeEventMaterialsProgress,
  diffCalendarDays,
  formatCivilDateIso,
  getDaysInMonth,
  getTodayCivilDate,
  parseCivilDateIso,
  resolveEffectiveEventMaterialStatus,
  utcDateOnlyToCivilDate,
  type CreateDesignFromMaterialInput,
  type CreateEventInput,
  type CreateEventMaterialInput,
  type DesignJobStatus as SharedDesignJobStatus,
  type DesignPriority,
  type EventCategory,
  type EventDetail,
  type EventLinkedDesignJobSummary,
  type EventListQuery,
  type EventListResponse,
  type EventMaterialItem,
  type EventMaterialStatus,
  type EventMaterialType,
  type EventStatus,
  type EventSummary,
  type UpdateEventInput,
  type UpdateEventMaterialInput,
} from '@crelune/shared';
import * as auditService from '@/lib/audit/audit-service';
import { loadOwnerBirthdayPreferences } from '@/lib/birthdays/birthday-preferences';

const DEFAULT_EVENT_LEAD_DAYS = 21;

export interface EventActorContext {
  userId: string;
  organisationId: string;
}

export class EventNotFoundError extends Error {
  constructor() {
    super('Event or programme not found.');
    this.name = 'EventNotFoundError';
  }
}

export class EventMaterialNotFoundError extends Error {
  constructor() {
    super('Event material checklist item not found.');
    this.name = 'EventMaterialNotFoundError';
  }
}

export class EventValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'EventValidationError';
  }
}

export type EventConflictCode = 'MATERIAL_ALREADY_LINKED' | 'EVENT_ARCHIVED';

export class EventConflictError extends Error {
  public readonly code: EventConflictCode;

  constructor(message: string, code: EventConflictCode) {
    super(message);
    this.name = 'EventConflictError';
    this.code = code;
  }
}

const LINKED_DESIGN_JOB_SELECT = {
  id: true,
  title: true,
  category: true,
  status: true,
  priority: true,
  dueDate: true,
  approvedAt: true,
  exportedAt: true,
  publishedAt: true,
} satisfies Prisma.DesignJobSelect;

const EVENT_MATERIAL_SELECT = {
  id: true,
  eventId: true,
  title: true,
  materialType: true,
  status: true,
  dueDate: true,
  notes: true,
  sortOrder: true,
  designJobId: true,
  createdAt: true,
  updatedAt: true,
  designJob: {
    select: LINKED_DESIGN_JOB_SELECT,
  },
} satisfies Prisma.EventMaterialSelect;

const EVENT_SUMMARY_SELECT = {
  id: true,
  title: true,
  category: true,
  status: true,
  startDate: true,
  endDate: true,
  startTime: true,
  location: true,
  theme: true,
  isActive: true,
  archivedAt: true,
  completedAt: true,
  cancelledAt: true,
  createdAt: true,
  updatedAt: true,
  materials: {
    orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
    select: {
      status: true,
      designJob: {
        select: {
          status: true,
        },
      },
    },
  },
  _count: {
    select: {
      designJobs: true,
    },
  },
} satisfies Prisma.EventSelect;

const EVENT_DETAIL_SELECT = {
  id: true,
  title: true,
  description: true,
  theme: true,
  category: true,
  status: true,
  startDate: true,
  endDate: true,
  startTime: true,
  location: true,
  notes: true,
  isActive: true,
  archivedAt: true,
  completedAt: true,
  cancelledAt: true,
  createdAt: true,
  updatedAt: true,
  materials: {
    orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
    select: EVENT_MATERIAL_SELECT,
  },
  designJobs: {
    orderBy: [{ dueDate: { sort: 'asc', nulls: 'last' } }, { updatedAt: 'desc' }],
    select: LINKED_DESIGN_JOB_SELECT,
  },
} satisfies Prisma.EventSelect;

type LinkedDesignJobRow = Prisma.DesignJobGetPayload<{
  select: typeof LINKED_DESIGN_JOB_SELECT;
}>;
type EventMaterialRow = Prisma.EventMaterialGetPayload<{
  select: typeof EVENT_MATERIAL_SELECT;
}>;
type EventSummaryRow = Prisma.EventGetPayload<{
  select: typeof EVENT_SUMMARY_SELECT;
}>;
type EventDetailRow = Prisma.EventGetPayload<{
  select: typeof EVENT_DETAIL_SELECT;
}>;

function mapLinkedDesignJob(row: LinkedDesignJobRow): EventLinkedDesignJobSummary {
  return {
    id: row.id,
    title: row.title,
    category: row.category as DesignCategory,
    status: row.status as SharedDesignJobStatus,
    priority: row.priority as DesignPriority,
    dueDate: row.dueDate
      ? formatCivilDateIso(utcDateOnlyToCivilDate(row.dueDate))
      : null,
    approvedAt: row.approvedAt ? row.approvedAt.toISOString() : null,
    exportedAt: row.exportedAt ? row.exportedAt.toISOString() : null,
    publishedAt: row.publishedAt ? row.publishedAt.toISOString() : null,
  };
}

function mapEventMaterial(row: EventMaterialRow): EventMaterialItem {
  const manualStatus = row.status as EventMaterialStatus;
  const linkedJobStatus = row.designJob
    ? (row.designJob.status as SharedDesignJobStatus)
    : null;

  return {
    id: row.id,
    eventId: row.eventId,
    title: row.title,
    materialType: row.materialType as EventMaterialType,
    status: manualStatus,
    effectiveStatus: resolveEffectiveEventMaterialStatus(
      manualStatus,
      linkedJobStatus
    ),
    dueDate: row.dueDate
      ? formatCivilDateIso(utcDateOnlyToCivilDate(row.dueDate))
      : null,
    notes: row.notes ?? null,
    sortOrder: row.sortOrder,
    designJobId: row.designJobId ?? null,
    designJob: row.designJob ? mapLinkedDesignJob(row.designJob) : null,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

function mapEventSummary(
  row: EventSummaryRow,
  todayCivil: ReturnType<typeof getTodayCivilDate>
): EventSummary {
  const startCivil = utcDateOnlyToCivilDate(row.startDate);
  const progress = computeEventMaterialsProgress(
    row.materials.map((m) => ({
      effectiveStatus: resolveEffectiveEventMaterialStatus(
        m.status as EventMaterialStatus,
        m.designJob ? (m.designJob.status as SharedDesignJobStatus) : null
      ),
    }))
  );

  return {
    id: row.id,
    title: row.title,
    category: row.category as EventCategory,
    status: row.status as EventStatus,
    startDate: formatCivilDateIso(startCivil),
    endDate: row.endDate
      ? formatCivilDateIso(utcDateOnlyToCivilDate(row.endDate))
      : null,
    startTime: row.startTime ?? null,
    location: row.location ?? null,
    theme: row.theme ?? null,
    isActive: row.isActive,
    archivedAt: row.archivedAt ? row.archivedAt.toISOString() : null,
    completedAt: row.completedAt ? row.completedAt.toISOString() : null,
    cancelledAt: row.cancelledAt ? row.cancelledAt.toISOString() : null,
    materialsProgress: progress,
    designJobsCount: row._count.designJobs,
    daysUntil: diffCalendarDays(todayCivil, startCivil),
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

function mapEventDetail(
  row: EventDetailRow,
  todayCivil: ReturnType<typeof getTodayCivilDate>
): EventDetail {
  const startCivil = utcDateOnlyToCivilDate(row.startDate);
  const materials = row.materials.map(mapEventMaterial);
  const progress = computeEventMaterialsProgress(materials);

  return {
    id: row.id,
    title: row.title,
    category: row.category as EventCategory,
    status: row.status as EventStatus,
    startDate: formatCivilDateIso(startCivil),
    endDate: row.endDate
      ? formatCivilDateIso(utcDateOnlyToCivilDate(row.endDate))
      : null,
    startTime: row.startTime ?? null,
    location: row.location ?? null,
    theme: row.theme ?? null,
    description: row.description ?? null,
    notes: row.notes ?? null,
    isActive: row.isActive,
    archivedAt: row.archivedAt ? row.archivedAt.toISOString() : null,
    completedAt: row.completedAt ? row.completedAt.toISOString() : null,
    cancelledAt: row.cancelledAt ? row.cancelledAt.toISOString() : null,
    materialsProgress: progress,
    designJobsCount: row.designJobs.length,
    daysUntil: diffCalendarDays(todayCivil, startCivil),
    materials,
    designJobs: row.designJobs.map(mapLinkedDesignJob),
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

function parseCivilDateField(iso: string): Date {
  return civilDateToUtcMidnight(parseCivilDateIso(iso));
}

function parseOptionalCivilDateField(
  iso: string | null | undefined
): Date | null | undefined {
  if (iso === undefined) return undefined;
  if (iso === null) return null;
  return parseCivilDateField(iso);
}

export async function listEvents(
  organisationId: string,
  ownerUserId: string,
  query: EventListQuery
): Promise<EventListResponse> {
  const prefs = await loadOwnerBirthdayPreferences(prisma, ownerUserId);
  const todayCivil = getTodayCivilDate(prefs.timezone);
  const todayIso = formatCivilDateIso(todayCivil);
  const todayUtc = civilDateToUtcMidnight(todayCivil);
  const weekEndUtc = civilDateToUtcMidnight(addCalendarDays(todayCivil, 7));

  const andClauses: Prisma.EventWhereInput[] = [];

  if (!query.includeArchived) {
    andClauses.push({ isActive: true, archivedAt: null });
  }

  if (query.status === 'active') {
    andClauses.push({ status: { in: ['UPCOMING', 'IN_PROGRESS'] } });
  } else if (query.status !== 'all') {
    andClauses.push({ status: query.status as PrismaEventStatus });
  }

  if (query.category !== 'ALL') {
    andClauses.push({ category: query.category as PrismaEventCategory });
  }

  if (query.scope === 'upcoming') {
    andClauses.push({
      OR: [
        { startDate: { gte: todayUtc } },
        { endDate: { gte: todayUtc } },
      ],
    });
  } else if (query.scope === 'past') {
    andClauses.push({
      OR: [
        { AND: [{ endDate: null }, { startDate: { lt: todayUtc } }] },
        { endDate: { lt: todayUtc } },
      ],
    });
  } else if (query.scope === 'week') {
    andClauses.push({
      startDate: { gte: todayUtc, lte: weekEndUtc },
    });
  } else if (query.scope === 'month') {
    const targetYear = query.year ?? todayCivil.year;
    const targetMonth = query.month ?? todayCivil.month;
    const monthStart = civilDateToUtcMidnight({
      year: targetYear,
      month: targetMonth,
      day: 1,
    });
    const monthEnd = civilDateToUtcMidnight({
      year: targetYear,
      month: targetMonth,
      day: getDaysInMonth(targetMonth, targetYear),
    });
    andClauses.push({
      OR: [
        { startDate: { gte: monthStart, lte: monthEnd } },
        {
          AND: [
            { startDate: { lte: monthStart } },
            { endDate: { gte: monthStart } },
          ],
        },
      ],
    });
  }

  if (query.q) {
    andClauses.push({
      OR: [
        { title: { contains: query.q, mode: 'insensitive' } },
        { location: { contains: query.q, mode: 'insensitive' } },
        { theme: { contains: query.q, mode: 'insensitive' } },
      ],
    });
  }

  const where: Prisma.EventWhereInput = {
    organisationId,
    ...(andClauses.length > 0 ? { AND: andClauses } : {}),
  };

  const skip = (query.page - 1) * query.limit;
  const orderBy: Prisma.EventOrderByWithRelationInput[] =
    query.scope === 'past'
      ? [{ startDate: 'desc' }, { startTime: { sort: 'desc', nulls: 'last' } }, { id: 'asc' }]
      : [{ startDate: 'asc' }, { startTime: { sort: 'asc', nulls: 'last' } }, { id: 'asc' }];

  const [
    total,
    rows,
    upcomingCount,
    inProgressCount,
    completedCount,
    pastCount,
    archivedCount,
  ] = await Promise.all([
    prisma.event.count({ where }),
    prisma.event.findMany({
      where,
      orderBy,
      skip,
      take: query.limit,
      select: EVENT_SUMMARY_SELECT,
    }),
    prisma.event.count({
      where: {
        organisationId,
        isActive: true,
        archivedAt: null,
        status: 'UPCOMING',
      },
    }),
    prisma.event.count({
      where: {
        organisationId,
        isActive: true,
        archivedAt: null,
        status: 'IN_PROGRESS',
      },
    }),
    prisma.event.count({
      where: {
        organisationId,
        isActive: true,
        archivedAt: null,
        status: 'COMPLETED',
      },
    }),
    prisma.event.count({
      where: {
        organisationId,
        isActive: true,
        archivedAt: null,
        OR: [
          { AND: [{ endDate: null }, { startDate: { lt: todayUtc } }] },
          { endDate: { lt: todayUtc } },
        ],
      },
    }),
    prisma.event.count({
      where: {
        organisationId,
        OR: [{ isActive: false }, { archivedAt: { not: null } }],
      },
    }),
  ]);

  const totalPages = Math.max(1, Math.ceil(total / query.limit));

  return {
    todayIso,
    events: rows.map((row) => mapEventSummary(row, todayCivil)),
    pagination: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages,
      hasNextPage: query.page < totalPages,
      hasPreviousPage: query.page > 1,
    },
    counts: {
      upcomingCount,
      inProgressCount,
      completedCount,
      pastCount,
      archivedCount,
    },
  };
}

export async function getEventDetail(
  organisationId: string,
  ownerUserId: string,
  eventId: string
): Promise<EventDetail> {
  const [prefs, row] = await Promise.all([
    loadOwnerBirthdayPreferences(prisma, ownerUserId),
    prisma.event.findFirst({
      where: { id: eventId, organisationId },
      select: EVENT_DETAIL_SELECT,
    }),
  ]);

  if (!row) {
    throw new EventNotFoundError();
  }

  const todayCivil = getTodayCivilDate(prefs.timezone);
  return mapEventDetail(row, todayCivil);
}

export async function createEvent(
  actor: EventActorContext,
  input: CreateEventInput
): Promise<EventDetail> {
  const startDate = parseCivilDateField(input.startDate);
  const endDate = parseOptionalCivilDateField(input.endDate) ?? null;

  if (endDate && endDate < startDate) {
    throw new EventValidationError('End date cannot be earlier than start date.');
  }

  const now = new Date();
  const createdId = await prisma.$transaction(async (tx) => {
    const created = await tx.event.create({
      data: {
        organisationId: actor.organisationId,
        title: input.title,
        category: input.category as PrismaEventCategory,
        status: input.status as PrismaEventStatus,
        startDate,
        endDate,
        startTime: input.startTime ?? null,
        location: input.location ?? null,
        theme: input.theme ?? null,
        description: input.description ?? null,
        notes: input.notes ?? null,
        completedAt: input.status === 'COMPLETED' ? now : null,
        cancelledAt: input.status === 'CANCELLED' ? now : null,
      },
      select: { id: true },
    });

    await auditService.recordAuditEvent(tx, {
      organisationId: actor.organisationId,
      actorUserId: actor.userId,
      action: auditService.AUDIT_ACTIONS.EVENT_CREATED,
      entityType: 'Event',
      entityId: created.id,
      metadata: {
        category: input.category,
        status: input.status,
      },
    });

    return created.id;
  });

  return getEventDetail(actor.organisationId, actor.userId, createdId);
}

export async function updateEvent(
  actor: EventActorContext,
  eventId: string,
  input: UpdateEventInput
): Promise<EventDetail> {
  await prisma.$transaction(async (tx) => {
    const existing = await tx.event.findFirst({
      where: { id: eventId, organisationId: actor.organisationId },
      select: {
        id: true,
        status: true,
        startDate: true,
        endDate: true,
        completedAt: true,
        cancelledAt: true,
      },
    });

    if (!existing) {
      throw new EventNotFoundError();
    }

    const nextStartDate = input.startDate
      ? parseCivilDateField(input.startDate)
      : existing.startDate;
    const nextEndDate =
      input.endDate !== undefined
        ? parseOptionalCivilDateField(input.endDate) ?? null
        : existing.endDate;

    if (nextEndDate && nextEndDate < nextStartDate) {
      throw new EventValidationError('End date cannot be earlier than start date.');
    }

    const now = new Date();
    const updateData: Prisma.EventUpdateInput = {};
    const changedFields: string[] = [];

    if (input.title !== undefined) {
      updateData.title = input.title;
      changedFields.push('title');
    }
    if (input.category !== undefined) {
      updateData.category = input.category as PrismaEventCategory;
      changedFields.push('category');
    }
    if (input.status !== undefined) {
      updateData.status = input.status as PrismaEventStatus;
      changedFields.push('status');
      if (input.status === 'COMPLETED') {
        updateData.completedAt = existing.completedAt ?? now;
        updateData.cancelledAt = null;
      } else if (input.status === 'CANCELLED') {
        updateData.cancelledAt = existing.cancelledAt ?? now;
      } else {
        updateData.completedAt = null;
        updateData.cancelledAt = null;
      }
    }
    if (input.startDate !== undefined) {
      updateData.startDate = nextStartDate;
      changedFields.push('startDate');
    }
    if (input.endDate !== undefined) {
      updateData.endDate = nextEndDate;
      changedFields.push('endDate');
    }
    if (input.startTime !== undefined) {
      updateData.startTime = input.startTime;
      changedFields.push('startTime');
    }
    if (input.location !== undefined) {
      updateData.location = input.location;
      changedFields.push('location');
    }
    if (input.theme !== undefined) {
      updateData.theme = input.theme;
      changedFields.push('theme');
    }
    if (input.description !== undefined) {
      updateData.description = input.description;
      changedFields.push('description');
    }
    if (input.notes !== undefined) {
      updateData.notes = input.notes;
      changedFields.push('notes');
    }

    await tx.event.update({
      where: { id: existing.id },
      data: updateData,
    });

    await auditService.recordAuditEvent(tx, {
      organisationId: actor.organisationId,
      actorUserId: actor.userId,
      action: auditService.AUDIT_ACTIONS.EVENT_UPDATED,
      entityType: 'Event',
      entityId: existing.id,
      metadata: { changedFields },
    });
  });

  return getEventDetail(actor.organisationId, actor.userId, eventId);
}

export async function archiveEvent(
  actor: EventActorContext,
  eventId: string
): Promise<EventDetail> {
  await prisma.$transaction(async (tx) => {
    const existing = await tx.event.findFirst({
      where: { id: eventId, organisationId: actor.organisationId },
      select: { id: true, isActive: true, archivedAt: true },
    });
    if (!existing) {
      throw new EventNotFoundError();
    }

    if (existing.isActive || existing.archivedAt === null) {
      const now = new Date();
      await tx.event.update({
        where: { id: existing.id },
        data: { isActive: false, archivedAt: now },
      });

      await tx.eventReminder.updateMany({
        where: {
          organisationId: actor.organisationId,
          eventId: existing.id,
          status: 'PENDING',
        },
        data: { status: 'CANCELLED' },
      });

      await auditService.recordAuditEvent(tx, {
        organisationId: actor.organisationId,
        actorUserId: actor.userId,
        action: auditService.AUDIT_ACTIONS.EVENT_ARCHIVED,
        entityType: 'Event',
        entityId: existing.id,
      });
    }
  });

  return getEventDetail(actor.organisationId, actor.userId, eventId);
}

export async function restoreEvent(
  actor: EventActorContext,
  eventId: string
): Promise<EventDetail> {
  await prisma.$transaction(async (tx) => {
    const existing = await tx.event.findFirst({
      where: { id: eventId, organisationId: actor.organisationId },
      select: { id: true, isActive: true, archivedAt: true },
    });
    if (!existing) {
      throw new EventNotFoundError();
    }

    if (!existing.isActive || existing.archivedAt !== null) {
      await tx.event.update({
        where: { id: existing.id },
        data: { isActive: true, archivedAt: null },
      });

      await auditService.recordAuditEvent(tx, {
        organisationId: actor.organisationId,
        actorUserId: actor.userId,
        action: auditService.AUDIT_ACTIONS.EVENT_RESTORED,
        entityType: 'Event',
        entityId: existing.id,
      });
    }
  });

  return getEventDetail(actor.organisationId, actor.userId, eventId);
}

export async function createEventMaterial(
  actor: EventActorContext,
  eventId: string,
  input: CreateEventMaterialInput
): Promise<EventMaterialItem> {
  const row = await prisma.$transaction(async (tx) => {
    const event = await tx.event.findFirst({
      where: { id: eventId, organisationId: actor.organisationId },
      select: { id: true, isActive: true, archivedAt: true },
    });
    if (!event) {
      throw new EventNotFoundError();
    }
    if (!event.isActive || event.archivedAt !== null) {
      throw new EventConflictError(
        'Restore this archived event before adding new materials.',
        'EVENT_ARCHIVED'
      );
    }

    let linkedDesignJobId: string | null = null;
    if (input.designJobId) {
      const job = await tx.designJob.findFirst({
        where: { id: input.designJobId, organisationId: actor.organisationId },
        select: { id: true, eventId: true },
      });
      if (!job) {
        throw new EventValidationError(
          'Linked design job was not found in your workspace.'
        );
      }
      linkedDesignJobId = job.id;
      if (job.eventId === null) {
        await tx.designJob.update({
          where: { id: job.id },
          data: { eventId: event.id },
        });
      }
    }

    let sortOrder = input.sortOrder;
    if (sortOrder === undefined) {
      const last = await tx.eventMaterial.findFirst({
        where: { eventId: event.id, organisationId: actor.organisationId },
        orderBy: { sortOrder: 'desc' },
        select: { sortOrder: true },
      });
      sortOrder = (last?.sortOrder ?? -1) + 1;
    }

    const created = await tx.eventMaterial.create({
      data: {
        organisationId: actor.organisationId,
        eventId: event.id,
        title: input.title,
        materialType: input.materialType as PrismaEventMaterialType,
        status: input.status as PrismaEventMaterialStatus,
        dueDate: parseOptionalCivilDateField(input.dueDate) ?? null,
        notes: input.notes ?? null,
        designJobId: linkedDesignJobId,
        sortOrder,
      },
      select: EVENT_MATERIAL_SELECT,
    });

    await auditService.recordAuditEvent(tx, {
      organisationId: actor.organisationId,
      actorUserId: actor.userId,
      action: auditService.AUDIT_ACTIONS.EVENT_MATERIAL_CREATED,
      entityType: 'EventMaterial',
      entityId: created.id,
      metadata: {
        eventId: event.id,
        materialType: input.materialType,
      },
    });

    return created;
  });

  return mapEventMaterial(row);
}

export async function updateEventMaterial(
  actor: EventActorContext,
  eventId: string,
  materialId: string,
  input: UpdateEventMaterialInput
): Promise<EventMaterialItem> {
  const row = await prisma.$transaction(async (tx) => {
    const existing = await tx.eventMaterial.findFirst({
      where: {
        id: materialId,
        eventId,
        organisationId: actor.organisationId,
      },
      select: { id: true, eventId: true },
    });
    if (!existing) {
      throw new EventMaterialNotFoundError();
    }

    const updateData: Prisma.EventMaterialUncheckedUpdateInput = {};
    const changedFields: string[] = [];

    if (input.title !== undefined) {
      updateData.title = input.title;
      changedFields.push('title');
    }
    if (input.materialType !== undefined) {
      updateData.materialType = input.materialType as PrismaEventMaterialType;
      changedFields.push('materialType');
    }
    if (input.status !== undefined) {
      updateData.status = input.status as PrismaEventMaterialStatus;
      changedFields.push('status');
    }
    if (input.dueDate !== undefined) {
      updateData.dueDate = parseOptionalCivilDateField(input.dueDate) ?? null;
      changedFields.push('dueDate');
    }
    if (input.notes !== undefined) {
      updateData.notes = input.notes;
      changedFields.push('notes');
    }
    if (input.sortOrder !== undefined) {
      updateData.sortOrder = input.sortOrder;
      changedFields.push('sortOrder');
    }
    if (input.designJobId !== undefined) {
      if (input.designJobId !== null) {
        const job = await tx.designJob.findFirst({
          where: { id: input.designJobId, organisationId: actor.organisationId },
          select: { id: true, eventId: true },
        });
        if (!job) {
          throw new EventValidationError(
            'Linked design job was not found in your workspace.'
          );
        }
        if (job.eventId === null) {
          await tx.designJob.update({
            where: { id: job.id },
            data: { eventId },
          });
        }
      }
      updateData.designJobId = input.designJobId;
      changedFields.push('designJobId');
    }

    const updated = await tx.eventMaterial.update({
      where: { id: existing.id },
      data: updateData,
      select: EVENT_MATERIAL_SELECT,
    });

    await auditService.recordAuditEvent(tx, {
      organisationId: actor.organisationId,
      actorUserId: actor.userId,
      action: auditService.AUDIT_ACTIONS.EVENT_MATERIAL_UPDATED,
      entityType: 'EventMaterial',
      entityId: existing.id,
      metadata: { eventId, changedFields },
    });

    return updated;
  });

  return mapEventMaterial(row);
}

export async function deleteEventMaterial(
  actor: EventActorContext,
  eventId: string,
  materialId: string
): Promise<void> {
  await prisma.$transaction(async (tx) => {
    const existing = await tx.eventMaterial.findFirst({
      where: {
        id: materialId,
        eventId,
        organisationId: actor.organisationId,
      },
      select: { id: true },
    });
    if (!existing) {
      throw new EventMaterialNotFoundError();
    }

    await tx.eventMaterial.delete({
      where: { id: existing.id },
    });

    await auditService.recordAuditEvent(tx, {
      organisationId: actor.organisationId,
      actorUserId: actor.userId,
      action: auditService.AUDIT_ACTIONS.EVENT_MATERIAL_DELETED,
      entityType: 'EventMaterial',
      entityId: existing.id,
      metadata: { eventId },
    });
  });
}

export async function createDesignJobForMaterial(
  actor: EventActorContext,
  eventId: string,
  materialId: string,
  input: CreateDesignFromMaterialInput
): Promise<{ material: EventMaterialItem; designJobId: string }> {
  const result = await prisma.$transaction(async (tx) => {
    const event = await tx.event.findFirst({
      where: { id: eventId, organisationId: actor.organisationId },
      select: {
        id: true,
        title: true,
        theme: true,
        location: true,
        startDate: true,
        startTime: true,
        isActive: true,
        archivedAt: true,
      },
    });
    if (!event) {
      throw new EventNotFoundError();
    }
    if (!event.isActive || event.archivedAt !== null) {
      throw new EventConflictError(
        'Restore this archived event before creating a linked design job.',
        'EVENT_ARCHIVED'
      );
    }

    const material = await tx.eventMaterial.findFirst({
      where: {
        id: materialId,
        eventId: event.id,
        organisationId: actor.organisationId,
      },
      select: {
        id: true,
        title: true,
        materialType: true,
        dueDate: true,
        notes: true,
        designJobId: true,
      },
    });
    if (!material) {
      throw new EventMaterialNotFoundError();
    }
    if (material.designJobId !== null) {
      throw new EventConflictError(
        'This programme material already has a linked design job.',
        'MATERIAL_ALREADY_LINKED'
      );
    }

    const materialType = material.materialType as EventMaterialType;
    const category = (input.category ??
      EVENT_MATERIAL_DEFAULT_DESIGN_CATEGORY[materialType]) as DesignCategory;
    const dueDate =
      parseOptionalCivilDateField(input.dueDate) ??
      material.dueDate ??
      event.startDate;
    const title = (input.title ?? `${event.title} — ${material.title}`).slice(
      0,
      160
    );

    const startIso = formatCivilDateIso(utcDateOnlyToCivilDate(event.startDate));
    const briefLines = [
      `Programme: ${event.title}`,
      `Date: ${startIso}${event.startTime ? ` at ${event.startTime}` : ''}`,
      event.location ? `Location: ${event.location}` : null,
      event.theme ? `Theme: ${event.theme}` : null,
      material.notes ? `Material notes: ${material.notes}` : null,
    ].filter(Boolean);

    const createdJob = await tx.designJob.create({
      data: {
        organisationId: actor.organisationId,
        eventId: event.id,
        title,
        category,
        status: 'DRAFT',
        priority: input.priority,
        dueDate,
        notes: briefLines.join('\n'),
      },
      select: { id: true },
    });

    await tx.designJobHistory.create({
      data: {
        organisationId: actor.organisationId,
        designJobId: createdJob.id,
        previousStatus: null,
        newStatus: 'DRAFT',
        note: `Created from programme material "${material.title}".`,
        changedByUserId: actor.userId,
      },
    });

    const updatedMaterial = await tx.eventMaterial.update({
      where: { id: material.id },
      data: {
        designJobId: createdJob.id,
        status: 'PENDING',
      },
      select: EVENT_MATERIAL_SELECT,
    });

    await auditService.recordAuditEvent(tx, {
      organisationId: actor.organisationId,
      actorUserId: actor.userId,
      action: auditService.AUDIT_ACTIONS.EVENT_MATERIAL_DESIGN_CREATED,
      entityType: 'EventMaterial',
      entityId: material.id,
      metadata: {
        eventId: event.id,
        designJobId: createdJob.id,
        category,
      },
    });

    return {
      materialRow: updatedMaterial,
      designJobId: createdJob.id,
    };
  }, { timeout: 15_000, maxWait: 5_000 });

  return {
    material: mapEventMaterial(result.materialRow),
    designJobId: result.designJobId,
  };
}

export async function syncEventReminders(
  actor: EventActorContext
): Promise<{
  scheduledCount: number;
  sentCount: number;
  skippedCount: number;
}> {
  const [prefs, prefRow] = await Promise.all([
    loadOwnerBirthdayPreferences(prisma, actor.userId),
    prisma.userPreference.findUnique({
      where: { userId: actor.userId },
      select: { leadTimeDaysEvent: true },
    }),
  ]);

  const leadTimeDaysEvent = Math.max(
    0,
    Math.min(365, prefRow?.leadTimeDaysEvent ?? DEFAULT_EVENT_LEAD_DAYS)
  );
  const intervals = Array.from(
    new Set([leadTimeDaysEvent, 7, 1, 0])
  ).sort((a, b) => b - a);

  const todayCivil = getTodayCivilDate(prefs.timezone);
  const todayUtc = civilDateToUtcMidnight(todayCivil);

  const activeUpcomingEvents = await prisma.event.findMany({
    where: {
      organisationId: actor.organisationId,
      isActive: true,
      archivedAt: null,
      status: { in: ['UPCOMING', 'IN_PROGRESS'] },
      startDate: { gte: todayUtc },
    },
    select: {
      id: true,
      startDate: true,
    },
  });

  let scheduledCount = 0;
  for (const evt of activeUpcomingEvents) {
    const startCivil = utcDateOnlyToCivilDate(evt.startDate);
    const toInsert: Prisma.EventReminderCreateManyInput[] = [];

    for (const leadDays of intervals) {
      const scheduledCivil = addCalendarDays(startCivil, -leadDays);
      if (diffCalendarDays(todayCivil, scheduledCivil) >= 0) {
        toInsert.push({
          organisationId: actor.organisationId,
          eventId: evt.id,
          leadDays,
          scheduledForDate: civilDateToUtcMidnight(scheduledCivil),
          status: 'PENDING',
        });
      }
    }

    if (toInsert.length > 0) {
      const inserted = await prisma.eventReminder.createMany({
        data: toInsert,
        skipDuplicates: true,
      });
      scheduledCount += inserted.count;
    }
  }

  const dueReminders = await prisma.eventReminder.findMany({
    where: {
      organisationId: actor.organisationId,
      status: 'PENDING',
      notificationId: null,
      scheduledForDate: { lte: todayUtc },
    },
    orderBy: [{ scheduledForDate: 'asc' }, { leadDays: 'desc' }],
    select: {
      id: true,
      eventId: true,
      leadDays: true,
      event: {
        select: {
          id: true,
          title: true,
          startDate: true,
          startTime: true,
          location: true,
          isActive: true,
          archivedAt: true,
          status: true,
        },
      },
    },
  });

  let sentCount = 0;
  let skippedCount = 0;
  const now = new Date();

  for (const candidate of dueReminders) {
    const outcome = await prisma.$transaction(async (tx) => {
      await tx.$queryRaw<
        Array<{ id: string }>
      >`SELECT id FROM event_reminders WHERE id = ${candidate.id} AND organisation_id = ${actor.organisationId} FOR UPDATE`;

      const fresh = await tx.eventReminder.findUnique({
        where: { id: candidate.id },
        select: { status: true, notificationId: true },
      });

      if (!fresh || fresh.status !== 'PENDING' || fresh.notificationId !== null) {
        return 'noop' as const;
      }

      if (
        !candidate.event.isActive ||
        candidate.event.archivedAt !== null ||
        candidate.event.status === 'CANCELLED' ||
        candidate.event.status === 'COMPLETED'
      ) {
        await tx.eventReminder.update({
          where: { id: candidate.id },
          data: { status: 'SKIPPED' },
        });
        return 'skipped' as const;
      }

      const startIso = formatCivilDateIso(
        utcDateOnlyToCivilDate(candidate.event.startDate)
      );
      const timingPhrase =
        candidate.leadDays === 0
          ? 'is today'
          : candidate.leadDays === 1
            ? 'is tomorrow'
            : `is in ${candidate.leadDays} days`;

      const title =
        candidate.leadDays === 0
          ? `Programme Today: ${candidate.event.title}`
          : `Upcoming Programme: ${candidate.event.title}`;

      const bodyParts = [
        `${candidate.event.title} ${timingPhrase} (${startIso}${
          candidate.event.startTime ? ` at ${candidate.event.startTime}` : ''
        }).`,
        candidate.event.location ? `Location: ${candidate.event.location}.` : null,
      ].filter(Boolean);

      const notification = await tx.notification.create({
        data: {
          organisationId: actor.organisationId,
          userId: actor.userId,
          eventId: candidate.event.id,
          type: 'EVENT_REMINDER',
          title,
          body: bodyParts.join(' '),
          href: `/events/${candidate.event.id}`,
        },
        select: { id: true },
      });

      await tx.eventReminder.update({
        where: { id: candidate.id },
        data: {
          notificationId: notification.id,
          status: 'SENT',
          sentAt: now,
        },
      });

      return 'sent' as const;
    });

    if (outcome === 'sent') sentCount += 1;
    else if (outcome === 'skipped') skippedCount += 1;
  }

  return {
    scheduledCount,
    sentCount,
    skippedCount,
  };
}
