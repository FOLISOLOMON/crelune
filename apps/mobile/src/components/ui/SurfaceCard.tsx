import React from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { colors, radii, shadows, spacing } from '@/theme/tokens';

export interface SurfaceCardProps {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  padded?: boolean;
  padding?: 'sm' | 'md' | 'lg' | 'xl';
  testID?: string;
  accessibilityLabel?: string;
}

const PADDING_MAP = {
  sm: spacing.sm,
  md: spacing.md,
  lg: spacing.lg,
  xl: spacing.xl,
} as const;

export function SurfaceCard({
  children,
  style,
  padded = true,
  padding = 'xl',
  testID,
  accessibilityLabel,
}: SurfaceCardProps) {
  return (
    <View
      testID={testID}
      accessibilityLabel={accessibilityLabel}
      style={[
        styles.card,
        padded && { padding: PADDING_MAP[padding] },
        style,
      ]}
    >
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface.DEFAULT,
    borderRadius: radii.lg,
    ...shadows.xs,
  },
});
