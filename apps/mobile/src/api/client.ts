/**
 * CRELUNE Mobile — Shared Authenticated API Client
 *
 * Security & Concurrency Guarantees:
 * - Attaches `Authorization: Bearer <accessToken>` strictly via header (never query params).
 * - Coordinates proactive refresh & reactive 401 refresh exclusively through SessionManager's
 *   single-flight `refreshInFlightPromise`.
 * - Tracks each request's sent accessToken + credentialGeneration to prevent stale-token
 *   double refreshes.
 * - Retries any 401 request AT MOST ONCE (`hasRetriedAfter401 = true`) — zero infinite loops.
 * - Validates every response through strict Zod schemas at the client boundary.
 * - Preserves structured conflict/validation error payloads (e.g., 409 duplicateCandidates,
 *   409 INVALID_STATUS_TRANSITION) safely without leaking internal traces.
 */

import type {
  ApproveExportForPublishInput,
  BatchCreateBirthdayFlyersInput,
  BirthdayOverviewQuery,
  BirthdayOverviewResponse,
  BirthdayPreferencesUpdateInput,
  BirthdayPrepStatusUpdateInput,
  BirthdaySyncSummary,
  CaptionTemplateCategory,
  CreateDesignFromMaterialInput,
  CreateDesignJobInput,
  CreateEventInput,
  CreateEventMaterialInput,
  CreateMemberInput,
  DashboardSnapshotResponse,
  DesignJobListQuery,
  EventListQuery,
  FlyerGalleryQuery,
  MemberListQuery,
  NotificationListQuery,
  NotificationListResponse,
  NotificationPreferencesUpdateInput,
  RevokeMobileDeviceInput,
  TransitionDesignJobInput,
  UpdateDesignJobInput,
  UpdateEventInput,
  UpdateEventMaterialInput,
  UpdateMemberInput,
} from '@crelune/shared';
import type { z } from 'zod';
import {
  apiErrorBodySchema,
  authMeResponseSchema,
  batchCreateBirthdayFlyersResponseSchema,
  birthdayOverviewResponseSchema,
  birthdayPreferencesUpdateResponseSchema,
  birthdayPrepUpdateResponseSchema,
  birthdaySyncSummarySchema,
  captionTemplatesListResponseSchema,
  dashboardSnapshotResponseSchema,
  designExportsListResponseSchema,
  designJobDetailResponseSchema,
  designJobListResponseSchema,
  eventCreateDesignResponseSchema,
  eventDetailResponseSchema,
  eventListResponseSchema,
  eventMaterialDeleteResponseSchema,
  eventMaterialResponseSchema,
  eventSyncRemindersResponseSchema,
  exportApprovalResponseSchema,
  flyerGalleryResponseSchema,
  memberArchiveRestoreResponseSchema,
  memberDetailResponseSchema,
  memberListResponseSchema,
  memberPhotoDeleteResponseSchema,
  memberPhotoUploadResponseSchema,
  mobileDevicesListResponseSchema,
  notificationListResponseSchema,
  notificationMarkReadResponseSchema,
  notificationPreferencesResponseSchema,
  notificationReadAllResponseSchema,
  revokeMobileDeviceResponseSchema,
  type ApiErrorBody,
} from '@/api/schemas';
import {
  AuthSessionError,
  SessionManager,
  TemporaryRefreshError,
} from '@/auth/session-manager';

export const DEFAULT_API_TIMEOUT_MS = 15_000;
export const UPLOAD_API_TIMEOUT_MS = 60_000;

export type ApiClientErrorKind =
  | 'UNAUTHORIZED'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'VALIDATION'
  | 'CONFLICT'
  | 'PAYLOAD_TOO_LARGE'
  | 'RATE_LIMITED'
  | 'SERVER'
  | 'NETWORK'
  | 'TIMEOUT'
  | 'CANCELED'
  | 'INVALID_RESPONSE';

export class ApiClientError extends Error {
  public readonly kind: ApiClientErrorKind;
  public readonly statusCode?: number;
  public readonly serverCode?: string;
  public readonly details?: ApiErrorBody;

  constructor(
    kind: ApiClientErrorKind,
    message: string,
    options?: { statusCode?: number; serverCode?: string; details?: ApiErrorBody }
  ) {
    super(message);
    this.name = 'ApiClientError';
    this.kind = kind;
    this.statusCode = options?.statusCode;
    this.serverCode = options?.serverCode;
    this.details = options?.details;
  }
}

export interface ApiRequestOptions<T> {
  method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
  body?: unknown;
  schema?: z.ZodType<T>;
  timeoutMs?: number;
  skipProactiveRefresh?: boolean;
  signal?: AbortSignal;
}

export interface MultipartUploadOptions<T> {
  schema?: z.ZodType<T>;
  timeoutMs?: number;
  onProgress?: (progress: { loaded: number; total: number; fraction: number }) => void;
  signal?: AbortSignal;
}

export interface ApiClientDeps {
  sessionManager: SessionManager;
  getApiBaseUrl: () => string;
  fetchImpl?: typeof fetch;
  defaultTimeoutMs?: number;
}

function isAbortError(err: unknown): boolean {
  return (
    err instanceof Error &&
    (err.name === 'AbortError' || /abort|timeout/i.test(err.message))
  );
}

function buildQueryString(params: Record<string, string | number | boolean | undefined | null>): string {
  const entries: string[] = [];
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === '') continue;
    entries.push(`${encodeURIComponent(key)}=${encodeURIComponent(String(value))}`);
  }
  return entries.length > 0 ? `?${entries.join('&')}` : '';
}

function mapHttpError(status: number, body: unknown): ApiClientError {
  const parsed = apiErrorBodySchema.safeParse(body);
  const details = parsed.success ? parsed.data : undefined;
  const serverMessage = details?.error;
  const serverCode = details?.code;

  if (status === 401) {
    return new ApiClientError(
      'UNAUTHORIZED',
      serverMessage || 'Authentication required.',
      { statusCode: status, serverCode, details }
    );
  }
  if (status === 403) {
    return new ApiClientError(
      'FORBIDDEN',
      serverMessage || 'You do not have permission to perform this action.',
      { statusCode: status, serverCode, details }
    );
  }
  if (status === 404) {
    return new ApiClientError(
      'NOT_FOUND',
      serverMessage || 'The requested record was not found.',
      { statusCode: status, serverCode, details }
    );
  }
  if (status === 409) {
    return new ApiClientError(
      'CONFLICT',
      serverMessage || 'This request conflicts with existing workspace data.',
      { statusCode: status, serverCode, details }
    );
  }
  if (status === 413) {
    return new ApiClientError(
      'PAYLOAD_TOO_LARGE',
      serverMessage || 'The uploaded file or payload exceeds the maximum allowed size.',
      { statusCode: status, serverCode, details }
    );
  }
  if (status === 429) {
    return new ApiClientError(
      'RATE_LIMITED',
      'Too many requests. Please wait a moment and try again.',
      { statusCode: status, serverCode, details }
    );
  }
  if (status >= 400 && status < 500) {
    return new ApiClientError(
      'VALIDATION',
      serverMessage || 'Please check your input and try again.',
      { statusCode: status, serverCode, details }
    );
  }
  return new ApiClientError(
    'SERVER',
    'CRELUNE encountered a temporary server error. Please try again.',
    { statusCode: status, serverCode, details }
  );
}

function sendMultipartWithXhr(options: {
  url: string;
  headers: Record<string, string>;
  formData: FormData;
  timeoutMs: number;
  onProgress?: (progress: { loaded: number; total: number; fraction: number }) => void;
  signal?: AbortSignal;
}): Promise<{ status: number; body: unknown }> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    let settled = false;

    const cleanup = () => {
      if (options.signal) {
        options.signal.removeEventListener('abort', onExternalAbort);
      }
    };

    const fail = (error: ApiClientError) => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(error);
    };

    const onExternalAbort = () => {
      xhr.abort();
      fail(new ApiClientError('CANCELED', 'Upload was canceled.'));
    };

    if (options.signal?.aborted) {
      fail(new ApiClientError('CANCELED', 'Upload was canceled.'));
      return;
    }

    if (options.signal) {
      options.signal.addEventListener('abort', onExternalAbort, { once: true });
    }

    xhr.open('POST', options.url);
    xhr.timeout = options.timeoutMs;
    for (const [k, v] of Object.entries(options.headers)) {
      xhr.setRequestHeader(k, v);
    }

    if (options.onProgress && xhr.upload) {
      xhr.upload.onprogress = (event) => {
        if (event.lengthComputable && event.total > 0) {
          options.onProgress?.({
            loaded: event.loaded,
            total: event.total,
            fraction: Math.min(1, Math.max(0, event.loaded / event.total)),
          });
        }
      };
    }

    xhr.onload = () => {
      if (settled) return;
      settled = true;
      cleanup();
      let body: unknown = null;
      try {
        body = xhr.responseText ? JSON.parse(xhr.responseText) : null;
      } catch {
        body = null;
      }
      resolve({ status: xhr.status, body });
    };

    xhr.ontimeout = () => {
      fail(
        new ApiClientError(
          'TIMEOUT',
          'Upload timed out. Check your connection and retry.'
        )
      );
    };

    xhr.onerror = () => {
      fail(
        new ApiClientError(
          'NETWORK',
          'Unable to upload photo. Check your internet connection and retry.'
        )
      );
    };

    xhr.onabort = () => {
      fail(new ApiClientError('CANCELED', 'Upload was canceled.'));
    };

    xhr.send(options.formData as unknown as Document);
  });
}

export class CreluneApiClient {
  private readonly sessionManager: SessionManager;
  private readonly getApiBaseUrl: () => string;
  private readonly fetchImpl: typeof fetch;
  private readonly hasCustomFetch: boolean;
  private readonly defaultTimeoutMs: number;

  constructor(deps: ApiClientDeps) {
    this.sessionManager = deps.sessionManager;
    this.getApiBaseUrl = deps.getApiBaseUrl;
    this.hasCustomFetch = Boolean(deps.fetchImpl);
    this.fetchImpl = deps.fetchImpl ?? globalThis.fetch.bind(globalThis);
    this.defaultTimeoutMs = deps.defaultTimeoutMs ?? DEFAULT_API_TIMEOUT_MS;
  }

  public getBaseUrl(): string {
    return this.getApiBaseUrl();
  }

  public async request<T>(
    path: string,
    options: ApiRequestOptions<T> = {}
  ): Promise<T> {
    const method = options.method ?? 'GET';
    const timeoutMs = options.timeoutMs ?? this.defaultTimeoutMs;
    const normalizedPath = path.startsWith('/') ? path : `/${path}`;
    const url = `${this.getApiBaseUrl()}${normalizedPath}`;

    let hasRetriedAfter401 = false;

    while (true) {
      const { accessToken, credentialGeneration } = await this.resolveAuthCredentials(
        !hasRetriedAfter401 && !options.skipProactiveRefresh
      );

      const isFormDataBody =
        typeof FormData !== 'undefined' && options.body instanceof FormData;
      const headers: Record<string, string> = {
        Authorization: `Bearer ${accessToken}`,
        Accept: 'application/json',
        'X-Crelune-Client': 'mobile',
      };
      let body: BodyInit | undefined;
      if (isFormDataBody) {
        body = options.body as FormData;
      } else if (options.body !== undefined) {
        headers['Content-Type'] = 'application/json';
        body = JSON.stringify(options.body);
      }

      const controller = new AbortController();
      let timedOut = false;
      const onExternalAbort = () => controller.abort();
      if (options.signal?.aborted) {
        throw new ApiClientError('CANCELED', 'Request was canceled.');
      }
      options.signal?.addEventListener('abort', onExternalAbort, { once: true });

      const timer = setTimeout(() => {
        timedOut = true;
        controller.abort();
      }, timeoutMs);

      let response: Response;
      try {
        response = await this.fetchImpl(url, {
          method,
          headers,
          body,
          signal: controller.signal,
        });
      } catch (err) {
        if (options.signal?.aborted && !timedOut) {
          throw new ApiClientError('CANCELED', 'Request was canceled.');
        }
        if (timedOut || isAbortError(err)) {
          throw new ApiClientError(
            'TIMEOUT',
            'Request timed out. Check your connection and retry.'
          );
        }
        throw new ApiClientError(
          'NETWORK',
          'Unable to reach CRELUNE. Check your internet connection and retry.'
        );
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener('abort', onExternalAbort);
      }

      if (response.status === 401) {
        if (!hasRetriedAfter401) {
          hasRetriedAfter401 = true;
          await this.sessionManager.handleUnauthorized(
            accessToken,
            credentialGeneration
          );
          continue;
        }

        const errorJson = await response.json().catch(() => ({}));
        throw mapHttpError(401, errorJson);
      }

      if (response.status === 204) {
        return undefined as T;
      }

      const responseJson = await response.json().catch(() => null);
      if (!response.ok) {
        throw mapHttpError(response.status, responseJson);
      }

      if (options.schema) {
        const validated = options.schema.safeParse(responseJson);
        if (!validated.success) {
          throw new ApiClientError(
            'INVALID_RESPONSE',
            'CRELUNE returned an unexpected data format. Please update or retry.'
          );
        }
        return validated.data;
      }

      return responseJson as T;
    }
  }

  /**
   * Multipart upload with single-flight proactive refresh, at-most-once 401 retry,
   * cancellation, and real upload progress via XMLHttpRequest when available.
   */
  public async uploadMultipart<T>(
    path: string,
    formData: FormData,
    options: MultipartUploadOptions<T> = {}
  ): Promise<T> {
    const timeoutMs = options.timeoutMs ?? UPLOAD_API_TIMEOUT_MS;
    const useXhr =
      !this.hasCustomFetch &&
      Boolean(options.onProgress) &&
      typeof XMLHttpRequest !== 'undefined';

    if (!useXhr) {
      return this.request<T>(path, {
        method: 'POST',
        body: formData,
        schema: options.schema,
        timeoutMs,
        signal: options.signal,
      });
    }

    const normalizedPath = path.startsWith('/') ? path : `/${path}`;
    const url = `${this.getApiBaseUrl()}${normalizedPath}`;
    let hasRetriedAfter401 = false;

    while (true) {
      const { accessToken, credentialGeneration } = await this.resolveAuthCredentials(
        !hasRetriedAfter401
      );

      const { status, body } = await sendMultipartWithXhr({
        url,
        headers: {
          Authorization: `Bearer ${accessToken}`,
          Accept: 'application/json',
          'X-Crelune-Client': 'mobile',
        },
        formData,
        timeoutMs,
        onProgress: options.onProgress,
        signal: options.signal,
      });

      if (status === 401) {
        if (!hasRetriedAfter401) {
          hasRetriedAfter401 = true;
          await this.sessionManager.handleUnauthorized(
            accessToken,
            credentialGeneration
          );
          continue;
        }
        throw mapHttpError(401, body);
      }

      if (status < 200 || status >= 300) {
        throw mapHttpError(status, body);
      }

      if (options.schema) {
        const validated = options.schema.safeParse(body);
        if (!validated.success) {
          throw new ApiClientError(
            'INVALID_RESPONSE',
            'CRELUNE returned an unexpected upload response. Please retry.'
          );
        }
        return validated.data;
      }

      return body as T;
    }
  }

  private async resolveAuthCredentials(proactive: boolean): Promise<{
    accessToken: string;
    credentialGeneration: number;
  }> {
    if (proactive) {
      const creds = await this.sessionManager.ensureFreshCredentials('proactive');
      const snap = this.sessionManager.getAccessTokenSnapshot();
      return {
        accessToken: snap?.accessToken ?? creds.accessToken,
        credentialGeneration:
          snap?.generation ?? this.sessionManager.getSnapshot().generation,
      };
    }
    const snap = this.sessionManager.getAccessTokenSnapshot();
    if (!snap) {
      throw new AuthSessionError(
        'UNAUTHENTICATED',
        'Sign in is required to continue.'
      );
    }
    return {
      accessToken: snap.accessToken,
      credentialGeneration: snap.generation,
    };
  }

  // -------------------------------------------------------------------------
  // Home & Auth
  // -------------------------------------------------------------------------

  public fetchDashboardSnapshot(): Promise<DashboardSnapshotResponse> {
    return this.request<DashboardSnapshotResponse>('/api/dashboard', {
      method: 'GET',
      schema: dashboardSnapshotResponseSchema,
    });
  }

  public fetchCurrentOwner() {
    return this.request('/api/auth/me', {
      method: 'GET',
      schema: authMeResponseSchema,
    });
  }

  // -------------------------------------------------------------------------
  // Stage 6.3 — Members & Photos
  // -------------------------------------------------------------------------

  public fetchMembers(query: Partial<MemberListQuery> = {}) {
    const qs = buildQueryString({
      q: query.q,
      status: query.status,
      birthMonth: query.birthMonth,
      sort: query.sort,
      page: query.page,
      limit: query.limit,
    });
    return this.request(`/api/members${qs}`, {
      method: 'GET',
      schema: memberListResponseSchema,
    });
  }

  public fetchMember(id: string) {
    return this.request(`/api/members/${encodeURIComponent(id)}`, {
      method: 'GET',
      schema: memberDetailResponseSchema,
    });
  }

  public createMember(input: CreateMemberInput) {
    return this.request('/api/members', {
      method: 'POST',
      body: input,
      schema: memberDetailResponseSchema,
    });
  }

  public updateMember(id: string, input: UpdateMemberInput) {
    return this.request(`/api/members/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: input,
      schema: memberDetailResponseSchema,
    });
  }

  public archiveMember(id: string) {
    return this.request(`/api/members/${encodeURIComponent(id)}/archive`, {
      method: 'POST',
      schema: memberArchiveRestoreResponseSchema,
    });
  }

  public restoreMember(id: string) {
    return this.request(`/api/members/${encodeURIComponent(id)}/restore`, {
      method: 'POST',
      schema: memberArchiveRestoreResponseSchema,
    });
  }

  public uploadMemberPhoto(
    id: string,
    formData: FormData,
    options?: Omit<MultipartUploadOptions<z.infer<typeof memberPhotoUploadResponseSchema>>, 'schema'>
  ) {
    return this.uploadMultipart(
      `/api/members/${encodeURIComponent(id)}/photo`,
      formData,
      {
        ...options,
        schema: memberPhotoUploadResponseSchema,
      }
    );
  }

  public deleteMemberPhoto(id: string) {
    return this.request(`/api/members/${encodeURIComponent(id)}/photo`, {
      method: 'DELETE',
      schema: memberPhotoDeleteResponseSchema,
    });
  }

  // -------------------------------------------------------------------------
  // Stage 6.4 — Birthdays & Preferences
  // -------------------------------------------------------------------------

  public fetchBirthdayOverview(
    query: Partial<BirthdayOverviewQuery> = {}
  ): Promise<BirthdayOverviewResponse> {
    const qs = buildQueryString({
      month: query.month,
      year: query.year,
      q: query.q,
      prepStatus: query.prepStatus,
    });
    return this.request<BirthdayOverviewResponse>(`/api/birthdays${qs}`, {
      method: 'GET',
      schema: birthdayOverviewResponseSchema,
    });
  }

  public syncBirthdays(): Promise<BirthdaySyncSummary> {
    return this.request<BirthdaySyncSummary>('/api/birthdays/sync', {
      method: 'POST',
      body: {},
      schema: birthdaySyncSummarySchema,
    });
  }

  public batchCreateBirthdayFlyers(input: BatchCreateBirthdayFlyersInput) {
    return this.request('/api/birthdays/batch-create-flyers', {
      method: 'POST',
      body: input,
      schema: batchCreateBirthdayFlyersResponseSchema,
    });
  }

  public updateBirthdayPreparationStatus(
    memberId: string,
    targetYear: number,
    input: BirthdayPrepStatusUpdateInput
  ) {
    return this.request(
      `/api/birthdays/${encodeURIComponent(memberId)}/${encodeURIComponent(String(targetYear))}/status`,
      {
        method: 'PATCH',
        body: input,
        schema: birthdayPrepUpdateResponseSchema,
      }
    );
  }

  public updateBirthdayPreferences(input: BirthdayPreferencesUpdateInput) {
    return this.request('/api/settings/birthdays', {
      method: 'PATCH',
      body: input,
      schema: birthdayPreferencesUpdateResponseSchema,
    });
  }

  // -------------------------------------------------------------------------
  // Stage 6.5 — Designs & Finished Flyer Deliverables
  // -------------------------------------------------------------------------

  public fetchDesignJobs(query: Partial<DesignJobListQuery> = {}) {
    const qs = buildQueryString({
      q: query.q,
      status: query.status,
      category: query.category,
      priority: query.priority,
      memberId: query.memberId,
      page: query.page,
      limit: query.limit,
    });
    return this.request(`/api/designs${qs}`, {
      method: 'GET',
      schema: designJobListResponseSchema,
    });
  }

  public fetchDesignJob(id: string) {
    return this.request(`/api/designs/${encodeURIComponent(id)}`, {
      method: 'GET',
      schema: designJobDetailResponseSchema,
    });
  }

  public createDesignJob(input: CreateDesignJobInput) {
    return this.request('/api/designs', {
      method: 'POST',
      body: input,
      schema: designJobDetailResponseSchema,
    });
  }

  public updateDesignJob(id: string, input: UpdateDesignJobInput) {
    return this.request(`/api/designs/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: input,
      schema: designJobDetailResponseSchema,
    });
  }

  public transitionDesignJob(id: string, input: TransitionDesignJobInput) {
    return this.request(`/api/designs/${encodeURIComponent(id)}/transition`, {
      method: 'POST',
      body: input,
      schema: designJobDetailResponseSchema,
    });
  }

  public fetchDesignExports(id: string) {
    return this.request(`/api/designs/${encodeURIComponent(id)}/exports`, {
      method: 'GET',
      schema: designExportsListResponseSchema,
    });
  }

  public updateExportApproval(
    designId: string,
    exportId: string,
    input: ApproveExportForPublishInput
  ) {
    return this.request(
      `/api/designs/${encodeURIComponent(designId)}/exports/${encodeURIComponent(exportId)}/approval`,
      {
        method: 'PATCH',
        body: input,
        schema: exportApprovalResponseSchema,
      }
    );
  }

  public fetchFlyerGallery(query: Partial<FlyerGalleryQuery> = {}) {
    const qs = buildQueryString({
      q: query.q,
      category: query.category,
      approval: query.approval,
      memberId: query.memberId,
      year: query.year,
      page: query.page,
      limit: query.limit,
    });
    return this.request(`/api/designs/gallery${qs}`, {
      method: 'GET',
      schema: flyerGalleryResponseSchema,
    });
  }

  public fetchCaptionTemplates(category?: CaptionTemplateCategory) {
    const qs = buildQueryString({ category });
    return this.request(`/api/caption-templates${qs}`, {
      method: 'GET',
      schema: captionTemplatesListResponseSchema,
    });
  }

  // -------------------------------------------------------------------------
  // Stage 6.6 — Notifications, Notification Preferences & Mobile Devices
  // -------------------------------------------------------------------------

  public fetchNotifications(
    query: Partial<NotificationListQuery> = {}
  ): Promise<NotificationListResponse> {
    const qs = buildQueryString({
      unreadOnly: query.unreadOnly ? 'true' : undefined,
      page: query.page,
      limit: query.limit,
    });
    return this.request<NotificationListResponse>(`/api/notifications${qs}`, {
      method: 'GET',
      schema: notificationListResponseSchema,
    });
  }

  public markNotificationRead(id: string) {
    return this.request(`/api/notifications/${encodeURIComponent(id)}/read`, {
      method: 'PATCH',
      body: {},
      schema: notificationMarkReadResponseSchema,
    });
  }

  public markAllNotificationsRead() {
    return this.request('/api/notifications/read-all', {
      method: 'POST',
      body: {},
      schema: notificationReadAllResponseSchema,
    });
  }

  public fetchNotificationPreferences() {
    return this.request('/api/settings/notifications', {
      method: 'GET',
      schema: notificationPreferencesResponseSchema,
    });
  }

  public updateNotificationPreferences(input: NotificationPreferencesUpdateInput) {
    return this.request('/api/settings/notifications', {
      method: 'PATCH',
      body: input,
      schema: notificationPreferencesResponseSchema,
    });
  }

  public fetchMobileDevices() {
    return this.request('/api/mobile/devices', {
      method: 'GET',
      schema: mobileDevicesListResponseSchema,
    });
  }

  public revokeMobileDevice(id: string, input: RevokeMobileDeviceInput = {}) {
    return this.request(`/api/mobile/devices/${encodeURIComponent(id)}/revoke`, {
      method: 'POST',
      body: input,
      schema: revokeMobileDeviceResponseSchema,
    });
  }

  // -------------------------------------------------------------------------
  // Stage 7.4 — Programmes & Events
  // -------------------------------------------------------------------------

  public fetchEvents(query: Partial<EventListQuery> = {}) {
    const qs = buildQueryString({
      q: query.q,
      status: query.status,
      category: query.category,
      scope: query.scope,
      includeArchived: query.includeArchived ? 'true' : undefined,
      year: query.year,
      month: query.month,
      page: query.page,
      limit: query.limit,
    });
    return this.request(`/api/events${qs}`, {
      method: 'GET',
      schema: eventListResponseSchema,
    });
  }

  public fetchEventDetail(id: string) {
    return this.request(`/api/events/${encodeURIComponent(id)}`, {
      method: 'GET',
      schema: eventDetailResponseSchema,
    });
  }

  public createEvent(input: CreateEventInput) {
    return this.request('/api/events', {
      method: 'POST',
      body: input,
      schema: eventDetailResponseSchema,
    });
  }

  public updateEvent(id: string, input: UpdateEventInput) {
    return this.request(`/api/events/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: input,
      schema: eventDetailResponseSchema,
    });
  }

  public archiveEvent(id: string) {
    return this.request(`/api/events/${encodeURIComponent(id)}/archive`, {
      method: 'POST',
      body: {},
      schema: eventDetailResponseSchema,
    });
  }

  public restoreEvent(id: string) {
    return this.request(`/api/events/${encodeURIComponent(id)}/restore`, {
      method: 'POST',
      body: {},
      schema: eventDetailResponseSchema,
    });
  }

  public createEventMaterial(eventId: string, input: CreateEventMaterialInput) {
    return this.request(`/api/events/${encodeURIComponent(eventId)}/materials`, {
      method: 'POST',
      body: input,
      schema: eventMaterialResponseSchema,
    });
  }

  public updateEventMaterial(
    eventId: string,
    materialId: string,
    input: UpdateEventMaterialInput
  ) {
    return this.request(
      `/api/events/${encodeURIComponent(eventId)}/materials/${encodeURIComponent(materialId)}`,
      {
        method: 'PATCH',
        body: input,
        schema: eventMaterialResponseSchema,
      }
    );
  }

  public deleteEventMaterial(eventId: string, materialId: string) {
    return this.request(
      `/api/events/${encodeURIComponent(eventId)}/materials/${encodeURIComponent(materialId)}`,
      {
        method: 'DELETE',
        schema: eventMaterialDeleteResponseSchema,
      }
    );
  }

  public createDesignForEventMaterial(
    eventId: string,
    materialId: string,
    input: CreateDesignFromMaterialInput = { priority: 'NORMAL' }
  ) {
    return this.request(
      `/api/events/${encodeURIComponent(eventId)}/materials/${encodeURIComponent(materialId)}/create-design`,
      {
        method: 'POST',
        body: input,
        schema: eventCreateDesignResponseSchema,
      }
    );
  }

  public syncEventReminders() {
    return this.request('/api/events/sync-reminders', {
      method: 'POST',
      body: {},
      schema: eventSyncRemindersResponseSchema,
    });
  }
}

export function isRetryableQueryError(error: unknown): boolean {
  if (error instanceof AuthSessionError) return false;
  if (error instanceof TemporaryRefreshError) return false;
  if (error instanceof ApiClientError) {
    return (
      error.kind === 'NETWORK' ||
      error.kind === 'TIMEOUT' ||
      error.kind === 'SERVER'
    );
  }
  return false;
}
