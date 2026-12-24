import { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {
  DEFAULT_TIMEZONE,
  EVENT_CATEGORIES,
  EVENT_CATEGORY_LABELS,
  createEventSchema,
  type CreateEventInput,
  type EventCategory,
} from '@crelune/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { type Href, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { invalidateAfterEventMutation } from '@/api/cache-invalidation';
import { mobileApiClient } from '@/auth/runtime';
import { CivilDateSelector } from '@/components/ui/CivilDateSelector';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { StatusBanner } from '@/components/ui/StatusBanner';
import { SurfaceCard } from '@/components/ui/SurfaceCard';
import { TextField } from '@/components/ui/TextField';
import { describeOperationalError } from '@/features/more/notification-formatters';
import { useSafeTopEdges } from '@/hooks/useSafeTopEdges';
import { useAuth } from '@/providers/AuthProvider';
import { useNetworkStatus } from '@/providers/NetworkProvider';
import {
  colors,
  fontFamily,
  radii,
  spacing,
  touchTarget,
  typography,
} from '@/theme/tokens';

export default function NewEventScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const safeTopEdges = useSafeTopEdges();
  const { user } = useAuth();
  const { isOnline } = useNetworkStatus();

  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<EventCategory>('SPECIAL_PROGRAMME');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [startTime, setStartTime] = useState('');
  const [location, setLocation] = useState('');
  const [theme, setTheme] = useState('');
  const [description, setDescription] = useState('');
  const [notes, setNotes] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const createMutation = useMutation({
    mutationFn: (payload: CreateEventInput) => mobileApiClient.createEvent(payload),
    onSuccess: async (res) => {
      await invalidateAfterEventMutation(queryClient, res.event.id);
      router.replace(`/events/${res.event.id}` as Href);
    },
    onError: (err) => {
      setFormError(
        describeOperationalError(
          err,
          isOnline,
          'Unable to create event right now.'
        )
      );
    },
  });

  const handleSubmit = () => {
    setFormError(null);
    const parsed = createEventSchema.safeParse({
      title,
      category,
      status: 'UPCOMING',
      startDate,
      endDate: endDate.trim() || null,
      startTime: startTime.trim() || null,
      location: location.trim() || null,
      theme: theme.trim() || null,
      description: description.trim() || null,
      notes: notes.trim() || null,
    });

    if (!parsed.success) {
      setFormError(
        parsed.error.issues[0]?.message ?? 'Please review your event details.'
      );
      return;
    }

    createMutation.mutate(parsed.data);
  };

  const activeTimezone = user?.timezone ?? DEFAULT_TIMEZONE;

  return (
    <SafeAreaView style={styles.safeArea} edges={safeTopEdges}>
      <ScreenHeader
        testID="new-event-header"
        title="New Event"
        subtitle="Schedule church service or programme"
        fallbackHref={'/events' as Href}
      />

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.flex}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {formError ? (
            <StatusBanner
              testID="new-event-error-banner"
              tone="error"
              message={formError}
              onDismiss={() => setFormError(null)}
            />
          ) : null}

          <SurfaceCard style={styles.card}>
            <TextField
              testID="new-event-title-input"
              label="Event Title"
              required
              placeholder="e.g. Easter Revival Convention"
              value={title}
              onChangeText={setTitle}
              editable={!createMutation.isPending}
            />

            <View style={styles.fieldBlock}>
              <Text style={typography.label}>Category</Text>
              <View style={styles.chipWrap}>
                {EVENT_CATEGORIES.map((cat) => {
                  const selected = category === cat;
                  return (
                    <Pressable
                      key={cat}
                      testID={`new-event-category-${cat}`}
                      accessibilityRole="button"
                      accessibilityState={{ selected }}
                      onPress={() => setCategory(cat)}
                      style={[
                        styles.categoryPill,
                        selected && styles.categoryPillSelected,
                      ]}
                    >
                      <Text
                        style={[
                          styles.categoryPillText,
                          selected && styles.categoryPillTextSelected,
                        ]}
                      >
                        {EVENT_CATEGORY_LABELS[cat]}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            <CivilDateSelector
              testID="new-event-start-date"
              label="Start Date"
              value={startDate}
              onChange={setStartDate}
              timezone={activeTimezone}
              disabled={createMutation.isPending}
            />

            <CivilDateSelector
              testID="new-event-end-date"
              label="End Date (optional)"
              value={endDate}
              onChange={setEndDate}
              timezone={activeTimezone}
              disabled={createMutation.isPending}
            />

            <TextField
              testID="new-event-time-input"
              label="Start Time (24-hour HH:MM, optional)"
              placeholder="09:30"
              value={startTime}
              onChangeText={setStartTime}
              editable={!createMutation.isPending}
            />

            <TextField
              testID="new-event-location-input"
              label="Location (optional)"
              placeholder="e.g. Main Auditorium"
              value={location}
              onChangeText={setLocation}
              editable={!createMutation.isPending}
            />

            <TextField
              testID="new-event-theme-input"
              label="Theme (optional)"
              placeholder="e.g. Walking in Light"
              value={theme}
              onChangeText={setTheme}
              editable={!createMutation.isPending}
            />

            <TextField
              testID="new-event-description-input"
              label="Description (optional)"
              multiline
              placeholder="Programme flow, guest speakers, or special sessions…"
              value={description}
              onChangeText={setDescription}
              editable={!createMutation.isPending}
            />

            <TextField
              testID="new-event-notes-input"
              label="Creative & Media Notes (optional)"
              multiline
              placeholder="Visual direction, projection notes, or print targets…"
              value={notes}
              onChangeText={setNotes}
              editable={!createMutation.isPending}
            />
          </SurfaceCard>

          <PrimaryButton
            testID="new-event-submit-button"
            label="Create Event"
            variant="primary"
            fullWidth
            isLoading={createMutation.isPending}
            disabled={!isOnline || createMutation.isPending}
            onPress={handleSubmit}
          />
        </ScrollView>
      </KeyboardAvoidingView>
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
  scrollContent: {
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.md,
    gap: spacing.lg,
    paddingBottom: spacing['3xl'],
  },
  card: {
    gap: spacing.md,
  },
  fieldBlock: {
    gap: spacing.xs,
  },
  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  categoryPill: {
    minHeight: Math.max(36, touchTarget.min - 10),
    paddingHorizontal: spacing.md,
    paddingVertical: 7,
    borderRadius: radii.pill,
    backgroundColor: colors.surface.tonal,
    justifyContent: 'center',
  },
  categoryPillSelected: {
    backgroundColor: colors.primary.DEFAULT,
  },
  categoryPillText: {
    fontFamily: fontFamily.medium,
    fontSize: 12,
    color: colors.text.primary,
  },
  categoryPillTextSelected: {
    fontFamily: fontFamily.semiBold,
    color: colors.text.inverted,
  },
});
