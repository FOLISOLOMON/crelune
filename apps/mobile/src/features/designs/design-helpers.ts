/**
 * CRELUNE Mobile — Design Management, Export & Template Domain Helpers
 *
 * Pure helpers for form validation, civil-date formatting, workflow transition
 * metadata, error mapping, and private authenticated asset paths.
 * Core workflow rules are imported exclusively from `@crelune/shared`.
 */

import {
  ACTIVE_DESIGN_JOB_STATUSES,
  DESIGN_CATEGORIES,
  DESIGN_JOB_STATUSES,
  DESIGN_JOB_STATUS_LABELS,
  createDesignJobSchema,
  isActiveDesignJobStatus,
  parseCivilDateIso,
  updateDesignJobSchema,
  type CreateDesignJobInput,
  type DesignCategory,
  type DesignJobDetail,
  type DesignJobStatus,
  type DesignPriority,
  type ExportFileFormat,
  type ExportRecordSummary,
  type TemplateFileFormat,
  type TemplateInspectionStatus,
  type TemplateStudioType,
  type UpdateDesignJobInput,
} from '@crelune/shared';
import { ApiClientError } from '@/api/client';
import { TemporaryRefreshError } from '@/auth/session-manager';
import type { StatusTone } from '@/theme/status-tones';

export type DesignJobStatusCounts = Record<DesignJobStatus, number>;

export interface DesignJobFormValues {
  title: string;
  category: DesignCategory;
  priority: DesignPriority;
  initialStatus: 'DRAFT' | 'PENDING';
  memberId: string | null;
  birthdayTargetYear: string;
  templateId: string | null;
  templateVersionId: string | null;
  dueDate: string;
  targetPlatform: string;
  dimensions: string;
  preferredTemplateNote: string;
  requiredText: string;
  referenceNotes: string;
  notes: string;
}

export type DesignJobFieldErrors = Partial<
  Record<keyof DesignJobFormValues | 'form', string>
>;

export interface DescribedDesignError {
  title: string;
  message: string;
  code?: string;
}

export const DEFAULT_DESIGN_JOB_FORM_VALUES: DesignJobFormValues = {
  title: '',
  category: 'GENERAL_GRAPHIC_DESIGN',
  priority: 'NORMAL',
  initialStatus: 'DRAFT',
  memberId: null,
  birthdayTargetYear: '',
  templateId: null,
  templateVersionId: null,
  dueDate: '',
  targetPlatform: '',
  dimensions: '',
  preferredTemplateNote: '',
  requiredText: '',
  referenceNotes: '',
  notes: '',
};

const SHORT_MONTH_NAMES = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
] as const;

export function isValidDesignCategory(value: unknown): value is DesignCategory {
  return (
    typeof value === 'string' &&
    (DESIGN_CATEGORIES as readonly string[]).includes(value)
  );
}

export function createInitialFormValuesFromParams(params: {
  memberId?: string;
  category?: string;
  birthdayTargetYear?: string;
  templateId?: string;
  templateVersionId?: string;
  dueDate?: string;
  title?: string;
}): DesignJobFormValues {
  const category: DesignCategory = isValidDesignCategory(params.category)
    ? params.category
    : 'GENERAL_GRAPHIC_DESIGN';

  const memberId =
    typeof params.memberId === 'string' && params.memberId.trim().length > 0
      ? params.memberId.trim()
      : null;

  const birthdayTargetYear =
    category === 'BIRTHDAY_FLYER' &&
    typeof params.birthdayTargetYear === 'string' &&
    /^\d{4}$/.test(params.birthdayTargetYear.trim())
      ? params.birthdayTargetYear.trim()
      : '';

  const templateId =
    typeof params.templateId === 'string' && params.templateId.trim().length > 0
      ? params.templateId.trim()
      : null;

  const templateVersionId =
    templateId &&
    typeof params.templateVersionId === 'string' &&
    params.templateVersionId.trim().length > 0
      ? params.templateVersionId.trim()
      : null;

  const dueDate =
    typeof params.dueDate === 'string' ? params.dueDate.trim() : '';

  const title = typeof params.title === 'string' ? params.title.trim() : '';

  return {
    ...DEFAULT_DESIGN_JOB_FORM_VALUES,
    title,
    category,
    memberId,
    birthdayTargetYear,
    templateId,
    templateVersionId,
    dueDate,
  };
}

export function createFormValuesFromJob(job: DesignJobDetail): DesignJobFormValues {
  const resolvedTemplateId =
    job.templateId ?? job.templateBinding?.templateId ?? null;
  const resolvedTemplateVersionId = resolvedTemplateId
    ? (job.templateVersionId ?? job.templateBinding?.templateVersionId ?? null)
    : null;

  return {
    title: job.title,
    category: job.category,
    priority: job.priority,
    initialStatus: job.status === 'PENDING' ? 'PENDING' : 'DRAFT',
    memberId: job.memberId ?? null,
    birthdayTargetYear:
      job.category === 'BIRTHDAY_FLYER' && job.birthdayTargetYear !== null
        ? String(job.birthdayTargetYear)
        : '',
    templateId: resolvedTemplateId,
    templateVersionId: resolvedTemplateVersionId,
    dueDate: job.dueDate ?? '',
    targetPlatform: job.targetPlatform ?? '',
    dimensions: job.dimensions ?? '',
    preferredTemplateNote: job.preferredTemplateNote ?? '',
    requiredText: job.requiredText ?? '',
    referenceNotes: job.referenceNotes ?? '',
    notes: job.notes ?? '',
  };
}

export function areDesignJobFormValuesEqual(
  a: DesignJobFormValues,
  b: DesignJobFormValues
): boolean {
  return (
    a.title === b.title &&
    a.category === b.category &&
    a.priority === b.priority &&
    a.initialStatus === b.initialStatus &&
    a.memberId === b.memberId &&
    a.birthdayTargetYear === b.birthdayTargetYear &&
    a.templateId === b.templateId &&
    a.templateVersionId === b.templateVersionId &&
    a.dueDate === b.dueDate &&
    a.targetPlatform === b.targetPlatform &&
    a.dimensions === b.dimensions &&
    a.preferredTemplateNote === b.preferredTemplateNote &&
    a.requiredText === b.requiredText &&
    a.referenceNotes === b.referenceNotes &&
    a.notes === b.notes
  );
}

export function parseBirthdayTargetYearInput(
  raw: string
): { ok: true; value: number | null } | { ok: false; error: string } {
  const trimmed = raw.trim();
  if (trimmed.length === 0) {
    return { ok: true, value: null };
  }
  if (!/^\d{4}$/.test(trimmed)) {
    return {
      ok: false,
      error: 'Enter a valid 4-digit year (e.g. 2026).',
    };
  }
  const num = Number.parseInt(trimmed, 10);
  if (!Number.isInteger(num) || num < 2000 || num > 2200) {
    return {
      ok: false,
      error: 'Birthday target year must be between 2000 and 2200.',
    };
  }
  return { ok: true, value: num };
}

function normalizeOptionalText(value: string): string | null {
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function mapZodIssuesToFieldErrors(
  issues: readonly { path: readonly (string | number)[]; message: string }[]
): DesignJobFieldErrors {
  const errors: DesignJobFieldErrors = {};
  for (const issue of issues) {
    const key = issue.path[0];
    if (typeof key === 'string') {
      const fieldKey = key as keyof DesignJobFormValues;
      if (!errors[fieldKey]) {
        errors[fieldKey] = issue.message;
      }
    } else if (!errors.form) {
      errors.form = issue.message;
    }
  }
  return errors;
}

export function validateAndBuildCreatePayload(
  values: DesignJobFormValues
):
  | { ok: true; data: CreateDesignJobInput }
  | { ok: false; errors: DesignJobFieldErrors } {
  const preErrors: DesignJobFieldErrors = {};
  let parsedYear: number | null = null;

  if (values.category === 'BIRTHDAY_FLYER') {
    const yearResult = parseBirthdayTargetYearInput(values.birthdayTargetYear);
    if (!yearResult.ok) {
      preErrors.birthdayTargetYear = yearResult.error;
    } else {
      parsedYear = yearResult.value;
    }
  }

  const rawPayload = {
    title: values.title,
    category: values.category,
    priority: values.priority,
    initialStatus: values.initialStatus,
    memberId: values.memberId ?? null,
    birthdayTargetYear: values.category === 'BIRTHDAY_FLYER' ? parsedYear : null,
    ...(values.templateId
      ? {
          templateId: values.templateId,
          ...(values.templateVersionId
            ? { templateVersionId: values.templateVersionId }
            : {}),
        }
      : {}),
    dueDate: normalizeOptionalText(values.dueDate),
    targetPlatform: normalizeOptionalText(values.targetPlatform),
    dimensions: normalizeOptionalText(values.dimensions),
    preferredTemplateNote: normalizeOptionalText(values.preferredTemplateNote),
    requiredText: normalizeOptionalText(values.requiredText),
    referenceNotes: normalizeOptionalText(values.referenceNotes),
    notes: normalizeOptionalText(values.notes),
  };

  const parsed = createDesignJobSchema.safeParse(rawPayload);
  if (!parsed.success) {
    const zodErrors = mapZodIssuesToFieldErrors(parsed.error.issues);
    return { ok: false, errors: { ...zodErrors, ...preErrors } };
  }

  if (Object.keys(preErrors).length > 0) {
    return { ok: false, errors: preErrors };
  }

  return { ok: true, data: parsed.data };
}

export function validateAndBuildUpdatePayload(
  values: DesignJobFormValues,
  original: DesignJobFormValues
):
  | { ok: true; data: UpdateDesignJobInput }
  | { ok: false; errors: DesignJobFieldErrors } {
  const preErrors: DesignJobFieldErrors = {};
  let parsedYear: number | null = null;

  if (values.category === 'BIRTHDAY_FLYER') {
    if (!values.memberId) {
      preErrors.memberId = 'A linked member is required for birthday flyer jobs.';
    }
    const yearResult = parseBirthdayTargetYearInput(values.birthdayTargetYear);
    if (!yearResult.ok) {
      preErrors.birthdayTargetYear = yearResult.error;
    } else if (yearResult.value === null) {
      preErrors.birthdayTargetYear =
        'A birthday target year is required for birthday flyer jobs.';
    } else {
      parsedYear = yearResult.value;
    }
  }

  const diff: Record<string, unknown> = {};

  if (values.title.trim() !== original.title.trim()) {
    diff.title = values.title;
  }
  if (values.category !== original.category) {
    diff.category = values.category;
  }
  if (values.priority !== original.priority) {
    diff.priority = values.priority;
  }
  if (values.memberId !== original.memberId) {
    diff.memberId = values.memberId ?? null;
  }

  if (values.templateId !== original.templateId) {
    diff.templateId = values.templateId ?? null;
    if (values.templateId === null) {
      if (original.templateVersionId !== null) {
        diff.templateVersionId = null;
      }
    } else if (values.templateVersionId !== original.templateVersionId) {
      diff.templateVersionId = values.templateVersionId ?? null;
    }
  } else if (values.templateVersionId !== original.templateVersionId) {
    diff.templateVersionId = values.templateId
      ? (values.templateVersionId ?? null)
      : null;
  }

  const originalYear =
    original.category === 'BIRTHDAY_FLYER' && original.birthdayTargetYear.trim()
      ? Number.parseInt(original.birthdayTargetYear.trim(), 10)
      : null;
  const nextYear = values.category === 'BIRTHDAY_FLYER' ? parsedYear : null;
  if (nextYear !== originalYear || values.category !== original.category) {
    diff.birthdayTargetYear = nextYear;
  }

  if (
    (values.category === 'BIRTHDAY_FLYER') &&
    (diff.memberId !== undefined || diff.birthdayTargetYear !== undefined) &&
    diff.category === undefined
  ) {
    diff.category = values.category;
  }

  const nextDueDate = normalizeOptionalText(values.dueDate);
  const origDueDate = normalizeOptionalText(original.dueDate);
  if (nextDueDate !== origDueDate) {
    diff.dueDate = nextDueDate;
  }

  const nextPlatform = normalizeOptionalText(values.targetPlatform);
  if (nextPlatform !== normalizeOptionalText(original.targetPlatform)) {
    diff.targetPlatform = nextPlatform;
  }

  const nextDimensions = normalizeOptionalText(values.dimensions);
  if (nextDimensions !== normalizeOptionalText(original.dimensions)) {
    diff.dimensions = nextDimensions;
  }

  const nextTemplateNote = normalizeOptionalText(values.preferredTemplateNote);
  if (
    nextTemplateNote !== normalizeOptionalText(original.preferredTemplateNote)
  ) {
    diff.preferredTemplateNote = nextTemplateNote;
  }

  const nextRequiredText = normalizeOptionalText(values.requiredText);
  if (nextRequiredText !== normalizeOptionalText(original.requiredText)) {
    diff.requiredText = nextRequiredText;
  }

  const nextRefNotes = normalizeOptionalText(values.referenceNotes);
  if (nextRefNotes !== normalizeOptionalText(original.referenceNotes)) {
    diff.referenceNotes = nextRefNotes;
  }

  const nextNotes = normalizeOptionalText(values.notes);
  if (nextNotes !== normalizeOptionalText(original.notes)) {
    diff.notes = nextNotes;
  }

  if (Object.keys(preErrors).length > 0) {
    return { ok: false, errors: preErrors };
  }

  if (Object.keys(diff).length === 0) {
    return {
      ok: false,
      errors: { form: 'Make at least one change before saving.' },
    };
  }

  const parsed = updateDesignJobSchema.safeParse(diff);
  if (!parsed.success) {
    return { ok: false, errors: mapZodIssuesToFieldErrors(parsed.error.issues) };
  }

  return { ok: true, data: parsed.data };
}

export function canEditDesignJob(status: DesignJobStatus): boolean {
  return isActiveDesignJobStatus(status);
}

export function getActiveDesignCount(
  counts: DesignJobStatusCounts | undefined
): number {
  if (!counts) return 0;
  return ACTIVE_DESIGN_JOB_STATUSES.reduce(
    (sum, status) => sum + (counts[status] ?? 0),
    0
  );
}

export function getTotalDesignCount(
  counts: DesignJobStatusCounts | undefined
): number {
  if (!counts) return 0;
  return DESIGN_JOB_STATUSES.reduce(
    (sum, status) => sum + (counts[status] ?? 0),
    0
  );
}

export function formatCivilDateDisplay(
  isoDate: string | null | undefined
): string | null {
  if (!isoDate) return null;
  try {
    const civil = parseCivilDateIso(isoDate);
    const monthLabel = SHORT_MONTH_NAMES[civil.month - 1] ?? String(civil.month);
    return `${civil.day} ${monthLabel} ${civil.year}`;
  } catch {
    return isoDate;
  }
}

export function formatIsoTimestamp(iso: string | null | undefined): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return iso;
  }
  try {
    return new Intl.DateTimeFormat('en-GB', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(date);
  } catch {
    return iso;
  }
}

export function formatByteSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return '0 B';
  if (bytes < 1024) return `${Math.round(bytes)} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${Math.round(kb)} KB`;
  const mb = kb / 1024;
  return `${mb.toFixed(1)} MB`;
}

export function formatExportDimensions(
  widthPx: number | null,
  heightPx: number | null,
  resolutionDpi?: number | null
): string | null {
  const parts: string[] = [];
  if (typeof widthPx === 'number' && typeof heightPx === 'number') {
    parts.push(`${widthPx} × ${heightPx} px`);
  }
  if (typeof resolutionDpi === 'number') {
    parts.push(`${resolutionDpi} DPI`);
  }
  return parts.length > 0 ? parts.join(' · ') : null;
}

export function isImageExportFormat(format: ExportFileFormat): boolean {
  return format === 'PNG' || format === 'JPEG';
}

export function getDesignExportFilePath(
  designJobId: string,
  exportId: string
): string {
  return `/api/designs/${encodeURIComponent(designJobId)}/exports/${encodeURIComponent(exportId)}/file`;
}

export function getTemplatePreviewPath(
  templateId: string,
  versionId: string
): string {
  return `/api/templates/${encodeURIComponent(templateId)}/versions/${encodeURIComponent(versionId)}/preview`;
}

export function buildExportFileName(
  jobTitle: string,
  exp: Pick<ExportRecordSummary, 'id' | 'format'>
): string {
  const slug = jobTitle
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  const ext =
    exp.format === 'JPEG' ? 'jpg' : exp.format === 'PDF' ? 'pdf' : 'png';
  const base = slug.length > 0 ? slug : 'crelune-design';
  return `${base}-${exp.id.slice(-6)}.${ext}`;
}

export function formatTemplateStudioLabel(studioType: TemplateStudioType): string {
  switch (studioType) {
    case 'AFFINITY_PHOTO':
      return 'Affinity Photo';
    case 'AFFINITY_DESIGNER':
      return 'Affinity Designer';
    case 'AFFINITY_PUBLISHER':
      return 'Affinity Publisher';
    case 'AFFINITY_STUDIO':
      return 'Affinity Studio';
  }
}

export function formatTemplateFormatLabel(format: TemplateFileFormat): string {
  switch (format) {
    case 'PSD':
      return 'PSD';
    case 'AF':
      return '.af';
    case 'AFPHOTO':
      return '.afphoto';
    case 'AFDESIGN':
      return '.afdesign';
    case 'AFPUB':
      return '.afpub';
  }
}

export function getTemplateInspectionMeta(status: TemplateInspectionStatus): {
  label: string;
  tone: StatusTone;
} {
  switch (status) {
    case 'INSPECTED':
      return { label: 'Inspected', tone: 'success' };
    case 'MANUAL_REQUIRED':
      return { label: 'Manual Mapping', tone: 'warning' };
    case 'PENDING':
      return { label: 'Pending Inspection', tone: 'neutral' };
    case 'FAILED':
      return { label: 'Inspection Failed', tone: 'error' };
  }
}

export interface TransitionActionMeta {
  target: DesignJobStatus;
  label: string;
  variant: 'primary' | 'secondary' | 'danger' | 'dangerOutline';
  requiresConfirmation: boolean;
  confirmTitle?: string;
  confirmMessage?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  confirmVariant?: 'primary' | 'danger';
}

export function getTransitionActionMeta(
  from: DesignJobStatus,
  to: DesignJobStatus,
  isPrimaryForward: boolean
): TransitionActionMeta {
  if (to === 'PUBLISHED') {
    return {
      target: to,
      label: `Mark ${DESIGN_JOB_STATUS_LABELS[to]}`,
      variant: 'primary',
      requiresConfirmation: true,
      confirmTitle: 'Confirm Final Publication',
      confirmMessage:
        'Publication is a separate, final confirmation distinct from exporting. Marking this design job Published locks further edits and cannot be automatically undone. Confirm only after the deliverable has actually been published.',
      confirmLabel: 'Confirm Publish',
      cancelLabel: 'Keep Exported',
      confirmVariant: 'primary',
    };
  }

  if (to === 'CANCELLED') {
    return {
      target: to,
      label: 'Cancel Job',
      variant: 'dangerOutline',
      requiresConfirmation: true,
      confirmTitle: 'Cancel Design Job?',
      confirmMessage:
        'Cancelling stops active work on this design job. You can reopen it to Draft later if needed.',
      confirmLabel: 'Cancel Job',
      cancelLabel: 'Keep Active',
      confirmVariant: 'danger',
    };
  }

  let label: string;
  switch (to) {
    case 'DRAFT':
      label = from === 'CANCELLED' ? 'Reopen as Draft' : 'Move to Draft';
      break;
    case 'PENDING':
      label = 'Move to Pending';
      break;
    case 'IN_PROGRESS':
      label = 'Move to In Progress';
      break;
    case 'AWAITING_REVIEW':
      label = 'Move to Awaiting Review';
      break;
    case 'APPROVED':
      label = 'Mark Approved';
      break;
    case 'EXPORTED':
      label = 'Mark Exported';
      break;
  }

  return {
    target: to,
    label,
    variant: isPrimaryForward ? 'primary' : 'secondary',
    requiresConfirmation: false,
  };
}

export function describeDesignApiError(
  error: unknown,
  fallbackMessage: string,
  isOnline = true
): DescribedDesignError {
  if (!isOnline) {
    return {
      title: 'Offline mode',
      message: 'You are currently offline. Reconnect to complete this action.',
    };
  }

  if (error instanceof TemporaryRefreshError) {
    return {
      title: 'Connection interrupted',
      message: error.message,
    };
  }

  if (error instanceof ApiClientError) {
    const code = error.serverCode;
    if (code === 'DUPLICATE_BIRTHDAY_DESIGN_JOB') {
      return {
        title: 'Duplicate birthday flyer job',
        message:
          error.message ||
          'A birthday flyer design job already exists for this member and target year.',
        code,
      };
    }
    if (code === 'BIRTHDAY_PREP_ALREADY_LINKED') {
      return {
        title: 'Birthday preparation already linked',
        message:
          error.message ||
          'This birthday preparation is already linked to another design job.',
        code,
      };
    }
    if (code === 'TEMPLATE_LOCKED_BY_ACTIVE_DISPATCH') {
      return {
        title: 'Template locked by active dispatch',
        message:
          error.message ||
          'An active Windows Creative Agent dispatch locks this job’s template until completed or cancelled.',
        code,
      };
    }
    if (code === 'INVALID_STATUS_TRANSITION') {
      return {
        title: 'Workflow status updated elsewhere',
        message:
          error.message ||
          'That status transition is no longer valid for the current job state. Refreshing latest details.',
        code,
      };
    }

    const title =
      error.kind === 'CONFLICT'
        ? 'Conflict detected'
        : error.kind === 'VALIDATION'
          ? 'Please check your input'
          : error.kind === 'NOT_FOUND'
            ? 'Record not found'
            : 'Request failed';

    return {
      title,
      message: error.message || fallbackMessage,
      code,
    };
  }

  return {
    title: 'Unable to complete request',
    message: fallbackMessage,
  };
}
