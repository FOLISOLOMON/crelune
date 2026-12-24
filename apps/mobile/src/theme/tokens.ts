/**
 * CRELUNE Mobile — Authoritative Native Design Tokens
 *
 * Imports canonical brand hex values directly from `@crelune/ui/colors`
 * (pure hex subpath with zero web DOM imports) and pairs them with native
 * numeric spacing, border radii, typography, and accessible touch targets.
 */

import { colors as baseColors } from '@crelune/ui/colors';
import type { TextStyle, ViewStyle } from 'react-native';

export const fontFamily = {
  regular: 'PlusJakartaSans-Regular',
  medium: 'PlusJakartaSans-Medium',
  semiBold: 'PlusJakartaSans-SemiBold',
  bold: 'PlusJakartaSans-Bold',
} as const;

export const colors = {
  ...baseColors,
  surface: {
    ...baseColors.surface,
    subtle: '#F8F8FA',
    muted: '#EFEFF3',
    tonal: '#F2F2F6',
  },
  text: {
    ...baseColors.text,
    primary: '#18171F',
  },
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  '2xl': 24,
  '3xl': 32,
} as const;

export const radii = {
  sm: 10,
  md: 16,
  lg: 22,
  xl: 28,
  pill: 9999,
} as const;

export const shadows: Record<'xs' | 'floating' | 'md', ViewStyle> = {
  xs: {
    shadowColor: '#18171F',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.045,
    shadowRadius: 16,
    elevation: 2,
  },
  floating: {
    shadowColor: '#18171F',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.09,
    shadowRadius: 24,
    elevation: 6,
  },
  md: {
    shadowColor: '#18171F',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.12,
    shadowRadius: 28,
    elevation: 8,
  },
} as const;

export const touchTarget = {
  /** Exceeds both iOS (44pt) and Android (48dp) accessibility minimums. */
  min: 48,
} as const;

export const typography: Record<string, TextStyle> = {
  display: {
    fontFamily: fontFamily.semiBold,
    fontSize: 28,
    lineHeight: 34,
    letterSpacing: -0.7,
    color: colors.text.primary,
  },
  title: {
    fontFamily: fontFamily.semiBold,
    fontSize: 19,
    lineHeight: 25,
    letterSpacing: -0.35,
    color: colors.text.primary,
  },
  sectionTitle: {
    fontFamily: fontFamily.semiBold,
    fontSize: 16,
    lineHeight: 22,
    letterSpacing: -0.2,
    color: colors.text.primary,
  },
  cardTitle: {
    fontFamily: fontFamily.medium,
    fontSize: 15,
    lineHeight: 20,
    letterSpacing: -0.15,
    color: colors.text.primary,
  },
  body: {
    fontFamily: fontFamily.regular,
    fontSize: 14,
    lineHeight: 20,
    color: colors.text.primary,
  },
  bodyStrong: {
    fontFamily: fontFamily.semiBold,
    fontSize: 14,
    lineHeight: 20,
    color: colors.text.primary,
  },
  secondary: {
    fontFamily: fontFamily.regular,
    fontSize: 13,
    lineHeight: 19,
    color: colors.text.secondary,
  },
  label: {
    fontFamily: fontFamily.medium,
    fontSize: 13,
    lineHeight: 18,
    color: colors.text.primary,
  },
  caption: {
    fontFamily: fontFamily.medium,
    fontSize: 12,
    lineHeight: 16,
    letterSpacing: 0.05,
    fontVariant: ['tabular-nums'],
    color: colors.text.secondary,
  },
  tag: {
    fontFamily: fontFamily.semiBold,
    fontSize: 11,
    lineHeight: 14,
    letterSpacing: 0.2,
    color: colors.text.secondary,
  },
  metric: {
    fontFamily: fontFamily.semiBold,
    fontSize: 30,
    lineHeight: 34,
    letterSpacing: -0.8,
    fontVariant: ['tabular-nums'],
    color: colors.text.primary,
  },
};

export const theme = {
  colors,
  fontFamily,
  spacing,
  radii,
  shadows,
  touchTarget,
  typography,
} as const;
