import { Linking } from 'react-native';
import * as ExpoLinking from 'expo-linking';
import { fireEvent, waitFor } from '@testing-library/react-native';
import { ApiClientError } from '@/api/client';
import { mobileApiClient } from '@/auth/runtime';
import {
  formatHeartbeatLabel,
  formatPushRegistrationLabel,
  formatRelativeTimestamp,
  getOwnerInitials,
} from '@/features/more/notification-formatters';
import {
  cleanupTestQueryClients,
  createAuthenticatedSessionManager,
  makeCreativeAgentSummary,
  makeMobileDeviceSummary,
  makeNotificationItem,
  makeNotificationListResponse,
  makeNotificationPreferences,
  makeStoredCredentials,
  renderWithAppProviders,
} from '@/__tests__/test-utils';
import MoreTabScreen from '../../app/(tabs)/more';
import NotificationsInboxScreen from '../../app/notifications';
import AboutAndHelpScreen from '../../app/settings/about';
import ConnectedDevicesScreen from '../../app/settings/devices';
import NotificationPreferencesScreen from '../../app/settings/notifications';

const expoRouterMock = jest.requireMock('expo-router') as {
  __mockRouter: {
    push: jest.Mock;
    replace: jest.Mock;
    back: jest.Mock;
    canGoBack: jest.Mock;
  };
  __resetMockRouter: () => void;
};

describe('Stage 6.6 — Notifications, Preferences, Connected Devices, More Hub & About', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    expoRouterMock.__resetMockRouter();
  });

  afterEach(() => {
    cleanupTestQueryClients();
    jest.restoreAllMocks();
  });

  // -------------------------------------------------------------------------
  // Pure formatter helpers
  // -------------------------------------------------------------------------
  describe('notification-formatters helpers', () => {
    it('formats relative timestamps, heartbeats, initials, and push registration labels cleanly', () => {
      const nowMs = Date.parse('2026-11-24T12:00:00.000Z');
      expect(formatRelativeTimestamp('2026-11-24T11:59:40.000Z', nowMs)).toBe(
        'Just now'
      );
      expect(formatRelativeTimestamp('2026-11-24T11:45:00.000Z', nowMs)).toBe(
        '15m ago'
      );
      expect(formatRelativeTimestamp('2026-11-24T09:00:00.000Z', nowMs)).toBe(
        '3h ago'
      );
      expect(formatRelativeTimestamp('2026-11-22T12:00:00.000Z', nowMs)).toBe(
        '2d ago'
      );
      expect(formatRelativeTimestamp('not-a-date', nowMs)).toBe('Unknown time');

      expect(formatHeartbeatLabel(null, nowMs)).toBe(
        'No heartbeat recorded yet'
      );
      expect(formatHeartbeatLabel('2026-11-24T11:50:00.000Z', nowMs)).toBe(
        'Last heartbeat 10m ago'
      );

      expect(getOwnerInitials({ firstName: 'Foli', lastName: 'Solomon' })).toBe(
        'FS'
      );
      expect(getOwnerInitials(null)).toBe('CR');

      expect(
        formatPushRegistrationLabel({
          hasPushToken: false,
          pushEnabled: true,
          pushPermissionStatus: null,
        })
      ).toBe('Not registered');
      expect(
        formatPushRegistrationLabel({
          hasPushToken: true,
          pushEnabled: false,
          pushPermissionStatus: 'granted',
        })
      ).toBe('Registered (paused)');
    });
  });

  // -------------------------------------------------------------------------
  // Notifications Inbox
  // -------------------------------------------------------------------------
  describe('NotificationsInboxScreen', () => {
    it('loads notifications, filters All vs Unread, marks single read, and marks all read', async () => {
      const unreadBirthday = makeNotificationItem({
        id: 'notif_unread_01',
        type: 'BIRTHDAY_REMINDER',
        title: 'Upcoming birthday in 3 days',
        body: 'Ama Mensah celebrates on 26 November.',
        href: '/members/mem_synth_0001',
        isRead: false,
      });
      const readSystem = makeNotificationItem({
        id: 'notif_read_02',
        memberId: null,
        birthdayReminderId: null,
        type: 'SYSTEM',
        title: 'Design export ready for review',
        body: 'Sunday flyer PNG uploaded.',
        href: '/designs/job_synth_0001',
        isRead: true,
        readAt: '2026-11-23T10:00:00.000Z',
      });

      const fetchSpy = jest
        .spyOn(mobileApiClient, 'fetchNotifications')
        .mockImplementation(async (query) => {
          if (query?.unreadOnly) {
            return makeNotificationListResponse({
              notifications: [unreadBirthday],
              unreadCount: 1,
            });
          }
          return makeNotificationListResponse({
            notifications: [unreadBirthday, readSystem],
            unreadCount: 1,
          });
        });

      const markReadSpy = jest
        .spyOn(mobileApiClient, 'markNotificationRead')
        .mockResolvedValue({
          notification: {
            ...unreadBirthday,
            isRead: true,
            readAt: '2026-11-24T12:00:00.000Z',
          },
          changed: true,
        });

      const markAllSpy = jest
        .spyOn(mobileApiClient, 'markAllNotificationsRead')
        .mockResolvedValue({ markedCount: 1 });

      const { findByText, findByTestId, queryByText } =
        await renderWithAppProviders(<NotificationsInboxScreen />);

      expect(await findByText('Upcoming birthday in 3 days')).toBeTruthy();
      expect(await findByText('Design export ready for review')).toBeTruthy();
      expect(await findByTestId('notification-unread-indicator-notif_unread_01')).toBeTruthy();
      expect(await findByText('Birthday Reminder')).toBeTruthy();
      expect(await findByText('System')).toBeTruthy();

      // Switch to Unread filter
      await fireEvent.press(await findByTestId('notifications-filter-unread'));
      await waitFor(() => {
        expect(fetchSpy).toHaveBeenCalledWith(
          expect.objectContaining({ unreadOnly: true, page: 1, limit: 25 })
        );
      });
      await waitFor(() => {
        expect(queryByText('Design export ready for review')).toBeNull();
      });

      // Individual "Mark read" button calls PATCH without triggering navigation
      await fireEvent.press(
        await findByTestId('notification-mark-read-notif_unread_01')
      );
      await waitFor(() => {
        expect(markReadSpy).toHaveBeenCalledWith('notif_unread_01');
      });
      expect(expoRouterMock.__mockRouter.push).not.toHaveBeenCalled();

      // Switch back to All and trigger Mark all read
      await fireEvent.press(await findByTestId('notifications-filter-all'));
      await fireEvent.press(await findByTestId('notifications-mark-all-button'));
      await waitFor(() => {
        expect(markAllSpy).toHaveBeenCalledTimes(1);
      });
      expect(await findByTestId('notifications-read-all-success')).toBeTruthy();
    });

    it('disables Mark all read when unreadCount is 0 and supports error + retry', async () => {
      const fetchSpy = jest
        .spyOn(mobileApiClient, 'fetchNotifications')
        .mockRejectedValueOnce(new ApiClientError('SERVER', 'Server hiccup'))
        .mockResolvedValueOnce(
          makeNotificationListResponse({
            notifications: [],
            unreadCount: 0,
          })
        );

      const { findByTestId } = await renderWithAppProviders(
        <NotificationsInboxScreen />
      );

      expect(await findByTestId('notifications-error-banner')).toBeTruthy();
      await fireEvent.press(await findByTestId('notifications-retry-button'));

      expect(await findByTestId('notifications-empty-state')).toBeTruthy();
      const markAllBtn = await findByTestId('notifications-mark-all-button');
      expect(markAllBtn.props.accessibilityState?.disabled).toBe(true);
      expect(fetchSpy).toHaveBeenCalledTimes(2);
    });

    it('loads subsequent pages cleanly when pressing Load More', async () => {
      const page1Item = makeNotificationItem({
        id: 'notif_page_1',
        title: 'First page reminder',
      });
      const page2Item = makeNotificationItem({
        id: 'notif_page_2',
        title: 'Second page reminder',
        isRead: true,
      });

      const fetchSpy = jest
        .spyOn(mobileApiClient, 'fetchNotifications')
        .mockImplementation(async (query) => {
          if (query?.page === 2) {
            return makeNotificationListResponse({
              notifications: [page2Item],
              unreadCount: 1,
              pagination: {
                page: 2,
                limit: 25,
                total: 2,
                totalPages: 2,
                hasNextPage: false,
                hasPreviousPage: true,
              },
            });
          }
          return makeNotificationListResponse({
            notifications: [page1Item],
            unreadCount: 1,
            pagination: {
              page: 1,
              limit: 25,
              total: 2,
              totalPages: 2,
              hasNextPage: true,
              hasPreviousPage: false,
            },
          });
        });

      const { findByText, findByTestId, queryByTestId } =
        await renderWithAppProviders(<NotificationsInboxScreen />);

      expect(await findByText('First page reminder')).toBeTruthy();
      await fireEvent.press(await findByTestId('notifications-load-more'));

      expect(await findByText('Second page reminder')).toBeTruthy();
      expect(fetchSpy).toHaveBeenCalledWith(
        expect.objectContaining({ page: 2, limit: 25, unreadOnly: false })
      );
      await waitFor(() => {
        expect(queryByTestId('notifications-load-more')).toBeNull();
      });
    });

    it('navigates contextually for safe member and design routes and fails closed on malicious hrefs', async () => {
      const memberItem = makeNotificationItem({
        id: 'notif_member_01',
        href: '/members/mem_synth_0001',
        memberId: 'mem_synth_0001',
        isRead: false,
      });
      const designItem = makeNotificationItem({
        id: 'notif_design_02',
        type: 'SYSTEM',
        title: 'Design awaiting review',
        body: 'Review birthday flyer.',
        memberId: null,
        birthdayReminderId: null,
        href: '/designs/job_synth_0001',
        isRead: true,
      });
      const maliciousHttps = makeNotificationItem({
        id: 'notif_evil_https',
        type: 'SYSTEM',
        title: 'Untrusted external link',
        body: 'External URL should fail closed.',
        memberId: 'mem_synth_0001',
        birthdayReminderId: null,
        href: 'https://evil.com/phish',
        isRead: true,
      });
      const maliciousProtoRel = makeNotificationItem({
        id: 'notif_evil_proto',
        type: 'SYSTEM',
        title: 'Protocol relative link',
        body: 'Protocol relative URL should fail closed.',
        memberId: null,
        birthdayReminderId: null,
        href: '//evil.com/redirect',
        isRead: true,
      });
      const maliciousJs = makeNotificationItem({
        id: 'notif_evil_js',
        type: 'SYSTEM',
        title: 'Script link',
        body: 'JS scheme should fail closed.',
        memberId: null,
        birthdayReminderId: null,
        href: 'javascript:alert(1)',
        isRead: true,
      });
      const maliciousTraversal = makeNotificationItem({
        id: 'notif_evil_trav',
        type: 'SYSTEM',
        title: 'Traversal link',
        body: 'Path traversal should fail closed.',
        memberId: null,
        birthdayReminderId: null,
        href: '/members/../secret',
        isRead: true,
      });

      jest
        .spyOn(mobileApiClient, 'fetchNotifications')
        .mockResolvedValue(
          makeNotificationListResponse({
            notifications: [
              memberItem,
              designItem,
              maliciousHttps,
              maliciousProtoRel,
              maliciousJs,
              maliciousTraversal,
            ],
            unreadCount: 1,
          })
        );

      const markReadSpy = jest
        .spyOn(mobileApiClient, 'markNotificationRead')
        .mockResolvedValue({
          notification: { ...memberItem, isRead: true },
          changed: true,
        });
      const rnLinkingSpy = jest
        .spyOn(Linking, 'openURL')
        .mockResolvedValue(undefined);

      const { findByTestId } = await renderWithAppProviders(
        <NotificationsInboxScreen />
      );

      // Safe member notification marks read & navigates to /members/[id]
      await fireEvent.press(await findByTestId('notification-item-notif_member_01'));
      await waitFor(() => {
        expect(markReadSpy).toHaveBeenCalledWith('notif_member_01');
      });
      expect(expoRouterMock.__mockRouter.push).toHaveBeenCalledWith({
        pathname: '/members/[id]',
        params: { id: 'mem_synth_0001' },
      });

      // Safe design notification navigates to /designs/[id]
      expoRouterMock.__mockRouter.push.mockClear();
      await fireEvent.press(await findByTestId('notification-item-notif_design_02'));
      expect(expoRouterMock.__mockRouter.push).toHaveBeenCalledWith({
        pathname: '/designs/[id]',
        params: { id: 'job_synth_0001' },
      });

      // All 4 malicious href variants fail closed (zero router.push, zero external openURL)
      expoRouterMock.__mockRouter.push.mockClear();
      for (const badId of [
        'notif_evil_https',
        'notif_evil_proto',
        'notif_evil_js',
        'notif_evil_trav',
      ]) {
        await fireEvent.press(await findByTestId(`notification-item-${badId}`));
        expect(await findByTestId('notifications-no-destination-banner')).toBeTruthy();
      }
      expect(expoRouterMock.__mockRouter.push).not.toHaveBeenCalled();
      expect(rnLinkingSpy).not.toHaveBeenCalled();
      expect(ExpoLinking.openURL).not.toHaveBeenCalled();
    });
  });

  // -------------------------------------------------------------------------
  // Notification Preferences
  // -------------------------------------------------------------------------
  describe('NotificationPreferencesScreen', () => {
    it('displays honest unconfigured push status, toggles switches, and saves all 3 booleans', async () => {
      jest
        .spyOn(mobileApiClient, 'fetchNotificationPreferences')
        .mockResolvedValue({
          preferences: makeNotificationPreferences({
            pushNotificationsEnabled: true,
            pushBirthdayReminders: true,
            pushDesignUpdates: true,
          }),
        });

      const updateSpy = jest
        .spyOn(mobileApiClient, 'updateNotificationPreferences')
        .mockResolvedValue({
          preferences: makeNotificationPreferences({
            pushNotificationsEnabled: true,
            pushBirthdayReminders: true,
            pushDesignUpdates: false,
          }),
        });

      const { findByTestId, findByText } = await renderWithAppProviders(
        <NotificationPreferencesScreen />
      );

      // Truthful push capability status disclosure
      expect(await findByTestId('push-capability-status-card')).toBeTruthy();
      expect(
        await findByText(/Remote push delivery is not yet active/i)
      ).toBeTruthy();
      expect(await findByText(/expo-notifications/i)).toBeTruthy();
      expect(await findByText(/PushDelivery/i)).toBeTruthy();
      expect(await findByText(/FCM v1/i)).toBeTruthy();

      const designSwitch = await findByTestId('switch-push-designs');
      expect(designSwitch.props.accessibilityRole).toBe('switch');
      expect(designSwitch.props.value).toBe(true);

      await fireEvent(designSwitch, 'valueChange', false);
      expect((await findByTestId('switch-push-designs')).props.value).toBe(false);

      await fireEvent.press(
        await findByTestId('notification-settings-save-button')
      );

      await waitFor(() => {
        expect(updateSpy).toHaveBeenCalledWith({
          pushNotificationsEnabled: true,
          pushBirthdayReminders: true,
          pushDesignUpdates: false,
        });
      });
      expect(await findByTestId('notification-settings-success')).toBeTruthy();
    });

    it('preserves unsaved toggles on save failure and disables sub-toggles when master is off', async () => {
      jest
        .spyOn(mobileApiClient, 'fetchNotificationPreferences')
        .mockResolvedValue({
          preferences: makeNotificationPreferences({
            pushNotificationsEnabled: true,
            pushBirthdayReminders: true,
            pushDesignUpdates: true,
          }),
        });

      jest
        .spyOn(mobileApiClient, 'updateNotificationPreferences')
        .mockRejectedValueOnce(
          new ApiClientError('SERVER', 'Temporary database timeout')
        );

      const { findByTestId, findByText } = await renderWithAppProviders(
        <NotificationPreferencesScreen />
      );

      const masterSwitch = await findByTestId('switch-push-enabled');
      await fireEvent(masterSwitch, 'valueChange', false);

      // Sub-toggles disabled when master toggle is off
      expect((await findByTestId('switch-push-birthdays')).props.disabled).toBe(
        true
      );
      expect((await findByTestId('switch-push-designs')).props.disabled).toBe(
        true
      );

      await fireEvent.press(
        await findByTestId('notification-settings-save-button')
      );

      expect(
        await findByTestId('notification-settings-save-error')
      ).toBeTruthy();
      expect(await findByText(/Temporary database timeout/i)).toBeTruthy();

      // Unsaved local toggle state is preserved after failed save
      expect((await findByTestId('switch-push-enabled')).props.value).toBe(false);
    });
  });

  // -------------------------------------------------------------------------
  // Connected Devices & Windows Creative Agent
  // -------------------------------------------------------------------------
  describe('ConnectedDevicesScreen', () => {
    it('renders mobile devices with This Device badge, cancels & confirms revoking another device, and shows read-only agents', async () => {
      const currentDevice = makeMobileDeviceSummary({
        id: 'dev_current_01',
        deviceName: 'Pixel Current',
        platform: 'ANDROID',
        osVersion: 'Android 16',
        appVersion: '0.1.0',
        hasPushToken: false,
        status: 'ACTIVE',
        activeSessionCount: 1,
      });
      const otherDevice = makeMobileDeviceSummary({
        id: 'dev_other_02',
        deviceName: 'iPhone Studio',
        platform: 'IOS',
        osVersion: 'iOS 18',
        appVersion: '0.1.0',
        hasPushToken: false,
        status: 'ACTIVE',
        activeSessionCount: 2,
      });
      const revokedDevice = makeMobileDeviceSummary({
        id: 'dev_old_03',
        deviceName: 'Old Tablet',
        platform: 'ANDROID',
        status: 'REVOKED',
        activeSessionCount: 0,
        revokedAt: '2026-11-20T09:00:00.000Z',
        revocationReason: 'Replaced device',
      });
      const agent = makeCreativeAgentSummary({
        id: 'agt_win_01',
        name: 'Studio Windows Workstation',
        machineLabel: 'WIN11-STUDIO',
        status: 'ACTIVE',
        affinityVersion: '3.3.3.5004',
        agentVersion: '0.1.0',
      });

      jest.spyOn(mobileApiClient, 'fetchMobileDevices').mockResolvedValue({
        devices: [otherDevice, revokedDevice, currentDevice],
        currentDeviceId: 'dev_current_01',
      });
      jest
        .spyOn(mobileApiClient, 'fetchCreativeAgents')
        .mockResolvedValue({ agents: [agent] });

      const revokeSpy = jest
        .spyOn(mobileApiClient, 'revokeMobileDevice')
        .mockResolvedValue({
          device: { ...otherDevice, status: 'REVOKED', activeSessionCount: 0 },
        });

      const manager = await createAuthenticatedSessionManager(
        makeStoredCredentials()
      );
      const { findByTestId, findByText, queryByTestId } =
        await renderWithAppProviders(<ConnectedDevicesScreen />, {
          sessionManager: manager,
        });

      expect(await findByText('Pixel Current')).toBeTruthy();
      expect(await findByText('iPhone Studio')).toBeTruthy();
      expect(await findByText('Old Tablet')).toBeTruthy();
      expect(
        await findByTestId('device-current-badge-dev_current_01')
      ).toBeTruthy();
      expect(queryByTestId('device-current-badge-dev_other_02')).toBeNull();
      expect(queryByTestId('device-revoke-button-dev_old_03')).toBeNull();

      // Read-only Windows Creative Agent section
      expect(await findByTestId('agents-readonly-notice')).toBeTruthy();
      expect(await findByText('Studio Windows Workstation')).toBeTruthy();
      expect(await findByText('WIN11-STUDIO')).toBeTruthy();
      expect(await findByText('3.3.3.5004')).toBeTruthy();

      // Open revoke dialog for other device, then Cancel
      await fireEvent.press(await findByTestId('device-revoke-button-dev_other_02'));
      expect(await findByTestId('revoke-device-dialog')).toBeTruthy();
      await fireEvent.press(await findByTestId('revoke-device-dialog-cancel'));
      expect(revokeSpy).not.toHaveBeenCalled();

      // Reopen revoke dialog, enter reason, Confirm
      await fireEvent.press(await findByTestId('device-revoke-button-dev_other_02'));
      await fireEvent.changeText(
        await findByTestId('revoke-device-reason-input'),
        'Lost at rehearsal'
      );
      await fireEvent.press(await findByTestId('revoke-device-dialog-confirm'));

      await waitFor(() => {
        expect(revokeSpy).toHaveBeenCalledWith('dev_other_02', {
          reason: 'Lost at rehearsal',
        });
      });
      expect(await findByTestId('devices-feedback-banner')).toBeTruthy();
      // Current session remains authenticated when revoking another device
      expect(manager.getSnapshot().status).toBe('authenticated');
    });

    it('warns explicitly when revoking currentDeviceId and logs out immediately on 200', async () => {
      const currentDevice = makeMobileDeviceSummary({
        id: 'dev_current_01',
        deviceName: 'Pixel Current',
        status: 'ACTIVE',
      });

      jest.spyOn(mobileApiClient, 'fetchMobileDevices').mockResolvedValue({
        devices: [currentDevice],
        currentDeviceId: 'dev_current_01',
      });
      jest
        .spyOn(mobileApiClient, 'fetchCreativeAgents')
        .mockResolvedValue({ agents: [] });

      const revokeSpy = jest
        .spyOn(mobileApiClient, 'revokeMobileDevice')
        .mockResolvedValue({
          device: { ...currentDevice, status: 'REVOKED', activeSessionCount: 0 },
        });

      const logoutFetch = jest.fn(async () => ({
        ok: true,
        status: 200,
        json: async () => ({ success: true, revokedSessions: 1 }),
      }));
      const manager = await createAuthenticatedSessionManager(
        makeStoredCredentials(),
        logoutFetch
      );

      const { findByTestId, findByText } = await renderWithAppProviders(
        <ConnectedDevicesScreen />,
        { sessionManager: manager }
      );

      await fireEvent.press(
        await findByTestId('device-revoke-button-dev_current_01')
      );

      expect(await findByText(/Revoke this device\?/i)).toBeTruthy();
      expect(
        await findByText(/sign you out of CRELUNE right away/i)
      ).toBeTruthy();

      await fireEvent.press(await findByTestId('revoke-device-dialog-confirm'));

      await waitFor(() => {
        expect(revokeSpy).toHaveBeenCalledWith('dev_current_01', {});
      });
      await waitFor(() => {
        expect(manager.getSnapshot().status).toBe('unauthenticated');
      });
    });
  });

  // -------------------------------------------------------------------------
  // More Hub & About & Help
  // -------------------------------------------------------------------------
  describe('MoreTabScreen & AboutAndHelpScreen', () => {
    it('renders owner info, unread pill, roadmap cards, navigates all hub links, and confirms Sign Out', async () => {
      jest
        .spyOn(mobileApiClient, 'fetchNotifications')
        .mockResolvedValue(
          makeNotificationListResponse({ unreadCount: 4 })
        );

      const logoutFetch = jest.fn(async () => ({
        ok: true,
        status: 200,
        json: async () => ({ success: true, revokedSessions: 1 }),
      }));
      const manager = await createAuthenticatedSessionManager(
        makeStoredCredentials(),
        logoutFetch
      );

      const { findByTestId, findByText } = await renderWithAppProviders(
        <MoreTabScreen />,
        { sessionManager: manager }
      );

      expect(await findByText('Foli Solomon')).toBeTruthy();
      expect(await findByText('owner@crelune.test')).toBeTruthy();
      expect(await findByText('CRELUNE Operations')).toBeTruthy();
      expect(await findByText('Africa/Accra')).toBeTruthy();
      expect(await findByTestId('more-unread-badge')).toBeTruthy();
      expect(await findByText('4')).toBeTruthy();
      expect(await findByText('Events & Programmes')).toBeTruthy();
      expect(await findByText('Asset Library')).toBeTruthy();

      // Verify all hub navigation targets
      const navCases: [string, string][] = [
        ['more-row-notifications', '/notifications'],
        ['more-row-events', '/events'],
        ['more-row-templates', '/templates'],
        ['more-row-birthday-settings', '/settings/birthdays'],
        ['more-row-notification-settings', '/settings/notifications'],
        ['more-row-devices', '/settings/devices'],
        ['more-row-about', '/settings/about'],
      ];

      for (const [testId, expectedPath] of navCases) {
        await fireEvent.press(await findByTestId(testId));
        expect(expoRouterMock.__mockRouter.push).toHaveBeenCalledWith(
          expectedPath
        );
      }

      // Sign Out requires confirmation: Cancel stays authenticated, Confirm signs out
      await fireEvent.press(await findByTestId('more-sign-out-button'));
      expect(await findByText('Sign out of CRELUNE?')).toBeTruthy();
      await fireEvent.press(await findByTestId('more-sign-out-cancel'));
      expect(manager.getSnapshot().status).toBe('authenticated');

      await fireEvent.press(await findByTestId('more-sign-out-button'));
      await fireEvent.press(await findByTestId('more-sign-out-confirm'));
      await waitFor(() => {
        expect(manager.getSnapshot().status).toBe('unauthenticated');
      });
    });

    it('renders grounded CRELUNE branding, build info, security controls, and help guidance on AboutAndHelpScreen', async () => {
      const { findByText, findByTestId } = await renderWithAppProviders(
        <AboutAndHelpScreen />
      );

      expect(await findByText('CRELUNE')).toBeTruthy();
      expect(
        await findByText('Create. Organise. Bring ideas to life.')
      ).toBeTruthy();
      expect(await findByTestId('about-app-version')).toBeTruthy();
      expect(await findByText('0.1.0')).toBeTruthy();
      expect(await findByText('development')).toBeTruthy();
      expect(await findByText('https://api.crelune.test')).toBeTruthy();
      expect(
        await findByText(/15-Minute Rotating Device Sessions/i)
      ).toBeTruthy();
      expect(await findByText(/Hardware-Backed SecureStore/i)).toBeTruthy();
      expect(await findByText(/How Birthdays & Leap Days Work/i)).toBeTruthy();
      expect(
        await findByText(/Why Affinity Editing Runs on Windows/i)
      ).toBeTruthy();
      expect(
        await findByText(/Revoking a Lost or Replaced Phone/i)
      ).toBeTruthy();
      expect(await findByText(/Upcoming Milestones 7 & 8/i)).toBeTruthy();
    });
  });
});
