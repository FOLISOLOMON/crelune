/**
 * CRELUNE Mobile — Shared Synthetic Test Factories & Provider Harness
 *
 * Strictly uses synthetic test fixtures (zero real member PII) and enforces
 * zero-open-handle TanStack Query cleanup across all test suites.
 */

import React from 'react';
import NetInfo from '@react-native-community/netinfo';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import type {
  BirthdayCalendarMemberItem,
  BirthdayOverviewResponse,
  BirthdaySyncSummary,
  CreativeAgentSummary,
  DesignJobDetail,
  DesignJobPreparationSnapshot,
  DesignJobSummary,
  EventDetail,
  EventListResponse,
  EventMaterialItem,
  EventSummary,
  ExportRecordSummary,
  MemberDetail,
  MemberDirectoryItem,
  MobileDeviceSummary,
  NotificationItem,
  NotificationListResponse,
  NotificationPreferencesDto,
  OwnerBirthdayPreferencesDto,
  TemplateSummary,
} from '@crelune/shared';
import type {
  CredentialStorageAdapter,
  StoredMobileCredentials,
} from '@/auth/secure-store';
import { SessionManager } from '@/auth/session-manager';
import { AuthProvider } from '@/providers/AuthProvider';
import { NetworkProvider } from '@/providers/NetworkProvider';

export const TEST_SAFE_AREA_METRICS = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 44, left: 0, right: 0, bottom: 34 },
};

const trackedClients = new Set<QueryClient>();

export function createTestQueryClient(): QueryClient {
  const client = new QueryClient({
    defaultOptions: {
      queries: { retry: false, gcTime: 0 },
      mutations: { retry: false, gcTime: 0 },
    },
  });
  trackedClients.add(client);
  return client;
}

export function cleanupTestQueryClients(): void {
  for (const client of trackedClients) {
    client.clear();
  }
  trackedClients.clear();
}

export function makeStoredCredentials(
  overrides: Partial<StoredMobileCredentials> = {}
): StoredMobileCredentials {
  return {
    accessToken: 'cln_mob_at.payload_test_01.sig_test_01',
    accessTokenExpiresAt: new Date(Date.now() + 15 * 60_000).toISOString(),
    refreshToken: `cln_mob_rt_${'a'.repeat(64)}`,
    refreshTokenExpiresAt: new Date(Date.now() + 30 * 86_400_000).toISOString(),
    tokenType: 'Bearer',
    device: {
      id: 'dev_test_0001',
      platform: 'ANDROID',
      deviceName: 'Pixel Synthetic',
      osVersion: 'Android 16',
      appVersion: '0.1.0',
      hasPushToken: false,
      pushPermissionStatus: null,
      pushEnabled: true,
      status: 'ACTIVE',
      activeSessionCount: 1,
      lastSeenAt: '2026-11-24T09:00:00.000Z',
      revokedAt: null,
      revocationReason: null,
      createdAt: '2026-11-20T09:00:00.000Z',
    },
    user: {
      id: 'usr_test_0001',
      email: 'owner@crelune.test',
      firstName: 'Foli',
      lastName: 'Solomon',
      role: 'OWNER',
      organisationId: 'org_test_0001',
      organisationName: 'CRELUNE Operations',
      timezone: 'Africa/Accra',
    },
    ...overrides,
  };
}

export function makeMemoryStorage(
  initial: StoredMobileCredentials | null = makeStoredCredentials()
): CredentialStorageAdapter {
  let stored = initial;
  return {
    saveCredentials: jest.fn(async (creds) => {
      stored = creds;
    }),
    loadCredentials: jest.fn(async () => stored),
    clearCredentials: jest.fn(async () => {
      stored = null;
    }),
    getOrCreateDeviceInstallId: jest.fn(
      async () => 'cln_dev_11112222333344445555666677778888'
    ),
  };
}

export async function createAuthenticatedSessionManager(
  credentials: StoredMobileCredentials = makeStoredCredentials(),
  fetchImpl?: jest.Mock
): Promise<SessionManager> {
  const manager = new SessionManager({
    storage: makeMemoryStorage(credentials),
    getApiBaseUrl: () => 'https://api.crelune.test',
    buildDeviceMetadata: (deviceInstallId) => ({
      deviceInstallId,
      platform: 'ANDROID',
      deviceName: 'Pixel Synthetic',
      osVersion: 'Android 16',
      appVersion: '0.1.0',
    }),
    fetchImpl: (fetchImpl ?? jest.fn()) as unknown as typeof fetch,
  });
  await manager.hydrate();
  return manager;
}

export async function renderWithAppProviders(
  ui: React.ReactElement,
  options?: {
    sessionManager?: SessionManager;
    queryClient?: QueryClient;
    isOnline?: boolean;
  }
) {
  const isOnline = options?.isOnline ?? true;
  (NetInfo.fetch as jest.Mock).mockResolvedValue({
    isConnected: isOnline,
    isInternetReachable: isOnline,
  });

  const sessionManager =
    options?.sessionManager ?? (await createAuthenticatedSessionManager());
  const queryClient = options?.queryClient ?? createTestQueryClient();

  const utils = await render(
    <SafeAreaProvider initialMetrics={TEST_SAFE_AREA_METRICS}>
      <QueryClientProvider client={queryClient}>
        <NetworkProvider>
          <AuthProvider sessionManager={sessionManager}>{ui}</AuthProvider>
        </NetworkProvider>
      </QueryClientProvider>
    </SafeAreaProvider>
  );

  return { ...utils, queryClient, sessionManager };
}

export function makeMemberDirectoryItem(
  overrides: Partial<MemberDirectoryItem> = {}
): MemberDirectoryItem {
  return {
    id: 'mem_synth_0001',
    fullName: 'Ama Mensah',
    preferredName: null,
    birthDay: 26,
    birthMonth: 11,
    birthYear: null,
    phone: '+233201234567',
    email: 'ama.synth@example.test',
    hasPhoto: false,
    photoUpdatedAt: null,
    isActive: true,
    archivedAt: null,
    createdAt: '2026-10-01T10:00:00.000Z',
    updatedAt: '2026-11-01T10:00:00.000Z',
    ...overrides,
  };
}

export function makeMemberDetail(
  overrides: Partial<MemberDetail> = {}
): MemberDetail {
  return {
    ...makeMemberDirectoryItem(),
    notes: 'Choir lead vocalist.',
    ...overrides,
  };
}

export function makeBirthdayMemberItem(
  overrides: Partial<BirthdayCalendarMemberItem> = {}
): BirthdayCalendarMemberItem {
  return {
    memberId: 'mem_synth_0001',
    fullName: 'Ama Mensah',
    preferredName: null,
    birthDay: 26,
    birthMonth: 11,
    birthYear: null,
    hasPhoto: false,
    photoUpdatedAt: null,
    targetYear: 2026,
    celebratedDateIso: '2026-11-26',
    celebratedMonth: 11,
    celebratedDay: 26,
    daysUntil: 2,
    isToday: false,
    isLeapDayAdjusted: false,
    prepId: 'prep_synth_0001',
    prepStatus: 'PREPARATION_PENDING',
    prepNotes: null,
    designJobId: null,
    designJobTitle: null,
    designJobStatus: null,
    ...overrides,
  };
}

export function makeBirthdayPreferences(
  overrides: Partial<OwnerBirthdayPreferencesDto> = {}
): OwnerBirthdayPreferencesDto {
  return {
    timezone: 'Africa/Accra',
    leapDayPolicy: 'FEB_28',
    birthdayReminderDays: [7, 3, 1, 0],
    ...overrides,
  };
}

export function makeBirthdayOverviewResponse(
  overrides: Partial<BirthdayOverviewResponse> = {}
): BirthdayOverviewResponse {
  const sample = makeBirthdayMemberItem();
  return {
    timezone: 'Africa/Accra',
    leapDayPolicy: 'FEB_28',
    todayIso: '2026-11-24',
    selectedMonth: 11,
    selectedYear: 2026,
    preferences: makeBirthdayPreferences(),
    counts: {
      totalWithBirthday: 12,
      todayCount: 0,
      weekCount: 1,
      monthCount: 2,
      upcomingCount: 4,
      awaitingPrepCount: 1,
    },
    today: [],
    thisWeek: [sample],
    thisMonth: [sample],
    upcoming: [sample],
    monthEntries: [sample],
    ...overrides,
  };
}

export function makeBirthdaySyncSummary(
  overrides: Partial<BirthdaySyncSummary> = {}
): BirthdaySyncSummary {
  return {
    schedulesCreated: 2,
    schedulesUpdated: 1,
    schedulesCancelled: 0,
    preparationsSynced: 3,
    remindersDue: 1,
    notificationsCreated: 1,
    remindersSkipped: 0,
    remindersFailed: 0,
    unreadNotificationCount: 1,
    ...overrides,
  };
}

export function makeDesignJobSummary(
  overrides: Partial<DesignJobSummary> = {}
): DesignJobSummary {
  return {
    id: 'job_synth_0001',
    title: 'Ama Mensah Birthday Flyer',
    category: 'BIRTHDAY_FLYER',
    status: 'AWAITING_REVIEW',
    priority: 'HIGH',
    memberId: 'mem_synth_0001',
    member: {
      id: 'mem_synth_0001',
      fullName: 'Ama Mensah',
      preferredName: null,
      hasPhoto: false,
      photoUpdatedAt: null,
      isActive: true,
    },
    birthdayTargetYear: 2026,
    templateId: null,
    templateVersionId: null,
    targetPlatform: 'WhatsApp Status',
    dimensions: '1080x1350',
    dueDate: '2026-11-25',
    approvedAt: null,
    exportedAt: null,
    publishedAt: null,
    cancelledAt: null,
    createdAt: '2026-11-20T10:00:00.000Z',
    updatedAt: '2026-11-23T15:00:00.000Z',
    ...overrides,
  };
}

export function makeDesignJobDetail(
  overrides: Partial<DesignJobDetail> = {}
): DesignJobDetail {
  return {
    ...makeDesignJobSummary(),
    requiredText: 'Happy Birthday Ama!',
    preferredTemplateNote: 'Gold Violet Celebration',
    referenceNotes: 'Warm portrait lighting.',
    notes: 'Ready for owner sign-off.',
    templateBinding: null,
    history: [
      {
        id: 'hist_001',
        previousStatus: 'IN_PROGRESS',
        newStatus: 'AWAITING_REVIEW',
        note: 'Initial draft uploaded.',
        changedByName: 'Foli Solomon',
        createdAt: '2026-11-23T15:00:00.000Z',
      },
    ],
    ...overrides,
  };
}

export function makeExportRecord(
  overrides: Partial<ExportRecordSummary> = {}
): ExportRecordSummary {
  return {
    id: 'exp_synth_0001',
    designJobId: 'job_synth_0001',
    dispatchId: null,
    format: 'PNG',
    mimeType: 'image/png',
    byteSize: 482_100,
    sha256: 'a'.repeat(64),
    widthPx: 1080,
    heightPx: 1350,
    resolutionDpi: 300,
    isApprovedForPublish: false,
    ownerApprovedAt: null,
    publishedAt: null,
    createdAt: '2026-11-23T16:00:00.000Z',
    ...overrides,
  };
}

export function makeDesignPreparationSnapshot(
  overrides: Partial<DesignJobPreparationSnapshot> = {}
): DesignJobPreparationSnapshot {
  return {
    designJobId: 'job_synth_0001',
    ready: true,
    issues: [],
    warnings: [],
    binding: null,
    defaultExportFormats: ['PNG'],
    manifestPreview: null,
    dispatches: [],
    exports: [makeExportRecord()],
    hasActiveDispatch: false,
    manualFallback: {
      available: true,
      manifestDownloadPath: '/api/designs/job_synth_0001/preparation/manifest',
      templateMasterDownloadPath: null,
      memberPhotoDownloadPath: null,
      notice:
        'Affinity editing and Windows Creative Agent execution run on your Windows studio workstation.',
    },
    ...overrides,
  };
}

export function makeNotificationItem(
  overrides: Partial<NotificationItem> = {}
): NotificationItem {
  return {
    id: 'notif_synth_0001',
    memberId: 'mem_synth_0001',
    birthdayReminderId: 'rem_synth_0001',
    type: 'BIRTHDAY_REMINDER',
    title: 'Upcoming birthday in 3 days',
    body: 'Ama Mensah celebrates on 26 November.',
    href: '/members/mem_synth_0001',
    isRead: false,
    readAt: null,
    createdAt: '2026-11-23T08:00:00.000Z',
    ...overrides,
  };
}

export function makeNotificationListResponse(
  overrides: Partial<NotificationListResponse> = {}
): NotificationListResponse {
  const item = makeNotificationItem();
  return {
    notifications: [item],
    unreadCount: 1,
    pagination: {
      page: 1,
      limit: 25,
      total: 1,
      totalPages: 1,
      hasNextPage: false,
      hasPreviousPage: false,
    },
    ...overrides,
  };
}

export function makeNotificationPreferences(
  overrides: Partial<NotificationPreferencesDto> = {}
): NotificationPreferencesDto {
  return {
    pushNotificationsEnabled: true,
    pushBirthdayReminders: true,
    pushDesignUpdates: true,
    ...overrides,
  };
}

export function makeMobileDeviceSummary(
  overrides: Partial<MobileDeviceSummary> = {}
): MobileDeviceSummary {
  return {
    id: 'dev_test_0001',
    platform: 'ANDROID',
    deviceName: 'Pixel Synthetic',
    osVersion: 'Android 16',
    appVersion: '0.1.0',
    hasPushToken: false,
    pushPermissionStatus: null,
    pushEnabled: true,
    status: 'ACTIVE',
    activeSessionCount: 1,
    lastSeenAt: '2026-11-24T09:00:00.000Z',
    revokedAt: null,
    revocationReason: null,
    createdAt: '2026-11-20T09:00:00.000Z',
    ...overrides,
  };
}

export function makeCreativeAgentSummary(
  overrides: Partial<CreativeAgentSummary> = {}
): CreativeAgentSummary {
  return {
    id: 'agt_synth_0001',
    name: 'Studio Windows Workstation',
    machineLabel: 'WIN11-STUDIO',
    tokenPrefix: 'cln_agent_abcd',
    status: 'ACTIVE',
    agentVersion: '0.1.0',
    affinityVersion: '3.3.3.5004',
    lastHeartbeatAt: '2026-11-24T08:50:00.000Z',
    revokedAt: null,
    revocationReason: null,
    createdAt: '2026-11-15T10:00:00.000Z',
    ...overrides,
  };
}

export function makeTemplateSummary(
  overrides: Partial<TemplateSummary> = {}
): TemplateSummary {
  return {
    id: 'tpl_synth_0001',
    name: 'Violet Celebration Flyer',
    category: 'BIRTHDAY_FLYER',
    studioType: 'AFFINITY_STUDIO',
    description: 'Clean church birthday portrait template.',
    isActive: true,
    archivedAt: null,
    activeVersion: {
      id: 'tplv_synth_0001',
      templateId: 'tpl_synth_0001',
      versionNumber: 1,
      format: 'AFDESIGN',
      originalFilename: 'violet-birthday-v1.afdesign',
      mimeType: 'application/octet-stream',
      byteSize: 2_400_000,
      sha256: 'b'.repeat(64),
      widthPx: 1080,
      heightPx: 1350,
      hasPreview: true,
      inspectionStatus: 'MANUAL_REQUIRED',
      inspectionSummary: null,
      inspectedAt: null,
      createdAt: '2026-11-10T10:00:00.000Z',
    },
    versionCount: 1,
    createdAt: '2026-11-10T10:00:00.000Z',
    updatedAt: '2026-11-10T10:00:00.000Z',
    ...overrides,
  };
}

export function makeEventMaterialItem(
  overrides: Partial<EventMaterialItem> = {}
): EventMaterialItem {
  return {
    id: 'emat_synth_0001',
    eventId: 'evt_synth_0001',
    title: 'Main Sunday Programme Flyer',
    materialType: 'PROGRAMME_FLYER',
    status: 'PENDING',
    effectiveStatus: 'PENDING',
    dueDate: '2026-11-28',
    notes: null,
    sortOrder: 0,
    designJobId: null,
    designJob: null,
    createdAt: '2026-11-20T09:00:00.000Z',
    updatedAt: '2026-11-20T09:00:00.000Z',
    ...overrides,
  };
}

export function makeEventSummary(
  overrides: Partial<EventSummary> = {}
): EventSummary {
  return {
    id: 'evt_synth_0001',
    title: 'Thanksgiving Praise Service',
    category: 'SPECIAL_PROGRAMME',
    status: 'IN_PROGRESS',
    startDate: '2026-11-29',
    endDate: null,
    startTime: '09:00',
    location: 'Main Auditorium',
    theme: 'Hearts of Gratitude',
    isActive: true,
    archivedAt: null,
    completedAt: null,
    cancelledAt: null,
    materialsProgress: {
      total: 2,
      activeCount: 2,
      pendingCount: 1,
      inProgressCount: 0,
      readyCount: 1,
      publishedCount: 0,
      skippedCount: 0,
      allActiveReady: false,
    },
    designJobsCount: 1,
    daysUntil: 5,
    createdAt: '2026-11-20T09:00:00.000Z',
    updatedAt: '2026-11-24T09:00:00.000Z',
    ...overrides,
  };
}

export function makeEventDetail(
  overrides: Partial<EventDetail> = {}
): EventDetail {
  const base = makeEventSummary(overrides);
  return {
    ...base,
    description: overrides.description ?? 'Annual thanksgiving worship gathering.',
    notes: overrides.notes ?? null,
    materials: overrides.materials ?? [makeEventMaterialItem({ eventId: base.id })],
    designJobs: overrides.designJobs ?? [],
  };
}

export function makeEventListResponse(
  overrides: Partial<EventListResponse> = {}
): EventListResponse {
  const events = overrides.events ?? [];
  return {
    todayIso: '2026-11-24',
    events,
    pagination: {
      page: 1,
      limit: 50,
      total: events.length,
      totalPages: events.length === 0 ? 0 : Math.ceil(events.length / 50),
      hasNextPage: false,
      hasPreviousPage: false,
    },
    counts: {
      upcomingCount: events.length,
      inProgressCount: events.filter((e) => e.status === 'IN_PROGRESS').length,
      completedCount: events.filter((e) => e.status === 'COMPLETED').length,
      pastCount: 0,
      archivedCount: 0,
    },
    ...overrides,
  };
}
