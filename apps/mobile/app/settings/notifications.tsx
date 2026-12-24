import { useEffect, useState } from 'react';
import {
  RefreshControl,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as Haptics from 'expo-haptics';
import { CheckCircle2, Clock } from 'lucide-react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { NotificationPreferencesDto } from '@crelune/shared';
import { invalidateAfterNotificationPrefsMutation } from '@/api/cache-invalidation';
import { queryKeys } from '@/api/query-keys';
import { mobileApiClient } from '@/auth/runtime';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { DetailSkeleton } from '@/components/ui/SkeletonBlock';
import { StatusBanner } from '@/components/ui/StatusBanner';
import { StatusChip } from '@/components/ui/StatusChip';
import { SurfaceCard } from '@/components/ui/SurfaceCard';
import { describeOperationalError } from '@/features/more/notification-formatters';
import { useSafeBack } from '@/hooks/useSafeBack';
import { useSafeTopEdges } from '@/hooks/useSafeTopEdges';
import { useUnsavedChangesGuard } from '@/hooks/useUnsavedChangesGuard';
import { defaultPushNotificationAdapter } from '@/notifications/push-adapter';
import { useAuth } from '@/providers/AuthProvider';
import { useNetworkStatus } from '@/providers/NetworkProvider';
import { colors, radii, spacing, touchTarget, typography } from '@/theme/tokens';

const LIVE_CAPABILITIES = [
  'In-app Notifications Inbox (read & mark-all-read)',
  'Saved account notification preferences',
  'Birthday reminder scheduling & sync reconciliation',
] as const;

export default function NotificationPreferencesScreen() {
  const topEdges = useSafeTopEdges();
  const safeBack = useSafeBack('/(tabs)/more');
  const queryClient = useQueryClient();
  const { isAuthenticated } = useAuth();
  const { isOnline } = useNetworkStatus();

  const pushCapability = defaultPushNotificationAdapter.getCapabilityStatus();

  const [draft, setDraft] = useState<NotificationPreferencesDto | null>(null);
  const [hasLocalEdits, setHasLocalEdits] = useState(false);
  const [saveFeedback, setSaveFeedback] = useState<{
    tone: 'success' | 'error';
    message: string;
    testID: string;
  } | null>(null);

  const prefsQuery = useQuery({
    queryKey: queryKeys.settings.notifications,
    queryFn: () => mobileApiClient.fetchNotificationPreferences(),
    enabled: isAuthenticated,
  });

  const serverPrefs = prefsQuery.data?.preferences ?? null;

  useEffect(() => {
    if (serverPrefs && !hasLocalEdits) {
      setDraft({ ...serverPrefs });
    }
  }, [serverPrefs, hasLocalEdits]);

  const isDirty = Boolean(
    draft &&
      serverPrefs &&
      (draft.pushNotificationsEnabled !== serverPrefs.pushNotificationsEnabled ||
        draft.pushBirthdayReminders !== serverPrefs.pushBirthdayReminders ||
        draft.pushDesignUpdates !== serverPrefs.pushDesignUpdates)
  );

  const saveMutation = useMutation({
    mutationFn: (payload: NotificationPreferencesDto) =>
      mobileApiClient.updateNotificationPreferences({
        pushNotificationsEnabled: payload.pushNotificationsEnabled,
        pushBirthdayReminders: payload.pushBirthdayReminders,
        pushDesignUpdates: payload.pushDesignUpdates,
      }),
    onSuccess: async (result) => {
      setDraft({ ...result.preferences });
      setHasLocalEdits(false);
      await invalidateAfterNotificationPrefsMutation(queryClient);
      void Haptics.notificationAsync(
        Haptics.NotificationFeedbackType.Success
      ).catch(() => {});
      setSaveFeedback({
        tone: 'success',
        message: 'Notification preferences saved to your CRELUNE account.',
        testID: 'notification-settings-success',
      });
    },
    onError: (err) => {
      // Preserve unsaved local toggles so user can retry without losing edits
      setSaveFeedback({
        tone: 'error',
        message: describeOperationalError(
          err,
          isOnline,
          'Unable to save notification preferences. Your changes are still preserved below.'
        ),
        testID: 'notification-settings-save-error',
      });
    },
  });

  const unsavedGuard = useUnsavedChangesGuard({
    isDirty,
    isSubmitting: saveMutation.isPending,
  });

  const updateDraft = (patch: Partial<NotificationPreferencesDto>) => {
    setDraft((prev) => {
      if (!prev) return prev;
      return { ...prev, ...patch };
    });
    setHasLocalEdits(true);
    setSaveFeedback(null);
  };

  const isInitialLoading = prefsQuery.isPending && !draft;

  return (
    <SafeAreaView style={styles.safeArea} edges={topEdges}>
      <ScreenHeader
        testID="notification-settings-header"
        title="Notification Preferences"
        subtitle="Push toggles & delivery status"
        fallbackHref="/(tabs)/more"
        onBackPress={() => unsavedGuard.requestNavigation(safeBack)}
      />

      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={prefsQuery.isRefetching}
            onRefresh={() => {
              void prefsQuery.refetch();
            }}
            tintColor={colors.primary.DEFAULT}
            colors={[colors.primary.DEFAULT]}
          />
        }
      >
        {/* Loading / Load Error / Preference Controls FIRST */}
        {isInitialLoading ? (
          <DetailSkeleton testID="notification-settings-skeleton" />
        ) : prefsQuery.isError && !draft ? (
          <View style={styles.errorStack}>
            <StatusBanner
              testID="notification-settings-error"
              tone={isOnline ? 'error' : 'warning'}
              title={
                isOnline
                  ? 'Unable to load notification preferences'
                  : 'Offline mode'
              }
              message={describeOperationalError(
                prefsQuery.error,
                isOnline,
                'Could not fetch your notification preferences. Tap Retry to try again.'
              )}
            />
            <PrimaryButton
              testID="notification-settings-retry"
              label="Retry"
              variant="secondary"
              isLoading={prefsQuery.isFetching}
              onPress={() => {
                void prefsQuery.refetch();
              }}
            />
          </View>
        ) : draft ? (
          <View style={styles.sectionBlock}>
            <SectionHeader title="Saved Account Preferences" />

            {!isOnline ? (
              <StatusBanner
                testID="notification-settings-offline-banner"
                tone="warning"
                message="You are offline. Reconnect to save changes to your notification preferences."
              />
            ) : null}

            {saveFeedback ? (
              <StatusBanner
                testID={saveFeedback.testID}
                tone={saveFeedback.tone}
                message={saveFeedback.message}
                onDismiss={() => setSaveFeedback(null)}
              />
            ) : null}

            <SurfaceCard style={styles.switchesCard}>
              {/* Master Push Toggle */}
              <View style={styles.switchRow}>
                <View style={styles.switchTextBlock}>
                  <Text style={typography.cardTitle}>
                    Enable Push Notifications
                  </Text>
                  <Text style={typography.secondary}>
                    Opt in to remote mobile push alerts on your registered
                    devices once push delivery is enabled.
                  </Text>
                </View>
                <Switch
                  testID="switch-push-enabled"
                  accessibilityRole="switch"
                  accessibilityLabel="Enable Push Notifications"
                  accessibilityState={{
                    checked: draft.pushNotificationsEnabled,
                    disabled: saveMutation.isPending,
                  }}
                  value={draft.pushNotificationsEnabled}
                  disabled={saveMutation.isPending}
                  onValueChange={(value) =>
                    updateDraft({ pushNotificationsEnabled: value })
                  }
                  trackColor={{
                    false: colors.border.DEFAULT,
                    true: colors.primary.DEFAULT,
                  }}
                  thumbColor={colors.surface.DEFAULT}
                />
              </View>

              {/* Birthday Reminders Sub-Toggle */}
              <View
                style={[
                  styles.switchRow,
                  styles.switchRowDivider,
                  !draft.pushNotificationsEnabled && styles.switchRowSubtle,
                ]}
              >
                <View style={styles.switchTextBlock}>
                  <Text style={typography.cardTitle}>Birthday Reminders</Text>
                  <Text style={typography.secondary}>
                    {draft.pushNotificationsEnabled
                      ? 'Notify me about upcoming member birthdays according to my reminder lead days.'
                      : 'Turn on Enable Push Notifications above to receive birthday push alerts.'}
                  </Text>
                </View>
                <Switch
                  testID="switch-push-birthdays"
                  accessibilityRole="switch"
                  accessibilityLabel="Birthday Reminders"
                  accessibilityState={{
                    checked: draft.pushBirthdayReminders,
                    disabled:
                      saveMutation.isPending || !draft.pushNotificationsEnabled,
                  }}
                  value={draft.pushBirthdayReminders}
                  disabled={
                    saveMutation.isPending || !draft.pushNotificationsEnabled
                  }
                  onValueChange={(value) =>
                    updateDraft({ pushBirthdayReminders: value })
                  }
                  trackColor={{
                    false: colors.border.DEFAULT,
                    true: colors.primary.DEFAULT,
                  }}
                  thumbColor={colors.surface.DEFAULT}
                />
              </View>

              {/* Design Job Updates Sub-Toggle */}
              <View
                style={[
                  styles.switchRow,
                  styles.switchRowDivider,
                  !draft.pushNotificationsEnabled && styles.switchRowSubtle,
                ]}
              >
                <View style={styles.switchTextBlock}>
                  <Text style={typography.cardTitle}>Design Job Updates</Text>
                  <Text style={typography.secondary}>
                    {draft.pushNotificationsEnabled
                      ? 'Notify me when creative jobs enter review, export, or approval milestones.'
                      : 'Turn on Enable Push Notifications above to receive design job push alerts.'}
                  </Text>
                </View>
                <Switch
                  testID="switch-push-designs"
                  accessibilityRole="switch"
                  accessibilityLabel="Design Job Updates"
                  accessibilityState={{
                    checked: draft.pushDesignUpdates,
                    disabled:
                      saveMutation.isPending || !draft.pushNotificationsEnabled,
                  }}
                  value={draft.pushDesignUpdates}
                  disabled={
                    saveMutation.isPending || !draft.pushNotificationsEnabled
                  }
                  onValueChange={(value) =>
                    updateDraft({ pushDesignUpdates: value })
                  }
                  trackColor={{
                    false: colors.border.DEFAULT,
                    true: colors.primary.DEFAULT,
                  }}
                  thumbColor={colors.surface.DEFAULT}
                />
              </View>
            </SurfaceCard>

            <PrimaryButton
              testID="notification-settings-save-button"
              label="Save Preferences"
              isLoading={saveMutation.isPending}
              disabled={!isDirty || !isOnline || saveMutation.isPending}
              accessibilityHint="Saves your three notification preference switches to CRELUNE"
              onPress={() => {
                setSaveFeedback(null);
                saveMutation.mutate(draft);
              }}
            />
          </View>
        ) : null}

        {/* Truthful Push Delivery Channels */}
        <View
          testID="push-capability-status-card"
          style={styles.sectionBlock}
        >
          <SectionHeader title="Delivery Channels" />

          <StatusBanner
            testID="push-capability-banner"
            tone={pushCapability.supported ? 'success' : 'info'}
            title={pushCapability.summaryTitle}
            message={pushCapability.summaryMessage}
          />

          <SurfaceCard style={styles.readinessCard}>
            <View style={styles.readinessHeader}>
              <Text style={typography.cardTitle}>Channel Availability</Text>
              <StatusChip
                label={pushCapability.supported ? 'Active' : 'In-App Active'}
                tone={pushCapability.supported ? 'success' : 'info'}
              />
            </View>

            <View style={styles.listGroup}>
              <Text style={typography.caption}>Active today</Text>
              {LIVE_CAPABILITIES.map((item) => (
                <View key={item} style={styles.statusItemRow}>
                  <CheckCircle2
                    size={15}
                    color={colors.status.success.DEFAULT}
                    style={styles.statusItemIcon}
                  />
                  <Text style={styles.statusItemText}>{item}</Text>
                </View>
              ))}
            </View>

            {pushCapability.requirements.length > 0 ? (
              <View style={[styles.listGroup, styles.listGroupDivider]}>
                <Text style={typography.caption}>
                  Pending for remote lock-screen push
                </Text>
                {pushCapability.requirements.map((req) => (
                  <View key={req} style={styles.statusItemRow}>
                    <Clock
                      size={15}
                      color={colors.status.warning.DEFAULT}
                      style={styles.statusItemIcon}
                    />
                    <Text style={styles.statusItemText}>{req}</Text>
                  </View>
                ))}
              </View>
            ) : null}
          </SurfaceCard>
        </View>
      </ScrollView>

      <ConfirmDialog
        testID="notification-settings-discard"
        visible={unsavedGuard.dialogVisible}
        title="Discard unsaved changes?"
        message="You have changed your notification preferences without saving. Leave without saving?"
        confirmLabel="Discard"
        cancelLabel="Keep Editing"
        confirmVariant="danger"
        onCancel={unsavedGuard.cancelDiscard}
        onConfirm={unsavedGuard.confirmDiscard}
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
    gap: spacing.lg,
    paddingBottom: spacing['3xl'],
  },
  sectionBlock: {
    gap: spacing.md,
  },
  readinessCard: {
    gap: spacing.md,
  },
  readinessHeader: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  listGroup: {
    gap: spacing.xs,
  },
  listGroupDivider: {
    paddingTop: spacing.md,
    borderTopWidth: 1,
    borderTopColor: '#F1F0F5',
  },
  statusItemRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
  },
  statusItemIcon: {
    marginTop: 2,
  },
  statusItemText: {
    flex: 1,
    ...typography.secondary,
    color: colors.text.primary,
  },
  errorStack: {
    gap: spacing.md,
  },
  switchesCard: {
    gap: 0,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
    minHeight: Math.max(touchTarget.min, 64),
    paddingVertical: spacing.md,
  },
  switchRowDivider: {
    borderTopWidth: 1,
    borderTopColor: '#F1F0F5',
  },
  switchRowSubtle: {
    backgroundColor: colors.surface.tonal,
    marginHorizontal: -spacing.md,
    paddingHorizontal: spacing.md,
    borderRadius: radii.md,
  },
  switchTextBlock: {
    flex: 1,
    gap: 2,
  },
});
