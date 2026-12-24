import { useMemo } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import type { BirthdayCalendarMemberItem } from '@crelune/shared';
import * as Haptics from 'expo-haptics';
import { ChevronLeft, ChevronRight } from 'lucide-react-native';
import { SurfaceCard } from '@/components/ui/SurfaceCard';
import {
  WEEKDAY_LABELS,
  buildMonthGridCells,
  chunkCalendarWeeks,
  formatCivilDateDisplay,
  formatMonthYearLabel,
  type CalendarDayCell,
} from '@/features/calendar/calendar-helpers';
import {
  colors,
  fontFamily,
  radii,
  spacing,
  touchTarget,
  typography,
} from '@/theme/tokens';

export interface MonthCalendarGridProps {
  year: number;
  month: number;
  todayIso: string | null;
  selectedDateIso: string | null;
  monthEntries: readonly BirthdayCalendarMemberItem[];
  isLoading?: boolean;
  onPrevMonth: () => void;
  onNextMonth: () => void;
  onJumpToday: () => void;
  onSelectDate: (isoDate: string | null) => void;
  testIDPrefix?: string;
}

function buildDayAccessibilityLabel(cell: CalendarDayCell): string {
  if (!cell.isoDate) return '';
  const dateText = formatCivilDateDisplay(cell.isoDate, { longMonth: true });
  const todayPart = cell.isToday ? ', today' : '';
  const count = cell.entries.length;
  const birthdayPart =
    count === 0
      ? ', no birthdays'
      : count === 1
        ? ', 1 birthday'
        : `, ${count} birthdays`;
  return `${dateText}${todayPart}${birthdayPart}`;
}

export function MonthCalendarGrid({
  year,
  month,
  todayIso,
  selectedDateIso,
  monthEntries,
  isLoading = false,
  onPrevMonth,
  onNextMonth,
  onJumpToday,
  onSelectDate,
  testIDPrefix = 'calendar',
}: MonthCalendarGridProps) {
  const weeks = useMemo(() => {
    const cells = buildMonthGridCells({
      year,
      month,
      todayIso,
      monthEntries,
    });
    return chunkCalendarWeeks(cells);
  }, [year, month, todayIso, monthEntries]);

  const monthLabel = formatMonthYearLabel(year, month);
  const totalInMonth = monthEntries.length;

  return (
    <SurfaceCard testID={`${testIDPrefix}-month-grid`} style={styles.card}>
      {/* Month Navigation Row */}
      <View style={styles.navRow}>
        <Pressable
          testID={`${testIDPrefix}-prev-month`}
          accessibilityRole="button"
          accessibilityLabel="Previous month"
          accessibilityHint="Show the previous calendar month"
          onPress={() => {
            void Haptics.selectionAsync().catch(() => {});
            onPrevMonth();
          }}
          style={({ pressed }) => [
            styles.navIconButton,
            pressed && styles.pressed,
          ]}
        >
          <ChevronLeft size={20} color={colors.text.primary} />
        </Pressable>

        <View style={styles.monthTitleWrap}>
          <Text
            testID={`${testIDPrefix}-month-label`}
            accessibilityRole="header"
            style={typography.sectionTitle}
            numberOfLines={1}
          >
            {monthLabel}
          </Text>
          {isLoading ? (
            <ActivityIndicator size="small" color={colors.primary.DEFAULT} />
          ) : null}
        </View>

        <Pressable
          testID={`${testIDPrefix}-next-month`}
          accessibilityRole="button"
          accessibilityLabel="Next month"
          accessibilityHint="Show the next calendar month"
          onPress={() => {
            void Haptics.selectionAsync().catch(() => {});
            onNextMonth();
          }}
          style={({ pressed }) => [
            styles.navIconButton,
            pressed && styles.pressed,
          ]}
        >
          <ChevronRight size={20} color={colors.text.primary} />
        </Pressable>
      </View>

      {/* Weekday Header */}
      <View style={styles.weekdayRow}>
        {WEEKDAY_LABELS.map((label) => (
          <View key={label} style={styles.weekdayCell}>
            <Text style={styles.weekdayText}>{label}</Text>
          </View>
        ))}
      </View>

      {/* Calendar Week Rows */}
      <View style={styles.gridRows}>
        {weeks.map((week, weekIdx) => (
          <View key={`week-${year}-${month}-${weekIdx}`} style={styles.weekRow}>
            {week.map((cell) => {
              if (cell.isPadding || !cell.isoDate || cell.day === null) {
                return (
                  <View
                    key={cell.key}
                    accessible={false}
                    style={styles.cellSlot}
                  />
                );
              }

              const isoDate = cell.isoDate;
              const isSelected = selectedDateIso === isoDate;
              const birthdayCount = cell.entries.length;
              const hasBirthdays = birthdayCount > 0;

              return (
                <Pressable
                  key={cell.key}
                  testID={`${testIDPrefix}-day-${isoDate}`}
                  accessibilityRole="button"
                  accessibilityLabel={buildDayAccessibilityLabel(cell)}
                  accessibilityHint={
                    isSelected
                      ? 'Double tap to clear selected day'
                      : 'Double tap to view birthdays on this day'
                  }
                  accessibilityState={{ selected: isSelected }}
                  onPress={() => {
                    void Haptics.selectionAsync().catch(() => {});
                    onSelectDate(isSelected ? null : isoDate);
                  }}
                  style={({ pressed }) => [
                    styles.cellSlot,
                    styles.dayCell,
                    cell.isToday && !isSelected && styles.dayCellToday,
                    hasBirthdays &&
                      !isSelected &&
                      !cell.isToday &&
                      styles.dayCellHasBirthday,
                    isSelected && styles.dayCellSelected,
                    pressed && styles.pressed,
                  ]}
                >
                  <Text
                    style={[
                      styles.dayNumber,
                      cell.isToday && !isSelected && styles.dayNumberToday,
                      isSelected && styles.dayNumberSelected,
                    ]}
                  >
                    {cell.day}
                  </Text>

                  {hasBirthdays ? (
                    <View
                      testID={`${testIDPrefix}-day-marker-${isoDate}`}
                      style={styles.indicatorRow}
                    >
                      <View
                        style={[
                          styles.dot,
                          isSelected ? styles.dotSelected : styles.dotDefault,
                        ]}
                      />
                      <Text
                        testID={`${testIDPrefix}-day-count-${isoDate}`}
                        style={[
                          styles.countText,
                          isSelected
                            ? styles.countTextSelected
                            : styles.countTextDefault,
                        ]}
                      >
                        {birthdayCount}
                      </Text>
                    </View>
                  ) : (
                    <View style={styles.indicatorSpacer} />
                  )}
                </Pressable>
              );
            })}
          </View>
        ))}
      </View>

      {/* Compact Legend, Count & Today Reset */}
      <View style={styles.legendRow}>
        <View style={styles.legendLeft}>
          <View style={styles.legendItem}>
            <View style={[styles.legendSwatch, styles.legendTodaySwatch]} />
            <Text style={typography.caption}>Today</Text>
          </View>
          <View style={styles.legendItem}>
            <View style={[styles.dot, styles.dotDefault]} />
            <Text style={typography.caption}>
              {totalInMonth === 0
                ? '0 birthdays'
                : `${totalInMonth} birthday${totalInMonth === 1 ? '' : 's'}`}
            </Text>
          </View>
        </View>
        <Pressable
          testID={`${testIDPrefix}-today-button`}
          accessibilityRole="button"
          accessibilityLabel="Today"
          accessibilityHint="Return the calendar to the current month"
          onPress={() => {
            void Haptics.selectionAsync().catch(() => {});
            onJumpToday();
          }}
          style={({ pressed }) => [
            styles.todayResetButton,
            pressed && styles.pressed,
          ]}
        >
          <Text style={styles.todayResetText}>Today</Text>
        </Pressable>
      </View>
    </SurfaceCard>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: spacing.sm + 2,
    padding: spacing.lg,
    borderRadius: radii.xl - 4,
  },
  navRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.xs,
  },
  navIconButton: {
    width: 38,
    height: 38,
    borderRadius: radii.pill,
    backgroundColor: colors.surface.tonal,
    alignItems: 'center',
    justifyContent: 'center',
  },
  monthTitleWrap: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
  },
  todayResetButton: {
    minHeight: 34,
    minWidth: 64,
    paddingHorizontal: spacing.md,
    borderRadius: radii.pill,
    backgroundColor: colors.primary.light,
    alignItems: 'center',
    justifyContent: 'center',
  },
  todayResetText: {
    fontFamily: fontFamily.semiBold,
    fontSize: 12,
    color: colors.primary.DEFAULT,
  },
  weekdayRow: {
    flexDirection: 'row',
    borderBottomWidth: 1,
    borderBottomColor: '#F1F0F5',
    paddingBottom: spacing.xs,
  },
  weekdayCell: {
    flex: 1,
    alignItems: 'center',
  },
  weekdayText: {
    fontFamily: fontFamily.semiBold,
    fontSize: 11,
    color: colors.text.secondary,
    textTransform: 'uppercase',
  },
  gridRows: {
    gap: 4,
  },
  weekRow: {
    flexDirection: 'row',
    gap: 4,
  },
  cellSlot: {
    flex: 1,
    minHeight: touchTarget.min,
  },
  dayCell: {
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 4,
    paddingHorizontal: 2,
  },
  dayCellToday: {
    backgroundColor: colors.primary.light,
  },
  dayCellHasBirthday: {
    backgroundColor: colors.surface.tonal,
  },
  dayCellSelected: {
    backgroundColor: colors.primary.DEFAULT,
  },
  dayNumber: {
    fontFamily: fontFamily.medium,
    fontSize: 14,
    color: colors.text.primary,
    fontVariant: ['tabular-nums'],
  },
  dayNumberToday: {
    fontFamily: fontFamily.bold,
    color: colors.primary.DEFAULT,
  },
  dayNumberSelected: {
    fontFamily: fontFamily.bold,
    color: colors.text.inverted,
  },
  indicatorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
    marginTop: 2,
  },
  indicatorSpacer: {
    height: 14,
    marginTop: 2,
  },
  dot: {
    width: 5,
    height: 5,
    borderRadius: radii.pill,
  },
  dotDefault: {
    backgroundColor: colors.primary.DEFAULT,
  },
  dotSelected: {
    backgroundColor: colors.text.inverted,
  },
  countText: {
    fontFamily: fontFamily.bold,
    fontSize: 10,
    lineHeight: 12,
    fontVariant: ['tabular-nums'],
  },
  countTextDefault: {
    color: colors.primary.DEFAULT,
  },
  countTextSelected: {
    color: colors.text.inverted,
  },
  legendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    paddingTop: spacing.xs,
    borderTopWidth: 1,
    borderTopColor: '#F1F0F5',
  },
  legendLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: spacing.md,
    flex: 1,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  legendSwatch: {
    width: 10,
    height: 10,
    borderRadius: radii.pill,
  },
  legendTodaySwatch: {
    backgroundColor: colors.primary.light,
  },
  pressed: {
    opacity: 0.78,
  },
});
