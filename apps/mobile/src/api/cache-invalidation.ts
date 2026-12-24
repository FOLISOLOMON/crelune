/**
 * CRELUNE Mobile — Cross-Screen React Query Cache Invalidation Helpers
 *
 * Ensures mutations in any module immediately synchronize Dashboard, Calendar,
 * Members, Designs, Notifications, and Settings screens.
 */

import type { QueryClient } from '@tanstack/react-query';
import { queryKeys } from '@/api/query-keys';

export async function invalidateAfterMemberMutation(
  qc: QueryClient,
  memberId?: string
): Promise<void> {
  await Promise.all([
    qc.invalidateQueries({ queryKey: queryKeys.members.lists() }),
    ...(memberId
      ? [
          qc.invalidateQueries({
            queryKey: queryKeys.members.detail(memberId),
            refetchType: 'inactive',
          }),
        ]
      : []),
    qc.invalidateQueries({ queryKey: queryKeys.birthdays.all }),
    qc.invalidateQueries({ queryKey: queryKeys.dashboard }),
    qc.invalidateQueries({ queryKey: queryKeys.designs.all }),
  ]);
}

export async function invalidateAfterMemberPhotoMutation(
  qc: QueryClient,
  memberId: string
): Promise<void> {
  await Promise.all([
    qc.invalidateQueries({
      queryKey: queryKeys.members.detail(memberId),
      refetchType: 'inactive',
    }),
    qc.invalidateQueries({ queryKey: queryKeys.members.lists() }),
    qc.invalidateQueries({ queryKey: queryKeys.birthdays.all }),
    qc.invalidateQueries({ queryKey: queryKeys.dashboard }),
    qc.invalidateQueries({ queryKey: queryKeys.designs.all }),
  ]);
}

export async function invalidateAfterBirthdayPrepMutation(
  qc: QueryClient,
  memberId?: string
): Promise<void> {
  await Promise.all([
    qc.invalidateQueries({ queryKey: queryKeys.birthdays.all }),
    qc.invalidateQueries({ queryKey: queryKeys.dashboard }),
    ...(memberId
      ? [qc.invalidateQueries({ queryKey: queryKeys.members.detail(memberId) })]
      : []),
  ]);
}

export async function invalidateAfterBirthdaySync(qc: QueryClient): Promise<void> {
  await Promise.all([
    qc.invalidateQueries({ queryKey: queryKeys.birthdays.all }),
    qc.invalidateQueries({ queryKey: queryKeys.notifications.all }),
    qc.invalidateQueries({ queryKey: queryKeys.dashboard }),
  ]);
}

export async function invalidateAfterBirthdayPreferencesMutation(
  qc: QueryClient
): Promise<void> {
  await Promise.all([
    qc.invalidateQueries({ queryKey: queryKeys.birthdays.all }),
    qc.invalidateQueries({ queryKey: queryKeys.notifications.all }),
    qc.invalidateQueries({ queryKey: queryKeys.dashboard }),
  ]);
}

export async function invalidateAfterDesignMutation(
  qc: QueryClient,
  designId?: string,
  memberId?: string | null
): Promise<void> {
  await Promise.all([
    qc.invalidateQueries({ queryKey: queryKeys.designs.all }),
    ...(designId
      ? [
          qc.invalidateQueries({ queryKey: queryKeys.designs.detail(designId) }),
          qc.invalidateQueries({
            queryKey: queryKeys.designs.exports(designId),
          }),
        ]
      : []),
    qc.invalidateQueries({ queryKey: queryKeys.birthdays.all }),
    qc.invalidateQueries({ queryKey: queryKeys.dashboard }),
    ...(memberId
      ? [qc.invalidateQueries({ queryKey: queryKeys.members.detail(memberId) })]
      : []),
  ]);
}

export async function invalidateAfterExportApprovalMutation(
  qc: QueryClient,
  designId: string
): Promise<void> {
  await Promise.all([
    qc.invalidateQueries({
      queryKey: queryKeys.designs.exports(designId),
      refetchType: 'inactive',
    }),
    qc.invalidateQueries({
      queryKey: queryKeys.designs.detail(designId),
      refetchType: 'inactive',
    }),
    qc.invalidateQueries({ queryKey: queryKeys.designs.lists() }),
    qc.invalidateQueries({ queryKey: ['designs', 'gallery'] }),
    qc.invalidateQueries({ queryKey: queryKeys.dashboard }),
  ]);
}

export async function invalidateAfterNotificationReadMutation(
  qc: QueryClient
): Promise<void> {
  await Promise.all([
    qc.invalidateQueries({ queryKey: queryKeys.notifications.all }),
    qc.invalidateQueries({ queryKey: queryKeys.dashboard }),
  ]);
}

export async function invalidateAfterNotificationPrefsMutation(
  qc: QueryClient
): Promise<void> {
  await qc.invalidateQueries({ queryKey: queryKeys.settings.notifications });
}

export async function invalidateAfterDeviceRevokeMutation(
  qc: QueryClient
): Promise<void> {
  await qc.invalidateQueries({ queryKey: queryKeys.settings.devices });
}

export async function invalidateAfterEventMutation(
  qc: QueryClient,
  eventId?: string
): Promise<void> {
  await Promise.all([
    qc.invalidateQueries({ queryKey: queryKeys.events.lists() }),
    ...(eventId
      ? [
          qc.invalidateQueries({
            queryKey: queryKeys.events.detail(eventId),
          }),
        ]
      : []),
    qc.invalidateQueries({ queryKey: queryKeys.designs.all }),
    qc.invalidateQueries({ queryKey: queryKeys.notifications.all }),
    qc.invalidateQueries({ queryKey: queryKeys.dashboard }),
  ]);
}
