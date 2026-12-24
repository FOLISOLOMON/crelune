import { useMemo, useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import {
  DEFAULT_TIMEZONE,
  addCalendarDays,
  formatCivilDateIso,
  getDaysInMonth,
  getTodayCivilDate,
  parseCivilDateIso,
  type CivilDate,
} from '@crelune/shared';
import { Calendar, ChevronLeft, ChevronRight, X } from 'lucide-react-native';
import { FormField } from '@/components/ui/FormField';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import {
  colors,
  fontFamily,
  radii,
  shadows,
  spacing,
  touchTarget,
  typography,
} from '@/theme/tokens';

const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
] as const;

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

function getFirstWeekdayOfMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month - 1, 1)).getUTCDay();
}

export interface CivilDateSelectorProps {
  label: string;
  value: string; // '' or 'YYYY-MM-DD'
  onChange: (isoDate: string) => void;
  timezone?: string;
  helperText?: string;
  error?: string | null;
  disabled?: boolean;
  testID?: string;
}

/**
 * Pure React Native civil date selector outputting strict `YYYY-MM-DD` strings
 * without host-timezone shifting. Zero external date-picker dependencies.
 */
export function CivilDateSelector({
  label,
  value,
  onChange,
  timezone = DEFAULT_TIMEZONE,
  helperText,
  error,
  disabled = false,
  testID = 'civil-date-selector',
}: CivilDateSelectorProps) {
  const today: CivilDate = useMemo(() => {
    try {
      return getTodayCivilDate(timezone);
    } catch {
      return getTodayCivilDate(DEFAULT_TIMEZONE);
    }
  }, [timezone]);

  const parsedValue = useMemo(() => {
    if (!value.trim()) return null;
    try {
      return parseCivilDateIso(value);
    } catch {
      return null;
    }
  }, [value]);

  const [modalVisible, setModalVisible] = useState(false);
  const [viewYear, setViewYear] = useState(parsedValue?.year ?? today.year);
  const [viewMonth, setViewMonth] = useState(parsedValue?.month ?? today.month);

  const openModal = () => {
    const base = parsedValue ?? today;
    setViewYear(base.year);
    setViewMonth(base.month);
    setModalVisible(true);
  };

  const stepMonth = (delta: -1 | 1) => {
    const next = viewMonth + delta;
    if (next < 1) {
      setViewMonth(12);
      setViewYear((y) => y - 1);
    } else if (next > 12) {
      setViewMonth(1);
      setViewYear((y) => y + 1);
    } else {
      setViewMonth(next);
    }
  };

  const daysInMonth = getDaysInMonth(viewMonth, viewYear);
  const startOffset = getFirstWeekdayOfMonth(viewYear, viewMonth);

  const quickDates = useMemo(
    () => [
      { label: 'Tomorrow', iso: formatCivilDateIso(addCalendarDays(today, 1)) },
      { label: '+3 days', iso: formatCivilDateIso(addCalendarDays(today, 3)) },
      { label: '+7 days', iso: formatCivilDateIso(addCalendarDays(today, 7)) },
    ],
    [today]
  );

  return (
    <FormField label={label} helperText={helperText} error={error}>
      <View style={styles.inputRow}>
        <Pressable
          testID={testID}
          accessibilityRole="button"
          accessibilityLabel={
            value ? `${label}: ${value}` : `Choose ${label}`
          }
          disabled={disabled}
          onPress={openModal}
          style={({ pressed }) => [
            styles.trigger,
            Boolean(error) && styles.errorBorder,
            pressed && styles.pressed,
            disabled && styles.disabled,
          ]}
        >
          <Calendar size={17} color={colors.primary.DEFAULT} />
          <Text
            style={[
              styles.triggerText,
              !value && styles.placeholder,
            ]}
          >
            {value || 'Select YYYY-MM-DD (optional)'}
          </Text>
        </Pressable>
        {value && !disabled ? (
          <Pressable
            testID={`${testID}-clear`}
            accessibilityRole="button"
            accessibilityLabel={`Clear ${label}`}
            onPress={() => onChange('')}
            style={styles.clearBtn}
          >
            <X size={16} color={colors.text.secondary} />
          </Pressable>
        ) : null}
      </View>

      {!disabled ? (
        <View style={styles.quickRow}>
          {quickDates.map((chip) => {
            const active = value === chip.iso;
            return (
              <Pressable
                key={chip.label}
                testID={`${testID}-quick-${chip.label.replace(/\s+/g, '')}`}
                accessibilityRole="button"
                accessibilityLabel={`Set ${label} to ${chip.label} (${chip.iso})`}
                accessibilityState={{ selected: active }}
                onPress={() => onChange(chip.iso)}
                style={[styles.quickChip, active && styles.quickChipActive]}
              >
                <Text
                  style={[
                    styles.quickChipText,
                    active && styles.quickChipTextActive,
                  ]}
                >
                  {chip.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      ) : null}

      <Modal
        visible={modalVisible}
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={() => setModalVisible(false)}
      >
        <View style={styles.modalBackdrop}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Close date picker"
            style={StyleSheet.absoluteFill}
            onPress={() => setModalVisible(false)}
          />
          <View style={styles.modalCard} accessibilityViewIsModal>
            <View style={styles.monthBar}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Previous month"
                onPress={() => stepMonth(-1)}
                style={styles.navIconBtn}
              >
                <ChevronLeft size={20} color={colors.text.primary} />
              </Pressable>
              <Text style={typography.sectionTitle}>
                {MONTH_NAMES[viewMonth - 1]} {viewYear}
              </Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Next month"
                onPress={() => stepMonth(1)}
                style={styles.navIconBtn}
              >
                <ChevronRight size={20} color={colors.text.primary} />
              </Pressable>
            </View>

            <View style={styles.weekdayRow}>
              {WEEKDAYS.map((day) => (
                <Text key={day} style={styles.weekdayLabel}>
                  {day}
                </Text>
              ))}
            </View>

            <View style={styles.daysGrid}>
              {Array.from({ length: startOffset }).map((_, i) => (
                <View key={`pad-${i}`} style={styles.dayCellSlot} />
              ))}
              {Array.from({ length: daysInMonth }, (_, i) => {
                const day = i + 1;
                const iso = formatCivilDateIso({
                  year: viewYear,
                  month: viewMonth,
                  day,
                });
                const selected = value === iso;
                return (
                  <Pressable
                    key={iso}
                    testID={`${testID}-day-${iso}`}
                    accessibilityRole="button"
                    accessibilityLabel={iso}
                    accessibilityState={{ selected }}
                    onPress={() => {
                      onChange(iso);
                      setModalVisible(false);
                    }}
                    style={[
                      styles.dayCellSlot,
                      styles.dayCell,
                      selected && styles.dayCellSelected,
                    ]}
                  >
                    <Text
                      style={[
                        styles.dayCellText,
                        selected && styles.dayCellTextSelected,
                      ]}
                    >
                      {day}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <PrimaryButton
              label="Close"
              variant="secondary"
              onPress={() => setModalVisible(false)}
            />
          </View>
        </View>
      </Modal>
    </FormField>
  );
}

const styles = StyleSheet.create({
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  trigger: {
    flex: 1,
    minHeight: touchTarget.min,
    borderWidth: 1.5,
    borderColor: 'transparent',
    borderRadius: radii.md,
    backgroundColor: colors.surface.tonal,
    paddingHorizontal: spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  triggerText: {
    fontFamily: fontFamily.regular,
    fontSize: 14,
    color: colors.text.primary,
    fontVariant: ['tabular-nums'],
  },
  placeholder: {
    color: colors.text.secondary,
  },
  errorBorder: {
    borderColor: colors.status.error.DEFAULT,
    backgroundColor: colors.surface.DEFAULT,
  },
  clearBtn: {
    width: touchTarget.min,
    height: touchTarget.min,
    borderRadius: radii.pill,
    backgroundColor: colors.surface.tonal,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
    marginTop: spacing.xs,
  },
  quickChip: {
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    borderRadius: radii.pill,
    backgroundColor: colors.surface.muted,
  },
  quickChipActive: {
    backgroundColor: colors.primary.DEFAULT,
  },
  quickChipText: {
    fontFamily: fontFamily.medium,
    fontSize: 12,
    color: colors.text.primary,
  },
  quickChipTextActive: {
    fontFamily: fontFamily.semiBold,
    color: colors.text.inverted,
  },
  pressed: {
    opacity: 0.8,
  },
  disabled: {
    opacity: 0.6,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(36, 33, 43, 0.48)',
    justifyContent: 'center',
    padding: spacing.lg,
  },
  modalCard: {
    backgroundColor: colors.surface.DEFAULT,
    borderRadius: 26,
    padding: spacing.xl,
    gap: spacing.md,
    ...shadows.md,
  },
  monthBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  navIconBtn: {
    width: touchTarget.min,
    height: touchTarget.min,
    alignItems: 'center',
    justifyContent: 'center',
  },
  weekdayRow: {
    flexDirection: 'row',
  },
  weekdayLabel: {
    width: '14.28%',
    textAlign: 'center',
    fontFamily: fontFamily.semiBold,
    fontSize: 11,
    color: colors.text.secondary,
  },
  daysGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  dayCellSlot: {
    width: '14.28%',
    aspectRatio: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayCell: {
    borderRadius: radii.pill,
  },
  dayCellSelected: {
    backgroundColor: colors.primary.DEFAULT,
  },
  dayCellText: {
    fontFamily: fontFamily.medium,
    fontSize: 14,
    color: colors.text.primary,
    fontVariant: ['tabular-nums'],
  },
  dayCellTextSelected: {
    fontFamily: fontFamily.semiBold,
    color: colors.text.inverted,
  },
});
