import { fireEvent, waitFor } from '@testing-library/react-native';
import * as expoRouter from 'expo-router';
import { ApiClientError } from '@/api/client';
import { mobileApiClient, mobileSessionManager } from '@/auth/runtime';
import * as fileSystem from '@/platform/file-system';
import {
  cleanupTestQueryClients,
  makeDesignJobDetail,
  makeDesignJobSummary,
  makeDesignPreparationSnapshot,
  makeExportRecord,
  makeMemberDirectoryItem,
  makeStoredCredentials,
  makeTemplateSummary,
  renderWithAppProviders,
} from '@/__tests__/test-utils';
import DesignsTabScreen from '../../app/(tabs)/designs';
import NewDesignJobScreen from '../../app/designs/new';
import DesignJobDetailScreen from '../../app/designs/[id]/index';
import EditDesignJobScreen from '../../app/designs/[id]/edit';
import TemplatesCatalogScreen from '../../app/templates/index';

const routerMock = expoRouter as unknown as {
  __mockRouter: {
    push: jest.Mock;
    replace: jest.Mock;
    back: jest.Mock;
    canGoBack: jest.Mock;
  };
  __setMockRoute: (next: {
    segments?: string[];
    pathname?: string;
    params?: Record<string, string>;
  }) => void;
  __resetMockRouter: () => void;
};

const EMPTY_STATUS_COUNTS = {
  DRAFT: 0,
  PENDING: 0,
  IN_PROGRESS: 0,
  AWAITING_REVIEW: 0,
  APPROVED: 0,
  EXPORTED: 0,
  PUBLISHED: 0,
  CANCELLED: 0,
};

function makeListResponse(
  jobs = [makeDesignJobSummary()],
  overrides: Partial<{
    page: number;
    hasNextPage: boolean;
    total: number;
    statusCounts: typeof EMPTY_STATUS_COUNTS;
  }> = {}
) {
  return {
    jobs,
    pagination: {
      page: overrides.page ?? 1,
      limit: 25,
      total: overrides.total ?? jobs.length,
      totalPages: overrides.hasNextPage ? 2 : 1,
      hasNextPage: overrides.hasNextPage ?? false,
      hasPreviousPage: (overrides.page ?? 1) > 1,
    },
    statusCounts: overrides.statusCounts ?? {
      ...EMPTY_STATUS_COUNTS,
      IN_PROGRESS: 1,
      AWAITING_REVIEW: 2,
      EXPORTED: 1,
      PUBLISHED: 3,
    },
  };
}

describe('Stage 6.5 — Designs, Exports, Approval & Read-Only Templates', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    routerMock.__resetMockRouter();
  });

  afterEach(() => {
    cleanupTestQueryClients();
    jest.restoreAllMocks();
  });

  // -------------------------------------------------------------------------
  // 1. Designs Overview List, Filters, Search, Empty, Error & Pagination
  // -------------------------------------------------------------------------

  describe('Designs Overview Screen (app/(tabs)/designs.tsx)', () => {
    it('renders design cards with counts, distinct status/priority badges, search, filters, and pagination', async () => {
      const exportedJob = makeDesignJobSummary({
        id: 'job_exp_01',
        title: 'Sunday Worship Flyer',
        category: 'SERVICE_FLYER',
        status: 'EXPORTED',
        priority: 'NORMAL',
        memberId: null,
        member: null,
        birthdayTargetYear: null,
        exportedAt: '2026-11-23T18:00:00.000Z',
        publishedAt: null,
      });
      const publishedJob = makeDesignJobSummary({
        id: 'job_pub_01',
        title: 'Ama Mensah Birthday Flyer',
        category: 'BIRTHDAY_FLYER',
        status: 'PUBLISHED',
        priority: 'HIGH',
        publishedAt: '2026-11-24T09:00:00.000Z',
      });
      const page2Job = makeDesignJobSummary({
        id: 'job_page2_01',
        title: 'Youth Convention Poster',
        category: 'EVENT_ANNOUNCEMENT',
        status: 'IN_PROGRESS',
        memberId: null,
        member: null,
        birthdayTargetYear: null,
      });

      const fetchSpy = jest
        .spyOn(mobileApiClient, 'fetchDesignJobs')
        .mockImplementation(async (query) => {
          if (query?.page === 2) {
            return makeListResponse([page2Job], {
              page: 2,
              hasNextPage: false,
              total: 3,
            });
          }
          if (query?.status === 'AWAITING_REVIEW') {
            return makeListResponse([
              makeDesignJobSummary({
                id: 'job_review_01',
                title: 'Choir Night Graphic',
                status: 'AWAITING_REVIEW',
              }),
            ]);
          }
          if (query?.category === 'BIRTHDAY_FLYER') {
            return makeListResponse([publishedJob]);
          }
          if (query?.q === 'Worship') {
            return makeListResponse([exportedJob]);
          }
          return makeListResponse([exportedJob, publishedJob], {
            page: 1,
            hasNextPage: true,
            total: 3,
          });
        });

      const { findByText, findByTestId, getByTestId } =
        await renderWithAppProviders(<DesignsTabScreen />);

      expect(await findByText('Sunday Worship Flyer')).toBeTruthy();
      expect(await findByText('Ama Mensah Birthday Flyer')).toBeTruthy();
      expect(getByTestId('designs-summary-counts').props.children).toBe(
        '4 active · 2 awaiting review'
      );

      // Navigate to detail, new design, and templates
      await fireEvent.press(getByTestId('design-job-card-job_exp_01'));
      expect(routerMock.__mockRouter.push).toHaveBeenCalledWith({
        pathname: '/designs/[id]',
        params: { id: 'job_exp_01' },
      });

      await fireEvent.press(getByTestId('designs-new-button'));
      expect(routerMock.__mockRouter.push).toHaveBeenCalledWith('/designs/new');

      await fireEvent.press(getByTestId('designs-templates-link'));
      expect(routerMock.__mockRouter.push).toHaveBeenCalledWith('/templates');

      // Pagination "Load more"
      await fireEvent.press(await findByTestId('designs-load-more-button'));
      expect(await findByText('Youth Convention Poster')).toBeTruthy();

      // Status filter
      await fireEvent.press(getByTestId('designs-status-chip-AWAITING_REVIEW'));
      expect(await findByText('Choir Night Graphic')).toBeTruthy();
      expect(fetchSpy).toHaveBeenCalledWith(
        expect.objectContaining({ status: 'AWAITING_REVIEW', limit: 25 })
      );

      // Category filter
      await fireEvent.press(getByTestId('designs-status-chip-active'));
      await fireEvent.press(
        getByTestId('designs-category-chip-BIRTHDAY_FLYER')
      );
      await waitFor(() => {
        expect(fetchSpy).toHaveBeenCalledWith(
          expect.objectContaining({ category: 'BIRTHDAY_FLYER', limit: 25 })
        );
      });

      // Debounced search
      await fireEvent.press(getByTestId('designs-category-chip-ALL'));
      await fireEvent.changeText(
        getByTestId('designs-search-input'),
        'Worship'
      );
      await waitFor(
        () => {
          expect(fetchSpy).toHaveBeenCalledWith(
            expect.objectContaining({ q: 'Worship' })
          );
        },
        { timeout: 2000 }
      );
    });

    it('displays empty state and recovers from API error via Retry', async () => {
      const fetchSpy = jest
        .spyOn(mobileApiClient, 'fetchDesignJobs')
        .mockRejectedValueOnce(
          new ApiClientError('NETWORK', 'Network unreachable')
        )
        .mockResolvedValueOnce(
          makeListResponse([], { statusCounts: EMPTY_STATUS_COUNTS })
        );

      const { findByTestId, findByText } = await renderWithAppProviders(
        <DesignsTabScreen />
      );

      expect(await findByTestId('designs-error-banner')).toBeTruthy();
      await fireEvent.press(await findByText('Retry'));

      expect(await findByTestId('designs-empty-state')).toBeTruthy();
      expect(await findByText('No active design jobs yet')).toBeTruthy();
      expect(fetchSpy).toHaveBeenCalledTimes(2);
    });
  });

  // -------------------------------------------------------------------------
  // 2. Create & Edit Design Job Validation, Birthday Prefill & 409 Conflict
  // -------------------------------------------------------------------------

  describe('Create & Edit Design Job (app/designs/new.tsx & edit.tsx)', () => {
    it('creates a general design job cleanly and navigates to detail screen', async () => {
      const createdJob = makeDesignJobDetail({
        id: 'job_created_01',
        title: 'Midweek Prayer Flyer',
        category: 'SERVICE_FLYER',
        priority: 'HIGH',
        status: 'PENDING',
        memberId: null,
        member: null,
        birthdayTargetYear: null,
      });

      const createSpy = jest
        .spyOn(mobileApiClient, 'createDesignJob')
        .mockResolvedValue({ job: createdJob });

      const { getByTestId } = await renderWithAppProviders(
        <NewDesignJobScreen />
      );

      await fireEvent.changeText(
        getByTestId('design-form-title'),
        'Midweek Prayer Flyer'
      );
      await fireEvent.press(getByTestId('design-form-category-SERVICE_FLYER'));
      await fireEvent.press(getByTestId('design-form-priority-HIGH'));
      await fireEvent.press(getByTestId('design-form-initial-status-PENDING'));
      await fireEvent.changeText(
        getByTestId('design-form-target-platform'),
        'Instagram'
      );
      await fireEvent.press(getByTestId('design-form-submit'));

      await waitFor(() => {
        expect(createSpy).toHaveBeenCalledTimes(1);
      });

      expect(createSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          title: 'Midweek Prayer Flyer',
          category: 'SERVICE_FLYER',
          priority: 'HIGH',
          initialStatus: 'PENDING',
          memberId: null,
          birthdayTargetYear: null,
          targetPlatform: 'Instagram',
        })
      );

      await waitFor(() => {
        expect(routerMock.__mockRouter.replace).toHaveBeenCalledWith({
          pathname: '/designs/[id]',
          params: { id: 'job_created_01' },
        });
      });
    });

    it('supports selecting a registered template (templateId + templateVersionId) in DesignJobForm (ISS-01)', async () => {
      const tpl = makeTemplateSummary({
        id: 'tpl_picker_01',
        name: 'Easter Celebration Master',
        category: 'SERVICE_FLYER',
      });
      jest.spyOn(mobileApiClient, 'fetchTemplates').mockResolvedValue({
        items: [tpl],
        total: 1,
        page: 1,
        pageSize: 50,
      });
      const createdJob = makeDesignJobDetail({
        id: 'job_tpl_01',
        title: 'Easter Sunday Flyer',
        category: 'SERVICE_FLYER',
        templateId: 'tpl_picker_01',
        templateVersionId: tpl.activeVersion?.id ?? null,
      });
      const createSpy = jest
        .spyOn(mobileApiClient, 'createDesignJob')
        .mockResolvedValue({ job: createdJob });

      const { getByTestId, findByTestId } = await renderWithAppProviders(
        <NewDesignJobScreen />
      );

      await fireEvent.changeText(
        getByTestId('design-form-title'),
        'Easter Sunday Flyer'
      );
      await fireEvent.press(getByTestId('design-form-category-SERVICE_FLYER'));
      await fireEvent.press(
        getByTestId('design-form-template-picker-button')
      );
      await fireEvent.press(
        await findByTestId('design-template-option-tpl_picker_01')
      );
      await fireEvent.press(getByTestId('design-form-submit'));

      await waitFor(() => {
        expect(createSpy).toHaveBeenCalledWith(
          expect.objectContaining({
            title: 'Easter Sunday Flyer',
            templateId: 'tpl_picker_01',
            templateVersionId: tpl.activeVersion?.id,
          })
        );
      });
    });

    it('enforces BIRTHDAY_FLYER member + year validation, clears year on category switch, and blocks invalid dueDate', async () => {
      const createSpy = jest
        .spyOn(mobileApiClient, 'createDesignJob')
        .mockResolvedValue({ job: makeDesignJobDetail() });

      const { getByTestId, findByText, findAllByText, queryByTestId } =
        await renderWithAppProviders(<NewDesignJobScreen />);

      await fireEvent.changeText(
        getByTestId('design-form-title'),
        'Ama Birthday Flyer'
      );
      await fireEvent.press(getByTestId('design-form-category-BIRTHDAY_FLYER'));

      // Target year field appears only for BIRTHDAY_FLYER
      expect(getByTestId('design-form-birthday-year')).toBeTruthy();

      // Submit without member and without year -> blocked client-side
      await fireEvent.press(getByTestId('design-form-submit'));
      expect(
        await findByText(/linked member is required for birthday flyer jobs/i)
      ).toBeTruthy();
      expect(
        await findByText(/birthday target year is required/i)
      ).toBeTruthy();
      expect(createSpy).not.toHaveBeenCalled();

      // Fill target year, then switch away from BIRTHDAY_FLYER -> year is cleared & hidden
      await fireEvent.changeText(
        getByTestId('design-form-birthday-year'),
        '2026'
      );
      await fireEvent.press(
        getByTestId('design-form-category-EVENT_ANNOUNCEMENT')
      );
      expect(queryByTestId('design-form-birthday-year')).toBeNull();

      // Enter an invalid dueDate (Feb 30) -> blocked client-side before API call
      await fireEvent.press(getByTestId('design-form-due-date-manual-toggle'));
      await fireEvent.changeText(
        getByTestId('design-form-due-date-manual-input'),
        '2026-02-30'
      );
      await fireEvent.press(getByTestId('design-form-submit'));

      expect(
        (await findAllByText(/not a valid calendar date|YYYY-MM-DD/i)).length
      ).toBeGreaterThan(0);
      expect(createSpy).not.toHaveBeenCalled();

      // Fix dueDate -> submits cleanly with birthdayTargetYear: null
      await fireEvent.changeText(
        getByTestId('design-form-due-date-manual-input'),
        '2026-11-30'
      );
      await fireEvent.press(getByTestId('design-form-submit'));

      await waitFor(() => {
        expect(createSpy).toHaveBeenCalledWith(
          expect.objectContaining({
            category: 'EVENT_ANNOUNCEMENT',
            birthdayTargetYear: null,
            dueDate: '2026-11-30',
          })
        );
      });
    });

    it('prefills BIRTHDAY_FLYER params and preserves all form inputs on 409 DUPLICATE_BIRTHDAY_DESIGN_JOB', async () => {
      routerMock.__setMockRoute({
        params: {
          memberId: 'mem_synth_0001',
          category: 'BIRTHDAY_FLYER',
          birthdayTargetYear: '2026',
        },
      });

      jest.spyOn(mobileApiClient, 'fetchMembers').mockResolvedValue({
        members: [makeMemberDirectoryItem({ id: 'mem_synth_0001' })],
        pagination: {
          page: 1,
          limit: 100,
          total: 1,
          totalPages: 1,
          hasNextPage: false,
          hasPreviousPage: false,
        },
      });

      const createSpy = jest
        .spyOn(mobileApiClient, 'createDesignJob')
        .mockRejectedValueOnce(
          new ApiClientError(
            'CONFLICT',
            'A birthday flyer design job already exists for Ama Mensah in 2026.',
            {
              statusCode: 409,
              serverCode: 'DUPLICATE_BIRTHDAY_DESIGN_JOB',
            }
          )
        );

      const { getByTestId, findByTestId, findByText } =
        await renderWithAppProviders(<NewDesignJobScreen />);

      // Prefilled member name & birthday year
      expect(await findByText('Ama Mensah')).toBeTruthy();
      expect(getByTestId('design-form-birthday-year').props.value).toBe('2026');

      await fireEvent.changeText(
        getByTestId('design-form-title'),
        'Ama Mensah 2026 Flyer'
      );
      await fireEvent.changeText(
        getByTestId('design-form-notes'),
        'Keep gold accents'
      );
      await fireEvent.press(getByTestId('design-form-submit'));

      expect(await findByTestId('design-form-server-error')).toBeTruthy();
      expect(
        await findByText(/already exists for Ama Mensah in 2026/i)
      ).toBeTruthy();
      expect(createSpy).toHaveBeenCalledTimes(1);

      // All form inputs MUST remain intact after 409 conflict
      expect(getByTestId('design-form-title').props.value).toBe(
        'Ama Mensah 2026 Flyer'
      );
      expect(getByTestId('design-form-birthday-year').props.value).toBe('2026');
      expect(getByTestId('design-form-notes').props.value).toBe(
        'Keep gold accents'
      );
    });

    it('edits an active design job and locks editing on PUBLISHED jobs', async () => {
      routerMock.__setMockRoute({ params: { id: 'job_edit_01' } });
      const activeJob = makeDesignJobDetail({
        id: 'job_edit_01',
        title: 'Original Flyer Title',
        status: 'IN_PROGRESS',
      });
      const updatedJob = makeDesignJobDetail({
        id: 'job_edit_01',
        title: 'Refined Flyer Title',
        status: 'IN_PROGRESS',
      });

      jest
        .spyOn(mobileApiClient, 'fetchDesignJob')
        .mockResolvedValue({ job: activeJob });
      const updateSpy = jest
        .spyOn(mobileApiClient, 'updateDesignJob')
        .mockResolvedValue({ job: updatedJob });

      const { findByTestId, getByTestId } = await renderWithAppProviders(
        <EditDesignJobScreen />
      );

      const titleInput = await findByTestId('design-form-title');
      expect(titleInput.props.value).toBe('Original Flyer Title');

      await fireEvent.changeText(titleInput, 'Refined Flyer Title');
      await fireEvent.press(getByTestId('design-form-submit'));

      await waitFor(() => {
        expect(updateSpy).toHaveBeenCalledWith('job_edit_01', {
          title: 'Refined Flyer Title',
        });
      });

      // Now verify PUBLISHED job is read-only on edit route
      cleanupTestQueryClients();
      jest.spyOn(mobileApiClient, 'fetchDesignJob').mockResolvedValue({
        job: makeDesignJobDetail({ id: 'job_edit_01', status: 'PUBLISHED' }),
      });

      const lockedView = await renderWithAppProviders(<EditDesignJobScreen />);
      expect(
        await lockedView.findByTestId('design-edit-locked-banner')
      ).toBeTruthy();
      expect(lockedView.queryByTestId('design-form-submit')).toBeNull();
    });
  });

  // -------------------------------------------------------------------------
  // 3. Detail Screen — Workflow Transitions, Non-Auto-Publish & Confirmations
  // -------------------------------------------------------------------------

  describe('Design Job Detail & Workflow Transitions (app/designs/[id]/index.tsx)', () => {
    it('shows ONLY valid next transitions for APPROVED (never PUBLISHED) and ZERO transitions + hidden Edit for PUBLISHED', async () => {
      routerMock.__setMockRoute({ params: { id: 'job_approved_01' } });

      jest.spyOn(mobileApiClient, 'fetchDesignJob').mockResolvedValue({
        job: makeDesignJobDetail({
          id: 'job_approved_01',
          status: 'APPROVED',
          templateBinding: {
            templateId: 'tpl_01',
            templateName: 'Violet Celebration Flyer',
            templateCategory: 'BIRTHDAY_FLYER',
            templateStudioType: 'AFFINITY_STUDIO',
            templateIsActive: true,
            templateVersionId: 'tplv_01',
            versionNumber: 1,
            format: 'AFDESIGN',
            originalFilename: 'violet-v1.afdesign',
            byteSize: 2_100_000,
            sha256: 'c'.repeat(64),
            widthPx: 1080,
            heightPx: 1350,
            hasPreview: true,
            inspectionStatus: 'MANUAL_REQUIRED',
            activeVersionId: 'tplv_02',
            isPinnedToOlderVersion: true,
          },
        }),
      });
      jest
        .spyOn(mobileApiClient, 'fetchDesignPreparation')
        .mockResolvedValue({
          preparation: makeDesignPreparationSnapshot({
            designJobId: 'job_approved_01',
            exports: [],
          }),
        });

      const { findByTestId, queryByTestId } = await renderWithAppProviders(
        <DesignJobDetailScreen />
      );

      // Allowed transitions for APPROVED: EXPORTED, IN_PROGRESS, CANCELLED
      expect(await findByTestId('design-transition-btn-EXPORTED')).toBeTruthy();
      expect(
        await findByTestId('design-transition-btn-IN_PROGRESS')
      ).toBeTruthy();
      expect(
        await findByTestId('design-transition-btn-CANCELLED')
      ).toBeTruthy();

      // INVALID transitions MUST NOT appear
      expect(queryByTestId('design-transition-btn-PUBLISHED')).toBeNull();
      expect(queryByTestId('design-transition-btn-DRAFT')).toBeNull();
      expect(queryByTestId('design-transition-btn-AWAITING_REVIEW')).toBeNull();

      // Edit button visible on active APPROVED job; older-version template warning visible
      expect(queryByTestId('design-detail-edit-button')).toBeTruthy();
      expect(
        await findByTestId('design-detail-older-template-warning')
      ).toBeTruthy();

      // PUBLISHED job: ZERO transitions and hidden Edit button
      cleanupTestQueryClients();
      jest.spyOn(mobileApiClient, 'fetchDesignJob').mockResolvedValue({
        job: makeDesignJobDetail({
          id: 'job_approved_01',
          status: 'PUBLISHED',
          publishedAt: '2026-11-24T10:00:00.000Z',
        }),
      });

      const pubView = await renderWithAppProviders(<DesignJobDetailScreen />);
      expect(
        await pubView.findByTestId('design-transition-terminal-notice')
      ).toBeTruthy();
      expect(pubView.queryByTestId('design-detail-edit-button')).toBeNull();
      expect(pubView.queryByTestId('design-transition-btn-DRAFT')).toBeNull();
      expect(pubView.queryByTestId('design-transition-btn-EXPORTED')).toBeNull();
      expect(
        pubView.queryByTestId('design-transition-btn-CANCELLED')
      ).toBeNull();
    });

    it('requires explicit confirmation dialog for EXPORTED -> PUBLISHED (cancel = zero calls, confirm = transition)', async () => {
      routerMock.__setMockRoute({ params: { id: 'job_exported_01' } });

      const exportedJob = makeDesignJobDetail({
        id: 'job_exported_01',
        status: 'EXPORTED',
        exportedAt: '2026-11-24T08:00:00.000Z',
      });
      const publishedJob = makeDesignJobDetail({
        id: 'job_exported_01',
        status: 'PUBLISHED',
        exportedAt: '2026-11-24T08:00:00.000Z',
        publishedAt: '2026-11-24T11:00:00.000Z',
      });

      jest
        .spyOn(mobileApiClient, 'fetchDesignJob')
        .mockResolvedValue({ job: exportedJob });
      jest
        .spyOn(mobileApiClient, 'fetchDesignPreparation')
        .mockResolvedValue({
          preparation: makeDesignPreparationSnapshot({
            designJobId: 'job_exported_01',
          }),
        });
      const transitionSpy = jest
        .spyOn(mobileApiClient, 'transitionDesignJob')
        .mockResolvedValue({ job: publishedJob });

      const { findByTestId, getByTestId, toJSON } = await renderWithAppProviders(
        <DesignJobDetailScreen />
      );

      await fireEvent.changeText(
        await findByTestId('design-transition-note-input'),
        'Posted on WhatsApp Status'
      );

      // Step 1: Tap Mark Published -> opens confirmation dialog, ZERO API calls
      // Verify exported artwork section renders ABOVE workflow transition section (ISS-02)
      const collectTestIds = (node: unknown): string[] => {
        if (!node || typeof node !== 'object') return [];
        if (Array.isArray(node)) {
          return node.flatMap((child) => collectTestIds(child));
        }
        const record = node as {
          props?: { testID?: unknown };
          children?: unknown[];
        };
        const ids: string[] = [];
        if (typeof record.props?.testID === 'string') {
          ids.push(record.props.testID);
        }
        if (Array.isArray(record.children)) {
          for (const child of record.children) {
            ids.push(...collectTestIds(child));
          }
        }
        return ids;
      };
      const orderedTestIds = collectTestIds(toJSON());
      const exportsIdx = orderedTestIds.indexOf('design-exports-section');
      const transitionsIdx = orderedTestIds.indexOf('design-transition-section');
      expect(exportsIdx).toBeGreaterThan(-1);
      expect(transitionsIdx).toBeGreaterThan(-1);
      expect(exportsIdx).toBeLessThan(transitionsIdx);

      await fireEvent.press(getByTestId('design-transition-btn-PUBLISHED'));
      expect(await findByTestId('design-publish-confirm-dialog')).toBeTruthy();
      expect(transitionSpy).not.toHaveBeenCalled();

      // Step 2: Cancel dialog -> ZERO API calls
      await fireEvent.press(
        getByTestId('design-publish-confirm-dialog-cancel')
      );
      expect(transitionSpy).not.toHaveBeenCalled();

      // Step 3: Tap Mark Published again and Confirm -> calls transitionDesignJob once
      await fireEvent.press(getByTestId('design-transition-btn-PUBLISHED'));
      await fireEvent.press(
        await findByTestId('design-publish-confirm-dialog-confirm')
      );

      await waitFor(() => {
        expect(transitionSpy).toHaveBeenCalledTimes(1);
        expect(transitionSpy).toHaveBeenCalledWith('job_exported_01', {
          status: 'PUBLISHED',
          note: 'Posted on WhatsApp Status',
        });
      });
    });

    it('surfaces 409 INVALID_STATUS_TRANSITION and refetches authoritative job state', async () => {
      routerMock.__setMockRoute({ params: { id: 'job_stale_01' } });

      const fetchJobSpy = jest
        .spyOn(mobileApiClient, 'fetchDesignJob')
        .mockResolvedValue({
          job: makeDesignJobDetail({
            id: 'job_stale_01',
            status: 'AWAITING_REVIEW',
          }),
        });
      jest
        .spyOn(mobileApiClient, 'fetchDesignPreparation')
        .mockResolvedValue({
          preparation: makeDesignPreparationSnapshot({
            designJobId: 'job_stale_01',
            exports: [],
          }),
        });
      jest.spyOn(mobileApiClient, 'transitionDesignJob').mockRejectedValueOnce(
        new ApiClientError(
          'CONFLICT',
          'Cannot transition from EXPORTED to APPROVED.',
          {
            statusCode: 409,
            serverCode: 'INVALID_STATUS_TRANSITION',
          }
        )
      );

      const { findByTestId, findByText } = await renderWithAppProviders(
        <DesignJobDetailScreen />
      );

      await fireEvent.press(await findByTestId('design-transition-btn-APPROVED'));

      expect(await findByTestId('design-transition-error')).toBeTruthy();
      expect(
        await findByText(/Cannot transition from EXPORTED to APPROVED/i)
      ).toBeTruthy();

      await waitFor(() => {
        expect(fetchJobSpy.mock.calls.length).toBeGreaterThanOrEqual(2);
      });
    });
  });

  // -------------------------------------------------------------------------
  // 4. Exports, Authenticated PNG Preview, PDF Viewer, Approval & Desktop Notice
  // -------------------------------------------------------------------------

  describe('Private Exports, Previews, Approval Toggle & Desktop Studio Truthfulness', () => {
    it('renders PNG with Bearer header + memory cache, triggers PDF native viewer, toggles export approval WITHOUT publishing job, and shows truthful desktop-only Affinity notice', async () => {
      routerMock.__setMockRoute({ params: { id: 'job_exp_review' } });

      const pngExport = makeExportRecord({
        id: 'exp_png_01',
        designJobId: 'job_exp_review',
        format: 'PNG',
        mimeType: 'image/png',
        byteSize: 512_000,
        widthPx: 1080,
        heightPx: 1350,
        resolutionDpi: 300,
        isApprovedForPublish: false,
      });
      const pdfExport = makeExportRecord({
        id: 'exp_pdf_01',
        designJobId: 'job_exp_review',
        format: 'PDF',
        mimeType: 'application/pdf',
        byteSize: 1_572_864,
        widthPx: null,
        heightPx: null,
        resolutionDpi: 300,
        isApprovedForPublish: false,
      });
      const approvedPngExport = {
        ...pngExport,
        isApprovedForPublish: true,
        ownerApprovedAt: '2026-11-24T11:20:00.000Z',
      };

      const exportedJob = makeDesignJobDetail({
        id: 'job_exp_review',
        title: 'Ama Mensah Birthday Flyer',
        status: 'EXPORTED',
        exportedAt: '2026-11-24T09:30:00.000Z',
      });

      jest
        .spyOn(mobileApiClient, 'fetchDesignJob')
        .mockResolvedValue({ job: exportedJob });
      jest
        .spyOn(mobileApiClient, 'fetchDesignPreparation')
        .mockResolvedValue({
          preparation: makeDesignPreparationSnapshot({
            designJobId: 'job_exp_review',
            exports: [pngExport, pdfExport],
            dispatches: [
              {
                id: 'disp_01',
                designJobId: 'job_exp_review',
                templateVersionId: 'tplv_01',
                assignedAgentId: 'agt_01',
                manifestVersion: 1,
                status: 'READY_FOR_ARTIST',
                claimedAt: '2026-11-24T09:00:00.000Z',
                readyForArtistAt: '2026-11-24T09:05:00.000Z',
                completedAt: null,
                failedAt: null,
                errorCode: null,
                errorMessage: null,
                requiresOwnerIntervention: true,
                interventionReason:
                  'Finish manual typography adjustment in Affinity on WIN11-STUDIO.',
                createdAt: '2026-11-24T08:55:00.000Z',
                updatedAt: '2026-11-24T09:05:00.000Z',
              },
            ],
          }),
        });

      const approvalSpy = jest
        .spyOn(mobileApiClient, 'updateExportApproval')
        .mockResolvedValue({ exportRecord: approvedPngExport });

      const freshCreds = makeStoredCredentials({
        accessToken: 'cln_mob_at.fresh_pdf_token.sig',
      });
      const credsSpy = jest
        .spyOn(mobileSessionManager, 'ensureFreshCredentials')
        .mockResolvedValue(freshCreds);

      const previewSpy = jest
        .spyOn(fileSystem, 'downloadAndPreviewPrivateExport')
        .mockResolvedValueOnce({
          status: 'opened',
          localUri: 'file:///cache/crelune-exports/ama-pdf.pdf',
        })
        .mockResolvedValueOnce({
          status: 'cannot_preview',
          message: 'No compatible viewer app is available for this file format.',
        });

      const { findByTestId, getByTestId, findByText, queryByText } =
        await renderWithAppProviders(<DesignJobDetailScreen />);

      // 1. PNG preview renders AuthenticatedImage with Bearer header & memory cache only
      const pngImg = await findByTestId('design-export-image-exp_png_01');
      expect(pngImg.props.cachePolicy).toBe('memory');
      expect(pngImg.props.source.headers.Authorization).toMatch(/^Bearer /);
      expect(pngImg.props.source.uri).toContain(
        '/api/designs/job_exp_review/exports/exp_png_01/file'
      );
      expect(pngImg.props.source.uri).not.toContain('cln_mob_at');

      // Tap PNG preview -> opens full-screen modal
      await fireEvent.press(getByTestId('design-export-zoom-trigger-exp_png_01'));
      expect(
        await findByTestId('design-export-fullscreen-image-exp_png_01')
      ).toBeTruthy();
      await fireEvent.press(getByTestId('design-export-fullscreen-close'));

      // 2. PDF metadata card & native viewer invocation with proactive fresh Bearer token
      expect(await findByTestId('design-export-pdf-card-exp_pdf_01')).toBeTruthy();
      await fireEvent.press(getByTestId('design-export-open-btn-exp_pdf_01'));

      await waitFor(() => {
        expect(credsSpy).toHaveBeenCalledWith('proactive');
        expect(previewSpy).toHaveBeenCalledWith(
          expect.objectContaining({
            url: expect.stringContaining(
              '/api/designs/job_exp_review/exports/exp_pdf_01/file'
            ),
            accessToken: 'cln_mob_at.fresh_pdf_token.sig',
            mimeType: 'application/pdf',
          })
        );
      });

      // Second tap returns cannot_preview -> honest inline banner
      await fireEvent.press(getByTestId('design-export-open-btn-exp_pdf_01'));
      expect(await findByTestId('design-export-viewer-banner')).toBeTruthy();
      expect(
        await findByText(/No compatible viewer app is available/i)
      ).toBeTruthy();

      // 3. Export approval toggle updates export chip WITHOUT auto-publishing the job!
      await fireEvent.press(getByTestId('design-export-approve-btn-exp_png_01'));
      await waitFor(() => {
        expect(approvalSpy).toHaveBeenCalledWith(
          'job_exp_review',
          'exp_png_01',
          { isApprovedForPublish: true }
        );
      });

      expect(await findByText('Approved for Publish')).toBeTruthy();
      expect(
        getByTestId('design-detail-status-chip').props.accessibilityLabel
      ).toBe('Status: Exported');

      // 4. Truthful read-only desktop notice + owner intervention warning + ZERO fake Affinity buttons
      expect(await findByTestId('design-desktop-only-notice')).toBeTruthy();
      expect(
        await findByTestId('design-dispatch-intervention-disp_01')
      ).toBeTruthy();
      expect(
        await findByText(/Finish manual typography adjustment in Affinity/i)
      ).toBeTruthy();
      expect(queryByText(/Open in Affinity/i)).toBeNull();
      expect(queryByText(/Launch Affinity/i)).toBeNull();
      expect(queryByText(/Run Agent/i)).toBeNull();
    });
  });

  // -------------------------------------------------------------------------
  // 5. Read-Only Templates Catalog (app/templates/index.tsx)
  // -------------------------------------------------------------------------

  describe('Read-Only Templates Reference (app/templates/index.tsx)', () => {
    it('loads templates without includeArchived=false, renders authenticated previews, and shows desktop-only notice', async () => {
      const withPreview = makeTemplateSummary({
        id: 'tpl_01',
        name: 'Violet Celebration Flyer',
      });
      const withoutPreview = makeTemplateSummary({
        id: 'tpl_02',
        name: 'Sunday Service Print Master',
        category: 'SERVICE_FLYER',
        studioType: 'AFFINITY_PUBLISHER',
        activeVersion: {
          id: 'tplv_02',
          templateId: 'tpl_02',
          versionNumber: 2,
          format: 'PSD',
          originalFilename: 'service-v2.psd',
          mimeType: 'image/vnd.adobe.photoshop',
          byteSize: 8_400_000,
          sha256: 'd'.repeat(64),
          widthPx: 2480,
          heightPx: 3508,
          hasPreview: false,
          inspectionStatus: 'INSPECTED',
          inspectionSummary: null,
          inspectedAt: '2026-11-12T10:00:00.000Z',
          createdAt: '2026-11-12T10:00:00.000Z',
        },
      });

      const fetchTemplatesSpy = jest
        .spyOn(mobileApiClient, 'fetchTemplates')
        .mockResolvedValue({
          items: [withPreview, withoutPreview],
          total: 2,
          page: 1,
          pageSize: 24,
        });

      const { findByTestId, findByText, queryByText } =
        await renderWithAppProviders(<TemplatesCatalogScreen />);

      expect(await findByText('Violet Celebration Flyer')).toBeTruthy();
      expect(await findByText('Sunday Service Print Master')).toBeTruthy();
      expect(await findByTestId('templates-desktop-notice')).toBeTruthy();

      // Must NEVER pass includeArchived: false
      expect(fetchTemplatesSpy).toHaveBeenCalledWith({ pageSize: 24 });
      const firstCallArg = fetchTemplatesSpy.mock.calls[0]?.[0];
      expect(firstCallArg).not.toHaveProperty('includeArchived');

      // Authenticated preview uses Bearer header & memory-only cache
      const previewImg = await findByTestId('template-preview-tpl_01');
      expect(previewImg.props.cachePolicy).toBe('memory');
      expect(previewImg.props.source.headers.Authorization).toMatch(/^Bearer /);
      expect(previewImg.props.source.uri).toContain(
        '/api/templates/tpl_01/versions/tplv_synth_0001/preview'
      );

      // Template without preview shows placeholder cleanly
      expect(
        await findByTestId('template-preview-placeholder-tpl_02')
      ).toBeTruthy();

      // Zero upload / edit / Affinity launch controls
      expect(queryByText(/Upload Template/i)).toBeNull();
      expect(queryByText(/Open in Affinity/i)).toBeNull();

      // Use Template CTA navigates to /designs/new with templateId, templateVersionId, and category (ISS-01)
      await fireEvent.press(await findByTestId('template-use-tpl_01'));
      expect(routerMock.__mockRouter.push).toHaveBeenCalledWith({
        pathname: '/designs/new',
        params: {
          templateId: 'tpl_01',
          templateVersionId: 'tplv_synth_0001',
          category: 'BIRTHDAY_FLYER',
        },
      });
    });
  });
});
