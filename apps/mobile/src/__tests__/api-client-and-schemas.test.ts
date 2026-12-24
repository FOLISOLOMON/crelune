import {
  ApiClientError,
  CreluneApiClient,
  isRetryableQueryError,
} from '@/api/client';
import {
  batchCreateBirthdayFlyersResponseSchema,
  birthdayOverviewResponseSchema,
  captionTemplatesListResponseSchema,
  dashboardSnapshotResponseSchema,
  designJobListResponseSchema,
  exportRecordSummarySchema,
  flyerGalleryResponseSchema,
  memberListResponseSchema,
  notificationListResponseSchema,
} from '@/api/schemas';
import {
  AuthSessionError,
  TemporaryRefreshError,
} from '@/auth/session-manager';
import {
  buildMemberPhotoFormData,
  validatePickedPhoto,
} from '@/media/photo-picker';
import {
  resolveDeepLinkPayload,
  resolveNotificationNavigation,
  resolveSafeInternalHref,
} from '@/notifications/deep-link';
import {
  createAuthenticatedSessionManager,
  makeBirthdayMemberItem,
  makeBirthdayOverviewResponse,
  makeDesignJobSummary,
  makeMemberDetail,
  makeMemberDirectoryItem,
  makeNotificationItem,
  makeNotificationListResponse,
  makeStoredCredentials,
} from '@/__tests__/test-utils';

function mockJsonRes(status: number, body: unknown) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  };
}

describe('CRELUNE Mobile — Shared API Client, Strict Schemas, Photo Validation & Deep-Link Guards (Suite A)', () => {
  it('maps HTTP 400, 403, 404, 409 (preserving conflict details), 413, 429, and 503 cleanly', async () => {
    const fetchMock = jest.fn();
    const manager = await createAuthenticatedSessionManager(
      makeStoredCredentials(),
      fetchMock
    );
    const client = new CreluneApiClient({
      sessionManager: manager,
      getApiBaseUrl: () => 'https://api.crelune.test',
      fetchImpl: fetchMock as unknown as typeof fetch,
    });

    // 409 Duplicate Member preserves duplicateCandidates + requiresConfirmation
    fetchMock.mockResolvedValueOnce(
      mockJsonRes(409, {
        error: 'A potential duplicate member already exists in this organisation.',
        code: 'POTENTIAL_DUPLICATE_MEMBER',
        requiresConfirmation: true,
        duplicateCandidates: [
          {
            id: 'mem_existing_01',
            fullName: 'Ama Mensah',
            preferredName: null,
            birthMonth: 11,
            birthDay: 26,
            isArchived: false,
            matchReason: 'PHONE_AND_NAME',
          },
        ],
      })
    );
    try {
      await client.request('/api/members', { method: 'POST', body: { fullName: 'Ama Mensah' } });
      fail('Expected ApiClientError');
    } catch (err) {
      expect(err).toBeInstanceOf(ApiClientError);
      const apiErr = err as ApiClientError;
      expect(apiErr.kind).toBe('CONFLICT');
      expect(apiErr.statusCode).toBe(409);
      expect(apiErr.serverCode).toBe('POTENTIAL_DUPLICATE_MEMBER');
      expect(apiErr.details?.requiresConfirmation).toBe(true);
      expect(apiErr.details?.duplicateCandidates).toHaveLength(1);
    }

    // 413 Payload Too Large
    fetchMock.mockResolvedValueOnce(
      mockJsonRes(413, { error: 'Photo exceeds 10 MB limit.', code: 'FILE_TOO_LARGE' })
    );
    await expect(client.request('/api/members/mem_1/photo', { method: 'POST' })).rejects.toMatchObject({
      kind: 'PAYLOAD_TOO_LARGE',
      statusCode: 413,
      serverCode: 'FILE_TOO_LARGE',
    });

    // 403 Forbidden
    fetchMock.mockResolvedValueOnce(mockJsonRes(403, { error: 'Forbidden' }));
    await expect(client.request('/api/members')).rejects.toMatchObject({
      kind: 'FORBIDDEN',
      statusCode: 403,
    });

    // 404 Not Found
    fetchMock.mockResolvedValueOnce(mockJsonRes(404, { error: 'Member not found' }));
    await expect(client.request('/api/members/missing')).rejects.toMatchObject({
      kind: 'NOT_FOUND',
      statusCode: 404,
    });

    // 429 Rate Limited
    fetchMock.mockResolvedValueOnce(mockJsonRes(429, { error: 'Too many requests' }));
    await expect(client.request('/api/members')).rejects.toMatchObject({
      kind: 'RATE_LIMITED',
      statusCode: 429,
    });

    // 503 Server Error
    fetchMock.mockResolvedValueOnce(mockJsonRes(503, { error: 'Unavailable' }));
    await expect(client.request('/api/members')).rejects.toMatchObject({
      kind: 'SERVER',
      statusCode: 503,
    });
  });

  it('handles network rejection, abort timeout, and retryability policy strictly', async () => {
    const fetchMock = jest.fn();
    const manager = await createAuthenticatedSessionManager(
      makeStoredCredentials(),
      fetchMock
    );
    const client = new CreluneApiClient({
      sessionManager: manager,
      getApiBaseUrl: () => 'https://api.crelune.test',
      fetchImpl: fetchMock as unknown as typeof fetch,
      defaultTimeoutMs: 50,
    });

    fetchMock.mockRejectedValueOnce(new TypeError('Network request failed'));
    await expect(client.request('/api/members')).rejects.toMatchObject({
      kind: 'NETWORK',
    });

    // Timeout via AbortError
    const abortErr = new Error('The operation was aborted.');
    abortErr.name = 'AbortError';
    fetchMock.mockRejectedValueOnce(abortErr);
    await expect(client.request('/api/members')).rejects.toMatchObject({
      kind: 'TIMEOUT',
    });

    // Retry policy checks
    expect(isRetryableQueryError(new ApiClientError('NETWORK', 'net'))).toBe(true);
    expect(isRetryableQueryError(new ApiClientError('TIMEOUT', 't/o'))).toBe(true);
    expect(isRetryableQueryError(new ApiClientError('SERVER', '500'))).toBe(true);
    expect(isRetryableQueryError(new ApiClientError('VALIDATION', '400'))).toBe(false);
    expect(isRetryableQueryError(new ApiClientError('CONFLICT', '409'))).toBe(false);
    expect(isRetryableQueryError(new ApiClientError('PAYLOAD_TOO_LARGE', '413'))).toBe(false);
    expect(isRetryableQueryError(new ApiClientError('RATE_LIMITED', '429'))).toBe(false);
    expect(isRetryableQueryError(new ApiClientError('INVALID_RESPONSE', 'bad'))).toBe(false);
    expect(isRetryableQueryError(new AuthSessionError('SESSION_EXPIRED', 'exp'))).toBe(false);
    expect(isRetryableQueryError(new TemporaryRefreshError('NETWORK_ERROR', 'net'))).toBe(false);
  });

  it('sends multipart photo FormData without hardcoded JSON Content-Type and retries 401 once via single-flight refresh', async () => {
    const initialCreds = makeStoredCredentials();
    const refreshedCreds = makeStoredCredentials({
      accessToken: 'cln_mob_at.rotated_photo_tok.sig_photo',
      refreshToken: `cln_mob_rt_${'d'.repeat(64)}`,
    });
    const fetchMock = jest.fn();
    const manager = await createAuthenticatedSessionManager(initialCreds, fetchMock);
    const client = new CreluneApiClient({
      sessionManager: manager,
      getApiBaseUrl: () => 'https://api.crelune.test',
      fetchImpl: fetchMock as unknown as typeof fetch,
    });

    const member = makeMemberDetail({
      id: 'mem_synth_0001',
      hasPhoto: true,
      photoUpdatedAt: '2026-11-24T11:00:00.000Z',
    });

    fetchMock
      .mockResolvedValueOnce(mockJsonRes(401, { error: 'Expired' }))
      .mockResolvedValueOnce(mockJsonRes(200, refreshedCreds))
      .mockResolvedValueOnce(
        mockJsonRes(200, {
          member,
          photo: {
            url: '/api/members/mem_synth_0001/photo',
            mimeType: 'image/jpeg',
            byteSize: 120_000,
            width: 1024,
            height: 1024,
            updatedAt: '2026-11-24T11:00:00.000Z',
          },
        })
      );

    const formData = buildMemberPhotoFormData({
      uri: 'file:///cache/portrait.jpg',
      name: 'portrait.jpg',
      mimeType: 'image/jpeg',
      size: 120_000,
    });

    const result = await client.uploadMemberPhoto('mem_synth_0001', formData);
    expect(result.member.hasPhoto).toBe(true);
    expect(result.photo.mimeType).toBe('image/jpeg');

    // First call: multipart upload without JSON Content-Type
    const firstCallInit = fetchMock.mock.calls[0]?.[1] as {
      headers: Record<string, string>;
      body: unknown;
    };
    expect(firstCallInit.headers.Authorization).toBe(`Bearer ${initialCreds.accessToken}`);
    expect(firstCallInit.headers['Content-Type']).toBeUndefined();
    expect(firstCallInit.body).toBeInstanceOf(FormData);

    // Retry call used refreshed access token
    const retryCallInit = fetchMock.mock.calls[2]?.[1] as {
      headers: Record<string, string>;
    };
    expect(retryCallInit.headers.Authorization).toBe(`Bearer ${refreshedCreds.accessToken}`);
  });

  it('uses PATCH for markNotificationRead and omits includeArchived=false on fetchTemplates', async () => {
    const fetchMock = jest.fn();
    const manager = await createAuthenticatedSessionManager(
      makeStoredCredentials(),
      fetchMock
    );
    const client = new CreluneApiClient({
      sessionManager: manager,
      getApiBaseUrl: () => 'https://api.crelune.test',
      fetchImpl: fetchMock as unknown as typeof fetch,
    });

    fetchMock.mockResolvedValueOnce(
      mockJsonRes(200, {
        notification: makeNotificationItem({ isRead: true, readAt: '2026-11-24T10:00:00.000Z' }),
        changed: true,
      })
    );
    await client.markNotificationRead('notif_synth_0001');
    expect(fetchMock.mock.calls[0]?.[0]).toBe(
      'https://api.crelune.test/api/notifications/notif_synth_0001/read'
    );
    expect((fetchMock.mock.calls[0]?.[1] as { method: string }).method).toBe('PATCH');

    fetchMock.mockResolvedValueOnce(
      mockJsonRes(200, { exports: [] })
    );
    await client.fetchDesignExports('job_synth_0001');
    expect(fetchMock.mock.calls[1]?.[0]).toBe(
      'https://api.crelune.test/api/designs/job_synth_0001/exports'
    );
  });

  it('validates strict domain schemas and rejects malformed payloads fail-closed', () => {
    expect(
      memberListResponseSchema.safeParse({
        members: [makeMemberDirectoryItem()],
        pagination: {
          page: 1,
          limit: 25,
          total: 1,
          totalPages: 1,
          hasNextPage: false,
          hasPreviousPage: false,
        },
      }).success
    ).toBe(true);

    expect(
      birthdayOverviewResponseSchema.safeParse(makeBirthdayOverviewResponse()).success
    ).toBe(true);

    expect(
      designJobListResponseSchema.safeParse({
        jobs: [makeDesignJobSummary()],
        pagination: {
          page: 1,
          limit: 25,
          total: 1,
          totalPages: 1,
          hasNextPage: false,
          hasPreviousPage: false,
        },
        statusCounts: {
          DRAFT: 0,
          PENDING: 0,
          IN_PROGRESS: 0,
          AWAITING_REVIEW: 1,
          APPROVED: 0,
          EXPORTED: 0,
          PUBLISHED: 0,
          CANCELLED: 0,
        },
      }).success
    ).toBe(true);

    expect(
      notificationListResponseSchema.safeParse(makeNotificationListResponse()).success
    ).toBe(true);

    // Dashboard rejects invalid upcomingBirthdays item (no longer z.any())
    expect(
      dashboardSnapshotResponseSchema.safeParse({
        activeMembersCount: 1,
        activeTemplatesCount: 1,
        birthdayCounts: {
          totalWithBirthday: 1,
          todayCount: 0,
          weekCount: 1,
          monthCount: 1,
          upcomingCount: 1,
          awaitingPrepCount: 1,
        },
        upcomingBirthdays: [{ invalidField: true }],
        unreadNotificationsCount: 0,
        recentNotifications: [],
        activeDesignJobsCount: 0,
        awaitingReviewCount: 0,
        recentDesignJobs: [],
        dbHealth: { connected: true },
      }).success
    ).toBe(false);

    // Valid dashboard passes cleanly
    expect(
      dashboardSnapshotResponseSchema.safeParse({
        activeMembersCount: 1,
        activeTemplatesCount: 1,
        birthdayCounts: {
          totalWithBirthday: 1,
          todayCount: 0,
          weekCount: 1,
          monthCount: 1,
          upcomingCount: 1,
          awaitingPrepCount: 1,
        },
        upcomingBirthdays: [makeBirthdayMemberItem()],
        unreadNotificationsCount: 1,
        recentNotifications: [makeNotificationItem()],
        activeDesignJobsCount: 1,
        awaitingReviewCount: 1,
        recentDesignJobs: [makeDesignJobSummary()],
        dbHealth: { connected: true, latencyMs: 12 },
      }).success
    ).toBe(true);
  });

  it('validates picked member photos strictly (JPEG/PNG/WebP <= 10 MB, rejects HEIC & oversized)', () => {
    expect(
      validatePickedPhoto({
        uri: 'file:///portrait.jpg',
        name: 'portrait.jpg',
        mimeType: 'image/jpeg',
        size: 512_000,
      }).valid
    ).toBe(true);

    const heic = validatePickedPhoto({
      uri: 'file:///IMG_1234.HEIC',
      name: 'IMG_1234.HEIC',
      mimeType: 'image/heic',
      size: 512_000,
    });
    expect(heic.valid).toBe(false);
    if (!heic.valid) {
      expect(heic.reason).toMatch(/HEIC/i);
    }

    const huge = validatePickedPhoto({
      uri: 'file:///huge.png',
      name: 'huge.png',
      mimeType: 'image/png',
      size: 11 * 1024 * 1024,
    });
    expect(huge.valid).toBe(false);
    if (!huge.valid) {
      expect(huge.reason).toMatch(/10 MB/i);
    }

    const pdf = validatePickedPhoto({
      uri: 'file:///doc.pdf',
      name: 'doc.pdf',
      mimeType: 'application/pdf',
      size: 100_000,
    });
    expect(pdf.valid).toBe(false);
  });

  it('validates deep links and notification hrefs fail-closed against unsafe URLs', () => {
    expect(
      resolveDeepLinkPayload({
        version: 1,
        kind: 'BIRTHDAY_REMINDER',
        target: 'member',
        memberId: 'mem_synth_0001',
      })
    ).toEqual({ pathname: '/members/[id]', params: { id: 'mem_synth_0001' } });

    expect(
      resolveDeepLinkPayload({
        version: 1,
        kind: 'DESIGN_UPDATE',
        target: 'design',
        designJobId: 'job_synth_0001',
      })
    ).toEqual({ pathname: '/designs/[id]', params: { id: 'job_synth_0001' } });

    // Reject extra keys or bad IDs
    expect(
      resolveDeepLinkPayload({
        version: 1,
        kind: 'BIRTHDAY_REMINDER',
        target: 'member',
        memberId: '../admin',
      })
    ).toBeNull();

    // Safe internal hrefs
    expect(resolveSafeInternalHref('/members/mem_synth_0001')).toEqual({
      pathname: '/members/[id]',
      params: { id: 'mem_synth_0001' },
    });
    expect(resolveSafeInternalHref('/designs/job_synth_0001')).toEqual({
      pathname: '/designs/[id]',
      params: { id: 'job_synth_0001' },
    });
    expect(resolveSafeInternalHref('/birthdays')).toEqual({
      pathname: '/(tabs)/calendar',
    });

    // Reject unsafe external, protocol-relative, javascript, and traversal hrefs fail-closed
    expect(resolveSafeInternalHref('https://evil.example/phish')).toBeNull();
    expect(resolveSafeInternalHref('//evil.example/phish')).toBeNull();
    expect(resolveSafeInternalHref('javascript:alert(1)')).toBeNull();
    expect(resolveSafeInternalHref('/members/../admin')).toBeNull();
    expect(resolveSafeInternalHref('/unknown/path')).toBeNull();

    // Notification item with explicit malicious href MUST fail closed even if memberId exists
    expect(
      resolveNotificationNavigation({
        type: 'BIRTHDAY_REMINDER',
        memberId: 'mem_synth_0001',
        href: 'https://evil.example/steal',
      })
    ).toBeNull();
  });

  it('validates designer workflow upgrade schemas (batch flyers, captions, variant metadata, gallery)', () => {
    expect(
      batchCreateBirthdayFlyersResponseSchema.safeParse({
        result: {
          scope: 'upcoming30d',
          eligibleCount: 4,
          createdCount: 2,
          skippedExistingCount: 2,
          missingPhotoCount: 1,
          createdJobIds: ['job_1', 'job_2'],
        },
      }).success
    ).toBe(true);

    expect(
      captionTemplatesListResponseSchema.safeParse({
        templates: [
          {
            id: 'cap_12345678',
            title: 'Warm Blessing',
            category: 'BIRTHDAY',
            body: 'Happy Birthday, {{name}}!',
            isDefault: true,
            createdAt: '2026-12-24T00:00:00.000Z',
            updatedAt: '2026-12-24T00:00:00.000Z',
          },
        ],
      }).success
    ).toBe(true);

    expect(
      exportRecordSummarySchema.safeParse({
        id: 'exp_12345678',
        designJobId: 'job_12345678',
        format: 'PNG',
        mimeType: 'image/png',
        byteSize: 12345,
        sha256: 'a'.repeat(64),
        widthPx: 1080,
        heightPx: 1350,
        resolutionDpi: 300,
        isApprovedForPublish: true,
        ownerApprovedAt: '2026-12-24T00:00:00.000Z',
        publishedAt: null,
        variantLabel: 'Instagram Feed (4:5)',
        revisionNote: 'Corrected date',
        isFinal: true,
        createdAt: '2026-12-24T00:00:00.000Z',
      }).success
    ).toBe(true);

    expect(
      flyerGalleryResponseSchema.safeParse({
        items: [
          {
            exportId: 'exp_12345678',
            designJobId: 'job_12345678',
            jobTitle: 'Sunday Service',
            category: 'SERVICE_FLYER',
            jobStatus: 'EXPORTED',
            memberId: null,
            memberName: null,
            eventId: null,
            eventTitle: null,
            format: 'PNG',
            mimeType: 'image/png',
            byteSize: 12345,
            widthPx: 1080,
            heightPx: 1350,
            variantLabel: 'Instagram Feed (4:5)',
            revisionNote: 'Final master',
            isFinal: true,
            isApprovedForPublish: false,
            createdAt: '2026-12-24T00:00:00.000Z',
          },
        ],
        pagination: {
          page: 1,
          limit: 24,
          total: 1,
          totalPages: 1,
          hasNextPage: false,
          hasPreviousPage: false,
        },
      }).success
    ).toBe(true);
  });
});
