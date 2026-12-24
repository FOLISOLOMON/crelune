import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { ErrorBoundaryProps } from 'expo-router';
import { AlertCircle } from 'lucide-react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { BrandMark } from '@/components/ui/BrandMark';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { SurfaceCard } from '@/components/ui/SurfaceCard';
import { colors, radii, spacing, typography } from '@/theme/tokens';

export interface AppErrorFallbackProps {
  onRetry: () => void;
  onGoHome?: () => void;
}

/**
 * Calm, non-leaky error recovery screen. Never renders raw stack traces,
 * tokens, or internal diagnostic strings to users.
 */
export function AppErrorFallback({ onRetry, onGoHome }: AppErrorFallbackProps) {
  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      <View style={styles.container}>
        <BrandMark size={44} showWordmark />
        <SurfaceCard
          testID="app-error-boundary-fallback"
          style={styles.card}
        >
          <View style={styles.iconRow}>
            <View style={styles.iconBadge}>
              <AlertCircle size={22} color={colors.status.error.DEFAULT} />
            </View>
          </View>
          <Text
            accessibilityRole="header"
            style={[typography.title, styles.centered]}
          >
            Something went wrong
          </Text>
          <Text
            accessibilityRole="alert"
            style={[typography.secondary, styles.centered]}
          >
            CRELUNE encountered an unexpected display error. Your account session
            and saved workspace data remain safe.
          </Text>
          <View style={styles.actions}>
            <PrimaryButton
              testID="error-boundary-retry-button"
              label="Try Again"
              onPress={onRetry}
              fullWidth
            />
            {onGoHome ? (
              <PrimaryButton
                testID="error-boundary-home-button"
                label="Return to Home"
                variant="secondary"
                onPress={onGoHome}
                fullWidth
              />
            ) : null}
          </View>
        </SurfaceCard>
      </View>
    </SafeAreaView>
  );
}

/**
 * Expo Router root `ErrorBoundary` export.
 */
export function RouteErrorBoundary({ retry }: ErrorBoundaryProps) {
  return (
    <AppErrorFallback
      onRetry={() => {
        void retry();
      }}
    />
  );
}

interface AppErrorBoundaryState {
  hasError: boolean;
}

export class AppErrorBoundary extends React.Component<
  { children: React.ReactNode; onReset?: () => void },
  AppErrorBoundaryState
> {
  public state: AppErrorBoundaryState = { hasError: false };

  public static getDerivedStateFromError(): AppErrorBoundaryState {
    return { hasError: true };
  }

  public componentDidCatch(): void {
    // Deliberately suppress raw error/stack logging to avoid leaking tokens or PII
  }

  private readonly handleRetry = () => {
    this.setState({ hasError: false });
    this.props.onReset?.();
  };

  public render() {
    if (this.state.hasError) {
      return <AppErrorFallback onRetry={this.handleRetry} />;
    }
    return this.props.children;
  }
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.xl,
    gap: spacing.xl,
  },
  card: {
    width: '100%',
    gap: spacing.md,
    padding: spacing.xl,
  },
  iconRow: {
    alignItems: 'center',
  },
  iconBadge: {
    width: 48,
    height: 48,
    borderRadius: radii.lg,
    backgroundColor: colors.status.error.background,
    borderWidth: 1,
    borderColor: colors.status.error.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  centered: {
    textAlign: 'center',
  },
  actions: {
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
});
