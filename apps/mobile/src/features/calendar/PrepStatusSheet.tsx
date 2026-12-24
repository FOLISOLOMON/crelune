import { useEffect, useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {
  BIRTHDAY_PREP_STATUSES,
  birthdayPrepStatusUpdateSchema,
  type BirthdayCalendarMemberItem,
  type BirthdayPrepStatus,
  type BirthdayPrepStatusUpdateInput,
} from '@crelune/shared';
import * as Haptics from 'expo-haptics';
import { Check, X } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { StatusBanner } from '@/components/ui/StatusBanner';
import { StatusChip } from '@/components/ui/StatusChip';
import { TextField } from '@/components/ui/TextField';
import { getBirthdayPrepStatusMeta } from '@/theme/status-tones';
import { colors, fontFamily, radii, spacing, touchTarget, typography } from '@/theme/tokens';

const PREP_STATUS_DESCRIPTIONS: Record<BirthdayPrepStatus, string> = {
  UPCOMING: 'Scheduled on the calendar; preparation has not started yet.',
  PREPARATION_PENDING: 'Needs portrait confirmation or flyer brief kickoff.',
  DESIGN_IN_PROGRESS: 'Artwork is actively being prepared in studio.',
  AWAITING_APPROVAL: 'Draft or export is ready for owner review.',
  PUBLISHED: 'Explicitly shared or posted — never inferred from export.',
  SKIPPED: 'No birthday graphic planned for this year.',
};

const MAX_NOTES_LENGTH = 1000;

export interface PrepStatusSheetProps {
  visible: boolean;
  item: BirthdayCalendarMemberItem | null;
  isSubmitting: boolean;
  isOnline: boolean;
  errorMessage: string | null;
  onClose: () => void;
  onSubmit: (input: BirthdayPrepStatusUpdateInput) => void;
}

export function PrepStatusSheet({
  visible,
  item,
  isSubmitting,
  isOnline,
  errorMessage,
  onClose,
  onSubmit,
}: PrepStatusSheetProps) {
  const insets = useSafeAreaInsets();
  const [selectedStatus, setSelectedStatus] =
    useState<BirthdayPrepStatus>('UPCOMING');
  const [notes, setNotes] = useState('');
  const [notesError, setNotesError] = useState<string | null>(null);

  useEffect(() => {
    if (visible && item) {
      setSelectedStatus(item.prepStatus);
      setNotes(item.prepNotes ?? '');
      setNotesError(null);
    }
  }, [visible, item]);

  const handleSave = () => {
    if (isSubmitting || !isOnline) return;

    const parsed = birthdayPrepStatusUpdateSchema.safeParse({
      status: selectedStatus,
      notes,
    });

    if (!parsed.success) {
      setNotesError(
        parsed.error.issues[0]?.message ??
          'Preparation notes must not exceed 1000 characters.'
      );
      return;
    }

    setNotesError(null);
    onSubmit(parsed.data);
  };

  const displayName = item ? item.preferredName || item.fullName : '';

  return (
    <Modal
      visible={visible && item !== null}
      transparent
      animationType="slide"
      statusBarTranslucent
      onRequestClose={() => {
        if (!isSubmitting) onClose();
      }}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.backdrop}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Close preparation status sheet"
          style={StyleSheet.absoluteFill}
          onPress={() => {
            if (!isSubmitting) onClose();
          }}
        />

        <View
          testID="prep-status-sheet"
          accessibilityViewIsModal
          style={[
            styles.sheet,
            { paddingBottom: Math.max(insets.bottom, spacing.lg) },
          ]}
        >
          <View style={styles.dragHandle} />
          {/* Sheet Header */}
          <View style={styles.header}>
            <View style={styles.headerText}>
              <Text accessibilityRole="header" style={typography.sectionTitle}>
                Update Birthday Prep
              </Text>
              {item ? (
                <Text style={typography.caption} numberOfLines={1}>
                  {displayName} · {item.targetYear} celebration
                </Text>
              ) : null}
            </View>
            <Pressable
              testID="prep-sheet-close-button"
              accessibilityRole="button"
              accessibilityLabel="Close"
              disabled={isSubmitting}
              onPress={onClose}
              style={({ pressed }) => [
                styles.closeButton,
                pressed && styles.pressed,
              ]}
            >
              <X size={20} color={colors.text.primary} />
            </Pressable>
          </View>

          <ScrollView
            bounces={false}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.scrollContent}
          >
            {!isOnline ? (
              <StatusBanner
                testID="prep-sheet-offline-banner"
                tone="warning"
                title="Offline mode"
                message="Reconnect to update birthday preparation status."
              />
            ) : null}

            {errorMessage ? (
              <StatusBanner
                testID="prep-sheet-error-banner"
                tone="error"
                title="Unable to save status"
                message={errorMessage}
              />
            ) : null}

            <View
              accessibilityRole="radiogroup"
              accessibilityLabel="Preparation workflow status"
              style={styles.statusList}
            >
              {BIRTHDAY_PREP_STATUSES.map((status) => {
                const meta = getBirthdayPrepStatusMeta(status);
                const selected = selectedStatus === status;
                return (
                  <Pressable
                    key={status}
                    testID={`prep-status-option-${status}`}
                    accessibilityRole="radio"
                    accessibilityLabel={meta.label}
                    accessibilityHint={PREP_STATUS_DESCRIPTIONS[status]}
                    accessibilityState={{ checked: selected, disabled: isSubmitting }}
                    disabled={isSubmitting}
                    onPress={() => {
                      void Haptics.selectionAsync().catch(() => {});
                      setSelectedStatus(status);
                    }}
                    style={({ pressed }) => [
                      styles.statusOption,
                      selected && styles.statusOptionSelected,
                      pressed && styles.pressed,
                    ]}
                  >
                    <View style={styles.statusOptionBody}>
                      <StatusChip label={meta.label} tone={meta.tone} />
                      <Text style={styles.statusDescription}>
                        {PREP_STATUS_DESCRIPTIONS[status]}
                      </Text>
                    </View>
                    <View
                      style={[
                        styles.radioCircle,
                        selected && styles.radioCircleSelected,
                      ]}
                    >
                      {selected ? (
                        <Check size={14} color={colors.text.inverted} />
                      ) : null}
                    </View>
                  </Pressable>
                );
              })}
            </View>

            <TextField
              testID="prep-sheet-notes-input"
              label="Preparation Notes (optional)"
              multiline
              placeholder="Add portrait reminders, theme preferences, or handoff notes..."
              value={notes}
              onChangeText={(text) => {
                setNotes(text);
                if (notesError) setNotesError(null);
              }}
              editable={!isSubmitting}
              helperText={`${notes.length}/${MAX_NOTES_LENGTH} characters`}
              error={notesError}
            />
          </ScrollView>

          <View style={styles.footer}>
            <PrimaryButton
              testID="prep-sheet-cancel-button"
              label="Cancel"
              variant="secondary"
              disabled={isSubmitting}
              onPress={onClose}
              style={styles.footerButton}
            />
            <PrimaryButton
              testID="prep-sheet-save-button"
              label="Save Status"
              variant="primary"
              isLoading={isSubmitting}
              disabled={!isOnline || isSubmitting}
              onPress={handleSave}
              style={styles.footerButton}
            />
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(24, 23, 31, 0.48)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: colors.surface.DEFAULT,
    borderTopLeftRadius: radii.xl,
    borderTopRightRadius: radii.xl,
    maxHeight: '88%',
    overflow: 'hidden',
  },
  dragHandle: {
    width: 36,
    height: 4,
    borderRadius: radii.pill,
    backgroundColor: '#DDDCE3',
    alignSelf: 'center',
    marginTop: spacing.sm,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingLeft: spacing.xl,
    paddingRight: spacing.md,
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F0F5',
    gap: spacing.sm,
  },
  headerText: {
    flex: 1,
    gap: 2,
  },
  closeButton: {
    width: 38,
    height: 38,
    borderRadius: radii.pill,
    backgroundColor: colors.surface.tonal,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollContent: {
    padding: spacing.xl,
    gap: spacing.md,
  },
  statusList: {
    gap: spacing.sm,
  },
  statusOption: {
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
  statusOptionSelected: {
    borderColor: colors.primary.DEFAULT,
    backgroundColor: colors.primary.light,
  },
  statusOptionBody: {
    flex: 1,
    gap: 4,
  },
  statusDescription: {
    fontFamily: fontFamily.regular,
    fontSize: 12,
    lineHeight: 17,
    color: colors.text.secondary,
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
  radioCircleSelected: {
    backgroundColor: colors.primary.DEFAULT,
    borderColor: colors.primary.DEFAULT,
  },
  footer: {
    flexDirection: 'row',
    gap: spacing.sm,
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.md,
    borderTopWidth: 1,
    borderTopColor: '#F1F0F5',
  },
  footerButton: {
    flex: 1,
  },
  pressed: {
    opacity: 0.78,
  },
});
