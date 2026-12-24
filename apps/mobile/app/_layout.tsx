import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { QueryClientProvider } from '@tanstack/react-query';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { mobileQueryClient } from '@/auth/runtime';
import { AuthNavigationGate } from '@/components/navigation/AuthNavigationGate';
import {
  AppErrorBoundary,
  RouteErrorBoundary,
} from '@/components/ui/AppErrorBoundary';
import { OfflineBar } from '@/components/ui/OfflineBar';
import { AuthProvider, useAuth } from '@/providers/AuthProvider';
import { NetworkProvider } from '@/providers/NetworkProvider';
import { colors } from '@/theme/tokens';

export { RouteErrorBoundary as ErrorBoundary };

export const unstable_settings = {
  anchor: '(tabs)',
};

void SplashScreen.preventAutoHideAsync().catch(() => {});

function RootShell() {
  const { status } = useAuth();
  const [fontsLoaded, fontError] = useFonts({
    'PlusJakartaSans-Regular': require('../assets/fonts/PlusJakartaSans-Regular.ttf'),
    'PlusJakartaSans-Medium': require('../assets/fonts/PlusJakartaSans-Medium.ttf'),
    'PlusJakartaSans-SemiBold': require('../assets/fonts/PlusJakartaSans-SemiBold.ttf'),
    'PlusJakartaSans-Bold': require('../assets/fonts/PlusJakartaSans-Bold.ttf'),
  });

  useEffect(() => {
    if ((fontsLoaded || Boolean(fontError)) && status !== 'hydrating') {
      void SplashScreen.hideAsync().catch(() => {});
    }
  }, [fontsLoaded, fontError, status]);

  return (
    <View style={styles.root}>
      <StatusBar style="dark" />
      <OfflineBar />
      <AuthNavigationGate>
        <Stack
          screenOptions={{
            headerShown: false,
            contentStyle: { backgroundColor: colors.background },
            animation: 'slide_from_right',
          }}
        >
          <Stack.Screen name="(auth)" options={{ headerShown: false }} />
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen name="members/new" options={{ headerShown: false }} />
          <Stack.Screen
            name="members/[id]/index"
            options={{ headerShown: false }}
          />
          <Stack.Screen
            name="members/[id]/edit"
            options={{ headerShown: false }}
          />
          <Stack.Screen name="designs/new" options={{ headerShown: false }} />
          <Stack.Screen
            name="designs/[id]/index"
            options={{ headerShown: false }}
          />
          <Stack.Screen
            name="designs/[id]/edit"
            options={{ headerShown: false }}
          />
          <Stack.Screen name="notifications" options={{ headerShown: false }} />
          <Stack.Screen
            name="settings/birthdays"
            options={{ headerShown: false }}
          />
          <Stack.Screen
            name="settings/notifications"
            options={{ headerShown: false }}
          />
          <Stack.Screen
            name="settings/devices"
            options={{ headerShown: false }}
          />
          <Stack.Screen
            name="settings/about"
            options={{ headerShown: false }}
          />
          <Stack.Screen
            name="templates/index"
            options={{ headerShown: false }}
          />
          <Stack.Screen name="+not-found" options={{ headerShown: false }} />
        </Stack>
      </AuthNavigationGate>
    </View>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <AppErrorBoundary>
        <QueryClientProvider client={mobileQueryClient}>
          <NetworkProvider>
            <AuthProvider>
              <RootShell />
            </AuthProvider>
          </NetworkProvider>
        </QueryClientProvider>
      </AppErrorBoundary>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.background,
  },
});
