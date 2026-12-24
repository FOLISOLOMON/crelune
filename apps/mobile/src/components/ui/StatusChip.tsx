import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import {
  STATUS_TONE_PALETTE,
  type StatusTone,
} from '@/theme/status-tones';
import { radii, typography } from '@/theme/tokens';

export interface StatusChipProps {
  label: string;
  tone?: StatusTone;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

/**
 * Restrained semantic status chip pairing a subtle colored dot with an explicit text label
 * (never relies on color alone).
 */
export function StatusChip({
  label,
  tone = 'primary',
  accessibilityLabel,
  style,
  testID,
}: StatusChipProps) {
  const palette = STATUS_TONE_PALETTE[tone];

  return (
    <View
      testID={testID}
      accessibilityLabel={accessibilityLabel ?? `Status: ${label}`}
      style={[
        styles.chip,
        { backgroundColor: palette.bg, borderColor: palette.border },
        style,
      ]}
    >
      <View style={[styles.dot, { backgroundColor: palette.dot }]} />
      <Text style={[styles.text, { color: palette.text }]} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderRadius: radii.pill,
    paddingHorizontal: 10,
    paddingVertical: 5,
    alignSelf: 'flex-start',
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: radii.pill,
  },
  text: {
    ...typography.tag,
  },
});
