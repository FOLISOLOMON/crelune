import type {
  ApproveExportForPublishInput,
  CreateDesignJobInput,
  CreateExportRecordInput,
  CreateExportUploadIntentInput,
  CreativeUploadIntentSummary,
  DesignJobDetail,
  DesignJobListQuery,
  DesignJobStatus,
  DesignJobSummary,
  ExportRecordSummary,
  FlyerGalleryQuery,
  FlyerGalleryResponse,
  MemberPaginationMeta,
  PresignedUploadTarget,
  TransitionDesignJobInput,
  UpdateDesignJobInput,
  UpdateExportMetadataInput,
} from '@crelune/shared';

export class DesignApiError extends Error {
  public readonly status: number;
  public readonly code?: string;
  public readonly fieldErrors?: Record<string, string>;

  constructor(
    message: string,
    status: number,
    options?: { code?: string; fieldErrors?: Record<string, string> }
  ) {
    super(message);
    this.name = 'DesignApiError';
    this.status = status;
    this.code = options?.code;
    this.fieldErrors = options?.fieldErrors;
  }
}

async function readJsonSafely(res: Response): Promise<Record<string, unknown>> {
  try {
    const data = await res.json();
    if (data && typeof data === 'object') {
      return data as Record<string, unknown>;
    }
    return {};
  } catch {
    return {};
  }
}

function buildError(
  res: Response,
  body: Record<string, unknown>,
  fallback: string
): DesignApiError {
  const message =
    typeof body.error === 'string' && body.error.trim().length > 0
      ? body.error
      : fallback;
  const code = typeof body.code === 'string' ? body.code : undefined;
  const fieldErrors: Record<string, string> = {};
  if (Array.isArray(body.issues)) {
    for (const issue of body.issues as Array<{ path?: string; message?: string }>) {
      if (issue?.path && issue?.message && !fieldErrors[issue.path]) {
        fieldErrors[issue.path] = issue.message;
      }
    }
  }
  return new DesignApiError(message, res.status, { code, fieldErrors });
}

export interface DesignJobListResponse {
  jobs: DesignJobSummary[];
  pagination: MemberPaginationMeta;
  statusCounts: Record<DesignJobStatus, number>;
}

export async function fetchDesignJobsRequest(
  query: Partial<DesignJobListQuery>,
  signal?: AbortSignal
): Promise<DesignJobListResponse> {
  const params = new URLSearchParams();
  if (query.q && query.q.trim().length > 0) params.set('q', query.q.trim());
  if (query.status) params.set('status', query.status);
  if (query.category) params.set('category', query.category);
  if (query.priority) params.set('priority', query.priority);
  if (query.memberId) params.set('memberId', query.memberId);
  if (query.page !== undefined) params.set('page', String(query.page));
  if (query.limit !== undefined) params.set('limit', String(query.limit));

  const qs = params.toString();
  const res = await fetch(qs ? `/api/designs?${qs}` : '/api/designs', {
    method: 'GET',
    credentials: 'same-origin',
    signal,
  });
  const body = await readJsonSafely(res);
  if (!res.ok) {
    throw buildError(res, body, 'Failed to load design jobs.');
  }
  return body as unknown as DesignJobListResponse;
}

export async function createDesignJobRequest(
  payload: CreateDesignJobInput
): Promise<DesignJobDetail> {
  const res = await fetch('/api/designs', {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const body = await readJsonSafely(res);
  if (!res.ok) {
    throw buildError(res, body, 'Unable to create design job.');
  }
  return body.job as DesignJobDetail;
}

export async function updateDesignJobRequest(
  jobId: string,
  payload: UpdateDesignJobInput
): Promise<DesignJobDetail> {
  const res = await fetch(`/api/designs/${encodeURIComponent(jobId)}`, {
    method: 'PATCH',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const body = await readJsonSafely(res);
  if (!res.ok) {
    throw buildError(res, body, 'Unable to update design job.');
  }
  return body.job as DesignJobDetail;
}

export async function transitionDesignJobRequest(
  jobId: string,
  payload: TransitionDesignJobInput
): Promise<DesignJobDetail> {
  const res = await fetch(
    `/api/designs/${encodeURIComponent(jobId)}/transition`,
    {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }
  );
  const body = await readJsonSafely(res);
  if (!res.ok) {
    throw buildError(res, body, 'Unable to update design job status.');
  }
  return body.job as DesignJobDetail;
}

export async function fetchDesignExportsRequest(
  jobId: string,
  signal?: AbortSignal
): Promise<ExportRecordSummary[]> {
  const res = await fetch(`/api/designs/${encodeURIComponent(jobId)}/exports`, {
    method: 'GET',
    credentials: 'same-origin',
    signal,
  });
  const body = await readJsonSafely(res);
  if (!res.ok) {
    throw buildError(res, body, 'Unable to load finished flyer deliverables.');
  }
  return (body.exports ?? []) as ExportRecordSummary[];
}

export async function uploadBytesToPresignedUrl(
  target: PresignedUploadTarget,
  bytes: ArrayBuffer
): Promise<void> {
  const res = await fetch(target.url, {
    method: target.method,
    headers: {
      'Content-Type': target.requiredHeaders['content-type'],
    },
    body: bytes,
  });

  if (!res.ok) {
    throw new DesignApiError(
      'Direct file upload to private storage failed. Please retry.',
      res.status
    );
  }
}

export async function createExportUploadIntentRequest(
  jobId: string,
  payload: CreateExportUploadIntentInput
): Promise<{
  intent: CreativeUploadIntentSummary;
  upload: PresignedUploadTarget;
}> {
  const res = await fetch(
    `/api/designs/${encodeURIComponent(jobId)}/exports/upload-intents`,
    {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }
  );
  const body = await readJsonSafely(res);
  if (!res.ok) {
    throw buildError(res, body, 'Unable to initialize flyer upload.');
  }
  return body as {
    intent: CreativeUploadIntentSummary;
    upload: PresignedUploadTarget;
  };
}

export async function completeExportRecordRequest(
  jobId: string,
  payload: CreateExportRecordInput
): Promise<{ exportRecord: ExportRecordSummary; idempotentReplay: boolean }> {
  const res = await fetch(`/api/designs/${encodeURIComponent(jobId)}/exports`, {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const body = await readJsonSafely(res);
  if (!res.ok) {
    throw buildError(res, body, 'Unable to verify and save flyer file.');
  }
  return body as { exportRecord: ExportRecordSummary; idempotentReplay: boolean };
}

export async function setExportPublishApprovalRequest(
  jobId: string,
  exportId: string,
  payload: ApproveExportForPublishInput
): Promise<ExportRecordSummary> {
  const res = await fetch(
    `/api/designs/${encodeURIComponent(jobId)}/exports/${encodeURIComponent(
      exportId
    )}/approval`,
    {
      method: 'PATCH',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }
  );
  const body = await readJsonSafely(res);
  if (!res.ok) {
    throw buildError(res, body, 'Unable to update publish approval.');
  }
  return body.exportRecord as ExportRecordSummary;
}

export async function updateExportMetadataRequest(
  jobId: string,
  exportId: string,
  payload: UpdateExportMetadataInput
): Promise<ExportRecordSummary> {
  const res = await fetch(
    `/api/designs/${encodeURIComponent(jobId)}/exports/${encodeURIComponent(
      exportId
    )}`,
    {
      method: 'PATCH',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }
  );
  const body = await readJsonSafely(res);
  if (!res.ok) {
    throw buildError(res, body, 'Unable to update flyer metadata.');
  }
  return body.exportRecord as ExportRecordSummary;
}

export async function fetchFlyerGalleryRequest(
  query: Partial<FlyerGalleryQuery>,
  signal?: AbortSignal
): Promise<FlyerGalleryResponse> {
  const params = new URLSearchParams();
  if (query.q && query.q.trim().length > 0) params.set('q', query.q.trim());
  if (query.category) params.set('category', query.category);
  if (query.approval) params.set('approval', query.approval);
  if (query.memberId) params.set('memberId', query.memberId);
  if (query.year !== undefined) params.set('year', String(query.year));
  if (query.page !== undefined) params.set('page', String(query.page));
  if (query.limit !== undefined) params.set('limit', String(query.limit));

  const qs = params.toString();
  const res = await fetch(
    qs ? `/api/designs/gallery?${qs}` : '/api/designs/gallery',
    {
      method: 'GET',
      credentials: 'same-origin',
      signal,
    }
  );
  const body = await readJsonSafely(res);
  if (!res.ok) {
    throw buildError(res, body, 'Failed to load flyer gallery.');
  }
  return body as unknown as FlyerGalleryResponse;
}
