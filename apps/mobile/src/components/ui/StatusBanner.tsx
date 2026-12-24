import {
  Pressable,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Info,
  X,
} from 'lucide-react-native';
import { colors, fontFamily, radii, spacing } from '@/theme/tokens';

export type BannerTone = 'info' | 'warning' | 'error' | 'success';

export interface StatusBannerProps {
  tone: BannerTone;
  title?: string;
  message: string;
  actionLabel?: string;
  onAction?: () => void;
  onDismiss?: () => void;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

const TONE_STYLES: Record<
  BannerTone,
  { bg: string; border: string; text: string; icon: string }
> = {
  info: {
    bg: colors.status.info.background,
    border: colors.status.info.border,
    text: colors.status.info.text,
    icon: colors.status.info.DEFAULT,
  },
  warning: {
    bg: colors.status.warning.background,
    border: colors.status.warning.border,
    text: colors.status.warning.text,
    icon: colors.status.warning.DEFAULT,
  },
  error: {
    bg: colors.status.error.background,
    border: colors.status.error.border,
    text: colors.status.error.text,
    icon: colors.status.error.DEFAULT,
  },
  success: {
    bg: colors.status.success.background,
    border: colors.status.success.border,
    text: colors.status.success.text,
    icon: colors.status.success.DEFAULT,
  },
};

export function StatusBanner({
  tone,
  title,
  message,
  actionLabel,
  onAction,
  onDismiss,
  style,
  testID,
}: StatusBannerProps) {
  const palette = TONE_STYLES[tone];
  const Icon =
    tone === 'error'
      ? AlertCircle
      : tone === 'warning'
        ? AlertTriangle
        : tone === 'success'
          ? CheckCircle2
          : Info;

  return (
    <View
      testID={testID}
      accessibilityRole={tone === 'error' || tone === 'warning' ? 'alert' : 'summary'}
      accessibilityLiveRegion={tone === 'error' ? 'assertive' : 'polite'}
      style={[
        styles.container,
        { backgroundColor: palette.bg, borderColor: palette.border },
        style,
      ]}
    >
      <Icon size={18} color={palette.icon} style={styles.icon} />
      <View style={styles.textWrap}>
        {title ? (
          <Text style={[styles.title, { color: palette.text }]}>{title}</Text>
        ) : null}
        <Text style={[styles.message, { color: palette.text }]}>{message}</Text>
        {actionLabel && onAction ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={actionLabel}
            onPress={onAction}
            hitSlop={8}
            style={styles.actionButton}
          >
            <Text style={[styles.actionLabel, { color: palette.text }]}>
              {actionLabel}
            </Text>
          </Pressable>
        ) : null}
      </View>
      {onDismiss ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Dismiss notice"
          onPress={onDismiss}
          hitSlop={12}
          style={styles.dismissButton}
        >
          <X size={16} color={palette.text} />
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    borderWidth: 1,
    borderRadius: radii.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    gap: spacing.sm,
  },
  icon: {
    marginTop: 2,
  },
  textWrap: {
    flex: 1,
    gap: 2,
  },
  title: {
    fontFamily: fontFamily.semiBold,
    fontSize: 13,
    lineHeight: 18,
  },
  message: {
    fontFamily: fontFamily.regular,
    fontSize: 13,
    lineHeight: 18,
  },
  actionButton: {
    alignSelf: 'flex-start',
    marginTop: spacing.xs,
    minHeight: 36,
    justifyContent: 'center',
    paddingVertical: 6,
  },
  actionLabel: {
    fontFamily: fontFamily.semiBold,
    fontSize: 13,
    textDecorationLine: 'underline',
  },
  dismissButton: {
    padding: 4,
    minWidth: 36,
    minHeight: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
