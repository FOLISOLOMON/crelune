import React, { useEffect, useRef } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { type Href, useRouter, useSegments } from 'expo-router';
import { BrandMark } from '@/components/ui/BrandMark';
import { useAuth } from '@/providers/AuthProvider';
import { colors, spacing, typography } from '@/theme/tokens';

export interface AuthNavigationGateProps {
  children: React.ReactNode;
}

/**
 * Single-shot declarative navigation gate driven by SessionManager auth status.
 * Prevents redirect loops, clears deep stacks on logout/revocation, blocks protected
 * routes from flashing before redirect, and delivers validated pending deep links
 * once authenticated.
 */
export function AuthNavigationGate({ children }: AuthNavigationGateProps) {
  const { status, isAuthenticated, consumePendingRoute } = useAuth();
  const segments = useSegments();
  const router = useRouter();
  const lastRedirectRef = useRef<string | null>(null);

  const rootSegment = segments[0];
  const inAuthGroup = rootSegment === '(auth)';

  useEffect(() => {
    if (status === 'hydrating') {
      return;
    }

    if (!isAuthenticated && !inAuthGroup) {
      if (lastRedirectRef.current !== '/(auth)/login') {
        lastRedirectRef.current = '/(auth)/login';
        if (typeof router.canDismiss === 'function' && router.canDismiss()) {
          router.dismissAll();
        }
        router.replace('/(auth)/login');
      }
      return;
    }

    if (isAuthenticated && inAuthGroup) {
      const pending = consumePendingRoute();
      const targetKey = pending ? pending.pathname : '/(tabs)';
      if (lastRedirectRef.current !== targetKey) {
        lastRedirectRef.current = targetKey;
        if (pending) {
          router.replace(pending as unknown as Href);
        } else {
          router.replace('/(tabs)');
        }
      }
      return;
    }

    lastRedirectRef.current = null;
  }, [status, isAuthenticated, inAuthGroup, router, consumePendingRoute]);

  if (status === 'hydrating' || (!isAuthenticated && !inAuthGroup)) {
    return (
      <View
        testID={
          status === 'hydrating'
            ? 'auth-hydrating-screen'
            : 'auth-redirecting-screen'
        }
        accessibilityLabel="Checking CRELUNE session"
        style={styles.hydratingContainer}
      >
        <BrandMark size={52} showWordmark showTagline />
        <View style={styles.spinnerRow}>
          <ActivityIndicator size="small" color={colors.primary.DEFAULT} />
          <Text style={styles.hydratingText}>
            {status === 'hydrating'
              ? 'Checking your session…'
              : 'Redirecting to sign in…'}
          </Text>
        </View>
      </View>
    );
  }

  return <>{children}</>;
}

const styles = StyleSheet.create({
  hydratingContainer: {
    flex: 1,
    backgroundColor: colors.background,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing['2xl'],
    gap: spacing.xl,
  },
  spinnerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  hydratingText: {
    ...typography.secondary,
  },
});
