// @vitest-environment jsdom
import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { CaptionTemplateDto, DesignJobDetail } from '@crelune/shared';
import { DesignerCopyPackCard } from './DesignerCopyPackCard';

const BASE_JOB: DesignJobDetail = {
  id: 'job_12345678',
  title: 'Grace Mensah Birthday Flyer 2026',
  category: 'BIRTHDAY_FLYER',
  status: 'PENDING',
  priority: 'HIGH',
  memberId: 'mem_12345678',
  member: {
    id: 'mem_12345678',
    fullName: 'Grace Mensah',
    preferredName: 'Gracie',
    hasPhoto: false,
    photoUpdatedAt: null,
    isActive: true,
  },
  eventId: null,
  event: null,
  birthdayTargetYear: 2026,
  targetPlatform: 'Instagram',
  dimensions: '1080x1350',
  dueDate: '2026-11-29',
  approvedAt: null,
  exportedAt: null,
  publishedAt: null,
  cancelledAt: null,
  createdAt: '2026-11-01T10:00:00.000Z',
  updatedAt: '2026-11-01T10:00:00.000Z',
  requiredText: 'Happy Birthday Grace Mensah',
  referenceNotes: null,
  notes: null,
  history: [],
};

const CUSTOM_TEMPLATE: CaptionTemplateDto = {
  id: 'cap_12345678',
  title: 'Church Warm Blessing',
  category: 'BIRTHDAY',
  body: 'Rejoice with {{preferredName}} ({{name}}) on {{birthdayDate}}!',
  isDefault: true,
  createdAt: '2026-11-01T00:00:00.000Z',
  updatedAt: '2026-11-01T00:00:00.000Z',
};

describe('DesignerCopyPackCard', () => {
  const writeTextMock = vi.fn().mockResolvedValue(undefined);

  beforeEach(() => {
    vi.clearAllMocks();
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: writeTextMock },
      configurable: true,
    });
  });

  it('renders rendered caption with weekday date and missing-photo upload link', async () => {
    render(
      <DesignerCopyPackCard
        job={BASE_JOB}
        captionTemplates={[CUSTOM_TEMPLATE]}
      />
    );

    const textarea = screen.getByLabelText(
      'Rendered post caption'
    ) as HTMLTextAreaElement;
    expect(textarea.value).toBe(
      'Rejoice with Gracie (Grace Mensah) on Sun, 29 Nov 2026!'
    );

    const uploadLink = screen.getByRole('link', {
      name: /No photo yet — Upload Photo/i,
    });
    expect(uploadLink.getAttribute('href')).toBe('/members/mem_12345678');

    fireEvent.click(screen.getByRole('button', { name: /Copy Name/i }));
    await waitFor(() => {
      expect(writeTextMock).toHaveBeenCalledWith('Grace Mensah');
    });

    fireEvent.click(screen.getByRole('button', { name: /Copy Post Caption/i }));
    await waitFor(() => {
      expect(writeTextMock).toHaveBeenCalledWith(
        'Rejoice with Gracie (Grace Mensah) on Sun, 29 Nov 2026!'
      );
    });
  });

  it('shows download photo link when member has a private photo', () => {
    render(
      <DesignerCopyPackCard
        job={{
          ...BASE_JOB,
          member: {
            ...BASE_JOB.member!,
            hasPhoto: true,
            photoUpdatedAt: '2026-11-02T00:00:00.000Z',
          },
        }}
      />
    );

    const dl = screen.getByRole('link', { name: /Download Photo/i });
    expect(dl.getAttribute('href')).toBe('/api/members/mem_12345678/photo');
  });
});
