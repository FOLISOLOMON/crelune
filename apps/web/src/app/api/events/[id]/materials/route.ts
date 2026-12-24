import { createEventMaterialSchema } from '@crelune/shared';
import {
  parseJsonBodyWithLimit,
  requireAuthenticatedOwnerApi,
} from '@/lib/auth/api-owner-guard';
import {
  eventJsonResponse,
  eventValidationErrorResponse,
  handleEventRouteError,
  parseEventIdOrError,
} from '@/lib/events/event-http';
import { createEventMaterial } from '@/lib/events/event-service';

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuthenticatedOwnerApi(request, { verifyCsrf: true });
  if (!auth.ok) {
    return auth.response;
  }

  const { id: rawId } = await context.params;
  const idResult = parseEventIdOrError(rawId);
  if (!idResult.ok) {
    return idResult.response;
  }

  const bodyResult = await parseJsonBodyWithLimit(request);
  if (!bodyResult.ok) {
    return bodyResult.response;
  }

  const parsedBody = createEventMaterialSchema.safeParse(bodyResult.data);
  if (!parsedBody.success) {
    return eventValidationErrorResponse(parsedBody.error);
  }

  try {
    const material = await createEventMaterial(
      {
        userId: auth.owner.profile.id,
        organisationId: auth.owner.profile.organisationId,
      },
      idResult.id,
      parsedBody.data
    );
    return eventJsonResponse({ material }, 201);
  } catch (err) {
    return handleEventRouteError(err, 'POST /api/events/[id]/materials');
  }
}
