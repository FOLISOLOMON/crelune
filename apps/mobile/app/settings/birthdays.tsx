import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import {
  DEFAULT_LEAP_DAY_POLICY,
  DEFAULT_REMINDER_LEAD_DAYS,
  DEFAULT_TIMEZONE,
  MAX_REMINDER_LEAD_DAY,
  birthdayPreferencesUpdateSchema,
  isValidIanaTimeZone,
  validateReminderLeadDays,
  type BirthdayPreferencesUpdateInput,
  type LeapDayPolicy,
  type OwnerBirthdayPreferencesDto,
} from '@crelune/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as Haptics from 'expo-haptics';
import { type Href, useRouter } from 'expo-router';
import {
  Bell,
  CalendarClock,
  Check,
  Globe,
  Plus,
  X,
} from 'lucide-react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { invalidateAfterBirthdayPreferencesMutation } from '@/api/cache-invalidation';
import { queryKeys } from '@/api/query-keys';
import { mobileApiClient } from '@/auth/runtime';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { FormField } from '@/components/ui/FormField';
import { ListRow } from '@/components/ui/ListRow';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { DetailSkeleton } from '@/components/ui/SkeletonBlock';
import { StatusBanner } from '@/components/ui/StatusBanner';
import { SurfaceCard } from '@/components/ui/SurfaceCard';
import { TextField } from '@/components/ui/TextField';
import {
  REMINDER_LEAD_DAY_PRESETS,
  STANDARD_REMINDER_PRESET_DAYS,
  TIMEZONE_PRESETS,
  areLeadDayArraysEqual,
  describeCalendarError,
  formatLeadDayLabel,
  formatReconciliationSummaryMessage,
} from '@/features/calendar/calendar-helpers';
import { useSafeBack } from '@/hooks/useSafeBack';
import { useSafeTopEdges } from '@/hooks/useSafeTopEdges';
import { useUnsavedChangesGuard } from '@/hooks/useUnsavedChangesGuard';
import { useAuth } from '@/providers/AuthProvider';
import { useNetworkStatus } from '@/providers/NetworkProvider';
import { colors, fontFamily, radii, spacing, touchTarget, typography } from '@/theme/tokens';

interface LeapPolicyOption {
  value: LeapDayPolicy;
  title: string;
  description: string;
}

const LEAP_POLICY_OPTIONS: readonly LeapPolicyOption[] = [
  {
    value: 'FEB_28',
    title: 'Observe on February 28',
    description:
      'Default. In non-leap years, members born on February 29 are celebrated on February 28.',
  },
  {
    value: 'MAR_1',
    title: 'Observe on March 1',
    description:
      'In non-leap years, members born on February 29 are celebrated on March 1.',
  },
] as const;

export default function BirthdayPreferencesScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { isAuthenticated } = useAuth();
  const { isOnline } = useNetworkStatus();
  const safeTopEdges = useSafeTopEdges();
  const safeBack = useSafeBack('/(tabs)/calendar');

  const [hydrated, setHydrated] = useState(false);
  const [savedPrefs, setSavedPrefs] =
    useState<OwnerBirthdayPreferencesDto | null>(null);

  const [timezone, setTimezone] = useState<string>(DEFAULT_TIMEZONE);
  const [leapDayPolicy, setLeapDayPolicy] = useState<LeapDayPolicy>(
    DEFAULT_LEAP_DAY_POLICY
  );
  const [reminderDays, setReminderDays] = useState<number[]>([
    ...DEFAULT_REMINDER_LEAD_DAYS,
  ]);

  const [customDayInput, setCustomDayInput] = useState('');
  const [customDayError, setCustomDayError] = useState<string | null>(null);
  const [timezoneError, setTimezoneError] = useState<string | null>(null);
  const [reminderListError, setReminderListError] = useState<string | null>(
    null
  );
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // Backend has PATCH /api/settings/birthdays only (no GET); read current prefs via GET /api/birthdays
  const overviewQuery = useQuery({
    queryKey: queryKeys.birthdays.overview({}),
    queryFn: () => mobileApiClient.fetchBirthdayOverview(),
    enabled: isAuthenticated,
  });

  useEffect(() => {
    if (!hydrated && overviewQuery.data?.preferences) {
      const prefs = overviewQuery.data.preferences;
      const sortedDays = [...prefs.birthdayReminderDays].sort((a, b) => b - a);
      setSavedPrefs({
        timezone: prefs.timezone,
        leapDayPolicy: prefs.leapDayPolicy,
        birthdayReminderDays: sortedDays,
      });
      setTimezone(prefs.timezone);
      setLeapDayPolicy(prefs.leapDayPolicy);
      setReminderDays(sortedDays);
      setHydrated(true);
    }
  }, [hydrated, overviewQuery.data]);

  const isDirty = useMemo(() => {
    if (!savedPrefs) return false;
    return (
      timezone.trim() !== savedPrefs.timezone ||
      leapDayPolicy !== savedPrefs.leapDayPolicy ||
      !areLeadDayArraysEqual(reminderDays, savedPrefs.birthdayReminderDays)
    );
  }, [savedPrefs, timezone, leapDayPolicy, reminderDays]);

  const saveMutation = useMutation({
    mutationFn: (input: BirthdayPreferencesUpdateInput) =>
      mobileApiClient.updateBirthdayPreferences(input),
    onMutate: () => {
      setSubmitError(null);
      setSuccessMessage(null);
    },
    onSuccess: async (result) => {
      const normalizedDays = [...result.preferences.birthdayReminderDays].sort(
        (a, b) => b - a
      );
      const nextSaved: OwnerBirthdayPreferencesDto = {
        timezone: result.preferences.timezone,
        leapDayPolicy: result.preferences.leapDayPolicy,
        birthdayReminderDays: normalizedDays,
      };
      setSavedPrefs(nextSaved);
      setTimezone(nextSaved.timezone);
      setLeapDayPolicy(nextSaved.leapDayPolicy);
      setReminderDays(nextSaved.birthdayReminderDays);
      setTimezoneError(null);
      setReminderListError(null);
      setCustomDayError(null);

      await invalidateAfterBirthdayPreferencesMutation(queryClient);
      setSuccessMessage(
        formatReconciliationSummaryMessage(result.reconciliation)
      );
    },
    onError: (error) => {
      // Preserve all user edits on recoverable failure
      setSubmitError(
        describeCalendarError(
          error,
          isOnline,
          'Unable to save birthday preferences. Your edits have been preserved.'
        )
      );
    },
  });

  const unsavedGuard = useUnsavedChangesGuard({
    isDirty,
    isSubmitting: saveMutation.isPending,
  });

  const customIntervals = useMemo(
    () => reminderDays.filter((day) => !STANDARD_REMINDER_PRESET_DAYS.has(day)),
    [reminderDays]
  );

  const togglePresetDay = useCallback((day: number) => {
    void Haptics.selectionAsync().catch(() => {});
    setSuccessMessage(null);
    setSubmitError(null);
    setReminderListError(null);
    setCustomDayError(null);
    setReminderDays((prev) =>
      prev.includes(day)
        ? prev.filter((item) => item !== day)
        : [...prev, day].sort((a, b) => b - a)
    );
  }, []);

  const handleAddCustomDay = useCallback(() => {
    setSuccessMessage(null);
    setSubmitError(null);
    setReminderListError(null);

    const trimmed = customDayInput.trim();
    if (!trimmed) {
      setCustomDayError(
        `Enter a whole number between 0 and ${MAX_REMINDER_LEAD_DAY}.`
      );
      return;
    }

    if (!/^\d+$/.test(trimmed)) {
      setCustomDayError(
        `Reminder lead day must be a whole integer between 0 and ${MAX_REMINDER_LEAD_DAY}.`
      );
      return;
    }

    const parsed = Number(trimmed);
    const check = validateReminderLeadDays([...reminderDays, parsed]);
    if (!check.valid) {
      setCustomDayError(check.reason);
      return;
    }

    void Haptics.selectionAsync().catch(() => {});
    setReminderDays(check.leadDays);
    setCustomDayInput('');
    setCustomDayError(null);
  }, [customDayInput, reminderDays]);

  const handleRemoveLeadDay = useCallback((day: number) => {
    void Haptics.selectionAsync().catch(() => {});
    setSuccessMessage(null);
    setSubmitError(null);
    setReminderListError(null);
    setCustomDayError(null);
    setReminderDays((prev) => prev.filter((item) => item !== day));
  }, []);

  const handleSelectTimezonePreset = useCallback((zone: string) => {
    void Haptics.selectionAsync().catch(() => {});
    setTimezone(zone);
    setTimezoneError(null);
    setSubmitError(null);
    setSuccessMessage(null);
  }, []);

  const handleSave = useCallback(() => {
    if (saveMutation.isPending) return;
    if (!isOnline) {
      setSubmitError(
        'You are offline. Reconnect to save birthday and reminder preferences.'
      );
      return;
    }

    setTimezoneError(null);
    setReminderListError(null);
    setSubmitError(null);
    setSuccessMessage(null);

    const trimmedTz = timezone.trim();
    if (!isValidIanaTimeZone(trimmedTz)) {
      setTimezoneError(
        'Please enter a valid IANA timezone (e.g., Africa/Accra, Europe/London, or UTC).'
      );
      return;
    }

    const leadDaysCheck = validateReminderLeadDays(reminderDays);
    if (!leadDaysCheck.valid) {
      setReminderListError(leadDaysCheck.reason);
      return;
    }

    const parsed = birthdayPreferencesUpdateSchema.safeParse({
      timezone: trimmedTz,
      leapDayPolicy,
      birthdayReminderDays: leadDaysCheck.leadDays,
    });

    if (!parsed.success) {
      const firstIssue = parsed.error.issues[0];
      if (firstIssue?.path[0] === 'timezone') {
        setTimezoneError(firstIssue.message);
      } else if (firstIssue?.path[0] === 'birthdayReminderDays') {
        setReminderListError(firstIssue.message);
      } else {
        setSubmitError(
          firstIssue?.message ?? 'Please review your birthday preferences.'
        );
      }
      return;
    }

    saveMutation.mutate(parsed.data);
  }, [isOnline, leapDayPolicy, reminderDays, saveMutation, timezone]);

  const isInitialLoading = overviewQuery.isPending && !hydrated;

  return (
    <SafeAreaView style={styles.safeArea} edges={safeTopEdges}>
      <ScreenHeader
        testID="birthday-prefs-header"
        title="Birthday Preferences"
        subtitle="Timezone, leap-day policy & reminder intervals"
        fallbackHref="/(tabs)/calendar"
        onBackPress={() => unsavedGuard.requestNavigation(safeBack)}
      />

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.flex}
      >
        <ScrollView
          testID="birthday-prefs-scroll-view"
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {!isOnline ? (
            <StatusBanner
              testID="birthday-prefs-offline-banner"
              tone="warning"
              title="Offline mode"
              message="You can review your settings offline, but saving requires an active connection."
            />
          ) : null}

          {overviewQuery.isError && !hydrated ? (
            <View style={styles.errorStack}>
              <StatusBanner
                testID="birthday-prefs-load-error"
                tone={isOnline ? 'error' : 'warning'}
                title="Unable to load birthday preferences"
                message={describeCalendarError(
                  overviewQuery.error,
                  isOnline,
                  'Could not retrieve your current birthday settings.'
                )}
              />
              <PrimaryButton
                testID="birthday-prefs-retry-button"
                label="Retry"
                variant="secondary"
                isLoading={overviewQuery.isFetching}
                onPress={() => {
                  void overviewQuery.refetch();
                }}
              />
            </View>
          ) : null}

          {isInitialLoading ? (
            <DetailSkeleton testID="birthday-prefs-loading-skeleton" />
          ) : null}

          {hydrated ? (
            <>
              {successMessage ? (
                <StatusBanner
                  testID="birthday-prefs-success-banner"
                  tone="success"
                  title="Preferences saved"
                  message={successMessage}
                  onDismiss={() => setSuccessMessage(null)}
                />
              ) : null}

              {submitError ? (
                <StatusBanner
                  testID="birthday-prefs-error-banner"
                  tone="error"
                  title="Could not save preferences"
                  message={submitError}
                  onDismiss={() => setSubmitError(null)}
                />
              ) : null}

              {/* Reminder Intervals */}
              <SurfaceCard style={styles.card}>
                <View style={styles.cardHeader}>
                  <CalendarClock size={18} color={colors.primary.DEFAULT} />
                  <Text accessibilityRole="header" style={typography.sectionTitle}>
                    Reminder Intervals
                  </Text>
                </View>
                <Text style={typography.secondary}>
                  Choose when CRELUNE generates upcoming birthday reminders.
                  Saving reconciles future pending schedules without altering
                  past delivered notifications.
                </Text>

                {reminderListError ? (
                  <StatusBanner
                    testID="reminder-list-error"
                    tone="error"
                    message={reminderListError}
                  />
                ) : null}

                <View style={styles.optionList}>
                  {REMINDER_LEAD_DAY_PRESETS.map((preset) => {
                    const checked = reminderDays.includes(preset.days);
                    return (
                      <Pressable
                        key={preset.days}
                        testID={`reminder-preset-${preset.days}`}
                        accessibilityRole="checkbox"
                        accessibilityLabel={preset.label}
                        accessibilityHint={preset.description}
                        accessibilityState={{
                          checked,
                          disabled: saveMutation.isPending,
                        }}
                        disabled={saveMutation.isPending}
                        onPress={() => togglePresetDay(preset.days)}
                        style={({ pressed }) => [
                          styles.selectableRow,
                          checked && styles.selectableRowActive,
                          pressed && styles.pressed,
                        ]}
                      >
                        <View style={styles.optionTextWrap}>
                          <Text style={typography.bodyStrong}>
                            {preset.label}
                          </Text>
                          <Text style={typography.caption}>
                            {preset.description}
                          </Text>
                        </View>
                        <View
                          style={[
                            styles.checkboxBox,
                            checked && styles.checkboxBoxChecked,
                          ]}
                        >
                          {checked ? (
                            <Check size={14} color={colors.text.inverted} />
                          ) : null}
                        </View>
                      </Pressable>
                    );
                  })}
                </View>

                {/* Active Custom Intervals */}
                {customIntervals.length > 0 ? (
                  <View style={styles.customChipsBlock}>
                    <Text style={typography.label}>Custom Intervals</Text>
                    <View style={styles.chipWrap}>
                      {customIntervals.map((day) => (
                        <View
                          key={day}
                          testID={`custom-reminder-chip-${day}`}
                          style={styles.customChip}
                        >
                          <Text style={styles.customChipText}>
                            {formatLeadDayLabel(day)}
                          </Text>
                          <Pressable
                            testID={`remove-custom-reminder-${day}`}
                            accessibilityRole="button"
                            accessibilityLabel={`Remove ${formatLeadDayLabel(day)} reminder`}
                            disabled={saveMutation.isPending}
                            hitSlop={10}
                            onPress={() => handleRemoveLeadDay(day)}
                            style={styles.customChipRemove}
                          >
                            <X size={14} color={colors.primary.DEFAULT} />
                          </Pressable>
                        </View>
                      ))}
                    </View>
                  </View>
                ) : null}

                {/* Add Custom Lead Day */}
                <FormField
                  label="Add custom lead day (0–365)"
                  error={customDayError}
                >
                  <View style={styles.customInputRow}>
                    <TextInput
                      testID="reminder-custom-day-input"
                      accessibilityLabel="Add custom lead day (0–365)"
                      keyboardType="number-pad"
                      placeholder="e.g., 14"
                      placeholderTextColor={colors.text.secondary}
                      value={customDayInput}
                      onChangeText={(text) => {
                        setCustomDayInput(text);
                        if (customDayError) setCustomDayError(null);
                      }}
                      editable={!saveMutation.isPending}
                      style={[
                        styles.customDayInput,
                        Boolean(customDayError) && styles.customDayInputError,
                      ]}
                    />
                    <PrimaryButton
                      testID="reminder-add-custom-button"
                      label="Add"
                      variant="secondary"
                      icon={<Plus size={15} color={colors.primary.DEFAULT} />}
                      disabled={saveMutation.isPending}
                      onPress={handleAddCustomDay}
                    />
                  </View>
                </FormField>

                <Text style={typography.caption}>
                  {reminderDays.length === 0
                    ? 'All intervals disabled — automatic birthday reminder scheduling will pause until re-enabled.'
                    : `Active schedule: ${reminderDays
                        .map((d) => (d === 0 ? 'Birthday' : `${d}d before`))
                        .join(' · ')}`}
                </Text>
              </SurfaceCard>

              {/* Leap-Day Policy */}
              <SurfaceCard style={styles.card}>
                <SectionHeader title="Leap-Day Policy (February 29)" />
                <Text style={typography.secondary}>
                  Controls which civil date observes February 29 birthdays in
                  non-leap years.
                </Text>

                <View
                  accessibilityRole="radiogroup"
                  accessibilityLabel="Leap-day observation policy"
                  style={styles.optionList}
                >
                  {LEAP_POLICY_OPTIONS.map((option) => {
                    const checked = leapDayPolicy === option.value;
                    return (
                      <Pressable
                        key={option.value}
                        testID={`leap-policy-${option.value}`}
                        accessibilityRole="radio"
                        accessibilityLabel={option.title}
                        accessibilityHint={option.description}
                        accessibilityState={{
                          checked,
                          disabled: saveMutation.isPending,
                        }}
                        disabled={saveMutation.isPending}
                        onPress={() => {
                          void Haptics.selectionAsync().catch(() => {});
                          setLeapDayPolicy(option.value);
                          setSuccessMessage(null);
                          setSubmitError(null);
                        }}
                        style={({ pressed }) => [
                          styles.selectableRow,
                          checked && styles.selectableRowActive,
                          pressed && styles.pressed,
                        ]}
                      >
                        <View style={styles.optionTextWrap}>
                          <Text style={typography.bodyStrong}>
                            {option.title}
                          </Text>
                          <Text style={typography.caption}>
                            {option.description}
                          </Text>
                        </View>
                        <View
                          style={[
                            styles.radioCircle,
                            checked && styles.radioCircleChecked,
                          ]}
                        >
                          {checked ? (
                            <Check size={14} color={colors.text.inverted} />
                          ) : null}
                        </View>
                      </Pressable>
                    );
                  })}
                </View>
              </SurfaceCard>

              {/* Timezone (IANA) */}
              <SurfaceCard style={styles.card}>
                <View style={styles.cardHeader}>
                  <Globe size={18} color={colors.primary.DEFAULT} />
                  <Text accessibilityRole="header" style={typography.sectionTitle}>
                    Workspace Timezone (IANA)
                  </Text>
                </View>
                <Text style={typography.secondary}>
                  Defines &ldquo;today&rdquo; for date-only birthday reminders
                  so birthdays never shift across timezones.
                </Text>

                <View style={styles.chipWrap}>
                  {TIMEZONE_PRESETS.map((zone) => {
                    const selected = timezone.trim() === zone;
                    return (
                      <Pressable
                        key={zone}
                        testID={`timezone-preset-${zone.replace(/\//g, '-')}`}
                        accessibilityRole="button"
                        accessibilityLabel={`Use timezone ${zone}`}
                        accessibilityState={{ selected }}
                        disabled={saveMutation.isPending}
                        hitSlop={4}
                        onPress={() => handleSelectTimezonePreset(zone)}
                        style={({ pressed }) => [
                          styles.tzChip,
                          selected && styles.tzChipSelected,
                          pressed && styles.pressed,
                        ]}
                      >
                        <Text
                          style={[
                            styles.tzChipText,
                            selected && styles.tzChipTextSelected,
                          ]}
                        >
                          {zone}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>

                <TextField
                  testID="timezone-input"
                  label="IANA Timezone Identifier"
                  required
                  value={timezone}
                  autoCapitalize="none"
                  autoCorrect={false}
                  placeholder="e.g., Africa/Accra"
                  helperText="Use a canonical IANA identifier such as Africa/Accra, Europe/London, America/New_York, or UTC."
                  error={timezoneError}
                  editable={!saveMutation.isPending}
                  onChangeText={(text) => {
                    setTimezone(text);
                    if (timezoneError) setTimezoneError(null);
                    setSuccessMessage(null);
                    setSubmitError(null);
                  }}
                />
              </SurfaceCard>

              {/* Link to Mobile Notification Preferences */}
              <SurfaceCard padded={false} style={styles.linkCard}>
                <View style={styles.linkCardInner}>
                  <ListRow
                    testID="birthday-prefs-notifications-link"
                    title="Notification Preferences"
                    subtitle="Manage mobile push alerts for birthday reminders and design updates"
                    leading={
                      <View style={styles.linkIconWrap}>
                        <Bell size={18} color={colors.primary.DEFAULT} />
                      </View>
                    }
                    showChevron
                    onPress={() =>
                      unsavedGuard.requestNavigation(() => {
                        router.push('/settings/notifications' as Href);
                      })
                    }
                  />
                </View>
              </SurfaceCard>

              {/* Save Action */}
              <PrimaryButton
                testID="birthday-prefs-save-button"
                label="Save Birthday Preferences"
                fullWidth
                isLoading={saveMutation.isPending}
                disabled={!isOnline || saveMutation.isPending}
                onPress={handleSave}
              />
            </>
          ) : null}
        </ScrollView>
      </KeyboardAvoidingView>

      <ConfirmDialog
        testID="birthday-prefs-discard-dialog"
        visible={unsavedGuard.dialogVisible}
        title="Discard unsaved changes?"
        message="You have unsaved birthday and reminder preference edits. Leaving now will discard them."
        confirmLabel="Discard"
        cancelLabel="Keep Editing"
        confirmVariant="danger"
        onConfirm={unsavedGuard.confirmDiscard}
        onCancel={unsavedGuard.cancelDiscard}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  flex: {
    flex: 1,
  },
  content: {
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.md,
    gap: spacing.lg,
    paddingBottom: spacing['3xl'],
  },
  errorStack: {
    gap: spacing.md,
  },
  card: {
    gap: spacing.md,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  optionList: {
    gap: spacing.sm,
  },
  selectableRow: {
    minHeight: touchTarget.min,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radii.md,
    borderWidth: 1.5,
    borderColor: 'transparent',
    backgroundColor: colors.surface.tonal,
  },
  selectableRowActive: {
    borderColor: colors.primary.DEFAULT,
    backgroundColor: colors.primary.light,
  },
  optionTextWrap: {
    flex: 1,
    gap: 2,
  },
  checkboxBox: {
    width: 24,
    height: 24,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: '#D5D3DF',
    backgroundColor: colors.surface.DEFAULT,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxBoxChecked: {
    backgroundColor: colors.primary.DEFAULT,
    borderColor: colors.primary.DEFAULT,
  },
  radioCircle: {
    width: 24,
    height: 24,
    borderRadius: radii.pill,
    borderWidth: 1.5,
    borderColor: '#D5D3DF',
    backgroundColor: colors.surface.DEFAULT,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioCircleChecked: {
    backgroundColor: colors.primary.DEFAULT,
    borderColor: colors.primary.DEFAULT,
  },
  customChipsBlock: {
    gap: spacing.xs,
  },
  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  customChip: {
    minHeight: 40,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingLeft: spacing.md,
    paddingRight: spacing.sm,
    borderRadius: radii.pill,
    backgroundColor: colors.primary.light,
  },
  customChipText: {
    fontFamily: fontFamily.semiBold,
    fontSize: 13,
    color: colors.primary.DEFAULT,
  },
  customChipRemove: {
    width: 28,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  customInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  customDayInput: {
    flex: 1,
    minHeight: touchTarget.min,
    borderWidth: 1.5,
    borderColor: 'transparent',
    borderRadius: radii.md,
    backgroundColor: colors.surface.tonal,
    paddingHorizontal: spacing.md,
    fontFamily: fontFamily.regular,
    fontSize: 14,
    color: colors.text.primary,
    fontVariant: ['tabular-nums'],
  },
  customDayInputError: {
    borderColor: colors.status.error.DEFAULT,
  },
  tzChip: {
    minHeight: 44,
    paddingHorizontal: spacing.md,
    borderRadius: radii.pill,
    backgroundColor: colors.surface.tonal,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tzChipSelected: {
    backgroundColor: colors.primary.DEFAULT,
  },
  tzChipText: {
    fontFamily: fontFamily.semiBold,
    fontSize: 13,
    color: colors.text.primary,
  },
  tzChipTextSelected: {
    color: colors.text.inverted,
  },
  linkCard: {
    overflow: 'hidden',
  },
  linkCardInner: {
    paddingHorizontal: spacing.lg,
  },
  linkIconWrap: {
    width: 36,
    height: 36,
    borderRadius: radii.sm,
    backgroundColor: '#F3F3F6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: {
    opacity: 0.78,
  },
});
