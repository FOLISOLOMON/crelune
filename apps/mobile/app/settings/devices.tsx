import { useMemo, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as Haptics from 'expo-haptics';
import { Monitor, Smartphone } from 'lucide-react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { CreativeAgentSummary, MobileDeviceSummary } from '@crelune/shared';
import { invalidateAfterDeviceRevokeMutation } from '@/api/cache-invalidation';
import { queryKeys } from '@/api/query-keys';
import { mobileApiClient } from '@/auth/runtime';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { EmptyState } from '@/components/ui/EmptyState';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { ListSkeleton } from '@/components/ui/SkeletonBlock';
import { StatusBanner } from '@/components/ui/StatusBanner';
import { StatusChip } from '@/components/ui/StatusChip';
import { SurfaceCard } from '@/components/ui/SurfaceCard';
import { TextField } from '@/components/ui/TextField';
import { DeviceCard } from '@/features/more/DeviceCard';
import {
  describeOperationalError,
  formatDateTimeLabel,
  formatHeartbeatLabel,
  formatMobilePlatformLabel,
} from '@/features/more/notification-formatters';
import { useSafeTopEdges } from '@/hooks/useSafeTopEdges';
import { useAuth } from '@/providers/AuthProvider';
import { useNetworkStatus } from '@/providers/NetworkProvider';
import { getDeviceOrAgentStatusMeta } from '@/theme/status-tones';
import { colors, spacing, typography } from '@/theme/tokens';

function sortDevices(
  devices: readonly MobileDeviceSummary[],
  currentDeviceId: string | null
): MobileDeviceSummary[] {
  return [...devices].sort((a, b) => {
    if (a.id === currentDeviceId && b.id !== currentDeviceId) return -1;
    if (b.id === currentDeviceId && a.id !== currentDeviceId) return 1;
    if (a.status !== b.status) return a.status === 'ACTIVE' ? -1 : 1;
    return Date.parse(b.lastSeenAt) - Date.parse(a.lastSeenAt);
  });
}

function AgentStatusCard({ agent }: { agent: CreativeAgentSummary }) {
  const statusMeta = getDeviceOrAgentStatusMeta(agent.status);
  const isActive = agent.status === 'ACTIVE';

  return (
    <SurfaceCard
      testID={`agent-card-${agent.id}`}
      style={[styles.agentCard, !isActive && styles.agentCardRevoked]}
    >
      <View style={styles.agentHeaderRow}>
        <View
          style={[
            styles.agentIconWrap,
            isActive ? styles.agentIconActive : styles.agentIconRevoked,
          ]}
        >
          <Monitor
            size={20}
            color={isActive ? colors.primary.DEFAULT : colors.text.muted}
          />
        </View>
        <View style={styles.agentTitleBlock}>
          <Text style={typography.cardTitle}>{agent.name}</Text>
          <Text style={typography.caption}>{agent.machineLabel}</Text>
        </View>
        <StatusChip
          testID={`agent-status-chip-${agent.id}`}
          label={statusMeta.label}
          tone={statusMeta.tone}
        />
      </View>

      <View style={styles.agentMetaGrid}>
        <View style={styles.agentMetaRow}>
          <Text style={typography.caption}>Affinity version</Text>
          <Text style={typography.label}>
            {agent.affinityVersion ?? 'Not reported'}
          </Text>
        </View>
        <View style={styles.agentMetaRow}>
          <Text style={typography.caption}>Agent version</Text>
          <Text style={typography.label}>
            {agent.agentVersion ?? 'Not reported'}
          </Text>
        </View>
        <View style={styles.agentMetaRow}>
          <Text style={typography.caption}>Heartbeat</Text>
          <Text style={typography.secondary}>
            {formatHeartbeatLabel(agent.lastHeartbeatAt)}
          </Text>
        </View>
        {agent.lastHeartbeatAt ? (
          <View style={styles.agentMetaRow}>
            <Text style={typography.caption}>Last reported</Text>
            <Text style={typography.caption}>
              {formatDateTimeLabel(agent.lastHeartbeatAt)}
            </Text>
          </View>
        ) : null}
        {!isActive && agent.revocationReason ? (
          <Text style={styles.revocationReason}>
            Revoked: {agent.revocationReason}
          </Text>
        ) : null}
      </View>
    </SurfaceCard>
  );
}

export default function ConnectedDevicesScreen() {
  const topEdges = useSafeTopEdges();
  const queryClient = useQueryClient();
  const { isAuthenticated, logout } = useAuth();
  const { isOnline } = useNetworkStatus();

  const [revokeTarget, setRevokeTarget] = useState<MobileDeviceSummary | null>(
    null
  );
  const [revokeReason, setRevokeReason] = useState('');
  const [revokeError, setRevokeError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    tone: 'success' | 'error';
    message: string;
  } | null>(null);

  const devicesQuery = useQuery({
    queryKey: queryKeys.settings.devices,
    queryFn: () => mobileApiClient.fetchMobileDevices(),
    enabled: isAuthenticated,
  });

  const agentsQuery = useQuery({
    queryKey: queryKeys.settings.agents,
    queryFn: () => mobileApiClient.fetchCreativeAgents(),
    enabled: isAuthenticated,
  });

  const currentDeviceId = devicesQuery.data?.currentDeviceId ?? null;
  const sortedDevices = useMemo(
    () => sortDevices(devicesQuery.data?.devices ?? [], currentDeviceId),
    [devicesQuery.data?.devices, currentDeviceId]
  );

  const activeMobileCount = useMemo(
    () => sortedDevices.filter((d) => d.status === 'ACTIVE').length,
    [sortedDevices]
  );

  const agents = agentsQuery.data?.agents ?? [];

  const revokeMutation = useMutation({
    mutationFn: async (params: {
      device: MobileDeviceSummary;
      reason?: string;
    }) => {
      const payload = params.reason ? { reason: params.reason } : {};
      return mobileApiClient.revokeMobileDevice(params.device.id, payload);
    },
    onSuccess: async (_result, variables) => {
      const isSelf =
        Boolean(currentDeviceId) && variables.device.id === currentDeviceId;
      const deviceLabel =
        variables.device.deviceName?.trim() ||
        `${formatMobilePlatformLabel(variables.device.platform)} Device`;

      setRevokeTarget(null);
      setRevokeReason('');
      setRevokeError(null);

      if (isSelf) {
        await logout();
        return;
      }

      await invalidateAfterDeviceRevokeMutation(queryClient);
      void Haptics.notificationAsync(
        Haptics.NotificationFeedbackType.Success
      ).catch(() => {});
      setFeedback({
        tone: 'success',
        message: `Access revoked for ${deviceLabel}. All active sessions on that device have been ended.`,
      });
    },
    onError: (err) => {
      setRevokeError(
        describeOperationalError(
          err,
          isOnline,
          'Unable to revoke device access right now. Please try again.'
        )
      );
    },
  });

  const isSelfRevoke = Boolean(
    revokeTarget && currentDeviceId && revokeTarget.id === currentDeviceId
  );

  const revokeTargetName = revokeTarget
    ? revokeTarget.deviceName?.trim() ||
      `${formatMobilePlatformLabel(revokeTarget.platform)} Device`
    : 'this device';

  const handleRefresh = () => {
    void Promise.all([devicesQuery.refetch(), agentsQuery.refetch()]);
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={topEdges}>
      <ScreenHeader
        testID="devices-header"
        title="Connected Devices"
        subtitle="Mobile sessions & studio agent"
        fallbackHref="/(tabs)/more"
      />

      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={devicesQuery.isRefetching || agentsQuery.isRefetching}
            onRefresh={handleRefresh}
            tintColor={colors.primary.DEFAULT}
            colors={[colors.primary.DEFAULT]}
          />
        }
      >
        {!isOnline ? (
          <StatusBanner
            testID="devices-offline-banner"
            tone="warning"
            message="You are offline. Reconnect to refresh device status or revoke sessions."
          />
        ) : null}

        {feedback ? (
          <StatusBanner
            testID="devices-feedback-banner"
            tone={feedback.tone}
            message={feedback.message}
            onDismiss={() => setFeedback(null)}
          />
        ) : null}

        {/* Mobile Devices Section */}
        <View style={styles.sectionBlock}>
          <SectionHeader
            title="Mobile Devices"
            meta={
              devicesQuery.data
                ? `${activeMobileCount} active`
                : undefined
            }
          />

          {devicesQuery.isPending && !devicesQuery.data ? (
            <ListSkeleton count={2} testID="devices-loading-skeleton" />
          ) : devicesQuery.isError ? (
            <StatusBanner
              testID="devices-error-banner"
              tone={isOnline ? 'error' : 'warning'}
              title="Unable to load mobile devices"
              message={describeOperationalError(
                devicesQuery.error,
                isOnline,
                'Could not load registered mobile devices right now.'
              )}
              actionLabel="Retry"
              onAction={() => {
                void devicesQuery.refetch();
              }}
            />
          ) : sortedDevices.length === 0 ? (
            <EmptyState
              testID="devices-empty-state"
              icon={<Smartphone size={22} color={colors.primary.DEFAULT} />}
              title="No mobile devices registered"
              description="Devices appear here automatically when you sign in to CRELUNE Mobile."
            />
          ) : (
            <View style={styles.cardList}>
              {sortedDevices.map((device) => (
                <DeviceCard
                  key={device.id}
                  device={device}
                  isCurrentDevice={device.id === currentDeviceId}
                  isOnline={isOnline}
                  isRevoking={
                    revokeMutation.isPending && revokeTarget?.id === device.id
                  }
                  onRequestRevoke={(selected) => {
                    setFeedback(null);
                    setRevokeError(null);
                    setRevokeReason('');
                    setRevokeTarget(selected);
                  }}
                />
              ))}
            </View>
          )}
        </View>

        {/* Windows Creative Agent Section (Read-Only) */}
        <View style={styles.sectionBlock}>
          <SectionHeader
            title="Windows Creative Agent"
            meta="Read-only"
          />

          <StatusBanner
            testID="agents-readonly-notice"
            tone="info"
            message="Windows Creative Agent registration, token rotation, and revocation are managed in CRELUNE Web Settings on your desktop."
          />

          {agentsQuery.isPending && !agentsQuery.data ? (
            <ListSkeleton count={1} testID="agents-loading-skeleton" />
          ) : agentsQuery.isError ? (
            <StatusBanner
              testID="agents-error-banner"
              tone={isOnline ? 'error' : 'warning'}
              title="Unable to load Windows Creative Agents"
              message={describeOperationalError(
                agentsQuery.error,
                isOnline,
                'Could not fetch creative agent status right now.'
              )}
              actionLabel="Retry"
              onAction={() => {
                void agentsQuery.refetch();
              }}
            />
          ) : agents.length === 0 ? (
            <EmptyState
              testID="agents-empty-state"
              icon={<Monitor size={22} color={colors.primary.DEFAULT} />}
              title="No Windows Creative Agent registered"
              description="Register your studio Windows workstation in CRELUNE Web Settings to coordinate Affinity template preparation and verified exports."
            />
          ) : (
            <View style={styles.cardList}>
              {agents.map((agent) => (
                <AgentStatusCard key={agent.id} agent={agent} />
              ))}
            </View>
          )}
        </View>
      </ScrollView>

      {/* Revoke Device Confirmation Dialog */}
      <ConfirmDialog
        testID="revoke-device-dialog"
        visible={revokeTarget !== null}
        title={isSelfRevoke ? 'Revoke this device?' : 'Revoke device access?'}
        message={
          isSelfRevoke
            ? `Warning: "${revokeTargetName}" is the device you are currently using. Revoking it will immediately invalidate all sessions and sign you out of CRELUNE right away.`
            : `Revoking "${revokeTargetName}" immediately ends all active sessions on that device. You will need to sign in again with your owner password to reconnect it.`
        }
        confirmLabel={isSelfRevoke ? 'Revoke & Sign Out' : 'Revoke Access'}
        cancelLabel="Cancel"
        confirmVariant="danger"
        isLoading={revokeMutation.isPending}
        onCancel={() => {
          if (revokeMutation.isPending) return;
          setRevokeTarget(null);
          setRevokeReason('');
          setRevokeError(null);
        }}
        onConfirm={() => {
          if (!revokeTarget) return;
          setRevokeError(null);
          const trimmedReason = revokeReason.trim();
          revokeMutation.mutate({
            device: revokeTarget,
            reason: trimmedReason.length > 0 ? trimmedReason : undefined,
          });
        }}
      >
        <TextField
          testID="revoke-device-reason-input"
          label="Revocation reason (optional)"
          placeholder="e.g. Lost phone or replaced device"
          maxLength={240}
          value={revokeReason}
          onChangeText={setRevokeReason}
          editable={!revokeMutation.isPending}
          helperText="Recorded in your CRELUNE security audit log."
        />
        {revokeError ? (
          <StatusBanner
            testID="revoke-device-error"
            tone="error"
            message={revokeError}
          />
        ) : null}
      </ConfirmDialog>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.md,
    gap: spacing.lg,
    paddingBottom: spacing['3xl'],
  },
  sectionBlock: {
    gap: spacing.md,
  },
  cardList: {
    gap: spacing.md,
  },
  agentCard: {
    gap: spacing.md,
  },
  agentCardRevoked: {
    backgroundColor: colors.surface.subtle,
  },
  agentHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  agentIconWrap: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  agentIconActive: {
    backgroundColor: '#F3F3F6',
  },
  agentIconRevoked: {
    backgroundColor: colors.surface.muted,
  },
  agentTitleBlock: {
    flex: 1,
    gap: 2,
  },
  agentMetaGrid: {
    gap: spacing.xs,
    paddingTop: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: '#F1F0F5',
  },
  agentMetaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: spacing.xs,
  },
  revocationReason: {
    marginTop: spacing.xs,
    fontSize: 12,
    lineHeight: 17,
    color: colors.status.error.text,
  },
});
