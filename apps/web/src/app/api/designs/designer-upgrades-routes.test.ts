import { beforeEach, describe, expect, it, vi } from 'vitest';

const {
  requireAuthenticatedOwnerApiMock,
  parseJsonBodyWithLimitMock,
  batchCreateBirthdayFlyersMock,
  updateExportMetadataMock,
  listFlyerGalleryMock,
} = vi.hoisted(() => ({
  requireAuthenticatedOwnerApiMock: vi.fn(),
  parseJsonBodyWithLimitMock: vi.fn(),
  batchCreateBirthdayFlyersMock: vi.fn(),
  updateExportMetadataMock: vi.fn(),
  listFlyerGalleryMock: vi.fn(),
}));

vi.mock('@/lib/auth/api-owner-guard', () => ({
  requireAuthenticatedOwnerApi: requireAuthenticatedOwnerApiMock,
  parseJsonBodyWithLimit: parseJsonBodyWithLimitMock,
}));

vi.mock('@/lib/birthdays/birthday-overview-service', async (importOriginal) => {
  const actual =
    await importOriginal<
      typeof import('@/lib/birthdays/birthday-overview-service')
    >();
  return {
    ...actual,
    batchCreateBirthdayFlyers: batchCreateBirthdayFlyersMock,
  };
});

vi.mock('@/lib/designs/design-export-service', async (importOriginal) => {
  const actual =
    await importOriginal<
      typeof import('@/lib/designs/design-export-service')
    >();
  return {
    ...actual,
    updateExportMetadata: updateExportMetadataMock,
    listFlyerGallery: listFlyerGalleryMock,
  };
});

import { POST as batchCreatePost } from '@/app/api/birthdays/batch-create-flyers/route';
import { PATCH as patchExportMetadata } from '@/app/api/designs/[id]/exports/[exportId]/route';
import { GET as getGallery } from '@/app/api/designs/gallery/route';

const AUTH_OK = {
  ok: true as const,
  owner: {
    profile: {
      id: 'usr_owner_1234',
      organisationId: 'org_owner_1234',
    },
  },
};

describe('Designer Workflow Upgrade API Routes', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    requireAuthenticatedOwnerApiMock.mockResolvedValue(AUTH_OK);
  });

  it('POST /api/birthdays/batch-create-flyers validates input and returns private summary', async () => {
    parseJsonBodyWithLimitMock.mockResolvedValueOnce({
      ok: true,
      data: { scope: 'upcoming30d', priority: 'NORMAL', initialStatus: 'PENDING' },
    });
    batchCreateBirthdayFlyersMock.mockResolvedValueOnce({
      scope: 'upcoming30d',
      eligibleCount: 3,
      createdCount: 2,
      skippedExistingCount: 1,
      missingPhotoCount: 1,
      createdJobIds: ['job_1', 'job_2'],
    });

    const res = await batchCreatePost(
      new Request('http://localhost:3000/api/birthdays/batch-create-flyers', {
        method: 'POST',
      })
    );
    expect(res.status).toBe(200);
    expect(res.headers.get('cache-control')).toBe('private, no-store');
    expect(batchCreateBirthdayFlyersMock).toHaveBeenCalledWith(
      { userId: 'usr_owner_1234', organisationId: 'org_owner_1234' },
      { scope: 'upcoming30d', priority: 'NORMAL', initialStatus: 'PENDING' }
    );
  });

  it('PATCH /api/designs/[id]/exports/[exportId] updates variant and isFinal metadata', async () => {
    parseJsonBodyWithLimitMock.mockResolvedValueOnce({
      ok: true,
      data: {
        variantLabel: 'Instagram Feed (4:5)',
        revisionNote: 'Color balanced',
        isFinal: true,
      },
    });
    updateExportMetadataMock.mockResolvedValueOnce({
      id: 'exp_12345678',
      variantLabel: 'Instagram Feed (4:5)',
      revisionNote: 'Color balanced',
      isFinal: true,
    });

    const res = await patchExportMetadata(
      new Request(
        'http://localhost:3000/api/designs/job_12345678/exports/exp_12345678',
        { method: 'PATCH' }
      ),
      {
        params: Promise.resolve({
          id: 'job_12345678',
          exportId: 'exp_12345678',
        }),
      }
    );
    expect(res.status).toBe(200);
    expect(updateExportMetadataMock).toHaveBeenCalledWith(
      { userId: 'usr_owner_1234', organisationId: 'org_owner_1234' },
      'job_12345678',
      'exp_12345678',
      {
        variantLabel: 'Instagram Feed (4:5)',
        revisionNote: 'Color balanced',
        isFinal: true,
      }
    );
  });

  it('GET /api/designs/gallery forwards parsed filters with private cache header', async () => {
    listFlyerGalleryMock.mockResolvedValueOnce({
      items: [],
      pagination: {
        page: 1,
        limit: 12,
        total: 0,
        totalPages: 1,
        hasNextPage: false,
        hasPreviousPage: false,
      },
    });

    const res = await getGallery(
      new Request(
        'http://localhost:3000/api/designs/gallery?category=BIRTHDAY_FLYER&approval=approved&limit=12'
      )
    );
    expect(res.status).toBe(200);
    expect(res.headers.get('cache-control')).toBe('private, no-store');
    expect(listFlyerGalleryMock).toHaveBeenCalledWith('org_owner_1234', {
      category: 'BIRTHDAY_FLYER',
      approval: 'approved',
      page: 1,
      limit: 12,
    });
  });
});
