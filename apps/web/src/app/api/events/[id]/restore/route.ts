import { requireAuthenticatedOwnerApi } from '@/lib/auth/api-owner-guard';
import {
  eventJsonResponse,
  handleEventRouteError,
  parseEventIdOrError,
} from '@/lib/events/event-http';
import { restoreEvent } from '@/lib/events/event-service';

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

  try {
    const event = await restoreEvent(
      {
        userId: auth.owner.profile.id,
        organisationId: auth.owner.profile.organisationId,
      },
      idResult.id
    );
    return eventJsonResponse({ event }, 200);
  } catch (err) {
    return handleEventRouteError(err, 'POST /api/events/[id]/restore');
  }
}
