import { batchCreateBirthdayFlyersSchema } from '@crelune/shared';
import {
  parseJsonBodyWithLimit,
  requireAuthenticatedOwnerApi,
} from '@/lib/auth/api-owner-guard';
import {
  birthdayValidationErrorResponse,
  handleBirthdayRouteError,
  privateJsonResponse,
} from '@/lib/birthdays/birthday-http';
import { batchCreateBirthdayFlyers } from '@/lib/birthdays/birthday-overview-service';

export async function POST(request: Request) {
  const auth = await requireAuthenticatedOwnerApi(request, { verifyCsrf: true });
  if (!auth.ok) {
    return auth.response;
  }

  const bodyResult = await parseJsonBodyWithLimit(request);
  if (!bodyResult.ok) {
    return bodyResult.response;
  }

  const parsed = batchCreateBirthdayFlyersSchema.safeParse(bodyResult.data ?? {});
  if (!parsed.success) {
    return birthdayValidationErrorResponse(parsed.error);
  }

  try {
    const result = await batchCreateBirthdayFlyers(
      {
        userId: auth.owner.profile.id,
        organisationId: auth.owner.profile.organisationId,
      },
      parsed.data
    );
    return privateJsonResponse({ result }, 200);
  } catch (err) {
    return handleBirthdayRouteError(
      err,
      'POST /api/birthdays/batch-create-flyers'
    );
  }
}
