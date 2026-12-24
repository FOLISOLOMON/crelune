import { fireEvent, waitFor } from '@testing-library/react-native';
import * as ExpoRouter from 'expo-router';
import { mobileApiClient } from '@/auth/runtime';
import {
  cleanupTestQueryClients,
  makeEventDetail,
  makeEventListResponse,
  makeEventMaterialItem,
  makeEventSummary,
  renderWithAppProviders,
} from '@/__tests__/test-utils';
import EventsCatalogScreen from '../../app/events/index';
import EventDetailScreen from '../../app/events/[id]/index';

type MockExpoRouterModule = typeof ExpoRouter & {
  __mockRouter: {
    push: jest.Mock;
    replace: jest.Mock;
    back: jest.Mock;
  };
  __setMockRoute: (next: {
    segments?: string[];
    pathname?: string;
    params?: Record<string, string>;
  }) => void;
  __resetMockRouter: () => void;
};

const expoRouterMock = ExpoRouter as unknown as MockExpoRouterModule;

describe('Stage 7.4 — Mobile Events & Programmes Screens', () => {
  beforeEach(() => {
    jest.restoreAllMocks();
    expoRouterMock.__resetMockRouter();
  });

  afterEach(() => {
    cleanupTestQueryClients();
  });

  it('lists upcoming events, switches scopes, and triggers reminder sync', async () => {
    const upcomingEvent = makeEventSummary({
      id: 'evt_upcoming_01',
      title: 'Sunday Worship Service',
      startDate: '2026-11-29',
      startTime: '08:30',
      daysUntil: 5,
    });
    const pastEvent = makeEventSummary({
      id: 'evt_past_01',
      title: 'Harvest Thanksgiving',
      status: 'COMPLETED',
      startDate: '2026-10-18',
      daysUntil: -37,
    });

    const fetchSpy = jest
      .spyOn(mobileApiClient, 'fetchEvents')
      .mockImplementation(async (query = {}) => {
        if (query.scope === 'past') {
          return makeEventListResponse({
            events: [pastEvent],
            counts: {
              upcomingCount: 1,
              inProgressCount: 1,
              completedCount: 1,
              pastCount: 1,
              archivedCount: 0,
            },
          });
        }
        return makeEventListResponse({
          events: [upcomingEvent],
          counts: {
            upcomingCount: 1,
            inProgressCount: 1,
            completedCount: 1,
            pastCount: 1,
            archivedCount: 0,
          },
        });
      });

    const syncSpy = jest
      .spyOn(mobileApiClient, 'syncEventReminders')
      .mockResolvedValue({
        scheduledCount: 2,
        sentCount: 1,
        skippedCount: 0,
      });

    const { findByTestId, findByText, getByTestId } =
      await renderWithAppProviders(<EventsCatalogScreen />);

    expect(await findByTestId('event-card-evt_upcoming_01')).toBeTruthy();
    expect(await findByText('Sunday Worship Service')).toBeTruthy();
    expect(await findByText('1/2 materials ready')).toBeTruthy();

    await fireEvent.press(getByTestId('events-scope-chip-past'));
    expect(await findByTestId('event-card-evt_past_01')).toBeTruthy();
    expect(await findByText('Harvest Thanksgiving')).toBeTruthy();
    expect(fetchSpy).toHaveBeenCalledWith(
      expect.objectContaining({ scope: 'past' })
    );

    await fireEvent.press(getByTestId('events-sync-reminders-button'));
    expect(await findByTestId('events-sync-success-banner')).toBeTruthy();
    expect(syncSpy).toHaveBeenCalledTimes(1);

    await fireEvent.press(getByTestId('events-new-button'));
    expect(expoRouterMock.__mockRouter.push).toHaveBeenCalledWith('/events/new');
  });

  it('distinguishes Ready vs Published materials, adds a material, and creates a linked design job', async () => {
    expoRouterMock.__setMockRoute({
      pathname: '/events/[id]',
      params: { id: 'evt_detail_01' },
    });

    const readyMat = makeEventMaterialItem({
      id: 'emat_ready_01',
      eventId: 'evt_detail_01',
      title: 'Main Poster',
      status: 'READY',
      effectiveStatus: 'READY',
      designJobId: 'job_exported_01',
      designJob: {
        id: 'job_exported_01',
        title: 'Main Poster',
        category: 'CHURCH_PROGRAMME_FLYER',
        status: 'EXPORTED',
        priority: 'NORMAL',
        dueDate: '2026-11-28',
        approvedAt: '2026-11-23T12:00:00.000Z',
        exportedAt: '2026-11-24T08:00:00.000Z',
        publishedAt: null,
      },
    });
    const publishedMat = makeEventMaterialItem({
      id: 'emat_pub_01',
      eventId: 'evt_detail_01',
      title: 'Instagram Carousel',
      materialType: 'SOCIAL_MEDIA_GRAPHIC',
      status: 'PUBLISHED',
      effectiveStatus: 'PUBLISHED',
      designJobId: 'job_published_01',
      designJob: {
        id: 'job_published_01',
        title: 'Instagram Carousel',
        category: 'SOCIAL_MEDIA_GRAPHIC',
        status: 'PUBLISHED',
        priority: 'HIGH',
        dueDate: '2026-11-28',
        approvedAt: '2026-11-23T12:00:00.000Z',
        exportedAt: '2026-11-24T08:00:00.000Z',
        publishedAt: '2026-11-24T10:00:00.000Z',
      },
    });
    const neededMat = makeEventMaterialItem({
      id: 'emat_needed_01',
      eventId: 'evt_detail_01',
      title: 'Projection Welcome Slide',
      materialType: 'PROJECTION_ASSET',
      status: 'PENDING',
      effectiveStatus: 'PENDING',
      designJobId: null,
      designJob: null,
    });

    const initialDetail = makeEventDetail({
      id: 'evt_detail_01',
      title: 'Youth Revival Night',
      materials: [readyMat, publishedMat, neededMat],
      materialsProgress: {
        total: 3,
        activeCount: 3,
        pendingCount: 1,
        inProgressCount: 0,
        readyCount: 1,
        publishedCount: 1,
        skippedCount: 0,
        allActiveReady: false,
      },
    });

    const detailSpy = jest
      .spyOn(mobileApiClient, 'fetchEventDetail')
      .mockResolvedValue({ event: initialDetail });

    const addedMat = makeEventMaterialItem({
      id: 'emat_added_02',
      eventId: 'evt_detail_01',
      title: 'Choir Backdrop Banner',
      status: 'PENDING',
      effectiveStatus: 'PENDING',
    });

    const createMatSpy = jest
      .spyOn(mobileApiClient, 'createEventMaterial')
      .mockResolvedValue({ material: addedMat });

    const createDesignSpy = jest
      .spyOn(mobileApiClient, 'createDesignForEventMaterial')
      .mockResolvedValue({
        material: {
          ...neededMat,
          status: 'IN_PROGRESS',
          effectiveStatus: 'IN_PROGRESS',
          designJobId: 'job_new_event_01',
          designJob: {
            id: 'job_new_event_01',
            title: 'Projection Welcome Slide',
            category: 'SPECIAL_EVENT_ARTWORK',
            status: 'DRAFT',
            priority: 'NORMAL',
            dueDate: '2026-11-28',
            approvedAt: null,
            exportedAt: null,
            publishedAt: null,
          },
        },
        designJobId: 'job_new_event_01',
      });

    const { findByTestId, findByText, getByTestId } =
      await renderWithAppProviders(<EventDetailScreen />);

    expect(await findByText('Youth Revival Night')).toBeTruthy();

    // Ready (EXPORTED design job) vs Published distinction
    expect(await findByTestId('event-material-status-emat_ready_01')).toBeTruthy();
    expect(await findByTestId('event-material-status-emat_pub_01')).toBeTruthy();
    expect(await findByText('Exported · Open Design')).toBeTruthy();
    expect(await findByText('Published · Open Design')).toBeTruthy();

    await fireEvent.press(getByTestId('event-material-open-design-emat_ready_01'));
    expect(expoRouterMock.__mockRouter.push).toHaveBeenCalledWith({
      pathname: '/designs/[id]',
      params: { id: 'job_exported_01' },
    });

    // Add a new material
    await fireEvent.changeText(
      getByTestId('event-add-material-input'),
      'Choir Backdrop Banner'
    );
    await fireEvent.press(getByTestId('event-add-material-button'));

    await waitFor(() => {
      expect(createMatSpy).toHaveBeenCalledWith('evt_detail_01', {
        title: 'Choir Backdrop Banner',
        materialType: 'PROGRAMME_FLYER',
        status: 'PENDING',
      });
    });

    // One-click Create Design links a Design Job cleanly
    await fireEvent.press(
      getByTestId('event-material-create-design-emat_needed_01')
    );

    await waitFor(() => {
      expect(createDesignSpy).toHaveBeenCalledWith(
        'evt_detail_01',
        'emat_needed_01',
        { priority: 'NORMAL' }
      );
      expect(
        getByTestId('event-detail-success-banner')
      ).toBeTruthy();
    });

    expect(detailSpy).toHaveBeenCalledWith('evt_detail_01');
  });
});
