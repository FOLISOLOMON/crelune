import { beforeEach, describe, expect, it, vi } from 'vitest';

const {
  requireAuthenticatedOwnerApiMock,
  parseJsonBodyWithLimitMock,
  listCaptionTemplatesMock,
  createCaptionTemplateMock,
  updateCaptionTemplateMock,
  deleteCaptionTemplateMock,
} = vi.hoisted(() => ({
  requireAuthenticatedOwnerApiMock: vi.fn(),
  parseJsonBodyWithLimitMock: vi.fn(),
  listCaptionTemplatesMock: vi.fn(),
  createCaptionTemplateMock: vi.fn(),
  updateCaptionTemplateMock: vi.fn(),
  deleteCaptionTemplateMock: vi.fn(),
}));

vi.mock('@/lib/auth/api-owner-guard', () => ({
  requireAuthenticatedOwnerApi: requireAuthenticatedOwnerApiMock,
  parseJsonBodyWithLimit: parseJsonBodyWithLimitMock,
}));

vi.mock('@/lib/captions/caption-template-service', async (importOriginal) => {
  const actual =
    await importOriginal<typeof import('@/lib/captions/caption-template-service')>();
  return {
    ...actual,
    listCaptionTemplates: listCaptionTemplatesMock,
    createCaptionTemplate: createCaptionTemplateMock,
    updateCaptionTemplate: updateCaptionTemplateMock,
    deleteCaptionTemplate: deleteCaptionTemplateMock,
  };
});

import { GET, POST } from './route';
import { DELETE, PATCH } from './[id]/route';

const AUTH_OK = {
  ok: true as const,
  owner: {
    profile: {
      id: 'usr_owner_1234',
      organisationId: 'org_owner_1234',
    },
  },
};

describe('Caption Templates API Routes', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    requireAuthenticatedOwnerApiMock.mockResolvedValue(AUTH_OK);
  });

  it('lists caption templates with private no-store header', async () => {
    listCaptionTemplatesMock.mockResolvedValue([
      {
        id: 'cap_12345678',
        title: 'Birthday Blessing',
        category: 'BIRTHDAY',
        body: 'Happy Birthday {{name}}!',
        isDefault: true,
        createdAt: '2026-12-24T00:00:00.000Z',
        updatedAt: '2026-12-24T00:00:00.000Z',
      },
    ]);

    const res = await GET(
      new Request('http://localhost:3000/api/caption-templates?category=BIRTHDAY')
    );
    expect(res.status).toBe(200);
    expect(res.headers.get('cache-control')).toBe('private, no-store');
    expect(listCaptionTemplatesMock).toHaveBeenCalledWith(
      'org_owner_1234',
      'BIRTHDAY'
    );
  });

  it('creates, updates, and deletes a caption template', async () => {
    parseJsonBodyWithLimitMock.mockResolvedValueOnce({
      ok: true,
      data: {
        title: 'Sunday Service',
        category: 'EVENT',
        body: 'Join us for {{eventTitle}}!',
        isDefault: true,
      },
    });
    createCaptionTemplateMock.mockResolvedValue({
      id: 'cap_12345678',
      title: 'Sunday Service',
      category: 'EVENT',
      body: 'Join us for {{eventTitle}}!',
      isDefault: true,
      createdAt: '2026-12-24T00:00:00.000Z',
      updatedAt: '2026-12-24T00:00:00.000Z',
    });

    const createRes = await POST(
      new Request('http://localhost:3000/api/caption-templates', { method: 'POST' })
    );
    expect(createRes.status).toBe(201);

    parseJsonBodyWithLimitMock.mockResolvedValueOnce({
      ok: true,
      data: { title: 'Updated Title' },
    });
    updateCaptionTemplateMock.mockResolvedValue({ id: 'cap_12345678' });
    const patchRes = await PATCH(
      new Request('http://localhost:3000/api/caption-templates/cap_12345678', {
        method: 'PATCH',
      }),
      { params: Promise.resolve({ id: 'cap_12345678' }) }
    );
    expect(patchRes.status).toBe(200);

    deleteCaptionTemplateMock.mockResolvedValue(undefined);
    const delRes = await DELETE(
      new Request('http://localhost:3000/api/caption-templates/cap_12345678', {
        method: 'DELETE',
      }),
      { params: Promise.resolve({ id: 'cap_12345678' }) }
    );
    expect(delRes.status).toBe(200);
  });
});
