import { updateEventSchema } from '@crelune/shared';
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
import { getEventDetail, updateEvent } from '@/lib/events/event-service';

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuthenticatedOwnerApi(request);
  if (!auth.ok) {
    return auth.response;
  }

  const { id: rawId } = await context.params;
  const idResult = parseEventIdOrError(rawId);
  if (!idResult.ok) {
    return idResult.response;
  }

  try {
    const event = await getEventDetail(
      auth.owner.profile.organisationId,
      auth.owner.profile.id,
      idResult.id
    );
    return eventJsonResponse({ event }, 200);
  } catch (err) {
    return handleEventRouteError(err, 'GET /api/events/[id]');
  }
}

export async function PATCH(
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

  const parsedBody = updateEventSchema.safeParse(bodyResult.data);
  if (!parsedBody.success) {
    return eventValidationErrorResponse(parsedBody.error);
  }

  try {
    const event = await updateEvent(
      {
        userId: auth.owner.profile.id,
        organisationId: auth.owner.profile.organisationId,
      },
      idResult.id,
      parsedBody.data
    );
    return eventJsonResponse({ event }, 200);
  } catch (err) {
    return handleEventRouteError(err, 'PATCH /api/events/[id]');
  }
}
