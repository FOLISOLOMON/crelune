import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { Href } from 'expo-router';
import { ChevronLeft } from 'lucide-react-native';
import { useSafeBack } from '@/hooks/useSafeBack';
import {
  colors,
  fontFamily,
  radii,
  shadows,
  spacing,
  typography,
} from '@/theme/tokens';

export interface ScreenHeaderProps {
  title: string;
  subtitle?: string;
  showBack?: boolean;
  fallbackHref?: Href;
  onBackPress?: () => void;
  rightAction?: React.ReactNode;
  testID?: string;
}

export function ScreenHeader({
  title,
  subtitle,
  showBack = true,
  fallbackHref = '/(tabs)',
  onBackPress,
  rightAction,
  testID,
}: ScreenHeaderProps) {
  const safeBack = useSafeBack(fallbackHref);

  return (
    <View testID={testID} style={styles.container}>
      <View style={styles.sideSlot}>
        {showBack ? (
          <Pressable
            testID={testID ? `${testID}-back` : 'screen-header-back'}
            accessibilityRole="button"
            accessibilityLabel="Go back"
            hitSlop={4}
            onPress={onBackPress ?? safeBack}
            style={({ pressed }) => [
              styles.backButton,
              pressed && styles.pressed,
            ]}
          >
            <ChevronLeft
              size={20}
              color={colors.text.primary}
              strokeWidth={1.85}
            />
          </Pressable>
        ) : (
          <View style={styles.balanceSpacer} />
        )}
      </View>

      <View style={styles.titleBlock}>
        <Text
          accessibilityRole="header"
          style={styles.headerTitle}
          numberOfLines={1}
        >
          {title}
        </Text>
        {subtitle ? (
          <Text
            style={[typography.caption, styles.headerSubtitle]}
            numberOfLines={1}
          >
            {subtitle}
          </Text>
        ) : null}
      </View>

      <View style={[styles.sideSlot, styles.rightSlot]}>
        {rightAction ?? <View style={styles.balanceSpacer} />}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    backgroundColor: colors.background,
    gap: spacing.sm,
    minHeight: 58,
  },
  sideSlot: {
    minWidth: 42,
    flexDirection: 'row',
    alignItems: 'center',
  },
  rightSlot: {
    justifyContent: 'flex-end',
    gap: spacing.xs,
  },
  balanceSpacer: {
    width: 40,
    height: 40,
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: radii.pill,
    backgroundColor: colors.surface.DEFAULT,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadows.xs,
  },
  pressed: {
    opacity: 0.72,
  },
  titleBlock: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 1,
  },
  headerTitle: {
    fontFamily: fontFamily.semiBold,
    fontSize: 18,
    lineHeight: 24,
    letterSpacing: -0.3,
    color: colors.text.primary,
    textAlign: 'center',
  },
  headerSubtitle: {
    textAlign: 'center',
  },
});
