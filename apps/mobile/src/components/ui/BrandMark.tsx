import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { colors, fontFamily, spacing } from '@/theme/tokens';

export interface BrandMarkProps {
  size?: number;
  showWordmark?: boolean;
  showTagline?: boolean;
  tone?: 'default' | 'inverted';
}

export function BrandMark({
  size = 44,
  showWordmark = true,
  showTagline = false,
  tone = 'default',
}: BrandMarkProps) {
  const radius = size * 0.31;
  const center = size / 2;
  const circumference = 2 * Math.PI * radius;
  const isInverted = tone === 'inverted';

  return (
    <View
      accessible={!showWordmark}
      accessibilityRole={!showWordmark ? 'image' : undefined}
      accessibilityLabel={!showWordmark ? 'CRELUNE emblem' : undefined}
      style={styles.container}
    >
      <View
        accessible={false}
        importantForAccessibility="no-hide-descendants"
        style={[
          styles.badge,
          isInverted && styles.badgeInverted,
          { width: size, height: size, borderRadius: size / 2 },
        ]}
      >
        <Svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
          <Circle
            cx={center}
            cy={center}
            r={radius}
            fill="none"
            stroke={isInverted ? colors.primary.DEFAULT : colors.text.inverted}
            strokeWidth={Math.max(2.5, size * 0.08)}
            strokeLinecap="round"
            strokeDasharray={`${circumference * 0.72} ${circumference * 0.28}`}
            transform={`rotate(-35 ${center} ${center})`}
          />
          <Circle
            cx={center + radius * 0.58}
            cy={center - radius * 0.58}
            r={Math.max(2.5, size * 0.075)}
            fill={isInverted ? colors.lavender.DEFAULT : colors.lavender.light}
          />
        </Svg>
      </View>

      {showWordmark && (
        <View style={styles.wordmarkBlock}>
          <Text
            style={[styles.wordmark, isInverted && styles.wordmarkInverted]}
          >
            CRELUNE
          </Text>
          {showTagline && (
            <Text
              style={[styles.tagline, isInverted && styles.taglineInverted]}
            >
              Create. Organise. Bring ideas to life.
            </Text>
          )}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  badge: {
    backgroundColor: colors.primary.DEFAULT,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeInverted: {
    backgroundColor: colors.surface.DEFAULT,
  },
  wordmarkBlock: {
    flexShrink: 1,
  },
  wordmark: {
    fontFamily: fontFamily.semiBold,
    fontSize: 20,
    letterSpacing: 1.6,
    color: colors.text.primary,
  },
  wordmarkInverted: {
    color: colors.text.inverted,
  },
  tagline: {
    marginTop: 2,
    fontFamily: fontFamily.regular,
    fontSize: 12,
    lineHeight: 16,
    color: colors.text.secondary,
  },
  taglineInverted: {
    color: 'rgba(255, 255, 255, 0.76)',
  },
});
