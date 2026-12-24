import { NextResponse } from 'next/server';
import {
  CAPTION_TEMPLATE_CATEGORIES,
  createCaptionTemplateSchema,
  type CaptionTemplateCategory,
} from '@crelune/shared';
import {
  parseJsonBodyWithLimit,
  requireAuthenticatedOwnerApi,
} from '@/lib/auth/api-owner-guard';
import {
  createCaptionTemplate,
  listCaptionTemplates,
} from '@/lib/captions/caption-template-service';

const NO_STORE_HEADERS = { 'Cache-Control': 'private, no-store' };

export async function GET(request: Request) {
  const auth = await requireAuthenticatedOwnerApi(request);
  if (!auth.ok) return auth.response;

  const url = new URL(request.url);
  const rawCategory = url.searchParams.get('category');
  let category: CaptionTemplateCategory | undefined;
  if (rawCategory) {
    if (!(CAPTION_TEMPLATE_CATEGORIES as readonly string[]).includes(rawCategory)) {
      return NextResponse.json(
        { error: 'Invalid caption template category.' },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }
    category = rawCategory as CaptionTemplateCategory;
  }

  try {
    const templates = await listCaptionTemplates(
      auth.owner.profile.organisationId,
      category
    );
    return NextResponse.json({ templates }, { status: 200, headers: NO_STORE_HEADERS });
  } catch (err) {
    console.error(
      'Caption template API failure (GET /api/caption-templates):',
      err instanceof Error ? err.name : 'UnknownError'
    );
    return NextResponse.json(
      { error: 'Unable to load caption templates.' },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}

export async function POST(request: Request) {
  const auth = await requireAuthenticatedOwnerApi(request, { verifyCsrf: true });
  if (!auth.ok) return auth.response;

  const bodyResult = await parseJsonBodyWithLimit(request);
  if (!bodyResult.ok) return bodyResult.response;

  const parsed = createCaptionTemplateSchema.safeParse(bodyResult.data);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: parsed.error.issues[0]?.message ?? 'Validation failed',
        code: 'VALIDATION_ERROR',
      },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  try {
    const template = await createCaptionTemplate(
      {
        userId: auth.owner.profile.id,
        organisationId: auth.owner.profile.organisationId,
      },
      parsed.data
    );
    return NextResponse.json({ template }, { status: 201, headers: NO_STORE_HEADERS });
  } catch (err) {
    console.error(
      'Caption template API failure (POST /api/caption-templates):',
      err instanceof Error ? err.name : 'UnknownError'
    );
    return NextResponse.json(
      { error: 'Unable to create caption template.' },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}
