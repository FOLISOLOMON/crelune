import { useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { type Href, useRouter } from 'expo-router';
import {
  Bell,
  BellRing,
  Cake,
  CalendarClock,
  FolderArchive,
  Info,
  LayoutTemplate,
  Smartphone,
} from 'lucide-react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { queryKeys } from '@/api/query-keys';
import { mobileApiClient } from '@/auth/runtime';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { ListRow } from '@/components/ui/ListRow';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { RoadmapNoticeCard } from '@/components/ui/RoadmapNoticeCard';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { StatusChip } from '@/components/ui/StatusChip';
import { SurfaceCard } from '@/components/ui/SurfaceCard';
import { getOwnerInitials } from '@/features/more/notification-formatters';
import { useSafeTopEdges } from '@/hooks/useSafeTopEdges';
import { useAuth } from '@/providers/AuthProvider';
import { useNetworkStatus } from '@/providers/NetworkProvider';
import { colors, fontFamily, radii, spacing, typography } from '@/theme/tokens';

export default function MoreTabScreen() {
  const router = useRouter();
  const topEdges = useSafeTopEdges();
  const { user, device, isAuthenticated, logout } = useAuth();
  const { isOnline } = useNetworkStatus();
  const [signOutDialogVisible, setSignOutDialogVisible] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  const unreadQuery = useQuery({
    queryKey: queryKeys.notifications.list({ unreadOnly: true, page: 1, limit: 1 }),
    queryFn: () =>
      mobileApiClient.fetchNotifications({ unreadOnly: true, page: 1, limit: 1 }),
    enabled: isAuthenticated,
  });

  const unreadCount = unreadQuery.data?.unreadCount;
  const hasUnread = typeof unreadCount === 'number' && unreadCount > 0;
  const fullName = user ? `${user.firstName} ${user.lastName}` : '—';
  const initials = getOwnerInitials(user);

  const handleConfirmSignOut = async () => {
    if (signingOut) return;
    setSigningOut(true);
    try {
      await logout();
      setSignOutDialogVisible(false);
    } finally {
      setSigningOut(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={topEdges}>
      <ScrollView
        testID="more-scroll-view"
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={unreadQuery.isRefetching}
            onRefresh={() => {
              void unreadQuery.refetch();
            }}
            tintColor={colors.primary.DEFAULT}
            colors={[colors.primary.DEFAULT]}
          />
        }
      >
        <View style={styles.header}>
          <Text accessibilityRole="header" style={typography.display}>
            More
          </Text>
          <Text style={typography.secondary}>
            Account, notifications, device security, and studio tools
          </Text>
        </View>

        {/* Owner Profile Summary Card */}
        <SurfaceCard testID="more-profile-card" style={styles.profileCard}>
          <View style={styles.profileTop}>
            <View
              accessibilityElementsHidden
              importantForAccessibility="no-hide-descendants"
              style={styles.initialsBadge}
            >
              <Text style={styles.initialsText}>{initials}</Text>
            </View>

            <View style={styles.profileText}>
              <Text style={typography.sectionTitle}>{fullName}</Text>
              <Text style={typography.secondary} numberOfLines={1}>
                {user?.email ?? '—'}
              </Text>
            </View>

            <StatusChip
              testID="more-connection-chip"
              label={isOnline ? 'Online' : 'Offline'}
              tone={isOnline ? 'success' : 'warning'}
            />
          </View>

          <View style={styles.profileMetaList}>
            <View style={styles.profileMetaRow}>
              <Text style={typography.caption}>Workspace</Text>
              <Text style={typography.label}>
                {user?.organisationName ?? 'CRELUNE Operations'}
              </Text>
            </View>
            <View style={styles.profileMetaRow}>
              <Text style={typography.caption}>Timezone</Text>
              <Text style={typography.label}>
                {user?.timezone ?? 'Africa/Accra'}
              </Text>
            </View>
            {device?.deviceName ? (
              <View style={styles.profileMetaRow}>
                <Text style={typography.caption}>This device</Text>
                <Text style={typography.secondary} numberOfLines={1}>
                  {device.deviceName}
                </Text>
              </View>
            ) : null}
          </View>
        </SurfaceCard>

        {/* Operations & Inbox */}
        <View style={styles.sectionBlock}>
          <SectionHeader title="Operations & Inbox" />
          <SurfaceCard padded={false} style={styles.menuCard}>
            <ListRow
              testID="more-row-notifications"
              title="Notifications Inbox"
              subtitle={
                hasUnread
                  ? `${unreadCount} unread reminder${unreadCount === 1 ? '' : 's'} & updates`
                  : 'Birthday reminders and system alerts'
              }
              leading={
                <View style={styles.rowIconWrap}>
                  <Bell size={18} strokeWidth={1.75} color={colors.text.primary} />
                </View>
              }
              trailing={
                hasUnread ? (
                  <View
                    testID="more-unread-badge"
                    accessibilityLabel={`${unreadCount} unread notifications`}
                    style={styles.unreadPill}
                  >
                    <Text style={styles.unreadPillText}>
                      {unreadCount > 99 ? '99+' : String(unreadCount)}
                    </Text>
                  </View>
                ) : null
              }
              showChevron
              accessibilityHint="Opens your in-app notifications inbox"
              onPress={() => router.push('/notifications' as Href)}
            />

            <ListRow
              testID="more-row-events"
              title="Events & Programmes"
              subtitle="Church calendar, deliverables & linked designs"
              leading={
                <View style={styles.rowIconWrap}>
                  <CalendarClock
                    size={18}
                    strokeWidth={1.75}
                    color={colors.text.primary}
                  />
                </View>
              }
              showChevron
              showDivider
              accessibilityHint="Opens church events, programmes, and material checklists"
              onPress={() => router.push('/events' as Href)}
            />

            <ListRow
              testID="more-row-templates"
              title="Templates Reference"
              subtitle="Read-only catalog of registered Affinity & PSD masters"
              leading={
                <View style={styles.rowIconWrap}>
                  <LayoutTemplate
                    size={18}
                    strokeWidth={1.75}
                    color={colors.text.primary}
                  />
                </View>
              }
              showChevron
              showDivider
              accessibilityHint="Opens your read-only templates catalog"
              onPress={() => router.push('/templates' as Href)}
            />
          </SurfaceCard>
        </View>

        {/* Preferences & Security */}
        <View style={styles.sectionBlock}>
          <SectionHeader title="Preferences & Security" />
          <SurfaceCard padded={false} style={styles.menuCard}>
            <ListRow
              testID="more-row-birthday-settings"
              title="Birthday & Reminder Settings"
              subtitle="Lead days, timezone, and leap-day policy"
              leading={
                <View style={styles.rowIconWrap}>
                  <Cake size={18} strokeWidth={1.75} color={colors.text.primary} />
                </View>
              }
              showChevron
              accessibilityHint="Opens birthday and reminder settings"
              onPress={() => router.push('/settings/birthdays' as Href)}
            />

            <ListRow
              testID="more-row-notification-settings"
              title="Notification Preferences"
              subtitle="Push preference toggles and delivery readiness"
              leading={
                <View style={styles.rowIconWrap}>
                  <BellRing size={18} strokeWidth={1.75} color={colors.text.primary} />
                </View>
              }
              showChevron
              showDivider
              accessibilityHint="Opens notification preference settings"
              onPress={() => router.push('/settings/notifications' as Href)}
            />

            <ListRow
              testID="more-row-devices"
              title="Connected Devices & Agent"
              subtitle="Manage signed-in mobile devices and Windows agent status"
              leading={
                <View style={styles.rowIconWrap}>
                  <Smartphone
                    size={18}
                    strokeWidth={1.75}
                    color={colors.text.primary}
                  />
                </View>
              }
              showChevron
              showDivider
              accessibilityHint="Opens connected devices and creative agent status"
              onPress={() => router.push('/settings/devices' as Href)}
            />

            <ListRow
              testID="more-row-about"
              title="About & Help"
              subtitle="Build details, security posture, and studio guidance"
              leading={
                <View style={styles.rowIconWrap}>
                  <Info size={18} strokeWidth={1.75} color={colors.text.primary} />
                </View>
              }
              showChevron
              showDivider
              accessibilityHint="Opens app information and help guidance"
              onPress={() => router.push('/settings/about' as Href)}
            />
          </SurfaceCard>
        </View>

        {/* Honest Upcoming Roadmap */}
        <View style={styles.sectionBlock}>
          <SectionHeader title="Upcoming Roadmap" meta="Next planned milestone" />
          <View style={styles.roadmapList}>
            <RoadmapNoticeCard
              testID="more-roadmap-assets"
              milestoneLabel="Milestone 8"
              title="Asset Library"
              description="Categorized logos, backgrounds, textures, and finished creative artwork vault will arrive in Milestone 8."
              icon={<FolderArchive size={18} color={colors.text.secondary} />}
            />
          </View>
        </View>

        {/* Secure Sign Out */}
        <PrimaryButton
          testID="more-sign-out-button"
          label="Sign Out of This Device"
          variant="dangerOutline"
          isLoading={signingOut}
          disabled={signingOut}
          accessibilityHint="Asks for confirmation before signing out and clearing local credentials"
          onPress={() => setSignOutDialogVisible(true)}
        />
      </ScrollView>

      <ConfirmDialog
        testID="more-sign-out"
        visible={signOutDialogVisible}
        title="Sign out of CRELUNE?"
        message="This will end your session on this device and clear locally cached studio data and credentials from secure storage. You can sign back in anytime."
        confirmLabel="Sign Out"
        cancelLabel="Cancel"
        confirmVariant="danger"
        isLoading={signingOut}
        onCancel={() => setSignOutDialogVisible(false)}
        onConfirm={() => {
          void handleConfirmSignOut();
        }}
      />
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
    gap: spacing.lg + 2,
    paddingBottom: 112,
  },
  header: {
    gap: spacing.xs,
  },
  profileCard: {
    gap: spacing.md,
    borderRadius: radii.xl - 4,
  },
  profileTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  initialsBadge: {
    width: 52,
    height: 52,
    borderRadius: radii.pill,
    backgroundColor: colors.primary.DEFAULT,
    alignItems: 'center',
    justifyContent: 'center',
  },
  initialsText: {
    fontFamily: fontFamily.semiBold,
    fontSize: 18,
    color: colors.text.inverted,
    letterSpacing: 0.4,
  },
  profileText: {
    flex: 1,
    gap: 2,
  },
  profileMetaList: {
    gap: spacing.xs,
    paddingTop: spacing.md,
    borderTopWidth: 1,
    borderTopColor: '#F1F0F5',
  },
  profileMetaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: spacing.xs,
  },
  sectionBlock: {
    gap: spacing.sm + 2,
  },
  menuCard: {
    paddingHorizontal: spacing.lg,
    borderRadius: radii.lg,
  },
  rowIconWrap: {
    width: 36,
    height: 36,
    borderRadius: radii.sm,
    backgroundColor: '#F3F3F6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  unreadPill: {
    minWidth: 26,
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
    borderRadius: radii.pill,
    backgroundColor: colors.primary.DEFAULT,
    alignItems: 'center',
    justifyContent: 'center',
  },
  unreadPillText: {
    fontFamily: fontFamily.semiBold,
    fontSize: 12,
    color: colors.text.inverted,
    fontVariant: ['tabular-nums'],
  },
  roadmapList: {
    gap: spacing.md,
  },
});
