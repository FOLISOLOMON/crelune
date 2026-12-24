// @vitest-environment jsdom
import React from 'react';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ExportRecordSummary } from '@crelune/shared';
import { DesignExportsPanel } from './DesignExportsPanel';

const mockSetApproval = vi.fn();
const mockUpdateMetadata = vi.fn();

vi.mock('@/lib/designs/design-api-client', async () => {
  const actual = await vi.importActual<
    typeof import('@/lib/designs/design-api-client')
  >('@/lib/designs/design-api-client');
  return {
    ...actual,
    setExportPublishApprovalRequest: (...args: unknown[]) =>
      mockSetApproval(...args),
    updateExportMetadataRequest: (...args: unknown[]) =>
      mockUpdateMetadata(...args),
  };
});

const SAMPLE_EXPORT: ExportRecordSummary = {
  id: 'exp_12345678',
  designJobId: 'job_12345678',
  format: 'PNG',
  mimeType: 'image/png',
  byteSize: 204800,
  sha256: 'a'.repeat(64),
  widthPx: 1080,
  heightPx: 1350,
  resolutionDpi: 300,
  isApprovedForPublish: false,
  ownerApprovedAt: null,
  publishedAt: null,
  createdAt: '2026-12-20T10:00:00.000Z',
};

describe('DesignExportsPanel', () => {
  afterEach(() => {
    cleanup();
  });

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders empty state without Affinity, template, or agent references', () => {
    const { container } = render(
      <DesignExportsPanel jobId="job_12345678" initialExports={[]} />
    );
    expect(screen.getByText(/Finished Flyers & Deliverables/i)).toBeTruthy();
    expect(
      screen.getByText(/No finished flyer files uploaded for this design job yet/i)
    ).toBeTruthy();
    expect(container.textContent).not.toMatch(/affinity|dispatch|creative agent/i);
  });

  it('displays uploaded flyer preview and toggles publish approval', async () => {
    mockSetApproval.mockResolvedValue({
      ...SAMPLE_EXPORT,
      isApprovedForPublish: true,
      ownerApprovedAt: '2026-12-20T10:05:00.000Z',
    });

    render(
      <DesignExportsPanel
        jobId="job_12345678"
        initialExports={[SAMPLE_EXPORT]}
      />
    );

    expect(screen.getByText('1080 × 1350 px')).toBeTruthy();
    expect(screen.getByText('Awaiting Publish Approval')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Approve Flyer/i }));

    await waitFor(() => {
      expect(mockSetApproval).toHaveBeenCalledWith(
        'job_12345678',
        'exp_12345678',
        { isApprovedForPublish: true }
      );
      expect(screen.getByText('Approved for Publish')).toBeTruthy();
    });
  });

  it('displays variant label, revision note, and toggles Final status', async () => {
    mockUpdateMetadata.mockResolvedValue({
      ...SAMPLE_EXPORT,
      variantLabel: 'WhatsApp Status (9:16)',
      revisionNote: 'Fixed surname spelling',
      isFinal: true,
    });

    render(
      <DesignExportsPanel
        jobId="job_12345678"
        initialExports={[
          {
            ...SAMPLE_EXPORT,
            variantLabel: 'WhatsApp Status (9:16)',
            revisionNote: 'Fixed surname spelling',
            isFinal: false,
          },
        ]}
      />
    );

    expect(
      screen.getAllByText('WhatsApp Status (9:16)').length
    ).toBeGreaterThanOrEqual(1);
    expect(screen.getByText(/Fixed surname spelling/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Mark Final/i }));

    await waitFor(() => {
      expect(mockUpdateMetadata).toHaveBeenCalledWith(
        'job_12345678',
        'exp_12345678',
        { isFinal: true }
      );
      expect(screen.getAllByText('Final').length).toBeGreaterThanOrEqual(1);
    });
  });
});
