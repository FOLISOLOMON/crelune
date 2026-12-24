import { StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Compass } from 'lucide-react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { EmptyState } from '@/components/ui/EmptyState';
import { colors, spacing, typography } from '@/theme/tokens';

export default function NotFoundScreen() {
  const router = useRouter();

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      <View style={styles.container}>
        <EmptyState
          testID="not-found-screen"
          icon={<Compass size={22} color={colors.primary.DEFAULT} />}
          title="Screen not found"
          description="That CRELUNE link or destination is no longer available."
          actionLabel="Return to Home"
          onAction={() => router.replace('/(tabs)')}
        />
        <Text style={styles.note}>CRELUNE Mobile</Text>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  container: {
    flex: 1,
    justifyContent: 'center',
    padding: spacing.xl,
    gap: spacing.lg,
  },
  note: {
    ...typography.caption,
    textAlign: 'center',
  },
});
