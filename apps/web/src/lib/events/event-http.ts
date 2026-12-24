/**
 * CRELUNE — Shared HTTP Helpers for Programmes & Events API Routes (Milestone 7)
 */

import { NextResponse } from 'next/server';
import { ZodError } from 'zod';
import {
  eventIdParamSchema,
  eventMaterialIdParamSchema,
} from '@crelune/shared';
import {
  EventConflictError,
  EventMaterialNotFoundError,
  EventNotFoundError,
  EventValidationError,
} from '@/lib/events/event-service';

const PRIVATE_NO_STORE_HEADERS = {
  'Cache-Control': 'private, no-store',
};

export function eventJsonResponse(
  body: unknown,
  status: number = 200
): NextResponse {
  return NextResponse.json(body, {
    status,
    headers: PRIVATE_NO_STORE_HEADERS,
  });
}

export function eventValidationErrorResponse(error: ZodError): NextResponse {
  const firstIssue = error.issues[0];
  return eventJsonResponse(
    {
      error: firstIssue?.message ?? 'Validation failed',
      code: 'VALIDATION_ERROR',
      issues: error.issues.map((issue) => ({
        path: issue.path.join('.'),
        message: issue.message,
      })),
    },
    400
  );
}

export function parseEventIdOrError(
  rawId: string
): { ok: true; id: string } | { ok: false; response: NextResponse } {
  const parsed = eventIdParamSchema.safeParse(rawId);
  if (!parsed.success) {
    return { ok: false, response: eventValidationErrorResponse(parsed.error) };
  }
  return { ok: true, id: parsed.data };
}

export function parseEventMaterialIdOrError(
  rawId: string
): { ok: true; id: string } | { ok: false; response: NextResponse } {
  const parsed = eventMaterialIdParamSchema.safeParse(rawId);
  if (!parsed.success) {
    return { ok: false, response: eventValidationErrorResponse(parsed.error) };
  }
  return { ok: true, id: parsed.data };
}

export function handleEventRouteError(
  err: unknown,
  context: string
): NextResponse {
  if (err instanceof EventNotFoundError) {
    return eventJsonResponse({ error: 'Event or programme not found' }, 404);
  }

  if (err instanceof EventMaterialNotFoundError) {
    return eventJsonResponse(
      { error: 'Event material checklist item not found' },
      404
    );
  }

  if (err instanceof EventValidationError) {
    return eventJsonResponse(
      { error: err.message, code: 'VALIDATION_ERROR' },
      400
    );
  }

  if (err instanceof EventConflictError) {
    return eventJsonResponse(
      {
        error: err.message,
        code: err.code,
      },
      409
    );
  }

  console.error(
    `Event API failure (${context}):`,
    err instanceof Error ? err.name : 'UnknownError'
  );
  return eventJsonResponse(
    { error: 'An unexpected server error occurred.' },
    500
  );
}
