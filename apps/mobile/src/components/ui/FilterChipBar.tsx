import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { colors, fontFamily, radii, spacing, typography } from '@/theme/tokens';

export interface FilterChipOption<T extends string> {
  value: T;
  label: string;
  count?: number;
}

export interface FilterChipBarProps<T extends string> {
  options: readonly FilterChipOption<T>[];
  selectedValue: T;
  onSelect: (value: T) => void;
  testIDPrefix?: string;
  accessibilityLabel?: string;
  edgeBleed?: boolean;
}

export function FilterChipBar<T extends string>({
  options,
  selectedValue,
  onSelect,
  testIDPrefix,
  accessibilityLabel,
  edgeBleed = true,
}: FilterChipBarProps<T>) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      accessibilityLabel={accessibilityLabel}
      style={edgeBleed ? styles.edgeBleedScroll : undefined}
      contentContainerStyle={[
        styles.container,
        edgeBleed && styles.edgeBleedContent,
      ]}
    >
      {options.map((option) => {
        const selected = option.value === selectedValue;
        return (
          <Pressable
            key={option.value}
            testID={testIDPrefix ? `${testIDPrefix}-${option.value}` : undefined}
            accessibilityRole="button"
            accessibilityLabel={
              typeof option.count === 'number'
                ? `${option.label}, ${option.count}`
                : option.label
            }
            accessibilityState={{ selected }}
            hitSlop={4}
            onPress={() => {
              if (!selected) {
                void Haptics.selectionAsync().catch(() => {});
                onSelect(option.value);
              }
            }}
            style={({ pressed }) => [
              styles.chip,
              selected ? styles.chipActive : styles.chipInactive,
              pressed && styles.pressed,
            ]}
          >
            <Text
              style={[
                styles.label,
                selected ? styles.labelActive : styles.labelInactive,
              ]}
            >
              {option.label}
            </Text>
            {typeof option.count === 'number' ? (
              <View
                style={[
                  styles.countPill,
                  selected ? styles.countPillActive : styles.countPillInactive,
                ]}
              >
                <Text
                  style={[
                    styles.countText,
                    selected ? styles.countTextActive : styles.countTextInactive,
                  ]}
                >
                  {option.count}
                </Text>
              </View>
            ) : null}
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  edgeBleedScroll: {
    marginHorizontal: -spacing.lg,
  },
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: 2,
  },
  edgeBleedContent: {
    paddingHorizontal: spacing.lg,
  },
  chip: {
    minHeight: 40,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: spacing.lg,
    borderRadius: radii.pill,
  },
  chipActive: {
    backgroundColor: colors.primary.DEFAULT,
  },
  chipInactive: {
    backgroundColor: colors.surface.muted,
  },
  pressed: {
    opacity: 0.85,
  },
  label: {
    fontFamily: fontFamily.medium,
    fontSize: 13,
    lineHeight: 18,
  },
  labelActive: {
    fontFamily: fontFamily.semiBold,
    color: colors.text.inverted,
  },
  labelInactive: {
    color: colors.text.primary,
  },
  countPill: {
    borderRadius: radii.pill,
    paddingHorizontal: 6,
    paddingVertical: 1,
  },
  countPillActive: {
    backgroundColor: 'rgba(255, 255, 255, 0.22)',
  },
  countPillInactive: {
    backgroundColor: colors.surface.DEFAULT,
  },
  countText: {
    ...typography.tag,
    fontVariant: ['tabular-nums'],
  },
  countTextActive: {
    color: colors.text.inverted,
  },
  countTextInactive: {
    color: colors.text.primary,
  },
});
