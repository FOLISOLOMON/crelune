import { createDesignFromMaterialSchema } from '@crelune/shared';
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
import { createDesignJobForMaterial } from '@/lib/events/event-service';

export async function POST(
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

  let bodyData: unknown = {};
  const rawText = await request.clone().text().catch(() => '');
  if (rawText.trim().length > 0) {
    const bodyResult = await parseJsonBodyWithLimit(request);
    if (!bodyResult.ok) {
      return bodyResult.response;
    }
    bodyData = bodyResult.data;
  }

  const parsedBody = createDesignFromMaterialSchema.safeParse(bodyData);
  if (!parsedBody.success) {
    return eventValidationErrorResponse(parsedBody.error);
  }

  try {
    const result = await createDesignJobForMaterial(
      {
        userId: auth.owner.profile.id,
        organisationId: auth.owner.profile.organisationId,
      },
      idResult.id,
      matResult.id,
      parsedBody.data
    );
    return eventJsonResponse(result, 201);
  } catch (err) {
    return handleEventRouteError(
      err,
      'POST /api/events/[id]/materials/[materialId]/create-design'
    );
  }
}
