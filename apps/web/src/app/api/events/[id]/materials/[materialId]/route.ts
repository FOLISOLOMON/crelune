import { updateEventMaterialSchema } from '@crelune/shared';
import {
  parseJsonBodyWithLimit,
  requireAuthenticatedOwnerApi,
} from '@/lib/auth/api-owner-guard';
import {
  eventJsonResponse,
  eventValidationErrorResponse,
  handleEventRouteError,
  parseEventIdOrError,
  parseEventMaterialIdOrError,
} from '@/lib/events/event-http';
import {
  deleteEventMaterial,
  updateEventMaterial,
} from '@/lib/events/event-service';

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string; materialId: string }> }
) {
  const auth = await requireAuthenticatedOwnerApi(request, { verifyCsrf: true });
  if (!auth.ok) {
    return auth.response;
  }

  const { id: rawId, materialId: rawMaterialId } = await context.params;
  const idResult = parseEventIdOrError(rawId);
  if (!idResult.ok) {
    return idResult.response;
  }
  const matResult = parseEventMaterialIdOrError(rawMaterialId);
  if (!matResult.ok) {
    return matResult.response;
  }

  const bodyResult = await parseJsonBodyWithLimit(request);
  if (!bodyResult.ok) {
    return bodyResult.response;
  }

  const parsedBody = updateEventMaterialSchema.safeParse(bodyResult.data);
  if (!parsedBody.success) {
    return eventValidationErrorResponse(parsedBody.error);
  }

  try {
    const material = await updateEventMaterial(
      {
        userId: auth.owner.profile.id,
        organisationId: auth.owner.profile.organisationId,
      },
      idResult.id,
      matResult.id,
      parsedBody.data
    );
    return eventJsonResponse({ material }, 200);
  } catch (err) {
    return handleEventRouteError(
      err,
      'PATCH /api/events/[id]/materials/[materialId]'
    );
  }
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string; materialId: string }> }
) {
  const auth = await requireAuthenticatedOwnerApi(request, { verifyCsrf: true });
  if (!auth.ok) {
    return auth.response;
  }

  const { id: rawId, materialId: rawMaterialId } = await context.params;
  const idResult = parseEventIdOrError(rawId);
  if (!idResult.ok) {
    return idResult.response;
  }
  const matResult = parseEventMaterialIdOrError(rawMaterialId);
  if (!matResult.ok) {
    return matResult.response;
  }

  try {
    await deleteEventMaterial(
      {
        userId: auth.owner.profile.id,
        organisationId: auth.owner.profile.organisationId,
      },
      idResult.id,
      matResult.id
    );
    return eventJsonResponse({ deleted: true }, 200);
  } catch (err) {
    return handleEventRouteError(
      err,
      'DELETE /api/events/[id]/materials/[materialId]'
    );
  }
}
