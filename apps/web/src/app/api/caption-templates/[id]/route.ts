import { NextResponse } from 'next/server';
import {
  captionTemplateIdParamSchema,
  updateCaptionTemplateSchema,
} from '@crelune/shared';
import {
  parseJsonBodyWithLimit,
  requireAuthenticatedOwnerApi,
} from '@/lib/auth/api-owner-guard';
import {
  CaptionTemplateNotFoundError,
  deleteCaptionTemplate,
  updateCaptionTemplate,
} from '@/lib/captions/caption-template-service';

const NO_STORE_HEADERS = { 'Cache-Control': 'private, no-store' };

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuthenticatedOwnerApi(request, { verifyCsrf: true });
  if (!auth.ok) return auth.response;

  const { id: rawId } = await context.params;
  const parsedId = captionTemplateIdParamSchema.safeParse(rawId);
  if (!parsedId.success) {
    return NextResponse.json(
      { error: 'Invalid caption template identifier.' },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  const bodyResult = await parseJsonBodyWithLimit(request);
  if (!bodyResult.ok) return bodyResult.response;

  const parsed = updateCaptionTemplateSchema.safeParse(bodyResult.data);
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
    const template = await updateCaptionTemplate(
      {
        userId: auth.owner.profile.id,
        organisationId: auth.owner.profile.organisationId,
      },
      parsedId.data,
      parsed.data
    );
    return NextResponse.json({ template }, { status: 200, headers: NO_STORE_HEADERS });
  } catch (err) {
    if (err instanceof CaptionTemplateNotFoundError) {
      return NextResponse.json(
        { error: 'Caption template not found.' },
        { status: 404, headers: NO_STORE_HEADERS }
      );
    }
    console.error(
      'Caption template API failure (PATCH /api/caption-templates/[id]):',
      err instanceof Error ? err.name : 'UnknownError'
    );
    return NextResponse.json(
      { error: 'Unable to update caption template.' },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuthenticatedOwnerApi(request, { verifyCsrf: true });
  if (!auth.ok) return auth.response;

  const { id: rawId } = await context.params;
  const parsedId = captionTemplateIdParamSchema.safeParse(rawId);
  if (!parsedId.success) {
    return NextResponse.json(
      { error: 'Invalid caption template identifier.' },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  try {
    await deleteCaptionTemplate(
      {
        userId: auth.owner.profile.id,
        organisationId: auth.owner.profile.organisationId,
      },
      parsedId.data
    );
    return NextResponse.json({ deleted: true }, { status: 200, headers: NO_STORE_HEADERS });
  } catch (err) {
    if (err instanceof CaptionTemplateNotFoundError) {
      return NextResponse.json(
        { error: 'Caption template not found.' },
        { status: 404, headers: NO_STORE_HEADERS }
      );
    }
    console.error(
      'Caption template API failure (DELETE /api/caption-templates/[id]):',
      err instanceof Error ? err.name : 'UnknownError'
    );
    return NextResponse.json(
      { error: 'Unable to delete caption template.' },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}
