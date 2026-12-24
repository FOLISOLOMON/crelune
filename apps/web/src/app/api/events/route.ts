import { createEventSchema, eventListQuerySchema } from '@crelune/shared';
import {
  parseJsonBodyWithLimit,
  requireAuthenticatedOwnerApi,
} from '@/lib/auth/api-owner-guard';
import {
  eventJsonResponse,
  eventValidationErrorResponse,
  handleEventRouteError,
} from '@/lib/events/event-http';
import { createEvent, listEvents } from '@/lib/events/event-service';

export async function GET(request: Request) {
  const auth = await requireAuthenticatedOwnerApi(request);
  if (!auth.ok) {
    return auth.response;
  }

  const url = new URL(request.url);
  const rawQuery: Record<string, string> = {};
  for (const [key, value] of url.searchParams.entries()) {
    rawQuery[key] = value;
  }

  const parsedQuery = eventListQuerySchema.safeParse(rawQuery);
  if (!parsedQuery.success) {
    return eventValidationErrorResponse(parsedQuery.error);
  }

  try {
    const result = await listEvents(
      auth.owner.profile.organisationId,
      auth.owner.profile.id,
      parsedQuery.data
    );
    return eventJsonResponse(result, 200);
  } catch (err) {
    return handleEventRouteError(err, 'GET /api/events');
  }
}

export async function POST(request: Request) {
  const auth = await requireAuthenticatedOwnerApi(request, { verifyCsrf: true });
  if (!auth.ok) {
    return auth.response;
  }

  const bodyResult = await parseJsonBodyWithLimit(request);
  if (!bodyResult.ok) {
    return bodyResult.response;
  }

  const parsedBody = createEventSchema.safeParse(bodyResult.data);
  if (!parsedBody.success) {
    return eventValidationErrorResponse(parsedBody.error);
  }

  try {
    const event = await createEvent(
      {
        userId: auth.owner.profile.id,
        organisationId: auth.owner.profile.organisationId,
      },
      parsedBody.data
    );
    return eventJsonResponse({ event }, 201);
  } catch (err) {
    return handleEventRouteError(err, 'POST /api/events');
  }
}
