import { useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { getDaysInMonth } from '@crelune/shared';
import { Calendar, X } from 'lucide-react-native';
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

const MONTH_SHORT = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
] as const;

export interface BirthdayDateSelectorProps {
  birthMonth: number | null;
  birthDay: number | null;
  birthYearText: string;
  onChangeMonth: (month: number | null) => void;
  onChangeDay: (day: number | null) => void;
  onChangeYearText: (yearText: string) => void;
  onClear: () => void;
  error?: string | null;
  disabled?: boolean;
  testIDPrefix?: string;
}

/**
 * Date-only civil birthday selector supporting month + day WITHOUT requiring a birth year.
 * Allows February 29 when birth year is unknown or a leap year (`getDaysInMonth`).
 */
export function BirthdayDateSelector({
  birthMonth,
  birthDay,
  birthYearText,
  onChangeMonth,
  onChangeDay,
  onChangeYearText,
  onClear,
  error,
  disabled = false,
  testIDPrefix = 'birthday-selector',
}: BirthdayDateSelectorProps) {
  const [monthModalVisible, setMonthModalVisible] = useState(false);
  const [dayModalVisible, setDayModalVisible] = useState(false);
  const [yearFocused, setYearFocused] = useState(false);

  const parsedYear =
    /^\d{4}$/.test(birthYearText.trim()) ? Number(birthYearText.trim()) : null;
  const maxDayForMonth = birthMonth
    ? getDaysInMonth(birthMonth, parsedYear)
    : 31;
  const hasAnyValue =
    birthMonth !== null || birthDay !== null || birthYearText.trim().length > 0;

  return (
    <FormField
      label="Birthday (date-only)"
      helperText="Birth year is optional — leave blank if unknown. Feb 29 is supported without a year."
      error={error}
    >
      <View style={styles.selectorStack}>
        <View style={styles.row}>
          <Pressable
            testID={`${testIDPrefix}-month`}
            accessibilityRole="button"
            accessibilityLabel={
              birthMonth
                ? `Birth month: ${MONTH_NAMES[birthMonth - 1]}`
                : 'Select birth month'
            }
            disabled={disabled}
            onPress={() => setMonthModalVisible(true)}
            style={({ pressed }) => [
              styles.selectBox,
              styles.monthBox,
              Boolean(error) && styles.errorBorder,
              pressed && styles.pressed,
              disabled && styles.disabled,
            ]}
          >
            <Calendar size={16} color={colors.primary.DEFAULT} />
            <Text
              style={[
                styles.selectText,
                !birthMonth && styles.placeholderText,
              ]}
              numberOfLines={1}
            >
              {birthMonth ? MONTH_NAMES[birthMonth - 1] : 'Month'}
            </Text>
          </Pressable>

          <Pressable
            testID={`${testIDPrefix}-day`}
            accessibilityRole="button"
            accessibilityLabel={
              birthDay ? `Birth day: ${birthDay}` : 'Select birth day'
            }
            disabled={disabled}
            onPress={() => setDayModalVisible(true)}
            style={({ pressed }) => [
              styles.selectBox,
              styles.dayBox,
              Boolean(error) && styles.errorBorder,
              pressed && styles.pressed,
              disabled && styles.disabled,
            ]}
          >
            <Text
              style={[
                styles.selectText,
                styles.tabular,
                !birthDay && styles.placeholderText,
              ]}
              numberOfLines={1}
            >
              {birthDay ? String(birthDay) : 'Day'}
            </Text>
          </Pressable>
        </View>

        <TextInput
          testID={`${testIDPrefix}-year`}
          accessibilityLabel="Birth year (optional)"
          keyboardType="number-pad"
          maxLength={4}
          editable={!disabled}
          placeholder="Birth year (optional, YYYY)"
          placeholderTextColor={colors.text.secondary}
          value={birthYearText}
          onChangeText={(text) => onChangeYearText(text.replace(/[^0-9]/g, ''))}
          onFocus={() => setYearFocused(true)}
          onBlur={() => setYearFocused(false)}
          style={[
            styles.yearInput,
            yearFocused && styles.focusedBorder,
            Boolean(error) && styles.errorBorder,
            disabled && styles.disabled,
          ]}
        />
      </View>

      {hasAnyValue && !disabled ? (
        <Pressable
          testID={`${testIDPrefix}-clear`}
          accessibilityRole="button"
          accessibilityLabel="Clear birthday"
          onPress={onClear}
          hitSlop={8}
          style={styles.clearLink}
        >
          <X size={14} color={colors.text.secondary} />
          <Text style={styles.clearText}>Clear birthday</Text>
        </Pressable>
      ) : null}

      {/* Month Picker Modal */}
      <Modal
        visible={monthModalVisible}
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={() => setMonthModalVisible(false)}
      >
        <View style={styles.modalBackdrop}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Close month picker"
            style={StyleSheet.absoluteFill}
            onPress={() => setMonthModalVisible(false)}
          />
          <View style={styles.modalCard} accessibilityViewIsModal>
            <Text accessibilityRole="header" style={typography.sectionTitle}>
              Select Birth Month
            </Text>
            <View style={styles.monthGrid}>
              {MONTH_SHORT.map((label, idx) => {
                const monthNumber = idx + 1;
                const selected = birthMonth === monthNumber;
                return (
                  <Pressable
                    key={label}
                    testID={`${testIDPrefix}-month-option-${monthNumber}`}
                    accessibilityRole="button"
                    accessibilityLabel={MONTH_NAMES[idx]}
                    accessibilityState={{ selected }}
                    onPress={() => {
                      onChangeMonth(monthNumber);
                      setMonthModalVisible(false);
                      if (birthDay === null) {
                        setDayModalVisible(true);
                      }
                    }}
                    style={[
                      styles.gridCell,
                      styles.monthCell,
                      selected && styles.gridCellSelected,
                    ]}
                  >
                    <Text
                      style={[
                        styles.gridCellText,
                        selected && styles.gridCellTextSelected,
                      ]}
                    >
                      {label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
            <PrimaryButton
              label="Close"
              variant="secondary"
              onPress={() => setMonthModalVisible(false)}
            />
          </View>
        </View>
      </Modal>

      {/* Day Picker Modal */}
      <Modal
        visible={dayModalVisible}
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={() => setDayModalVisible(false)}
      >
        <View style={styles.modalBackdrop}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Close day picker"
            style={StyleSheet.absoluteFill}
            onPress={() => setDayModalVisible(false)}
          />
          <View style={styles.modalCard} accessibilityViewIsModal>
            <Text accessibilityRole="header" style={typography.sectionTitle}>
              Select Birth Day
              {birthMonth ? ` (${MONTH_NAMES[birthMonth - 1]})` : ''}
            </Text>
            <ScrollView bounces={false} style={styles.dayScroll}>
              <View style={styles.dayGrid}>
                {Array.from({ length: maxDayForMonth }, (_, idx) => {
                  const dayNumber = idx + 1;
                  const selected = birthDay === dayNumber;
                  return (
                    <Pressable
                      key={dayNumber}
                      testID={`${testIDPrefix}-day-option-${dayNumber}`}
                      accessibilityRole="button"
                      accessibilityLabel={`Day ${dayNumber}`}
                      accessibilityState={{ selected }}
                      onPress={() => {
                        onChangeDay(dayNumber);
                        setDayModalVisible(false);
                      }}
                      style={[
                        styles.gridCell,
                        styles.dayCell,
                        selected && styles.gridCellSelected,
                      ]}
                    >
                      <Text
                        style={[
                          styles.gridCellText,
                          styles.tabular,
                          selected && styles.gridCellTextSelected,
                        ]}
                      >
                        {dayNumber}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </ScrollView>
            <PrimaryButton
              label="Close"
              variant="secondary"
              onPress={() => setDayModalVisible(false)}
            />
          </View>
        </View>
      </Modal>
    </FormField>
  );
}

const styles = StyleSheet.create({
  selectorStack: {
    gap: spacing.sm,
  },
  row: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  selectBox: {
    minHeight: touchTarget.min,
    borderWidth: 1.5,
    borderColor: 'transparent',
    borderRadius: radii.md,
    backgroundColor: colors.surface.tonal,
    paddingHorizontal: spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  monthBox: {
    flex: 1.45,
  },
  dayBox: {
    flex: 0.85,
    justifyContent: 'center',
  },
  yearInput: {
    minHeight: touchTarget.min,
    borderWidth: 1.5,
    borderColor: 'transparent',
    borderRadius: radii.md,
    backgroundColor: colors.surface.tonal,
    paddingHorizontal: spacing.lg,
    fontFamily: fontFamily.regular,
    fontSize: 14,
    color: colors.text.primary,
    fontVariant: ['tabular-nums'],
  },
  focusedBorder: {
    borderColor: colors.border.focus,
    backgroundColor: colors.surface.DEFAULT,
  },
  errorBorder: {
    borderColor: colors.status.error.DEFAULT,
    backgroundColor: colors.surface.DEFAULT,
  },
  selectText: {
    fontFamily: fontFamily.regular,
    fontSize: 14,
    color: colors.text.primary,
    flexShrink: 1,
  },
  placeholderText: {
    color: colors.text.secondary,
  },
  tabular: {
    fontVariant: ['tabular-nums'],
  },
  pressed: {
    opacity: 0.8,
  },
  disabled: {
    opacity: 0.6,
  },
  clearLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    alignSelf: 'flex-start',
    paddingVertical: 4,
  },
  clearText: {
    fontFamily: fontFamily.medium,
    fontSize: 12,
    color: colors.text.secondary,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(24, 23, 31, 0.48)',
    justifyContent: 'center',
    padding: spacing.xl,
  },
  modalCard: {
    backgroundColor: colors.surface.DEFAULT,
    borderRadius: 26,
    padding: spacing.xl,
    gap: spacing.md,
    maxHeight: '80%',
    ...shadows.md,
  },
  monthGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  dayScroll: {
    maxHeight: 320,
  },
  dayGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  gridCell: {
    minHeight: touchTarget.min,
    borderRadius: radii.md,
    backgroundColor: colors.surface.tonal,
    alignItems: 'center',
    justifyContent: 'center',
  },
  monthCell: {
    width: '30.5%',
    flexGrow: 1,
  },
  dayCell: {
    width: '18%',
    flexGrow: 1,
  },
  gridCellSelected: {
    backgroundColor: colors.primary.DEFAULT,
  },
  gridCellText: {
    fontFamily: fontFamily.medium,
    fontSize: 14,
    color: colors.text.primary,
  },
  gridCellTextSelected: {
    fontFamily: fontFamily.semiBold,
    color: colors.text.inverted,
  },
});
