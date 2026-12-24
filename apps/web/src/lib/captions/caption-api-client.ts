import type {
  CaptionTemplateCategory,
  CaptionTemplateDto,
  CreateCaptionTemplateInput,
  UpdateCaptionTemplateInput,
} from '@crelune/shared';

export class CaptionApiError extends Error {
  public readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'CaptionApiError';
    this.status = status;
  }
}

async function readJsonSafely(res: Response): Promise<Record<string, unknown>> {
  try {
    const data = await res.json();
    if (data && typeof data === 'object') {
      return data as Record<string, unknown>;
    }
    return {};
  } catch {
    return {};
  }
}

function errorFromBody(
  res: Response,
  body: Record<string, unknown>,
  fallback: string
): CaptionApiError {
  const message =
    typeof body.error === 'string' && body.error.trim().length > 0
      ? body.error
      : fallback;
  return new CaptionApiError(message, res.status);
}

export async function fetchCaptionTemplatesRequest(
  category?: CaptionTemplateCategory,
  signal?: AbortSignal
): Promise<CaptionTemplateDto[]> {
  const params = new URLSearchParams();
  if (category) params.set('category', category);
  const qs = params.toString();
  const res = await fetch(
    qs ? `/api/caption-templates?${qs}` : '/api/caption-templates',
    {
      method: 'GET',
      credentials: 'same-origin',
      signal,
    }
  );
  const body = await readJsonSafely(res);
  if (!res.ok) {
    throw errorFromBody(res, body, 'Failed to load caption templates.');
  }
  return (body.templates ?? []) as CaptionTemplateDto[];
}

export async function createCaptionTemplateRequest(
  payload: CreateCaptionTemplateInput
): Promise<CaptionTemplateDto> {
  const res = await fetch('/api/caption-templates', {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const body = await readJsonSafely(res);
  if (!res.ok) {
    throw errorFromBody(res, body, 'Unable to create caption template.');
  }
  return body.template as CaptionTemplateDto;
}

export async function updateCaptionTemplateRequest(
  id: string,
  payload: UpdateCaptionTemplateInput
): Promise<CaptionTemplateDto> {
  const res = await fetch(`/api/caption-templates/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const body = await readJsonSafely(res);
  if (!res.ok) {
    throw errorFromBody(res, body, 'Unable to update caption template.');
  }
  return body.template as CaptionTemplateDto;
}

export async function deleteCaptionTemplateRequest(id: string): Promise<void> {
  const res = await fetch(`/api/caption-templates/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    credentials: 'same-origin',
  });
  const body = await readJsonSafely(res);
  if (!res.ok) {
    throw errorFromBody(res, body, 'Unable to delete caption template.');
  }
}
