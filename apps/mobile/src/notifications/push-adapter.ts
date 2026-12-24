/**
 * CRELUNE Mobile — Truthful Push Notification Capability Adapter
 *
 * Reflects the verified state of this build and backend:
 * 1. `expo-notifications` is not installed in `apps/mobile/package.json`.
 * 2. Backend `POST /api/mobile/push-token` and the `PushDelivery` outbox
 *    dispatch worker are not yet implemented in `apps/web`.
 * 3. External FCM v1 (Firebase) and APNs (.p8 / Apple Developer) credentials
 *    are not yet provisioned.
 *
 * Owner push preference toggles (`GET`/`PATCH /api/settings/notifications`) and
 * the In-App Notifications Inbox ARE live and persist directly to PostgreSQL.
 */

export type PushSupportBlockReason =
  | 'NATIVE_MODULE_NOT_INSTALLED'
  | 'BACKEND_DISPATCH_UNCONFIGURED';

export type PushPermissionStatus =
  | 'unavailable'
  | 'undetermined'
  | 'granted'
  | 'denied';

export interface PushCapabilityStatus {
  supported: boolean;
  permissionStatus: PushPermissionStatus;
  blockReasons: PushSupportBlockReason[];
  summaryTitle: string;
  summaryMessage: string;
  requirements: readonly string[];
}

export interface PushNotificationAdapter {
  getCapabilityStatus(): PushCapabilityStatus;
}

export const defaultPushNotificationAdapter: PushNotificationAdapter = {
  getCapabilityStatus(): PushCapabilityStatus {
    return {
      supported: false,
      permissionStatus: 'unavailable',
      blockReasons: [
        'NATIVE_MODULE_NOT_INSTALLED',
        'BACKEND_DISPATCH_UNCONFIGURED',
      ],
      summaryTitle: 'Remote push delivery is not yet active',
      summaryMessage:
        'Your notification preferences below are saved to your CRELUNE account and ready for future delivery. In-app notifications and birthday reminder sync work today.',
      requirements: [
        'Install expo-notifications in an approved mobile build update',
        'Implement backend push-token registration and PushDelivery worker',
        'Configure Firebase Cloud Messaging (FCM v1) for Android and APNs (.p8) for iOS',
      ],
    };
  },
};
