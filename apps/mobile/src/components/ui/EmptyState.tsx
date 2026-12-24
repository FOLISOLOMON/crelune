import React from 'react';
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { SurfaceCard } from '@/components/ui/SurfaceCard';
import { colors, radii, spacing, typography } from '@/theme/tokens';

export interface EmptyStateProps {
  icon: React.ReactNode;
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
  actionVariant?: 'primary' | 'secondary';
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

export function EmptyState({
  icon,
  title,
  description,
  actionLabel,
  onAction,
  actionVariant = 'primary',
  style,
  testID,
}: EmptyStateProps) {
  return (
    <SurfaceCard testID={testID} style={[styles.card, style]}>
      <View style={styles.iconWrap}>{icon}</View>
      <Text style={[typography.sectionTitle, styles.centered]}>{title}</Text>
      <Text style={[typography.secondary, styles.centered]}>{description}</Text>
      {actionLabel && onAction ? (
        <PrimaryButton
          testID={testID ? `${testID}-action` : undefined}
          label={actionLabel}
          variant={actionVariant}
          onPress={onAction}
          style={styles.button}
        />
      ) : null}
    </SurfaceCard>
  );
}

const styles = StyleSheet.create({
  card: {
    alignItems: 'center',
    paddingVertical: spacing['2xl'],
    paddingHorizontal: spacing.xl,
    gap: spacing.sm,
  },
  iconWrap: {
    width: 50,
    height: 50,
    borderRadius: radii.md,
    backgroundColor: colors.surface.tonal,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.xs,
  },
  centered: {
    textAlign: 'center',
  },
  button: {
    marginTop: spacing.sm,
  },
});
