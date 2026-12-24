import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextResponse } from 'next/server';

const {
  resolveAuthenticatedOwnerMock,
  validateRequestOriginMock,
  clearSessionCookieMock,
  listEventsMock,
  createEventMock,
  getEventDetailMock,
  updateEventMock,
  archiveEventMock,
  restoreEventMock,
  createEventMaterialMock,
  updateEventMaterialMock,
  deleteEventMaterialMock,
  createDesignJobForMaterialMock,
  syncEventRemindersMock,
} = vi.hoisted(() => ({
  resolveAuthenticatedOwnerMock: vi.fn(),
  validateRequestOriginMock: vi.fn(),
  clearSessionCookieMock: vi.fn(),
  listEventsMock: vi.fn(),
  createEventMock: vi.fn(),
  getEventDetailMock: vi.fn(),
  updateEventMock: vi.fn(),
  archiveEventMock: vi.fn(),
  restoreEventMock: vi.fn(),
  createEventMaterialMock: vi.fn(),
  updateEventMaterialMock: vi.fn(),
  deleteEventMaterialMock: vi.fn(),
  createDesignJobForMaterialMock: vi.fn(),
  syncEventRemindersMock: vi.fn(),
}));

vi.mock('@/lib/auth/owner-guard', () => ({
  resolveAuthenticatedOwner: resolveAuthenticatedOwnerMock,
  verifyActiveMobileOwnerInDatabase: vi.fn(),
}));

vi.mock('@/lib/auth/csrf', () => ({
  validateRequestOrigin: validateRequestOriginMock,
}));

vi.mock('@/lib/auth/session', () => ({
  clearSessionCookie: clearSessionCookieMock,
}));

vi.mock('@/lib/events/event-service', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/events/event-service')>();
  return {
    ...actual,
    listEvents: listEventsMock,
    createEvent: createEventMock,
    getEventDetail: getEventDetailMock,
    updateEvent: updateEventMock,
    archiveEvent: archiveEventMock,
    restoreEvent: restoreEventMock,
    createEventMaterial: createEventMaterialMock,
    updateEventMaterial: updateEventMaterialMock,
    deleteEventMaterial: deleteEventMaterialMock,
    createDesignJobForMaterial: createDesignJobForMaterialMock,
    syncEventReminders: syncEventRemindersMock,
  };
});

import {
  EventConflictError,
  EventMaterialNotFoundError,
  EventNotFoundError,
  EventValidationError,
} from '@/lib/events/event-service';
import { GET as listEventsRoute, POST as createEventRoute } from './route';
import { GET as getEventRoute, PATCH as patchEventRoute } from './[id]/route';
import { POST as archiveEventRoute } from './[id]/archive/route';
import { POST as restoreEventRoute } from './[id]/restore/route';
import { POST as createMaterialRoute } from './[id]/materials/route';
import {
  DELETE as deleteMaterialRoute,
  PATCH as patchMaterialRoute,
} from './[id]/materials/[materialId]/route';
import { POST as createDesignFromMaterialRoute } from './[id]/materials/[materialId]/create-design/route';
import { POST as syncRemindersRoute } from './sync-reminders/route';

const AUTHENTICATED_OWNER = {
  status: 'authenticated' as const,
  owner: {
    profile: {
      id: '11111111-1111-4111-8111-111111111111',
      organisationId: '22222222-2222-4222-8222-222222222222',
      organisationName: 'CRELUNE',
      email: 'owner@example.com',
      firstName: 'Workspace',
      lastName: 'Owner',
      role: 'OWNER',
    },
    preferences: null,
  },
};

const VALID_EVENT_ID = '55555555-5555-4555-8555-555555555555';
const VALID_MATERIAL_ID = '66666666-6666-4666-8666-666666666666';

describe('Milestone 7 Stage 7.2 Events & Programmes API Routes', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    resolveAuthenticatedOwnerMock.mockResolvedValue(AUTHENTICATED_OWNER);
    validateRequestOriginMock.mockReturnValue({ allowed: true });
    expect(NextResponse).toBeDefined();
  });

  it('enforces authentication on GET /api/events and CSRF on mutating routes', async () => {
    resolveAuthenticatedOwnerMock.mockResolvedValueOnce({ status: 'unauthenticated' });
    const unauthRes = await listEventsRoute(
      new Request('http://localhost:3000/api/events')
    );
    expect(unauthRes.status).toBe(401);

    validateRequestOriginMock.mockReturnValueOnce({
      allowed: false,
      reason: 'Cross-site origin rejected',
    });
    const csrfRes = await createEventRoute(
      new Request('http://localhost:3000/api/events', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: 'Easter Convention',
          startDate: '2026-04-03',
        }),
      })
    );
    expect(csrfRes.status).toBe(403);
  });

  it('lists and creates events with strict Zod validation', async () => {
    listEventsMock.mockResolvedValueOnce({
      todayIso: '2026-03-01',
      events: [],
      pagination: {
        page: 1,
        limit: 25,
        total: 0,
        totalPages: 1,
        hasNextPage: false,
        hasPreviousPage: false,
      },
      counts: {
        upcomingCount: 0,
        inProgressCount: 0,
        completedCount: 0,
        pastCount: 0,
        archivedCount: 0,
      },
    });

    const listRes = await listEventsRoute(
      new Request('http://localhost:3000/api/events?scope=upcoming&category=CONFERENCE')
    );
    expect(listRes.status).toBe(200);
    expect(listEventsMock).toHaveBeenCalledWith(
      AUTHENTICATED_OWNER.owner.profile.organisationId,
      AUTHENTICATED_OWNER.owner.profile.id,
      expect.objectContaining({ scope: 'upcoming', category: 'CONFERENCE' })
    );

    const invalidDateRangeRes = await createEventRoute(
      new Request('http://localhost:3000/api/events', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: 'Youth Camp',
          startDate: '2026-08-10',
          endDate: '2026-08-08',
        }),
      })
    );
    expect(invalidDateRangeRes.status).toBe(400);

    createEventMock.mockResolvedValueOnce({ id: VALID_EVENT_ID, title: 'Youth Camp' });
    const createRes = await createEventRoute(
      new Request('http://localhost:3000/api/events', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: 'Youth Camp',
          category: 'YOUTH_PROGRAMME',
          startDate: '2026-08-10',
          endDate: '2026-08-12',
          startTime: '09:00',
        }),
      })
    );
    expect(createRes.status).toBe(201);
    const createBody = await createRes.json();
    expect(createBody.event.id).toBe(VALID_EVENT_ID);
  });

  it('handles GET/PATCH /api/events/[id], archive/restore, and 404/400 errors', async () => {
    getEventDetailMock.mockRejectedValueOnce(new EventNotFoundError());
    const missingRes = await getEventRoute(
      new Request(`http://localhost:3000/api/events/${VALID_EVENT_ID}`),
      { params: Promise.resolve({ id: VALID_EVENT_ID }) }
    );
    expect(missingRes.status).toBe(404);

    updateEventMock.mockRejectedValueOnce(
      new EventValidationError('End date cannot be earlier than start date.')
    );
    const badPatchRes = await patchEventRoute(
      new Request(`http://localhost:3000/api/events/${VALID_EVENT_ID}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ endDate: '2026-01-01' }),
      }),
      { params: Promise.resolve({ id: VALID_EVENT_ID }) }
    );
    expect(badPatchRes.status).toBe(400);

    archiveEventMock.mockResolvedValueOnce({ id: VALID_EVENT_ID, isActive: false });
    const archiveRes = await archiveEventRoute(
      new Request(`http://localhost:3000/api/events/${VALID_EVENT_ID}/archive`, {
        method: 'POST',
      }),
      { params: Promise.resolve({ id: VALID_EVENT_ID }) }
    );
    expect(archiveRes.status).toBe(200);

    restoreEventMock.mockResolvedValueOnce({ id: VALID_EVENT_ID, isActive: true });
    const restoreRes = await restoreEventRoute(
      new Request(`http://localhost:3000/api/events/${VALID_EVENT_ID}/restore`, {
        method: 'POST',
      }),
      { params: Promise.resolve({ id: VALID_EVENT_ID }) }
    );
    expect(restoreRes.status).toBe(200);
  });

  it('manages programme materials CRUD, design job creation, 409 conflicts, and reminder sync', async () => {
    createEventMaterialMock.mockResolvedValueOnce({
      id: VALID_MATERIAL_ID,
      eventId: VALID_EVENT_ID,
      title: 'Main Poster',
      materialType: 'PROGRAMME_FLYER',
      status: 'PENDING',
      effectiveStatus: 'PENDING',
    });
    const addMatRes = await createMaterialRoute(
      new Request(`http://localhost:3000/api/events/${VALID_EVENT_ID}/materials`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: 'Main Poster',
          materialType: 'PROGRAMME_FLYER',
        }),
      }),
      { params: Promise.resolve({ id: VALID_EVENT_ID }) }
    );
    expect(addMatRes.status).toBe(201);

    updateEventMaterialMock.mockRejectedValueOnce(new EventMaterialNotFoundError());
    const missingMatRes = await patchMaterialRoute(
      new Request(
        `http://localhost:3000/api/events/${VALID_EVENT_ID}/materials/${VALID_MATERIAL_ID}`,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ status: 'READY' }),
        }
      ),
      { params: Promise.resolve({ id: VALID_EVENT_ID, materialId: VALID_MATERIAL_ID }) }
    );
    expect(missingMatRes.status).toBe(404);

    deleteEventMaterialMock.mockResolvedValueOnce(undefined);
    const delMatRes = await deleteMaterialRoute(
      new Request(
        `http://localhost:3000/api/events/${VALID_EVENT_ID}/materials/${VALID_MATERIAL_ID}`,
        { method: 'DELETE' }
      ),
      { params: Promise.resolve({ id: VALID_EVENT_ID, materialId: VALID_MATERIAL_ID }) }
    );
    expect(delMatRes.status).toBe(200);

    createDesignJobForMaterialMock.mockResolvedValueOnce({
      designJobId: 'job_0123456789',
      material: {
        id: VALID_MATERIAL_ID,
        designJobId: 'job_0123456789',
      },
    });
    const createDesignRes = await createDesignFromMaterialRoute(
      new Request(
        `http://localhost:3000/api/events/${VALID_EVENT_ID}/materials/${VALID_MATERIAL_ID}/create-design`,
        { method: 'POST' }
      ),
      { params: Promise.resolve({ id: VALID_EVENT_ID, materialId: VALID_MATERIAL_ID }) }
    );
    expect(createDesignRes.status).toBe(201);

    createDesignJobForMaterialMock.mockRejectedValueOnce(
      new EventConflictError('Already linked', 'MATERIAL_ALREADY_LINKED')
    );
    const conflictDesignRes = await createDesignFromMaterialRoute(
      new Request(
        `http://localhost:3000/api/events/${VALID_EVENT_ID}/materials/${VALID_MATERIAL_ID}/create-design`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ priority: 'HIGH' }),
        }
      ),
      { params: Promise.resolve({ id: VALID_EVENT_ID, materialId: VALID_MATERIAL_ID }) }
    );
    expect(conflictDesignRes.status).toBe(409);

    syncEventRemindersMock.mockResolvedValueOnce({
      scheduledCount: 3,
      sentCount: 1,
      skippedCount: 0,
    });
    const syncRes = await syncRemindersRoute(
      new Request('http://localhost:3000/api/events/sync-reminders', {
        method: 'POST',
      })
    );
    expect(syncRes.status).toBe(200);
    expect(await syncRes.json()).toEqual({
      scheduledCount: 3,
      sentCount: 1,
      skippedCount: 0,
    });
  });
});
