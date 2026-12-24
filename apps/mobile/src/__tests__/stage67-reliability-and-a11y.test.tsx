import { Text } from 'react-native';
import NetInfo from '@react-native-community/netinfo';
import { onlineManager } from '@tanstack/react-query';
import { act, fireEvent, waitFor } from '@testing-library/react-native';
import type { DashboardSnapshotResponse } from '@crelune/shared';
import { ApiClientError } from '@/api/client';
import { mobileApiClient } from '@/auth/runtime';
import { AppErrorBoundary } from '@/components/ui/AppErrorBoundary';
import { OfflineBar } from '@/components/ui/OfflineBar';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { StatusBanner } from '@/components/ui/StatusBanner';
import { StatusChip } from '@/components/ui/StatusChip';
import { touchTarget } from '@/theme/tokens';
import LoginScreen from '../../app/(auth)/login';
import HomeScreen from '../../app/(tabs)/index';
import {
  cleanupTestQueryClients,
  createAuthenticatedSessionManager,
  makeBirthdayMemberItem,
  makeDesignJobSummary,
  makeNotificationItem,
  makeStoredCredentials,
  renderWithAppProviders,
} from '@/__tests__/test-utils';

const mockNetInfo = NetInfo as unknown as {
  fetch: jest.Mock;
  __emitNetInfoChange: (state: {
    isConnected: boolean;
    isInternetReachable: boolean;
  }) => void;
  __resetNetInfo: () => void;
};

function makeDashboardSnapshot(): DashboardSnapshotResponse {
  return {
    activeMembersCount: 28,
    birthdayCounts: {
      totalWithBirthday: 24,
      todayCount: 1,
      weekCount: 2,
      monthCount: 5,
      upcomingCount: 7,
      awaitingPrepCount: 2,
    },
    upcomingBirthdays: [makeBirthdayMemberItem()],
    unreadNotificationsCount: 3,
    recentNotifications: [makeNotificationItem()],
    activeDesignJobsCount: 4,
    awaitingReviewCount: 2,
    recentDesignJobs: [makeDesignJobSummary()],
    dbHealth: { connected: true, latencyMs: 14 },
  };
}

describe('CRELUNE Mobile — Stage 6.7 Reliability, Offline Recovery, Error Boundary & Accessibility', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockNetInfo.__resetNetInfo();
    onlineManager.setOnline(true);
  });

  afterEach(() => {
    cleanupTestQueryClients();
  });

  it('tracks live online -> offline -> online NetInfo transitions, toggles OfflineBar, updates React Query onlineManager, and triggers reconnect refetch', async () => {
    const manager = await createAuthenticatedSessionManager();
    const fetchSpy = jest
      .spyOn(mobileApiClient, 'fetchDashboardSnapshot')
      .mockResolvedValue(makeDashboardSnapshot());

    const { queryByTestId, findByTestId } = await renderWithAppProviders(
      <>
        <OfflineBar />
        <HomeScreen />
      </>,
      { sessionManager: manager }
    );

    expect((await findByTestId('home-metric-members')).props.accessibilityLabel).toBe(
      'Active members: 28'
    );
    expect(queryByTestId('offline-status-bar')).toBeNull();
    expect(onlineManager.isOnline()).toBe(true);
    const initialCalls = fetchSpy.mock.calls.length;

    // Drop connectivity dynamically
    await act(async () => {
      mockNetInfo.__emitNetInfoChange({
        isConnected: false,
        isInternetReachable: false,
      });
    });

    const offlineBar = await findByTestId('offline-status-bar');
    expect(offlineBar.props.accessibilityRole).toBe('alert');
    expect(onlineManager.isOnline()).toBe(false);

    // Restore connectivity -> OfflineBar hides and React Query reconnect refetch runs
    await act(async () => {
      mockNetInfo.__emitNetInfoChange({
        isConnected: true,
        isInternetReachable: true,
      });
    });

    await waitFor(() => {
      expect(queryByTestId('offline-status-bar')).toBeNull();
      expect(onlineManager.isOnline()).toBe(true);
      expect(fetchSpy.mock.calls.length).toBeGreaterThan(initialCalls);
    });

    fetchSpy.mockRestore();
  });

  it('catches render errors inside AppErrorBoundary without leaking stack traces and recovers on Retry', async () => {
    const consoleErrorSpy = jest
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);

    let shouldThrow = true;
    function UnstableScreen() {
      if (shouldThrow) {
        throw new Error('Synthetic token=secret_should_never_render');
      }
      return <Text testID="recovered-child">Studio Ready</Text>;
    }

    const { getByTestId, queryByText } = await renderWithAppProviders(
      <AppErrorBoundary>
        <UnstableScreen />
      </AppErrorBoundary>
    );

    expect(getByTestId('app-error-boundary-fallback')).toBeTruthy();
    expect(queryByText(/secret_should_never_render/i)).toBeNull();

    shouldThrow = false;
    await fireEvent.press(getByTestId('error-boundary-retry-button'));

    expect(getByTestId('recovered-child')).toBeTruthy();
    consoleErrorSpy.mockRestore();
  });

  it('preserves login form input on temporary network failure and surfaces clear warning banner', async () => {
    const failingFetch = jest.fn(async () => {
      throw new TypeError('Offline');
    });
    const manager = await createAuthenticatedSessionManager(
      makeStoredCredentials(),
      failingFetch
    );
    await manager.logout();

    const { getByTestId } = await renderWithAppProviders(<LoginScreen />, {
      sessionManager: manager,
    });

    await fireEvent.changeText(
      getByTestId('login-email-input'),
      'owner@crelune.test'
    );
    await fireEvent.changeText(
      getByTestId('login-password-input'),
      'KeepMyPassword!2026'
    );
    await fireEvent.press(getByTestId('login-submit-button'));

    await waitFor(() => {
      expect(getByTestId('login-error-banner')).toBeTruthy();
    });

    // Inputs are preserved so user can retry without retyping
    expect(getByTestId('login-email-input').props.value).toBe('owner@crelune.test');
    expect(getByTestId('login-password-input').props.value).toBe('KeepMyPassword!2026');
  });

  it('enforces accessible roles, labels, states, and >= 48dp touch targets across core primitives', async () => {
    expect(touchTarget.min).toBeGreaterThanOrEqual(48);

    const onPress = jest.fn();
    const { getByTestId } = await renderWithAppProviders(
      <>
        <PrimaryButton
          testID="a11y-btn-busy"
          label="Save Member"
          isLoading
          onPress={onPress}
        />
        <StatusBanner
          testID="a11y-error-banner"
          tone="error"
          message="Upload failed."
        />
        <StatusBanner
          testID="a11y-info-banner"
          tone="info"
          message="Ready for review."
        />
        <StatusChip testID="a11y-chip" label="Exported" tone="info" />
      </>
    );

    const busyBtn = getByTestId('a11y-btn-busy');
    expect(busyBtn.props.accessibilityRole).toBe('button');
    expect(busyBtn.props.accessibilityLabel).toBe('Save Member');
    expect(busyBtn.props.accessibilityState).toEqual({
      disabled: true,
      busy: true,
    });
    await fireEvent.press(busyBtn);
    expect(onPress).not.toHaveBeenCalled();

    expect(getByTestId('a11y-error-banner').props.accessibilityRole).toBe('alert');
    expect(getByTestId('a11y-info-banner').props.accessibilityRole).toBe('summary');
    expect(getByTestId('a11y-chip').props.accessibilityLabel).toBe('Status: Exported');
  });

  it('surfaces HomeScreen quick actions, tappable dashboard rows, and API error retry cleanly', async () => {
    const manager = await createAuthenticatedSessionManager();
    const fetchSpy = jest
      .spyOn(mobileApiClient, 'fetchDashboardSnapshot')
      .mockRejectedValueOnce(new ApiClientError('TIMEOUT', 'Request timed out.'))
      .mockResolvedValueOnce(makeDashboardSnapshot());

    const { findByTestId, findByText } = await renderWithAppProviders(
      <HomeScreen />,
      { sessionManager: manager }
    );

    expect(await findByTestId('home-error-banner')).toBeTruthy();
    await fireEvent.press(await findByTestId('home-retry-button'));

    expect(await findByTestId('home-quick-add-member')).toBeTruthy();
    expect(await findByTestId('home-quick-new-design')).toBeTruthy();
    expect(await findByTestId('home-notifications-card')).toBeTruthy();
    expect(await findByTestId('home-birthday-row-mem_synth_0001')).toBeTruthy();
    expect(await findByTestId('home-design-row-job_synth_0001')).toBeTruthy();
    expect(await findByText('Ama Mensah')).toBeTruthy();

    fetchSpy.mockRestore();
  });
});
