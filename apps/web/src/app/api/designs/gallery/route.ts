import { flyerGalleryQuerySchema } from '@crelune/shared';
import { requireAuthenticatedOwnerApi } from '@/lib/auth/api-owner-guard';
import { listFlyerGallery } from '@/lib/designs/design-export-service';
import {
  designJsonResponse,
  designValidationErrorResponse,
  handleDesignRouteError,
} from '@/lib/designs/design-http';

export async function GET(request: Request) {
  const auth = await requireAuthenticatedOwnerApi(request);
  if (!auth.ok) {
    return auth.response;
  }

  const url = new URL(request.url);
  const parsed = flyerGalleryQuerySchema.safeParse({
    q: url.searchParams.get('q') ?? undefined,
    category: url.searchParams.get('category') ?? undefined,
    approval: url.searchParams.get('approval') ?? undefined,
    memberId: url.searchParams.get('memberId') ?? undefined,
    year: url.searchParams.get('year') ?? undefined,
    page: url.searchParams.get('page') ?? undefined,
    limit: url.searchParams.get('limit') ?? undefined,
  });

  if (!parsed.success) {
    return designValidationErrorResponse(parsed.error);
  }

  try {
    const gallery = await listFlyerGallery(
      auth.owner.profile.organisationId,
      parsed.data
    );
    return designJsonResponse(gallery, 200);
  } catch (err) {
    return handleDesignRouteError(err, 'GET /api/designs/gallery');
  }
}
