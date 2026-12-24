// @vitest-environment jsdom

import React from 'react';
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { EventDetail, EventListResponse } from '@crelune/shared';
import { EventsWorkspaceClient } from '@/components/events/EventsWorkspaceClient';
import { EventDetailClient } from '@/components/events/EventDetailClient';

const EVENT_ID = 'evt_7777777777777777';
const MAT_UNLINKED_ID = 'mat_1111111111111111';
const MAT_READY_ID = 'mat_2222222222222222';
const JOB_ID = 'job_3333333333333333';

const BASE_LIST_RESPONSE: EventListResponse = {
  todayIso: '2026-07-01',
  events: [
    {
      id: EVENT_ID,
      title: 'Midyear Revival Convention',
      category: 'CONFERENCE',
      status: 'UPCOMING',
      startDate: '2026-07-18',
      endDate: '2026-07-19',
      startTime: '09:00',
      location: 'Main Auditorium',
      theme: 'Walking in Light',
      isActive: true,
      archivedAt: null,
      completedAt: null,
      cancelledAt: null,
      materialsProgress: {
        total: 2,
        readyCount: 1,
        publishedCount: 0,
        inProgressCount: 0,
        pendingCount: 1,
        skippedCount: 0,
        activeCount: 2,
        allActiveReady: false,
      },
      designJobsCount: 1,
      daysUntil: 17,
      createdAt: '2026-07-01T08:00:00.000Z',
      updatedAt: '2026-07-01T08:00:00.000Z',
    },
  ],
  pagination: {
    page: 1,
    limit: 25,
    total: 1,
    totalPages: 1,
    hasNextPage: false,
    hasPreviousPage: false,
  },
  counts: {
    upcomingCount: 1,
    inProgressCount: 0,
    completedCount: 0,
    pastCount: 0,
    archivedCount: 0,
  },
};

const BASE_DETAIL: EventDetail = {
  ...BASE_LIST_RESPONSE.events[0]!,
  description: 'Annual summer spiritual convention.',
  notes: 'Use bright gold and deep violet palette.',
  materials: [
    {
      id: MAT_READY_ID,
      eventId: EVENT_ID,
      title: 'Main Poster',
      materialType: 'PROGRAMME_FLYER',
      status: 'PENDING',
      effectiveStatus: 'READY',
      dueDate: '2026-07-10',
      notes: 'Instagram 4:5 portrait',
      sortOrder: 0,
      designJobId: JOB_ID,
      designJob: {
        id: JOB_ID,
        title: 'Midyear Revival Convention — Main Poster',
        category: 'CHURCH_PROGRAMME_FLYER',
        status: 'EXPORTED',
        priority: 'HIGH',
        dueDate: '2026-07-10',
        approvedAt: '2026-07-05T10:00:00.000Z',
        exportedAt: '2026-07-05T11:00:00.000Z',
        publishedAt: null,
      },
      createdAt: '2026-07-01T08:00:00.000Z',
      updatedAt: '2026-07-01T08:00:00.000Z',
    },
    {
      id: MAT_UNLINKED_ID,
      eventId: EVENT_ID,
      title: 'Projection Welcome Slide',
      materialType: 'PROJECTION_ASSET',
      status: 'PENDING',
      effectiveStatus: 'PENDING',
      dueDate: '2026-07-14',
      notes: '16:9 widescreen',
      sortOrder: 1,
      designJobId: null,
      designJob: null,
      createdAt: '2026-07-01T08:00:00.000Z',
      updatedAt: '2026-07-01T08:00:00.000Z',
    },
  ],
  designJobs: [
    {
      id: JOB_ID,
      title: 'Midyear Revival Convention — Main Poster',
      category: 'CHURCH_PROGRAMME_FLYER',
      status: 'EXPORTED',
      priority: 'HIGH',
      dueDate: '2026-07-10',
      approvedAt: '2026-07-05T10:00:00.000Z',
      exportedAt: '2026-07-05T11:00:00.000Z',
      publishedAt: null,
    },
  ],
};

describe('Milestone 7 Stage 7.3 Web Events & Programmes UI', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    cleanup();
  });

  it('renders workspace events, switches to Monthly Calendar, creates an event, and syncs reminders', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.startsWith('/api/events/sync-reminders')) {
        return new Response(
          JSON.stringify({ scheduledCount: 4, sentCount: 1, skippedCount: 0 }),
          { status: 200 }
        );
      }
      if (url === '/api/events' && init?.method === 'POST') {
        return new Response(JSON.stringify({ event: BASE_DETAIL }), {
          status: 201,
        });
      }
      return new Response(JSON.stringify(BASE_LIST_RESPONSE), { status: 200 });
    });
    vi.stubGlobal('fetch', fetchMock);

    render(<EventsWorkspaceClient initialData={BASE_LIST_RESPONSE} />);

    expect(screen.getByText('Midyear Revival Convention')).toBeTruthy();
    expect(screen.getByText('1/2 materials ready')).toBeTruthy();

    // Switch to Monthly Calendar view
    fireEvent.click(screen.getByRole('button', { name: 'Monthly Calendar' }));
    expect(await screen.findByText('July 2026')).toBeTruthy();

    // Sync reminders
    fireEvent.click(screen.getByRole('button', { name: /Sync Reminders/i }));
    expect(
      await screen.findByText(/Reminders synced: 4 scheduled, 1 sent/i)
    ).toBeTruthy();

    // Create event via modal
    fireEvent.click(screen.getByRole('button', { name: /New Event/i }));
    fireEvent.change(screen.getByLabelText(/Event Title/i), {
      target: { value: 'Youth Worship Night' },
    });
    fireEvent.change(screen.getByLabelText(/Start Date/i), {
      target: { value: '2026-07-24' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Create Event' }));

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        '/api/events',
        expect.objectContaining({ method: 'POST' })
      );
    });
  });

  it('shows linked Ready vs Published checklist readiness, adds a material, and creates a linked Design Job', async () => {
    const refreshedAfterCreateDesign: EventDetail = {
      ...BASE_DETAIL,
      materialsProgress: {
        total: 2,
        readyCount: 1,
        publishedCount: 0,
        inProgressCount: 0,
        pendingCount: 1,
        skippedCount: 0,
        activeCount: 2,
        allActiveReady: false,
      },
    };

    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.endsWith(`/materials/${MAT_UNLINKED_ID}/create-design`) && init?.method === 'POST') {
        return new Response(
          JSON.stringify({ designJobId: 'job_new_1234', material: BASE_DETAIL.materials[1] }),
          { status: 201 }
        );
      }
      if (url.endsWith('/materials') && init?.method === 'POST') {
        return new Response(
          JSON.stringify({
            material: {
              ...BASE_DETAIL.materials[1],
              id: 'mat_new_999',
              title: 'Stage LED Loop',
            },
          }),
          { status: 201 }
        );
      }
      if (url.endsWith('/archive') && init?.method === 'POST') {
        return new Response(
          JSON.stringify({
            event: {
              ...BASE_DETAIL,
              isActive: false,
              archivedAt: '2026-07-02T00:00:00.000Z',
            },
          }),
          { status: 200 }
        );
      }
      return new Response(JSON.stringify({ event: refreshedAfterCreateDesign }), {
        status: 200,
      });
    });
    vi.stubGlobal('fetch', fetchMock);

    render(<EventDetailClient initialEvent={BASE_DETAIL} />);

    // Linked Exported job marks material Ready (distinct from Published)
    expect(screen.getAllByText('Ready').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('1 / 2 Ready')).toBeTruthy();

    // Add material
    fireEvent.change(screen.getByLabelText('Material title'), {
      target: { value: 'Stage LED Loop' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Add Material/i }));

    await waitFor(() => {
      expect(
        screen.getByText(/Added "Stage LED Loop" to programme checklist/i)
      ).toBeTruthy();
    });

    // Create linked Design Job from unlinked material
    fireEvent.click(screen.getByRole('button', { name: /Create Design Job/i }));
    await waitFor(() => {
      expect(
        screen.getByText(/Created Design Job for "Projection Welcome Slide"/i)
      ).toBeTruthy();
    });

    // Archive event
    fireEvent.click(screen.getByRole('button', { name: /Archive/i }));
    expect(await screen.findByText('Archived')).toBeTruthy();
  });
});
