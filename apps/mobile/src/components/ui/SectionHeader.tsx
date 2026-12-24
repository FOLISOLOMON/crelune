import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, fontFamily, spacing, typography } from '@/theme/tokens';

export interface SectionHeaderProps {
  title: string;
  meta?: string;
  actionLabel?: string;
  onAction?: () => void;
  actionTestID?: string;
}

export function SectionHeader({
  title,
  meta,
  actionLabel,
  onAction,
  actionTestID,
}: SectionHeaderProps) {
  return (
    <View style={styles.row}>
      <Text accessibilityRole="header" style={typography.sectionTitle}>
        {title}
      </Text>
      {actionLabel && onAction ? (
        <Pressable
          testID={actionTestID}
          accessibilityRole="button"
          accessibilityLabel={actionLabel}
          hitSlop={8}
          onPress={onAction}
          style={({ pressed }) => [styles.actionButton, pressed && styles.pressed]}
        >
          <Text style={styles.actionText}>{actionLabel}</Text>
        </Pressable>
      ) : meta ? (
        <Text style={typography.caption}>{meta}</Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  actionButton: {
    minHeight: 36,
    paddingHorizontal: spacing.xs,
    justifyContent: 'center',
  },
  actionText: {
    fontFamily: fontFamily.semiBold,
    fontSize: 13,
    lineHeight: 18,
    color: colors.primary.DEFAULT,
  },
  pressed: {
    opacity: 0.7,
  },
});
