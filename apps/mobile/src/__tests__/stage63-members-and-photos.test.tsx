import { act, fireEvent, waitFor } from '@testing-library/react-native';
import * as ExpoRouter from 'expo-router';
import { File } from 'expo-file-system';
import type { DuplicateCandidateSummary } from '@crelune/shared';
import { ApiClientError } from '@/api/client';
import { mobileApiClient } from '@/auth/runtime';
import {
  CAMERA_UNAVAILABLE_MESSAGE,
  defaultPhotoPickerAdapter,
} from '@/media/photo-picker';
import {
  cleanupTestQueryClients,
  makeDesignJobSummary,
  makeMemberDetail,
  makeMemberDirectoryItem,
  renderWithAppProviders,
} from '@/__tests__/test-utils';
import MembersTabScreen from '../../app/(tabs)/members';
import AddMemberScreen from '../../app/members/new';
import MemberProfileScreen from '../../app/members/[id]/index';
import EditMemberScreen from '../../app/members/[id]/edit';

type ExpoRouterMockApi = {
  __mockRouter: {
    push: jest.Mock;
    replace: jest.Mock;
    back: jest.Mock;
    canGoBack: jest.Mock;
  };
  __mockNavigation: {
    addListener: jest.Mock;
    dispatch: jest.Mock;
  };
  __setMockRoute: (next: {
    segments?: string[];
    pathname?: string;
    params?: Record<string, string>;
  }) => void;
  __emitNavigationEvent: (event: string, payload: unknown) => void;
  __resetMockRouter: () => void;
};

const routerMock = ExpoRouter as unknown as ExpoRouterMockApi;

function makePagination(overrides?: {
  page?: number;
  limit?: number;
  total?: number;
  totalPages?: number;
  hasNextPage?: boolean;
  hasPreviousPage?: boolean;
}) {
  return {
    page: 1,
    limit: 25,
    total: 1,
    totalPages: 1,
    hasNextPage: false,
    hasPreviousPage: false,
    ...overrides,
  };
}

describe('Stage 6.3 — CRELUNE Mobile Members Directory, CRUD, Duplicate Guard & Photo Pipeline', () => {
  beforeEach(() => {
    routerMock.__resetMockRouter();
  });

  afterEach(() => {
    cleanupTestQueryClients();
    jest.restoreAllMocks();
    jest.useRealTimers();
  });

  // -------------------------------------------------------------------------
  // 1. Members Directory
  // -------------------------------------------------------------------------

  describe('Members Directory Screen', () => {
    it('renders active members with date-only birthdays (never fabricating birthYear), navigates on tap, and handles search, status, sort, and pagination without duplicates', async () => {
      const m1 = makeMemberDirectoryItem({
        id: 'mem_01',
        fullName: 'Ama Mensah',
        preferredName: 'Abena',
        birthMonth: 11,
        birthDay: 26,
        birthYear: null,
        phone: '+233201234567',
        isActive: true,
      });
      const m2 = makeMemberDirectoryItem({
        id: 'mem_02',
        fullName: 'Kofi Boateng',
        preferredName: null,
        birthMonth: 3,
        birthDay: 14,
        birthYear: 1994,
        phone: null,
        isActive: true,
      });
      const m3 = makeMemberDirectoryItem({
        id: 'mem_03',
        fullName: 'Esi Owusu',
        preferredName: null,
        birthMonth: null,
        birthDay: null,
        birthYear: null,
        phone: '+233245550000',
        isActive: true,
      });
      const archivedMember = makeMemberDirectoryItem({
        id: 'mem_arch_01',
        fullName: 'Yaw Osei',
        preferredName: null,
        birthMonth: 7,
        birthDay: 4,
        birthYear: null,
        isActive: false,
        archivedAt: '2026-10-12T10:00:00.000Z',
      });

      const fetchMembersSpy = jest
        .spyOn(mobileApiClient, 'fetchMembers')
        .mockImplementation(async (query = {}) => {
          if (query.status === 'archived') {
            return {
              members: [archivedMember],
              pagination: makePagination({ total: 1 }),
            };
          }
          if (query.q === 'Boateng') {
            return {
              members: [m2],
              pagination: makePagination({ total: 1 }),
            };
          }
          if (query.page === 2) {
            // Intentionally include m2 again to verify deduplication across page boundaries
            return {
              members: [m2, m3],
              pagination: makePagination({
                page: 2,
                total: 3,
                totalPages: 2,
                hasNextPage: false,
                hasPreviousPage: true,
              }),
            };
          }
          return {
            members: [m1, m2],
            pagination: makePagination({
              page: 1,
              total: 3,
              totalPages: 2,
              hasNextPage: true,
              hasPreviousPage: false,
            }),
          };
        });

      const { findByText, findByTestId, getByTestId, getAllByText } =
        await renderWithAppProviders(<MembersTabScreen />);

      // Page 1 rows render with exact date-only formatting
      expect(await findByText('Abena (Ama Mensah)')).toBeTruthy();
      expect(await findByText('26 Nov')).toBeTruthy();
      expect(await findByText('Kofi Boateng')).toBeTruthy();
      expect(await findByText('14 Mar 1994')).toBeTruthy();
      expect(getByTestId('members-count-subtitle').props.children).toBe(
        '3 active members'
      );

      // Load more accumulates page 2 cleanly without duplicate rows
      await fireEvent.press(await findByTestId('members-load-more-button'));
      expect(await findByText('Esi Owusu')).toBeTruthy();
      expect(await findByText('No birthday recorded')).toBeTruthy();
      expect(getAllByText('Kofi Boateng')).toHaveLength(1);

      // Tapping + Add Member routes to /members/new
      await fireEvent.press(getByTestId('members-add-button'));
      expect(routerMock.__mockRouter.push).toHaveBeenCalledWith('/members/new');

      // Tapping member row routes to member profile
      await fireEvent.press(getByTestId('member-row-mem_01'));
      expect(routerMock.__mockRouter.push).toHaveBeenCalledWith({
        pathname: '/members/[id]',
        params: { id: 'mem_01' },
      });

      // Switch to Archived filter
      await fireEvent.press(getByTestId('members-status-filter-archived'));
      expect(await findByText('Yaw Osei')).toBeTruthy();
      expect(await findByTestId('member-archived-chip-mem_arch_01')).toBeTruthy();

      // Switch back to Active and change sort to birthday_asc
      await fireEvent.press(getByTestId('members-status-filter-active'));
      await fireEvent.press(getByTestId('members-sort-filter-birthday_asc'));
      await waitFor(() => {
        expect(fetchMembersSpy).toHaveBeenCalledWith(
          expect.objectContaining({
            status: 'active',
            sort: 'birthday_asc',
            page: 1,
            limit: 25,
          })
        );
      });

      // Debounced search query triggers fetchMembers with `q`
      await fireEvent.changeText(
        getByTestId('members-search-input'),
        'Boateng'
      );
      await waitFor(
        () => {
          expect(fetchMembersSpy).toHaveBeenCalledWith(
            expect.objectContaining({
              q: 'Boateng',
              page: 1,
            })
          );
        },
        { timeout: 2000 }
      );
    });

    it('distinguishes empty workspace vs empty filtered search and recovers from network error via Retry', async () => {
      const fetchMembersSpy = jest
        .spyOn(mobileApiClient, 'fetchMembers')
        .mockRejectedValueOnce(
          new ApiClientError('NETWORK', 'Unable to reach CRELUNE.')
        )
        .mockResolvedValueOnce({
          members: [],
          pagination: makePagination({ total: 0, totalPages: 0 }),
        })
        .mockResolvedValueOnce({
          members: [],
          pagination: makePagination({ total: 0, totalPages: 0 }),
        });

      const { findByTestId, findByText, getByTestId } =
        await renderWithAppProviders(<MembersTabScreen />);

      // Initial error + retry
      expect(await findByTestId('members-error-banner')).toBeTruthy();
      await fireEvent.press(await findByTestId('members-retry-button'));

      // Empty workspace state
      expect(await findByTestId('members-empty-workspace')).toBeTruthy();
      expect(await findByText('No members yet')).toBeTruthy();

      // Switch to Archived filter -> shows empty filtered state with Reset Filters
      await fireEvent.press(getByTestId('members-status-filter-archived'));
      expect(await findByTestId('members-empty-filtered')).toBeTruthy();
      expect(await findByText('No archived members')).toBeTruthy();
      expect(fetchMembersSpy).toHaveBeenCalledTimes(3);
    });
  });

  // -------------------------------------------------------------------------
  // 2. Add Member, Client Validation, Date-Only Rules, Duplicate Flow & Photo
  // -------------------------------------------------------------------------

  describe('Add Member Screen', () => {
    it('creates a member with a birth year cleanly', async () => {
      const created = makeMemberDetail({
        id: 'mem_new_year',
        fullName: 'Nana Yaw',
        birthMonth: 5,
        birthDay: 12,
        birthYear: 1994,
      });

      const createSpy = jest
        .spyOn(mobileApiClient, 'createMember')
        .mockResolvedValueOnce({ member: created });

      const { getByTestId, findByTestId } = await renderWithAppProviders(
        <AddMemberScreen />
      );

      await fireEvent.changeText(
        getByTestId('member-form-full-name'),
        'Nana Yaw'
      );
      await fireEvent.press(getByTestId('member-birthday-month'));
      await fireEvent.press(await findByTestId('member-birthday-month-option-5'));
      await fireEvent.press(getByTestId('member-birthday-day'));
      await fireEvent.press(await findByTestId('member-birthday-day-option-12'));
      await fireEvent.changeText(getByTestId('member-birthday-year'), '1994');

      await fireEvent.press(getByTestId('member-form-submit'));

      await waitFor(() => {
        expect(createSpy).toHaveBeenCalledWith(
          expect.objectContaining({
            fullName: 'Nana Yaw',
            birthMonth: 5,
            birthDay: 12,
            birthYear: 1994,
            confirmDuplicate: false,
          })
        );
      });

      await waitFor(() => {
        expect(routerMock.__mockRouter.replace).toHaveBeenCalledWith({
          pathname: '/members/[id]',
          params: { id: 'mem_new_year' },
        });
      });
    });

    it('creates a member WITHOUT birthYear (birthYear: null) and supports Feb 29 without year', async () => {
      const created = makeMemberDetail({
        id: 'mem_feb29',
        fullName: 'Akosua Leap',
        birthMonth: 2,
        birthDay: 29,
        birthYear: null,
      });

      const createSpy = jest
        .spyOn(mobileApiClient, 'createMember')
        .mockResolvedValueOnce({ member: created });

      const { getByTestId, findByTestId } = await renderWithAppProviders(
        <AddMemberScreen />
      );

      await fireEvent.changeText(
        getByTestId('member-form-full-name'),
        'Akosua Leap'
      );
      await fireEvent.press(getByTestId('member-birthday-month'));
      await fireEvent.press(await findByTestId('member-birthday-month-option-2'));
      await fireEvent.press(getByTestId('member-birthday-day'));
      await fireEvent.press(
        await findByTestId('member-birthday-day-option-29')
      );

      // Leave birthYear completely blank — must submit birthYear: null (never fabricated!)
      await fireEvent.press(getByTestId('member-form-submit'));

      await waitFor(() => {
        expect(createSpy).toHaveBeenCalledWith(
          expect.objectContaining({
            fullName: 'Akosua Leap',
            birthMonth: 2,
            birthDay: 29,
            birthYear: null,
            confirmDuplicate: false,
          })
        );
      });
    });

    it('blocks invalid calendar dates and empty full name client-side before calling the network', async () => {
      const createSpy = jest.spyOn(mobileApiClient, 'createMember');

      const { getByTestId, findByTestId, findAllByText } =
        await renderWithAppProviders(<AddMemberScreen />);

      // 1) Empty full name blocked
      await fireEvent.press(getByTestId('member-form-submit'));
      expect(await findByTestId('member-form-validation-banner')).toBeTruthy();
      expect(createSpy).not.toHaveBeenCalled();

      // 2) Feb 29 with non-leap year 2025 blocked client-side
      await fireEvent.changeText(
        getByTestId('member-form-full-name'),
        'Kwame Test'
      );
      await fireEvent.press(getByTestId('member-birthday-month'));
      await fireEvent.press(await findByTestId('member-birthday-month-option-2'));
      await fireEvent.press(getByTestId('member-birthday-day'));
      await fireEvent.press(
        await findByTestId('member-birthday-day-option-29')
      );
      await fireEvent.changeText(getByTestId('member-birthday-year'), '2025');
      await fireEvent.press(getByTestId('member-form-submit'));

      expect(
        (await findAllByText(/Invalid calendar date 2\/29\/2025/i)).length
      ).toBeGreaterThan(0);
      expect(createSpy).not.toHaveBeenCalled();
    });

    it('handles 409 POTENTIAL_DUPLICATE_MEMBER: Cancel preserves inputs, Create Anyway resubmits with confirmDuplicate: true', async () => {
      const candidates: DuplicateCandidateSummary[] = [
        {
          id: 'mem_dup_01',
          fullName: 'Ama Mensah',
          preferredName: 'Sister Ama',
          birthMonth: 11,
          birthDay: 26,
          isArchived: true,
          matchReason: 'PHONE_AND_NAME',
        },
      ];

      const duplicateError = new ApiClientError(
        'CONFLICT',
        'A similar member already exists.',
        {
          statusCode: 409,
          serverCode: 'POTENTIAL_DUPLICATE_MEMBER',
          details: {
            error: 'A similar member already exists.',
            code: 'POTENTIAL_DUPLICATE_MEMBER',
            requiresConfirmation: true,
            duplicateCandidates: candidates,
          },
        }
      );

      const created = makeMemberDetail({
        id: 'mem_confirmed_dup',
        fullName: 'Ama Mensah',
        phone: '+233201234567',
      });

      const createSpy = jest
        .spyOn(mobileApiClient, 'createMember')
        .mockRejectedValueOnce(duplicateError)
        .mockResolvedValueOnce({ member: created });

      const { getByTestId, findByTestId, findByText } =
        await renderWithAppProviders(<AddMemberScreen />);

      await fireEvent.changeText(
        getByTestId('member-form-full-name'),
        'Ama Mensah'
      );
      await fireEvent.changeText(
        getByTestId('member-form-phone'),
        '+233201234567'
      );
      await fireEvent.press(getByTestId('member-form-submit'));

      // Duplicate confirmation modal opens with candidate details + Archived chip
      expect(await findByTestId('duplicate-member-dialog')).toBeTruthy();
      expect(await findByText('Sister Ama (Ama Mensah)')).toBeTruthy();
      expect(await findByText('Matching name and phone number')).toBeTruthy();
      expect(await findByText('Birthday: 26 Nov')).toBeTruthy();
      expect(
        await findByTestId('duplicate-candidate-archived-mem_dup_01')
      ).toBeTruthy();

      // Cancel preserves form inputs intact
      await fireEvent.press(getByTestId('duplicate-member-dialog-cancel'));
      expect(getByTestId('member-form-full-name').props.value).toBe(
        'Ama Mensah'
      );
      expect(getByTestId('member-form-phone').props.value).toBe(
        '+233201234567'
      );

      // Resubmit -> trigger duplicate again -> confirm Create Anyway
      createSpy.mockReset();
      createSpy
        .mockRejectedValueOnce(duplicateError)
        .mockResolvedValueOnce({ member: created });

      await fireEvent.press(getByTestId('member-form-submit'));
      expect(await findByTestId('duplicate-member-dialog')).toBeTruthy();
      await fireEvent.press(getByTestId('duplicate-member-dialog-confirm'));

      await waitFor(() => {
        expect(createSpy).toHaveBeenLastCalledWith(
          expect.objectContaining({
            fullName: 'Ama Mensah',
            phone: '+233201234567',
            confirmDuplicate: true,
          })
        );
      });

      await waitFor(() => {
        expect(routerMock.__mockRouter.replace).toHaveBeenCalledWith({
          pathname: '/members/[id]',
          params: { id: 'mem_confirmed_dup' },
        });
      });
    });

    it('supports optional immediate photo attachment on Add Member and offers retry without duplicating member if photo upload fails', async () => {
      const created = makeMemberDetail({
        id: 'mem_with_photo',
        fullName: 'Kweku Portrait',
        hasPhoto: false,
      });
      const updatedWithPhoto = makeMemberDetail({
        id: 'mem_with_photo',
        fullName: 'Kweku Portrait',
        hasPhoto: true,
        photoUpdatedAt: '2026-11-24T12:00:00.000Z',
      });

      jest.spyOn(defaultPhotoPickerAdapter, 'pickFromFiles').mockResolvedValueOnce({
        status: 'selected',
        photo: {
          uri: 'file:///cache/kweku.jpg',
          name: 'kweku.jpg',
          mimeType: 'image/jpeg',
          size: 320_000,
        },
      });

      const createSpy = jest
        .spyOn(mobileApiClient, 'createMember')
        .mockResolvedValueOnce({ member: created });

      const uploadSpy = jest
        .spyOn(mobileApiClient, 'uploadMemberPhoto')
        .mockRejectedValueOnce(
          new ApiClientError('NETWORK', 'Upload connection dropped.')
        )
        .mockResolvedValueOnce({
          member: updatedWithPhoto,
          photo: {
            url: '/api/members/mem_with_photo/photo',
            mimeType: 'image/jpeg',
            byteSize: 320_000,
            width: 800,
            height: 800,
            updatedAt: '2026-11-24T12:00:00.000Z',
          },
        });

      const { getByTestId, findByTestId, findByText } =
        await renderWithAppProviders(<AddMemberScreen />);

      await fireEvent.changeText(
        getByTestId('member-form-full-name'),
        'Kweku Portrait'
      );
      await fireEvent.press(getByTestId('member-form-pick-photo'));

      expect(
        await findByText('Will upload after member is saved')
      ).toBeTruthy();

      await fireEvent.press(getByTestId('member-form-submit'));

      // Member was saved, upload failed -> shows recovery card
      expect(await findByTestId('member-created-success-banner')).toBeTruthy();
      expect(
        await findByTestId('member-created-photo-retry-card')
      ).toBeTruthy();
      expect(createSpy).toHaveBeenCalledTimes(1);

      // Retry uploads photo without calling createMember again
      await fireEvent.press(
        getByTestId('retry-created-member-photo-button')
      );

      await waitFor(() => {
        expect(uploadSpy).toHaveBeenCalledTimes(2);
        expect(createSpy).toHaveBeenCalledTimes(1);
        expect(routerMock.__mockRouter.replace).toHaveBeenCalledWith({
          pathname: '/members/[id]',
          params: { id: 'mem_with_photo' },
        });
      });
    });
  });

  // -------------------------------------------------------------------------
  // 3. Edit Member & Unsaved Changes Guard
  // -------------------------------------------------------------------------

  describe('Edit Member Screen & Unsaved Changes Guard', () => {
    it('loads existing member, protects unsaved edits on Cancel/beforeRemove, preserves inputs on error, and saves updates', async () => {
      routerMock.__setMockRoute({ params: { id: 'mem_edit_01' } });
      const existing = makeMemberDetail({
        id: 'mem_edit_01',
        fullName: 'Ama Mensah',
        preferredName: 'Abena',
        birthMonth: 11,
        birthDay: 26,
        birthYear: null,
        notes: 'Choir lead',
      });
      const updated = makeMemberDetail({
        ...existing,
        notes: 'Choir lead & media coordinator',
      });

      jest
        .spyOn(mobileApiClient, 'fetchMember')
        .mockResolvedValue({ member: existing });
      const updateSpy = jest
        .spyOn(mobileApiClient, 'updateMember')
        .mockRejectedValueOnce(
          new ApiClientError('SERVER', 'Temporary server outage.')
        )
        .mockResolvedValueOnce({ member: updated });

      const { findByTestId, getByTestId } = await renderWithAppProviders(
        <EditMemberScreen />
      );

      const notesInput = await findByTestId('member-form-notes');
      expect(notesInput.props.value).toBe('Choir lead');

      // Edit notes -> form becomes dirty
      await fireEvent.changeText(
        notesInput,
        'Choir lead & media coordinator'
      );

      // Pressing Cancel prompts unsaved-changes dialog
      await fireEvent.press(getByTestId('member-form-cancel'));
      expect(await findByTestId('unsaved-changes-dialog')).toBeTruthy();

      // Keep Editing closes dialog and keeps edits intact
      await fireEvent.press(getByTestId('unsaved-changes-dialog-cancel'));
      expect(getByTestId('member-form-notes').props.value).toBe(
        'Choir lead & media coordinator'
      );

      // Hardware/gesture back (`beforeRemove`) also intercepts dirty form
      const preventDefault = jest.fn();
      await act(async () => {
        routerMock.__emitNavigationEvent('beforeRemove', {
          preventDefault,
          data: { action: { type: 'GO_BACK' } },
        });
      });
      expect(preventDefault).toHaveBeenCalled();
      expect(await findByTestId('unsaved-changes-dialog')).toBeTruthy();
      await fireEvent.press(getByTestId('unsaved-changes-dialog-cancel'));

      // First save fails -> error banner shown, edited value preserved
      await fireEvent.press(getByTestId('member-form-submit'));
      expect(await findByTestId('member-form-server-error')).toBeTruthy();
      expect(getByTestId('member-form-notes').props.value).toBe(
        'Choir lead & media coordinator'
      );

      // Second save succeeds -> calls updateMember with birthYear: null and navigates back
      await fireEvent.press(getByTestId('member-form-submit'));
      await waitFor(() => {
        expect(updateSpy).toHaveBeenLastCalledWith(
          'mem_edit_01',
          expect.objectContaining({
            fullName: 'Ama Mensah',
            birthMonth: 11,
            birthDay: 26,
            birthYear: null,
            notes: 'Choir lead & media coordinator',
          })
        );
        expect(routerMock.__mockRouter.back).toHaveBeenCalled();
      });
    });
  });

  // -------------------------------------------------------------------------
  // 4. Member Profile, Linked Designs, Archive/Restore & Photo Pipeline
  // -------------------------------------------------------------------------

  describe('Member Profile Screen & Photo Manager', () => {
    it('renders leap-day birthday without birth year, AuthenticatedImage with Bearer header & memory cachePolicy, linked jobs, Create Birthday Flyer, and Archive/Restore flow', async () => {
      routerMock.__setMockRoute({ params: { id: 'mem_prof_01' } });
      const activeMember = makeMemberDetail({
        id: 'mem_prof_01',
        fullName: 'Akua Leap',
        preferredName: 'Sister Akua',
        birthMonth: 2,
        birthDay: 29,
        birthYear: null,
        hasPhoto: true,
        photoUpdatedAt: '2026-11-20T08:00:00.000Z',
        isActive: true,
        archivedAt: null,
      });
      const archivedMember = makeMemberDetail({
        ...activeMember,
        isActive: false,
        archivedAt: '2026-11-24T11:55:00.000Z',
      });

      const linkedJob = makeDesignJobSummary({
        id: 'job_linked_01',
        title: 'Akua Leap Birthday Flyer',
        memberId: 'mem_prof_01',
        status: 'EXPORTED',
      });

      jest
        .spyOn(mobileApiClient, 'fetchMember')
        .mockResolvedValue({ member: activeMember });
      jest.spyOn(mobileApiClient, 'fetchDesignJobs').mockResolvedValue({
        jobs: [linkedJob],
        pagination: makePagination({ total: 1 }),
        statusCounts: {
          DRAFT: 0,
          PENDING: 0,
          IN_PROGRESS: 0,
          AWAITING_REVIEW: 0,
          APPROVED: 0,
          EXPORTED: 1,
          PUBLISHED: 0,
          CANCELLED: 0,
        },
      });
      const archiveSpy = jest
        .spyOn(mobileApiClient, 'archiveMember')
        .mockResolvedValueOnce({ member: archivedMember, changed: true });
      const restoreSpy = jest
        .spyOn(mobileApiClient, 'restoreMember')
        .mockResolvedValueOnce({ member: activeMember, changed: true });

      const { findByTestId, findByText, getByTestId } =
        await renderWithAppProviders(<MemberProfileScreen />);

      // Birthday displays date-only + explicit missing birth year + leap-day indicator
      expect(await findByText('29 February')).toBeTruthy();
      expect(await findByText('Birth year not recorded')).toBeTruthy();
      expect(await findByTestId('member-leap-day-indicator')).toBeTruthy();

      // AuthenticatedImage passes Bearer header strictly in headers (never URL) + cachePolicy="memory"
      const photoEl = await findByTestId('member-profile-photo');
      expect(photoEl.props.cachePolicy).toBe('memory');
      expect(photoEl.props.source.headers.Authorization).toMatch(/^Bearer /);
      expect(photoEl.props.source.uri).toContain(
        '/api/members/mem_prof_01/photo'
      );
      expect(photoEl.props.source.uri).not.toContain('cln_mob_at');

      // Create Birthday Flyer navigates with exact params
      await fireEvent.press(getByTestId('create-birthday-flyer-button'));
      expect(routerMock.__mockRouter.push).toHaveBeenCalledWith({
        pathname: '/designs/new',
        params: { memberId: 'mem_prof_01', category: 'BIRTHDAY_FLYER' },
      });

      // Linked design job navigates to design detail
      await fireEvent.press(await findByTestId('member-design-job-job_linked_01'));
      expect(routerMock.__mockRouter.push).toHaveBeenCalledWith({
        pathname: '/designs/[id]',
        params: { id: 'job_linked_01' },
      });

      // Archive behind confirmation dialog
      await fireEvent.press(getByTestId('member-archive-button'));
      expect(await findByTestId('member-archive-restore-dialog')).toBeTruthy();
      await fireEvent.press(
        getByTestId('member-archive-restore-dialog-confirm')
      );

      await waitFor(() => {
        expect(archiveSpy).toHaveBeenCalledWith('mem_prof_01');
      });

      // Archived state disables photo actions with clear notice
      expect(await findByTestId('member-photo-archived-notice')).toBeTruthy();
      expect(
        getByTestId('member-photo-choose-button').props.accessibilityState
          .disabled
      ).toBe(true);

      // Restore behind confirmation dialog
      await fireEvent.press(await findByTestId('member-restore-button'));
      await fireEvent.press(
        getByTestId('member-archive-restore-dialog-confirm')
      );

      await waitFor(() => {
        expect(restoreSpy).toHaveBeenCalledWith('mem_prof_01');
      });
    });

    it('handles full photo lifecycle: invalid HEIC rejected, valid pick + preview + progress + cancel-in-flight + failure retry + removal + truthful camera unavailable notice', async () => {
      routerMock.__setMockRoute({ params: { id: 'mem_photo_01' } });
      const memberWithoutPhoto = makeMemberDetail({
        id: 'mem_photo_01',
        fullName: 'Yaa Portrait',
        hasPhoto: false,
        photoUpdatedAt: null,
        isActive: true,
      });
      const memberWithPhoto = makeMemberDetail({
        ...memberWithoutPhoto,
        hasPhoto: true,
        photoUpdatedAt: '2026-11-24T12:15:00.000Z',
      });

      jest
        .spyOn(mobileApiClient, 'fetchMember')
        .mockResolvedValue({ member: memberWithoutPhoto });
      jest.spyOn(mobileApiClient, 'fetchDesignJobs').mockResolvedValue({
        jobs: [],
        pagination: makePagination({ total: 0, totalPages: 0 }),
        statusCounts: {
          DRAFT: 0,
          PENDING: 0,
          IN_PROGRESS: 0,
          AWAITING_REVIEW: 0,
          APPROVED: 0,
          EXPORTED: 0,
          PUBLISHED: 0,
          CANCELLED: 0,
        },
      });

      // 1) Mock File.pickFileAsync returning HEIC first (exercises real validatePickedPhoto pipeline),
      //    then returning a valid JPEG photo.
      const pickFileMock = File.pickFileAsync as jest.Mock;
      pickFileMock.mockReset();
      pickFileMock
        .mockResolvedValueOnce({
          canceled: false,
          result: {
            uri: 'file:///cache/iphone-portrait.heic',
            name: 'iphone-portrait.heic',
            type: 'image/heic',
            size: 512_000,
          },
        })
        .mockResolvedValueOnce({
          canceled: false,
          result: {
            uri: 'file:///cache/yaa-portrait.jpg',
            name: 'yaa-portrait.jpg',
            type: 'image/jpeg',
            size: 420_000,
          },
        });

      let rejectFirstUpload!: (err: Error) => void;
      let capturedSignal: AbortSignal | undefined;
      let capturedOnProgress:
        | ((p: { loaded: number; total: number; fraction: number }) => void)
        | undefined;

      const uploadSpy = jest
        .spyOn(mobileApiClient, 'uploadMemberPhoto')
        // Attempt 1: progress updates + user cancels in-flight
        .mockImplementationOnce(
          (_id, _formData, opts) =>
            new Promise((_resolve, reject) => {
              capturedSignal = opts?.signal;
              capturedOnProgress = opts?.onProgress;
              opts?.signal?.addEventListener('abort', () => {
                reject(new ApiClientError('CANCELED', 'Upload was canceled.'));
              });
            })
        )
        // Attempt 2: network failure preserves preview & exposes Retry Upload
        .mockImplementationOnce(
          () =>
            new Promise((_resolve, reject) => {
              rejectFirstUpload = reject;
            })
        )
        // Attempt 3: succeeds after retry
        .mockImplementationOnce(async (_id, _formData, opts) => {
          opts?.onProgress?.({ loaded: 420_000, total: 420_000, fraction: 1 });
          return {
            member: memberWithPhoto,
            photo: {
              url: '/api/members/mem_photo_01/photo',
              mimeType: 'image/jpeg',
              byteSize: 420_000,
              width: 1000,
              height: 1000,
              updatedAt: '2026-11-24T12:15:00.000Z',
            },
          };
        });

      const deleteSpy = jest
        .spyOn(mobileApiClient, 'deleteMemberPhoto')
        .mockResolvedValueOnce({ member: memberWithoutPhoto, removed: true });

      const { findByTestId, findByText, getByTestId } =
        await renderWithAppProviders(<MemberProfileScreen />);

      // Truthful camera unavailable disclosure upfront (never fakes camera or tricks tap!)
      const cameraButton = await findByTestId('member-photo-camera-button');
      expect(cameraButton.props.accessibilityState).toEqual(
        expect.objectContaining({ disabled: true })
      );
      expect(await findByText(CAMERA_UNAVAILABLE_MESSAGE)).toBeTruthy();

      // HEIC file rejected client-side before upload
      await fireEvent.press(getByTestId('member-photo-choose-button'));
      expect(await findByTestId('member-photo-error-banner')).toBeTruthy();
      expect(await findByText(/HEIC\/HEIF images are not accepted/i)).toBeTruthy();
      expect(uploadSpy).not.toHaveBeenCalled();

      // Valid JPEG selected -> displays local preview & staged label
      await fireEvent.press(getByTestId('member-photo-choose-button'));
      expect(await findByTestId('member-photo-local-preview')).toBeTruthy();
      expect(
        await findByText('Ready to upload — not saved yet')
      ).toBeTruthy();

      // Attempt 1: start upload, report 60% progress, then Cancel Upload in-flight
      await fireEvent.press(getByTestId('member-photo-upload-button'));
      await waitFor(() => {
        expect(uploadSpy).toHaveBeenCalledTimes(1);
      });

      await act(async () => {
        capturedOnProgress?.({
          loaded: 252_000,
          total: 420_000,
          fraction: 0.6,
        });
      });
      expect(await findByText('Uploading portrait… 60%')).toBeTruthy();

      await fireEvent.press(getByTestId('member-photo-cancel-upload-button'));
      expect(capturedSignal?.aborted).toBe(true);
      // Preview preserved after cancel
      expect(await findByTestId('member-photo-local-preview')).toBeTruthy();

      // Attempt 2: fails with network error -> preserves preview & switches CTA to Retry Upload
      await fireEvent.press(getByTestId('member-photo-upload-button'));
      await act(async () => {
        rejectFirstUpload(
          new ApiClientError('NETWORK', 'Network lost mid-upload.')
        );
      });

      expect(await findByTestId('member-photo-error-banner')).toBeTruthy();
      expect(await findByTestId('member-photo-local-preview')).toBeTruthy();
      const retryBtn = await findByTestId('member-photo-retry-upload-button');
      expect(retryBtn).toBeTruthy();

      // Attempt 3: Retry Upload succeeds
      await fireEvent.press(retryBtn);
      expect(await findByTestId('member-photo-success-banner')).toBeTruthy();
      expect(await findByTestId('member-profile-photo')).toBeTruthy();

      // Remove Photo behind ConfirmDialog
      await fireEvent.press(await findByTestId('member-photo-remove-button'));
      expect(await findByTestId('member-photo-remove-dialog')).toBeTruthy();
      await fireEvent.press(
        getByTestId('member-photo-remove-dialog-confirm')
      );

      await waitFor(() => {
        expect(deleteSpy).toHaveBeenCalledWith('mem_photo_01');
      });
    });
  });
});
