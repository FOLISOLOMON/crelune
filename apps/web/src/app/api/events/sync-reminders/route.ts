import { requireAuthenticatedOwnerApi } from '@/lib/auth/api-owner-guard';
import {
  eventJsonResponse,
  handleEventRouteError,
} from '@/lib/events/event-http';
import { syncEventReminders } from '@/lib/events/event-service';

export async function POST(request: Request) {
  const auth = await requireAuthenticatedOwnerApi(request, { verifyCsrf: true });
  if (!auth.ok) {
    return auth.response;
  }

  try {
    const summary = await syncEventReminders({
      userId: auth.owner.profile.id,
      organisationId: auth.owner.profile.organisationId,
    });
    return eventJsonResponse(summary, 200);
  } catch (err) {
    return handleEventRouteError(err, 'POST /api/events/sync-reminders');
  }
}
