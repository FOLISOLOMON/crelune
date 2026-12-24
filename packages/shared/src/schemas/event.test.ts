import { describe, expect, it } from 'vitest';
import {
  createDesignJobSchema,
  updateDesignJobSchema,
} from './design-job.js';
import {
  createEventMaterialSchema,
  createEventSchema,
  eventListQuerySchema,
  updateEventSchema,
} from './event.js';

describe('Programmes & Events Zod Schemas (Milestone 7 Stage 7.1)', () => {
  it('validates createEventSchema with civil dates, optional endDate, and 24-hour startTime', () => {
    const parsed = createEventSchema.parse({
      title: '  Midyear Thanksgiving Service  ',
      category: 'SPECIAL_PROGRAMME',
      startDate: '2026-07-12',
      endDate: '2026-07-14',
      startTime: '09:30',
      location: 'Main Sanctuary',
      theme: 'Gratitude & Grace',
    });

    expect(parsed.title).toBe('Midyear Thanksgiving Service');
    expect(parsed.startDate).toBe('2026-07-12');
    expect(parsed.endDate).toBe('2026-07-14');
    expect(parsed.startTime).toBe('09:30');
    expect(parsed.status).toBe('UPCOMING');
  });

  it('rejects endDate earlier than startDate and invalid startTime or non-existent civil dates', () => {
    const earlierEnd = createEventSchema.safeParse({
      title: 'Retreat',
      startDate: '2026-08-10',
      endDate: '2026-08-08',
    });
    expect(earlierEnd.success).toBe(false);

    const badTime = createEventSchema.safeParse({
      title: 'Evening Vigil',
      startDate: '2026-08-10',
      startTime: '25:99',
    });
    expect(badTime.success).toBe(false);

    const badDate = createEventSchema.safeParse({
      title: 'Invalid Date Event',
      startDate: '2026-02-30',
    });
    expect(badDate.success).toBe(false);

    const emptyUpdate = updateEventSchema.safeParse({});
    expect(emptyUpdate.success).toBe(false);
  });

  it('validates eventListQuerySchema defaults and filters cleanly', () => {
    const defaults = eventListQuerySchema.parse({});
    expect(defaults).toEqual({
      status: 'active',
      category: 'ALL',
      scope: 'all',
      includeArchived: false,
      page: 1,
      limit: 25,
    });

    const filtered = eventListQuerySchema.parse({
      q: ' youth ',
      scope: 'month',
      year: '2026',
      month: '7',
      category: 'YOUTH_PROGRAMME',
    });
    expect(filtered.q).toBe('youth');
    expect(filtered.year).toBe(2026);
    expect(filtered.month).toBe(7);
  });

  it('validates createEventMaterialSchema and links DesignJob.eventId cleanly', () => {
    const material = createEventMaterialSchema.parse({
      title: 'Projection Welcome Slide',
      materialType: 'PROJECTION_ASSET',
      dueDate: '2026-07-05',
    });
    expect(material.status).toBe('PENDING');

    const linkedDesign = createDesignJobSchema.parse({
      title: 'Youth Summit Flyer',
      category: 'CHURCH_PROGRAMME_FLYER',
      eventId: 'evt_0123456789',
    });
    expect(linkedDesign.eventId).toBe('evt_0123456789');

    const clearedDesignEvent = updateDesignJobSchema.parse({
      eventId: null,
    });
    expect(clearedDesignEvent.eventId).toBeNull();
  });
});
