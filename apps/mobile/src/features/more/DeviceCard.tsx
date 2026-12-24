import { StyleSheet, Text, View } from 'react-native';
import { ShieldOff, Smartphone } from 'lucide-react-native';
import type { MobileDeviceSummary } from '@crelune/shared';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { StatusChip } from '@/components/ui/StatusChip';
import { SurfaceCard } from '@/components/ui/SurfaceCard';
import {
  formatDateTimeLabel,
  formatMobilePlatformLabel,
  formatPushRegistrationLabel,
  formatRelativeTimestamp,
} from '@/features/more/notification-formatters';
import { getDeviceOrAgentStatusMeta } from '@/theme/status-tones';
import { colors, fontFamily, radii, spacing, typography } from '@/theme/tokens';

export interface DeviceCardProps {
  device: MobileDeviceSummary;
  isCurrentDevice: boolean;
  isOnline: boolean;
  isRevoking?: boolean;
  onRequestRevoke: (device: MobileDeviceSummary) => void;
  testID?: string;
}

export function DeviceCard({
  device,
  isCurrentDevice,
  isOnline,
  isRevoking = false,
  onRequestRevoke,
  testID,
}: DeviceCardProps) {
  const statusMeta = getDeviceOrAgentStatusMeta(device.status);
  const isActive = device.status === 'ACTIVE';
  const displayName =
    device.deviceName?.trim() ||
    `${formatMobilePlatformLabel(device.platform)} Device`;

  const versionParts: string[] = [device.platform];
  if (device.osVersion) versionParts.push(device.osVersion);
  if (device.appVersion) versionParts.push(`App v${device.appVersion}`);

  const pushLabel = formatPushRegistrationLabel(device);
  const lastSeenRelative = formatRelativeTimestamp(device.lastSeenAt);
  const lastSeenFull = formatDateTimeLabel(device.lastSeenAt);

  return (
    <SurfaceCard
      testID={testID ?? `device-card-${device.id}`}
      style={[
        styles.card,
        isCurrentDevice && styles.currentCard,
        !isActive && styles.revokedCard,
      ]}
    >
      {/* Header Row */}
      <View style={styles.headerRow}>
        <View
          style={[
            styles.iconWrap,
            isActive ? styles.iconWrapActive : styles.iconWrapRevoked,
          ]}
        >
          <Smartphone
            size={20}
            strokeWidth={1.75}
            color={isActive ? colors.text.primary : colors.text.secondary}
          />
        </View>

        <View style={styles.titleBlock}>
          <Text style={typography.cardTitle}>{displayName}</Text>
          <Text style={typography.caption}>{versionParts.join(' · ')}</Text>
        </View>
      </View>

      {/* Status & Current Device Badges */}
      <View style={styles.badgeRow}>
        <StatusChip
          testID={`device-status-chip-${device.id}`}
          label={statusMeta.label}
          tone={statusMeta.tone}
        />
        {isCurrentDevice ? (
          <View
            testID={`device-current-badge-${device.id}`}
            accessibilityLabel="This Device"
            style={styles.currentBadge}
          >
            <Text style={styles.currentBadgeText}>This Device</Text>
          </View>
        ) : null}
      </View>

      {/* Metadata Details */}
      <View style={styles.metaGrid}>
        <View style={styles.metaRow}>
          <Text style={typography.caption}>Active sessions</Text>
          <Text style={typography.label}>
            {device.activeSessionCount}{' '}
            {device.activeSessionCount === 1 ? 'session' : 'sessions'}
          </Text>
        </View>

        <View style={styles.metaRow}>
          <Text style={typography.caption}>Push token</Text>
          <Text style={typography.label}>{pushLabel}</Text>
        </View>

        <View style={styles.metaRow}>
          <Text style={typography.caption}>Last seen</Text>
          <Text style={typography.secondary}>
            {lastSeenRelative} ({lastSeenFull})
          </Text>
        </View>

        {!isActive && device.revokedAt ? (
          <View style={styles.revokedNotice}>
            <Text style={styles.revokedNoticeTitle}>
              Revoked {formatDateTimeLabel(device.revokedAt)}
            </Text>
            {device.revocationReason ? (
              <Text style={styles.revokedNoticeBody}>
                Reason: {device.revocationReason}
              </Text>
            ) : null}
          </View>
        ) : null}
      </View>

      {/* Revoke Action for Active Devices */}
      {isActive ? (
        <View style={styles.actionWrap}>
          <PrimaryButton
            testID={`device-revoke-button-${device.id}`}
            label={isCurrentDevice ? 'Revoke This Device & Sign Out' : 'Revoke Access'}
            variant={isCurrentDevice ? 'secondary' : 'dangerOutline'}
            fullWidth
            icon={
              <ShieldOff
                size={16}
                color={
                  isCurrentDevice
                    ? colors.text.primary
                    : colors.status.error.text
                }
              />
            }
            isLoading={isRevoking}
            disabled={!isOnline || isRevoking}
            accessibilityLabel={`Revoke access for ${displayName}`}
            accessibilityHint={
              isCurrentDevice
                ? 'Revoking this device will sign you out immediately.'
                : 'Terminates all active sessions on this device.'
            }
            onPress={() => onRequestRevoke(device)}
          />
        </View>
      ) : null}
    </SurfaceCard>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: spacing.md,
  },
  currentCard: {
    borderColor: colors.lavender.light,
  },
  revokedCard: {
    backgroundColor: colors.surface.subtle,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  iconWrap: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconWrapActive: {
    backgroundColor: '#F3F3F6',
  },
  iconWrapRevoked: {
    backgroundColor: colors.surface.muted,
  },
  titleBlock: {
    flex: 1,
    gap: 2,
  },
  badgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: spacing.sm,
  },
  currentBadge: {
    backgroundColor: colors.primary.light,
    borderRadius: radii.pill,
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: 4,
  },
  currentBadgeText: {
    fontFamily: fontFamily.bold,
    fontSize: 11,
    color: colors.primary.DEFAULT,
    letterSpacing: 0.1,
  },
  metaGrid: {
    gap: spacing.sm,
    paddingTop: spacing.xs + 2,
    borderTopWidth: 1,
    borderTopColor: '#F1F0F5',
  },
  metaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: spacing.xs,
  },
  revokedNotice: {
    backgroundColor: colors.status.error.background,
    borderWidth: 1,
    borderColor: colors.status.error.border,
    borderRadius: radii.sm,
    padding: spacing.sm,
    gap: 2,
    marginTop: spacing.xs,
  },
  revokedNoticeTitle: {
    fontFamily: fontFamily.semiBold,
    fontSize: 12,
    color: colors.status.error.text,
  },
  revokedNoticeBody: {
    fontFamily: fontFamily.regular,
    fontSize: 12,
    lineHeight: 17,
    color: colors.status.error.text,
  },
  actionWrap: {
    paddingTop: spacing.xs,
  },
});
