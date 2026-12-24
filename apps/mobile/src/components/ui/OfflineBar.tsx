import { StyleSheet, Text, View } from 'react-native';
import { WifiOff } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNetworkStatus } from '@/providers/NetworkProvider';
import { colors, fontFamily, spacing } from '@/theme/tokens';

export function OfflineBar() {
  const { isOnline, isChecking } = useNetworkStatus();
  const insets = useSafeAreaInsets();

  if (isChecking || isOnline) {
    return null;
  }

  return (
    <View
      testID="offline-status-bar"
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
      style={[
        styles.bar,
        { paddingTop: Math.max(insets.top, spacing.sm) },
      ]}
    >
      <WifiOff size={14} color={colors.status.warning.text} />
      <Text style={styles.text}>
        Offline — reconnect to refresh live CRELUNE workspace data.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    backgroundColor: colors.status.warning.background,
    borderBottomWidth: 1,
    borderBottomColor: colors.status.warning.border,
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.sm,
  },
  text: {
    fontFamily: fontFamily.semiBold,
    fontSize: 12,
    color: colors.status.warning.text,
    flexShrink: 1,
  },
});
