import { act, fireEvent, waitFor } from '@testing-library/react-native';
import * as ExpoRouter from 'expo-router';
import { ApiClientError, CreluneApiClient } from '@/api/client';
import { mobileApiClient } from '@/auth/runtime';
import {
  buildMonthGridCells,
  formatBirthdayHeadlineDate,
  stepCalendarMonth,
} from '@/features/calendar/calendar-helpers';
import {
  cleanupTestQueryClients,
  createAuthenticatedSessionManager,
  makeBirthdayMemberItem,
  makeBirthdayOverviewResponse,
  makeBirthdayPreferences,
  makeBirthdaySyncSummary,
  makeEventListResponse,
  renderWithAppProviders,
} from '@/__tests__/test-utils';
import CalendarTabScreen from '../../app/(tabs)/calendar';
import BirthdayPreferencesScreen from '../../app/settings/birthdays';

type MockExpoRouterModule = typeof ExpoRouter & {
  __mockRouter: {
    push: jest.Mock;
    replace: jest.Mock;
    back: jest.Mock;
    canGoBack: jest.Mock;
  };
  __resetMockRouter: () => void;
};

const expoRouterMock = ExpoRouter as unknown as MockExpoRouterModule;

describe('Stage 6.4 — Calendar Helpers (Pure Civil Date Safety)', () => {
  it('handles Dec->Jan and Jan->Dec year rollovers purely with civil integers', () => {
    expect(stepCalendarMonth(2026, 12, 1)).toEqual({ year: 2027, month: 1 });
    expect(stepCalendarMonth(2026, 1, -1)).toEqual({ year: 2025, month: 12 });
    expect(stepCalendarMonth(2026, 11, 1)).toEqual({ year: 2026, month: 12 });
    expect(stepCalendarMonth(2026, 11, -1)).toEqual({ year: 2026, month: 10 });
  });

  it('places boundary civil dates (2026-01-01, 2026-11-26, 2026-12-31) on exact cells without timezone shift', () => {
    const janEntry = makeBirthdayMemberItem({
      memberId: 'mem_jan_01',
      fullName: 'Kwame Boateng',
      birthMonth: 1,
      birthDay: 1,
      targetYear: 2026,
      celebratedDateIso: '2026-01-01',
      celebratedMonth: 1,
      celebratedDay: 1,
    });
    const janCells = buildMonthGridCells({
      year: 2026,
      month: 1,
      todayIso: '2026-01-01',
      monthEntries: [janEntry],
    });
    const jan1Cell = janCells.find((c) => c.isoDate === '2026-01-01');
    expect(jan1Cell?.day).toBe(1);
    expect(jan1Cell?.isToday).toBe(true);
    expect(jan1Cell?.entries.map((e) => e.memberId)).toEqual(['mem_jan_01']);

    const novEntry = makeBirthdayMemberItem({
      memberId: 'mem_nov_26',
      celebratedDateIso: '2026-11-26',
      celebratedMonth: 11,
      celebratedDay: 26,
    });
    const novCells = buildMonthGridCells({
      year: 2026,
      month: 11,
      todayIso: '2026-11-24',
      monthEntries: [novEntry],
    });
    expect(
      novCells.find((c) => c.isoDate === '2026-11-26')?.entries.length
    ).toBe(1);
    expect(
      novCells.find((c) => c.isoDate === '2026-11-25')?.entries.length
    ).toBe(0);
    expect(
      novCells.find((c) => c.isoDate === '2026-11-27')?.entries.length
    ).toBe(0);

    const decEntry = makeBirthdayMemberItem({
      memberId: 'mem_dec_31',
      fullName: 'Abena Osei',
      birthMonth: 12,
      birthDay: 31,
      targetYear: 2026,
      celebratedDateIso: '2026-12-31',
      celebratedMonth: 12,
      celebratedDay: 31,
    });
    const decCells = buildMonthGridCells({
      year: 2026,
      month: 12,
      todayIso: '2026-12-31',
      monthEntries: [decEntry],
    });
    const dec31Cell = decCells.find((c) => c.isoDate === '2026-12-31');
    expect(dec31Cell?.day).toBe(31);
    expect(dec31Cell?.entries.map((e) => e.memberId)).toEqual(['mem_dec_31']);
  });

  it('formats date-only birthday without fabricating age when birthYear is null, and shows turning age only when birthYear is known', () => {
    expect(
      formatBirthdayHeadlineDate(
        makeBirthdayMemberItem({
          celebratedMonth: 11,
          celebratedDay: 26,
          birthYear: null,
          targetYear: 2026,
        })
      )
    ).toBe('26 Nov');

    expect(
      formatBirthdayHeadlineDate(
        makeBirthdayMemberItem({
          celebratedMonth: 11,
          celebratedDay: 26,
          birthYear: 1994,
          targetYear: 2026,
        })
      )
    ).toBe('26 Nov (Turning 32)');
  });
});

describe('Stage 6.4 — Calendar Overview Screen (app/(tabs)/calendar.tsx)', () => {
  beforeEach(() => {
    jest.restoreAllMocks();
    expoRouterMock.__resetMockRouter();
    jest
      .spyOn(mobileApiClient, 'fetchEvents')
      .mockResolvedValue(makeEventListResponse());
  });

  afterEach(() => {
    cleanupTestQueryClients();
  });

  it('navigates months across Dec->Jan & Jan->Dec rollovers, resets with Today, and places boundary dates accurately', async () => {
    const janBoundaryItem = makeBirthdayMemberItem({
      memberId: 'mem_jan_01',
      fullName: 'Esi Mensah',
      birthMonth: 1,
      birthDay: 1,
      birthYear: 1995,
      targetYear: 2027,
      celebratedDateIso: '2027-01-01',
      celebratedMonth: 1,
      celebratedDay: 1,
      daysUntil: 38,
    });
    const decBoundaryItem = makeBirthdayMemberItem({
      memberId: 'mem_dec_31',
      fullName: 'Kojo Appiah',
      birthMonth: 12,
      birthDay: 31,
      birthYear: null,
      targetYear: 2026,
      celebratedDateIso: '2026-12-31',
      celebratedMonth: 12,
      celebratedDay: 31,
      daysUntil: 37,
    });
    const dec2025Item = makeBirthdayMemberItem({
      memberId: 'mem_dec_2025',
      fullName: 'Yaa Asante',
      birthMonth: 12,
      birthDay: 31,
      targetYear: 2025,
      celebratedDateIso: '2025-12-31',
      celebratedMonth: 12,
      celebratedDay: 31,
      daysUntil: -328,
    });

    const fetchSpy = jest
      .spyOn(mobileApiClient, 'fetchBirthdayOverview')
      .mockImplementation(async (query = {}) => {
        const month = query.month ?? 11;
        const year = query.year ?? 2026;
        if (year === 2026 && month === 12) {
          return makeBirthdayOverviewResponse({
            selectedMonth: 12,
            selectedYear: 2026,
            monthEntries: [decBoundaryItem],
          });
        }
        if (year === 2027 && month === 1) {
          return makeBirthdayOverviewResponse({
            selectedMonth: 1,
            selectedYear: 2027,
            monthEntries: [janBoundaryItem],
          });
        }
        if (year === 2026 && month === 1) {
          return makeBirthdayOverviewResponse({
            selectedMonth: 1,
            selectedYear: 2026,
            todayIso: '2026-01-15',
            monthEntries: [
              makeBirthdayMemberItem({
                memberId: 'mem_jan_2026',
                fullName: 'Nana Yaw',
                birthMonth: 1,
                birthDay: 1,
                targetYear: 2026,
                celebratedDateIso: '2026-01-01',
                celebratedMonth: 1,
                celebratedDay: 1,
                daysUntil: -14,
              }),
            ],
          });
        }
        if (year === 2025 && month === 12) {
          return makeBirthdayOverviewResponse({
            selectedMonth: 12,
            selectedYear: 2025,
            todayIso: '2026-01-15',
            monthEntries: [dec2025Item],
          });
        }
        return makeBirthdayOverviewResponse({
          selectedMonth: month,
          selectedYear: year,
        });
      });

    const { findByText, findByTestId, getByTestId } =
      await renderWithAppProviders(<CalendarTabScreen />);

    // Initial load: November 2026, header timezone/leap policy caption, live Events & Programmes section
    expect(await findByText('November 2026')).toBeTruthy();
    expect(
      await findByText('Africa/Accra · Feb 29 observed Feb 28')
    ).toBeTruthy();
    expect(getByTestId('calendar-day-marker-2026-11-26')).toBeTruthy();
    expect(getByTestId('calendar-events-section')).toBeTruthy();
    expect(getByTestId('calendar-open-events-link')).toBeTruthy();
    expect(await findByText(/Events & Programmes/i)).toBeTruthy();

    // Nov 2026 -> Dec 2026 (boundary 2026-12-31)
    await fireEvent.press(getByTestId('calendar-next-month'));
    expect(await findByText('December 2026')).toBeTruthy();
    expect(await findByTestId('calendar-day-marker-2026-12-31')).toBeTruthy();

    // Dec 2026 -> Jan 2027 rollover (boundary 2027-01-01)
    await fireEvent.press(getByTestId('calendar-next-month'));
    expect(await findByText('January 2027')).toBeTruthy();
    expect(await findByTestId('calendar-day-marker-2027-01-01')).toBeTruthy();
    expect(fetchSpy).toHaveBeenCalledWith(
      expect.objectContaining({ month: 1, year: 2027 })
    );

    // Today reset returns to November 2026 (from todayIso: '2026-11-24')
    await fireEvent.press(getByTestId('calendar-today-button'));
    expect(await findByText('November 2026')).toBeTruthy();

    // Verify Jan 2026 -> Dec 2025 rollover cleanly
    fetchSpy.mockResolvedValueOnce(
      makeBirthdayOverviewResponse({
        selectedMonth: 1,
        selectedYear: 2026,
        todayIso: '2026-01-15',
        monthEntries: [
          makeBirthdayMemberItem({
            memberId: 'mem_jan_2026',
            celebratedDateIso: '2026-01-01',
            celebratedMonth: 1,
            celebratedDay: 1,
          }),
        ],
      })
    );
    const janView = await renderWithAppProviders(<CalendarTabScreen />);
    expect(await janView.findByText('January 2026')).toBeTruthy();
    expect(
      await janView.findByTestId('calendar-day-marker-2026-01-01')
    ).toBeTruthy();

    await fireEvent.press(janView.getByTestId('calendar-prev-month'));
    expect(await janView.findByText('December 2025')).toBeTruthy();
    expect(fetchSpy).toHaveBeenCalledWith(
      expect.objectContaining({ month: 12, year: 2025 })
    );
  });

  it('renders Feb 29 leap-day observed badges for both FEB_28 and MAR_1 policies', async () => {
    const feb28Item = makeBirthdayMemberItem({
      memberId: 'mem_leap_feb',
      fullName: 'Daniel Adjei',
      birthMonth: 2,
      birthDay: 29,
      birthYear: 1996,
      targetYear: 2026,
      celebratedDateIso: '2026-02-28',
      celebratedMonth: 2,
      celebratedDay: 28,
      daysUntil: 5,
      isLeapDayAdjusted: true,
    });

    const spy = jest
      .spyOn(mobileApiClient, 'fetchBirthdayOverview')
      .mockResolvedValueOnce(
        makeBirthdayOverviewResponse({
          leapDayPolicy: 'FEB_28',
          todayIso: '2026-02-23',
          selectedMonth: 2,
          selectedYear: 2026,
          upcoming: [feb28Item],
          monthEntries: [feb28Item],
        })
      );

    const febView = await renderWithAppProviders(<CalendarTabScreen />);
    expect(
      await febView.findByText('Africa/Accra · Feb 29 observed Feb 28')
    ).toBeTruthy();
    expect(
      await febView.findByTestId('birthday-card-leap-chip-mem_leap_feb')
    ).toBeTruthy();
    expect(febView.getByText('Leap-day observed')).toBeTruthy();
    expect(febView.getByText('28 Feb (Turning 30)')).toBeTruthy();

    const mar1Item = makeBirthdayMemberItem({
      memberId: 'mem_leap_mar',
      fullName: 'Grace Owusu',
      birthMonth: 2,
      birthDay: 29,
      birthYear: null,
      targetYear: 2026,
      celebratedDateIso: '2026-03-01',
      celebratedMonth: 3,
      celebratedDay: 1,
      daysUntil: 2,
      isLeapDayAdjusted: true,
    });

    spy.mockResolvedValueOnce(
      makeBirthdayOverviewResponse({
        leapDayPolicy: 'MAR_1',
        todayIso: '2026-02-27',
        selectedMonth: 3,
        selectedYear: 2026,
        upcoming: [mar1Item],
        monthEntries: [mar1Item],
      })
    );

    const marView = await renderWithAppProviders(<CalendarTabScreen />);
    expect(
      await marView.findByText('Africa/Accra · Feb 29 observed Mar 1')
    ).toBeTruthy();
    expect(
      await marView.findByTestId('birthday-card-leap-chip-mem_leap_mar')
    ).toBeTruthy();
    expect(marView.getByText('1 Mar')).toBeTruthy();
  });

  it('supports day cell selection with accessibilityState.selected, selected-day card, and empty day clearing', async () => {
    const amaItem = makeBirthdayMemberItem({
      memberId: 'mem_ama',
      fullName: 'Ama Mensah',
      celebratedDateIso: '2026-11-26',
      celebratedMonth: 11,
      celebratedDay: 26,
    });

    jest
      .spyOn(mobileApiClient, 'fetchBirthdayOverview')
      .mockResolvedValue(
        makeBirthdayOverviewResponse({
          selectedMonth: 11,
          selectedYear: 2026,
          todayIso: '2026-11-24',
          monthEntries: [amaItem],
          upcoming: [amaItem],
        })
      );

    const { findByTestId, getByTestId, queryByTestId, getByText } =
      await renderWithAppProviders(<CalendarTabScreen />);

    const day26 = await findByTestId('calendar-day-2026-11-26');
    expect(day26.props.accessibilityState).toEqual({ selected: false });

    await fireEvent.press(day26);
    expect(getByTestId('calendar-day-2026-11-26').props.accessibilityState).toEqual({
      selected: true,
    });
    expect(getByTestId('calendar-selected-day-card')).toBeTruthy();
    expect(getByTestId('selected-day-card-mem_ama')).toBeTruthy();

    // Tap empty day (2026-11-10) -> clear empty message + clear button
    await fireEvent.press(getByTestId('calendar-day-2026-11-10'));
    expect(getByTestId('calendar-day-2026-11-10').props.accessibilityState).toEqual({
      selected: true,
    });
    expect(
      getByText('No birthdays scheduled on 10 November 2026.')
    ).toBeTruthy();

    await fireEvent.press(getByTestId('calendar-clear-selected-day-button'));
    expect(queryByTestId('calendar-selected-day-card')).toBeNull();
  });

  it('switches upcoming scope filters (Today, This Week, This Month, Upcoming), applies prepStatus filter, and routes member/flyer/design/preferences actions', async () => {
    const todayMember = makeBirthdayMemberItem({
      memberId: 'mem_today',
      fullName: 'Selorm Kumi',
      daysUntil: 0,
      isToday: true,
      celebratedDateIso: '2026-11-24',
      celebratedDay: 24,
      designJobId: 'job_selorm_01',
      designJobTitle: 'Selorm Birthday Flyer',
      designJobStatus: 'AWAITING_REVIEW',
    });
    const weekMember = makeBirthdayMemberItem({
      memberId: 'mem_week',
      fullName: 'Efua Darko',
      daysUntil: 2,
      isToday: false,
      celebratedDateIso: '2026-11-26',
      celebratedDay: 26,
      designJobId: null,
    });
    const monthMember = makeBirthdayMemberItem({
      memberId: 'mem_month',
      fullName: 'Kofi Antwi',
      daysUntil: 6,
      celebratedDateIso: '2026-11-30',
      celebratedDay: 30,
    });

    const fetchSpy = jest
      .spyOn(mobileApiClient, 'fetchBirthdayOverview')
      .mockResolvedValue(
        makeBirthdayOverviewResponse({
          counts: {
            totalWithBirthday: 10,
            todayCount: 1,
            weekCount: 2,
            monthCount: 3,
            upcomingCount: 4,
            awaitingPrepCount: 2,
          },
          today: [todayMember],
          thisWeek: [todayMember, weekMember],
          thisMonth: [monthMember],
          upcoming: [weekMember],
          monthEntries: [todayMember, weekMember, monthMember],
        })
      );

    const { findByTestId, getByTestId, getAllByText } =
      await renderWithAppProviders(<CalendarTabScreen />);

    // Default Upcoming scope shows Efua Darko
    expect(await findByTestId('birthday-card-mem_week')).toBeTruthy();

    // Tap Create Flyer -> /designs/new with birthday params
    await fireEvent.press(getByTestId('birthday-card-create-flyer-mem_week'));
    expect(expoRouterMock.__mockRouter.push).toHaveBeenCalledWith({
      pathname: '/designs/new',
      params: {
        memberId: 'mem_week',
        category: 'BIRTHDAY_FLYER',
        birthdayTargetYear: '2026',
      },
    });

    // Tap member -> /members/[id]
    await fireEvent.press(getByTestId('birthday-card-member-mem_week'));
    expect(expoRouterMock.__mockRouter.push).toHaveBeenCalledWith({
      pathname: '/members/[id]',
      params: { id: 'mem_week' },
    });

    // Switch scope to Today -> shows Selorm with linked design job pill
    await fireEvent.press(getByTestId('calendar-scope-today'));
    expect(await findByTestId('birthday-card-mem_today')).toBeTruthy();
    expect(getAllByText('Today').length).toBeGreaterThan(0);

    await fireEvent.press(getByTestId('birthday-card-design-pill-mem_today'));
    expect(expoRouterMock.__mockRouter.push).toHaveBeenCalledWith({
      pathname: '/designs/[id]',
      params: { id: 'job_selorm_01' },
    });

    // Switch scope to This Week & This Month
    await fireEvent.press(getByTestId('calendar-scope-week'));
    expect(await findByTestId('birthday-card-mem_week')).toBeTruthy();
    await fireEvent.press(getByTestId('calendar-scope-month'));
    expect(await findByTestId('birthday-card-mem_month')).toBeTruthy();

    // Select prepStatus filter -> triggers API refetch with prepStatus param
    await fireEvent.press(
      getByTestId('calendar-prep-filter-DESIGN_IN_PROGRESS')
    );
    await waitFor(() => {
      expect(fetchSpy).toHaveBeenCalledWith(
        expect.objectContaining({ prepStatus: 'DESIGN_IN_PROGRESS' })
      );
    });

    // Tap Reminder Preferences -> /settings/birthdays
    await fireEvent.press(getByTestId('calendar-preferences-button'));
    expect(expoRouterMock.__mockRouter.push).toHaveBeenCalledWith(
      '/settings/birthdays'
    );
  });

  it('updates birthday preparation status through PrepStatusSheet modal (PATCH /api/birthdays/[memberId]/[targetYear]/status)', async () => {
    const memberItem = makeBirthdayMemberItem({
      memberId: 'mem_prep_01',
      fullName: 'Akosua Baah',
      targetYear: 2026,
      prepStatus: 'PREPARATION_PENDING',
    });

    jest
      .spyOn(mobileApiClient, 'fetchBirthdayOverview')
      .mockResolvedValue(
        makeBirthdayOverviewResponse({
          upcoming: [memberItem],
          monthEntries: [memberItem],
        })
      );

    const updateSpy = jest
      .spyOn(mobileApiClient, 'updateBirthdayPreparationStatus')
      .mockResolvedValueOnce({
        preparation: {
          id: 'prep_01',
          memberId: 'mem_prep_01',
          targetYear: 2026,
          status: 'DESIGN_IN_PROGRESS',
          notes: 'Portrait confirmed in violet theme',
          statusUpdatedAt: '2026-11-24T12:00:00.000Z',
        },
      });

    const { findByTestId, getByTestId, findByText } =
      await renderWithAppProviders(<CalendarTabScreen />);

    await fireEvent.press(
      await findByTestId('birthday-card-update-prep-mem_prep_01')
    );
    expect(await findByTestId('prep-status-sheet')).toBeTruthy();

    await fireEvent.press(
      getByTestId('prep-status-option-DESIGN_IN_PROGRESS')
    );
    await fireEvent.changeText(
      getByTestId('prep-sheet-notes-input'),
      'Portrait confirmed in violet theme'
    );
    await fireEvent.press(getByTestId('prep-sheet-save-button'));

    await waitFor(() => {
      expect(updateSpy).toHaveBeenCalledWith('mem_prep_01', 2026, {
        status: 'DESIGN_IN_PROGRESS',
        notes: 'Portrait confirmed in violet theme',
      });
    });

    expect(await findByTestId('calendar-prep-success-banner')).toBeTruthy();
    expect(
      await findByText(/Akosua Baah's 2026 birthday prep to Design in Progress/i)
    ).toBeTruthy();
  });

  it('runs manual reminder sync (POST /api/birthdays/sync with {}) and displays BirthdaySyncSummary counts', async () => {
    jest
      .spyOn(mobileApiClient, 'fetchBirthdayOverview')
      .mockResolvedValue(makeBirthdayOverviewResponse());

    const syncSummary = makeBirthdaySyncSummary({
      schedulesCreated: 4,
      schedulesUpdated: 2,
      preparationsSynced: 5,
      notificationsCreated: 3,
    });
    const syncSpy = jest
      .spyOn(mobileApiClient, 'syncBirthdays')
      .mockResolvedValueOnce(syncSummary);

    const { findByTestId, findByText } = await renderWithAppProviders(
      <CalendarTabScreen />
    );

    await fireEvent.press(await findByTestId('calendar-sync-button'));

    await waitFor(() => {
      expect(syncSpy).toHaveBeenCalledTimes(1);
    });

    expect(await findByTestId('calendar-sync-success-banner')).toBeTruthy();
    expect(
      await findByText(
        /4 schedules created, 2 updated, 5 preps synced, 3 notifications generated/i
      )
    ).toBeTruthy();

    // Verify wire contract directly: CreluneApiClient.syncBirthdays sends POST /api/birthdays/sync with {}
    const wireFetch = jest.fn(async () => ({
      ok: true,
      status: 200,
      json: async () => syncSummary,
    }));
    const sessionManager = await createAuthenticatedSessionManager();
    const wireClient = new CreluneApiClient({
      sessionManager,
      getApiBaseUrl: () => 'https://api.crelune.test',
      fetchImpl: wireFetch as unknown as typeof fetch,
    });

    await wireClient.syncBirthdays();
    expect(wireFetch).toHaveBeenCalledWith(
      'https://api.crelune.test/api/birthdays/sync',
      expect.objectContaining({
        method: 'POST',
        body: '{}',
      })
    );
  });

  it('surfaces load error banner and recovers cleanly when Retry is pressed', async () => {
    const spy = jest
      .spyOn(mobileApiClient, 'fetchBirthdayOverview')
      .mockRejectedValueOnce(
        new ApiClientError('SERVER', 'Temporary birthday service outage.')
      )
      .mockResolvedValueOnce(makeBirthdayOverviewResponse());

    const { findByTestId, findByText } = await renderWithAppProviders(
      <CalendarTabScreen />
    );

    expect(await findByTestId('calendar-error-banner')).toBeTruthy();
    await fireEvent.press(await findByTestId('calendar-retry-button'));

    expect(await findByText('November 2026')).toBeTruthy();
    expect(spy).toHaveBeenCalledTimes(2);
  });

  it('toggles monthly calendar grid visibility to bring upcoming birthdays above the fold (ISS-05)', async () => {
    jest
      .spyOn(mobileApiClient, 'fetchBirthdayOverview')
      .mockResolvedValue(makeBirthdayOverviewResponse());

    const { findByTestId, queryByTestId } = await renderWithAppProviders(
      <CalendarTabScreen />
    );

    expect(await findByTestId('calendar-month-grid')).toBeTruthy();
    await fireEvent.press(await findByTestId('calendar-toggle-grid-button'));
    expect(queryByTestId('calendar-month-grid')).toBeNull();

    await fireEvent.press(await findByTestId('calendar-toggle-grid-button'));
    expect(await findByTestId('calendar-month-grid')).toBeTruthy();
  });
});

describe('Stage 6.4 — Birthday & Reminder Preferences Screen (app/settings/birthdays.tsx)', () => {
  beforeEach(() => {
    jest.restoreAllMocks();
    expoRouterMock.__resetMockRouter();
    jest
      .spyOn(mobileApiClient, 'fetchEvents')
      .mockResolvedValue(makeEventListResponse());
  });

  afterEach(() => {
    cleanupTestQueryClients();
  });

  it('loads preferences from GET /api/birthdays, toggles [7,3,1,0] & leap-day policy, rejects invalid IANA timezone & duplicate lead days client-side, and saves via PATCH /api/settings/birthdays', async () => {
    const fetchSpy = jest
      .spyOn(mobileApiClient, 'fetchBirthdayOverview')
      .mockResolvedValue(
        makeBirthdayOverviewResponse({
          preferences: makeBirthdayPreferences({
            timezone: 'Africa/Accra',
            leapDayPolicy: 'FEB_28',
            birthdayReminderDays: [7, 3, 1, 0],
          }),
        })
      );

    const updateSpy = jest
      .spyOn(mobileApiClient, 'updateBirthdayPreferences')
      .mockResolvedValueOnce({
        preferences: makeBirthdayPreferences({
          timezone: 'Europe/London',
          leapDayPolicy: 'MAR_1',
          birthdayReminderDays: [14, 7, 1, 0],
        }),
        reconciliation: makeBirthdaySyncSummary({
          schedulesCreated: 3,
          schedulesUpdated: 1,
          schedulesCancelled: 2,
          preparationsSynced: 4,
        }),
      });

    const { findByTestId, getByTestId, findByText } =
      await renderWithAppProviders(<BirthdayPreferencesScreen />);

    // Hydrated from GET /api/birthdays (NOT GET /api/settings/birthdays)
    const tzInput = await findByTestId('timezone-input');
    expect(fetchSpy).toHaveBeenCalledTimes(1);
    expect(tzInput.props.value).toBe('Africa/Accra');
    expect(
      getByTestId('reminder-preset-7').props.accessibilityState.checked
    ).toBe(true);
    expect(
      getByTestId('reminder-preset-3').props.accessibilityState.checked
    ).toBe(true);
    expect(
      getByTestId('reminder-preset-1').props.accessibilityState.checked
    ).toBe(true);
    expect(
      getByTestId('reminder-preset-0').props.accessibilityState.checked
    ).toBe(true);
    expect(
      getByTestId('leap-policy-FEB_28').props.accessibilityState.checked
    ).toBe(true);

    // Reject duplicate reminder lead day client-side (7 is already selected)
    await fireEvent.changeText(getByTestId('reminder-custom-day-input'), '7');
    await fireEvent.press(getByTestId('reminder-add-custom-button'));
    expect(
      await findByText(/Duplicate reminder lead day "7"/i)
    ).toBeTruthy();
    expect(updateSpy).not.toHaveBeenCalled();

    // Add valid custom interval (14) and toggle off preset 3
    await fireEvent.changeText(getByTestId('reminder-custom-day-input'), '14');
    await fireEvent.press(getByTestId('reminder-add-custom-button'));
    expect(await findByTestId('custom-reminder-chip-14')).toBeTruthy();

    await fireEvent.press(getByTestId('reminder-preset-3'));
    expect(
      getByTestId('reminder-preset-3').props.accessibilityState.checked
    ).toBe(false);

    // Switch leap-day policy to MAR_1
    await fireEvent.press(getByTestId('leap-policy-MAR_1'));
    expect(
      getByTestId('leap-policy-MAR_1').props.accessibilityState.checked
    ).toBe(true);

    // Reject invalid IANA timezone client-side BEFORE network call
    await fireEvent.changeText(getByTestId('timezone-input'), 'Mars/Olympus');
    await fireEvent.press(getByTestId('birthday-prefs-save-button'));
    expect(await findByText(/valid IANA timezone/i)).toBeTruthy();
    expect(updateSpy).not.toHaveBeenCalled();

    // Pick valid preset timezone (Europe/London) and submit
    await fireEvent.press(getByTestId('timezone-preset-Europe-London'));
    await fireEvent.press(getByTestId('birthday-prefs-save-button'));

    await waitFor(() => {
      expect(updateSpy).toHaveBeenCalledWith({
        timezone: 'Europe/London',
        leapDayPolicy: 'MAR_1',
        birthdayReminderDays: [14, 7, 1, 0],
      });
    });

    expect(await findByTestId('birthday-prefs-success-banner')).toBeTruthy();
    expect(
      await findByText(
        /Reconciled pending schedules \(3 created, 1 updated, 2 cancelled, 4 preps synced\)/i
      )
    ).toBeTruthy();
  });

  it('preserves unsaved edits on API failure and guards navigation with ConfirmDialog', async () => {
    jest
      .spyOn(mobileApiClient, 'fetchBirthdayOverview')
      .mockResolvedValue(
        makeBirthdayOverviewResponse({
          preferences: makeBirthdayPreferences({
            timezone: 'Africa/Accra',
            leapDayPolicy: 'FEB_28',
            birthdayReminderDays: [7, 3, 1, 0],
          }),
        })
      );

    jest
      .spyOn(mobileApiClient, 'updateBirthdayPreferences')
      .mockRejectedValueOnce(
        new ApiClientError(
          'SERVER',
          'Database temporarily unavailable during reconciliation.'
        )
      );

    const { findByTestId, getByTestId, findByText } =
      await renderWithAppProviders(<BirthdayPreferencesScreen />);

    await findByTestId('timezone-input');

    // Make unsaved edits across all 3 fields
    await fireEvent.press(getByTestId('timezone-preset-America-New_York'));
    await fireEvent.press(getByTestId('leap-policy-MAR_1'));
    await fireEvent.press(getByTestId('reminder-preset-0'));

    await fireEvent.press(getByTestId('birthday-prefs-save-button'));

    // Error banner displayed and EVERY user edit preserved
    expect(await findByTestId('birthday-prefs-error-banner')).toBeTruthy();
    expect(
      await findByText(/Database temporarily unavailable/i)
    ).toBeTruthy();
    expect(getByTestId('timezone-input').props.value).toBe('America/New_York');
    expect(
      getByTestId('leap-policy-MAR_1').props.accessibilityState.checked
    ).toBe(true);
    expect(
      getByTestId('reminder-preset-0').props.accessibilityState.checked
    ).toBe(false);

    // Attempting to navigate back while dirty opens ConfirmDialog
    await fireEvent.press(getByTestId('birthday-prefs-header-back'));
    expect(await findByTestId('birthday-prefs-discard-dialog')).toBeTruthy();

    // Cancel keeps user on screen
    await fireEvent.press(getByTestId('birthday-prefs-discard-dialog-cancel'));
    expect(expoRouterMock.__mockRouter.back).not.toHaveBeenCalled();

    // Confirming discard exits cleanly
    await fireEvent.press(getByTestId('birthday-prefs-header-back'));
    await fireEvent.press(getByTestId('birthday-prefs-discard-dialog-confirm'));
    expect(expoRouterMock.__mockRouter.back).toHaveBeenCalledTimes(1);
  });

  it('links to Notification Preferences (/settings/notifications) and disables saving when offline', async () => {
    jest
      .spyOn(mobileApiClient, 'fetchBirthdayOverview')
      .mockResolvedValue(makeBirthdayOverviewResponse());

    const updateSpy = jest.spyOn(mobileApiClient, 'updateBirthdayPreferences');

    const { findByTestId, getByTestId } = await renderWithAppProviders(
      <BirthdayPreferencesScreen />,
      { isOnline: false }
    );

    expect(await findByTestId('birthday-prefs-offline-banner')).toBeTruthy();
    const saveButton = await findByTestId('birthday-prefs-save-button');
    expect(saveButton.props.accessibilityState.disabled).toBe(true);

    await act(async () => {
      await fireEvent.press(saveButton);
    });
    expect(updateSpy).not.toHaveBeenCalled();

    // Clean form navigates directly to /settings/notifications
    await fireEvent.press(getByTestId('birthday-prefs-notifications-link'));
    expect(expoRouterMock.__mockRouter.push).toHaveBeenCalledWith(
      '/settings/notifications'
    );
  });

  it('shows missing-photo alert banner, No photo chip, and triggers batch flyer prep', async () => {
    const noPhotoMember = makeBirthdayMemberItem({
      memberId: 'mem_nophoto_01',
      fullName: 'Daniel Osei',
      hasPhoto: false,
      photoUpdatedAt: null,
      daysUntil: 5,
    });

    jest.spyOn(mobileApiClient, 'fetchEvents').mockResolvedValue(
      makeEventListResponse()
    );
    jest.spyOn(mobileApiClient, 'fetchBirthdayOverview').mockResolvedValue(
      makeBirthdayOverviewResponse({
        counts: {
          totalWithBirthday: 3,
          todayCount: 0,
          weekCount: 1,
          monthCount: 1,
          upcomingCount: 1,
          awaitingPrepCount: 1,
          missingPhotoUpcomingCount: 1,
        },
        upcoming: [noPhotoMember],
        thisWeek: [noPhotoMember],
        monthEntries: [noPhotoMember],
      })
    );

    const batchSpy = jest
      .spyOn(mobileApiClient, 'batchCreateBirthdayFlyers')
      .mockResolvedValueOnce({
        result: {
          scope: 'upcoming30d',
          eligibleCount: 1,
          createdCount: 1,
          skippedExistingCount: 0,
          missingPhotoCount: 1,
          createdJobIds: ['job_batch_01'],
        },
      });

    const { findByTestId, getByTestId, findByText } =
      await renderWithAppProviders(<CalendarTabScreen />);

    expect(await findByTestId('calendar-missing-photo-banner')).toBeTruthy();
    expect(
      await findByTestId('birthday-card-no-photo-chip-mem_nophoto_01')
    ).toBeTruthy();

    await fireEvent.press(getByTestId('calendar-batch-flyers-button'));

    await waitFor(() => {
      expect(batchSpy).toHaveBeenCalledWith({
        scope: 'upcoming30d',
        priority: 'NORMAL',
        initialStatus: 'PENDING',
      });
    });

    expect(await findByTestId('calendar-batch-success-banner')).toBeTruthy();
    expect(await findByText(/Created 1 flyer job\(s\)/i)).toBeTruthy();
  });
});
