import { describe, expect, it } from 'vitest';
import {
  EVENT_CATEGORIES,
  EVENT_MATERIAL_TYPES,
  computeEventMaterialsProgress,
  deriveEventMaterialStatusFromDesignJob,
  resolveEffectiveEventMaterialStatus,
} from './event.js';

describe('Programmes & Events Domain Rules (Milestone 7 Stage 7.1)', () => {
  it('defines all 7 approved event categories and material types', () => {
    expect(EVENT_CATEGORIES).toEqual([
      'SUNDAY_SERVICE',
      'PRAYER_MEETING',
      'CONFERENCE',
      'SPECIAL_PROGRAMME',
      'YOUTH_PROGRAMME',
      'OUTREACH',
      'OTHER',
    ]);
    expect(EVENT_MATERIAL_TYPES).toContain('PROGRAMME_FLYER');
    expect(EVENT_MATERIAL_TYPES).toContain('ANNOUNCEMENT_SLIDE');
    expect(EVENT_MATERIAL_TYPES).toContain('PROJECTION_ASSET');
  });

  it('derives material readiness from linked DesignJob status while keeping READY and PUBLISHED distinct', () => {
    expect(deriveEventMaterialStatusFromDesignJob('DRAFT')).toBe('PENDING');
    expect(deriveEventMaterialStatusFromDesignJob('PENDING')).toBe('PENDING');
    expect(deriveEventMaterialStatusFromDesignJob('IN_PROGRESS')).toBe('IN_PROGRESS');
    expect(deriveEventMaterialStatusFromDesignJob('AWAITING_REVIEW')).toBe('IN_PROGRESS');
    expect(deriveEventMaterialStatusFromDesignJob('APPROVED')).toBe('READY');
    expect(deriveEventMaterialStatusFromDesignJob('EXPORTED')).toBe('READY');
    expect(deriveEventMaterialStatusFromDesignJob('PUBLISHED')).toBe('PUBLISHED');
    expect(deriveEventMaterialStatusFromDesignJob('CANCELLED')).toBe('SKIPPED');
  });

  it('prefers linked DesignJob lifecycle over manual material status when linked', () => {
    expect(resolveEffectiveEventMaterialStatus('PENDING', 'EXPORTED')).toBe('READY');
    expect(resolveEffectiveEventMaterialStatus('READY', 'IN_PROGRESS')).toBe('IN_PROGRESS');
    expect(resolveEffectiveEventMaterialStatus('READY', null)).toBe('READY');
    expect(resolveEffectiveEventMaterialStatus('PENDING')).toBe('PENDING');
  });

  it('computes progress summary counts accurately and handles skipped items', () => {
    const partial = computeEventMaterialsProgress([
      { effectiveStatus: 'READY' },
      { effectiveStatus: 'PUBLISHED' },
      { effectiveStatus: 'IN_PROGRESS' },
      { effectiveStatus: 'SKIPPED' },
    ]);

    expect(partial).toEqual({
      total: 4,
      readyCount: 1,
      publishedCount: 1,
      inProgressCount: 1,
      pendingCount: 0,
      skippedCount: 1,
      activeCount: 3,
      allActiveReady: false,
    });

    const complete = computeEventMaterialsProgress([
      { effectiveStatus: 'READY' },
      { effectiveStatus: 'PUBLISHED' },
      { effectiveStatus: 'SKIPPED' },
    ]);
    expect(complete.allActiveReady).toBe(true);

    const allSkipped = computeEventMaterialsProgress([
      { effectiveStatus: 'SKIPPED' },
    ]);
    expect(allSkipped.allActiveReady).toBe(false);
  });
});
