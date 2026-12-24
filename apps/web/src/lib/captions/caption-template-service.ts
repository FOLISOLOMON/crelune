/**
 * CRELUNE — Organisation-Scoped Caption Template Service
 */

import { prisma, type CaptionTemplateCategory as DbCaptionCategory } from '@crelune/database';
import type {
  CaptionTemplateCategory,
  CaptionTemplateDto,
  CreateCaptionTemplateInput,
  UpdateCaptionTemplateInput,
} from '@crelune/shared';
import * as auditService from '@/lib/audit/audit-service';

export interface CaptionActorContext {
  userId: string;
  organisationId: string;
}

export class CaptionTemplateNotFoundError extends Error {
  constructor() {
    super('Caption template not found.');
    this.name = 'CaptionTemplateNotFoundError';
  }
}

function mapCaptionTemplate(row: {
  id: string;
  title: string;
  category: DbCaptionCategory;
  body: string;
  isDefault: boolean;
  createdAt: Date;
  updatedAt: Date;
}): CaptionTemplateDto {
  return {
    id: row.id,
    title: row.title,
    category: row.category as CaptionTemplateCategory,
    body: row.body,
    isDefault: row.isDefault,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export async function listCaptionTemplates(
  organisationId: string,
  category?: CaptionTemplateCategory
): Promise<CaptionTemplateDto[]> {
  const rows = await prisma.captionTemplate.findMany({
    where: {
      organisationId,
      ...(category ? { category } : {}),
    },
    orderBy: [{ isDefault: 'desc' }, { category: 'asc' }, { title: 'asc' }],
  });

  return rows.map(mapCaptionTemplate);
}

export async function createCaptionTemplate(
  actor: CaptionActorContext,
  input: CreateCaptionTemplateInput
): Promise<CaptionTemplateDto> {
  return prisma.$transaction(async (tx) => {
    if (input.isDefault) {
      await tx.captionTemplate.updateMany({
        where: {
          organisationId: actor.organisationId,
          category: input.category,
          isDefault: true,
        },
        data: { isDefault: false },
      });
    }

    const created = await tx.captionTemplate.create({
      data: {
        organisationId: actor.organisationId,
        title: input.title,
        category: input.category,
        body: input.body,
        isDefault: Boolean(input.isDefault),
      },
    });

    await auditService.recordAuditEvent(tx, {
      organisationId: actor.organisationId,
      actorUserId: actor.userId,
      action: auditService.AUDIT_ACTIONS.CAPTION_TEMPLATE_CREATED,
      entityType: 'CaptionTemplate',
      entityId: created.id,
      metadata: {
        category: created.category,
        isDefault: created.isDefault,
      },
    });

    return mapCaptionTemplate(created);
  });
}

export async function updateCaptionTemplate(
  actor: CaptionActorContext,
  templateId: string,
  input: UpdateCaptionTemplateInput
): Promise<CaptionTemplateDto> {
  return prisma.$transaction(async (tx) => {
    const existing = await tx.captionTemplate.findFirst({
      where: { id: templateId, organisationId: actor.organisationId },
    });
    if (!existing) {
      throw new CaptionTemplateNotFoundError();
    }

    const nextCategory = input.category ?? existing.category;
    const nextIsDefault =
      input.isDefault !== undefined ? input.isDefault : existing.isDefault;

    if (nextIsDefault) {
      await tx.captionTemplate.updateMany({
        where: {
          organisationId: actor.organisationId,
          category: nextCategory,
          isDefault: true,
          id: { not: existing.id },
        },
        data: { isDefault: false },
      });
    }

    const updated = await tx.captionTemplate.update({
      where: { id: existing.id },
      data: {
        ...(input.title !== undefined ? { title: input.title } : {}),
        ...(input.category !== undefined ? { category: input.category } : {}),
        ...(input.body !== undefined ? { body: input.body } : {}),
        ...(input.isDefault !== undefined ? { isDefault: input.isDefault } : {}),
      },
    });

    await auditService.recordAuditEvent(tx, {
      organisationId: actor.organisationId,
      actorUserId: actor.userId,
      action: auditService.AUDIT_ACTIONS.CAPTION_TEMPLATE_UPDATED,
      entityType: 'CaptionTemplate',
      entityId: updated.id,
      metadata: {
        category: updated.category,
        isDefault: updated.isDefault,
      },
    });

    return mapCaptionTemplate(updated);
  });
}

export async function deleteCaptionTemplate(
  actor: CaptionActorContext,
  templateId: string
): Promise<void> {
  await prisma.$transaction(async (tx) => {
    const existing = await tx.captionTemplate.findFirst({
      where: { id: templateId, organisationId: actor.organisationId },
      select: { id: true, category: true },
    });
    if (!existing) {
      throw new CaptionTemplateNotFoundError();
    }

    await tx.captionTemplate.delete({ where: { id: existing.id } });

    await auditService.recordAuditEvent(tx, {
      organisationId: actor.organisationId,
      actorUserId: actor.userId,
      action: auditService.AUDIT_ACTIONS.CAPTION_TEMPLATE_DELETED,
      entityType: 'CaptionTemplate',
      entityId: existing.id,
      metadata: { category: existing.category },
    });
  });
}
