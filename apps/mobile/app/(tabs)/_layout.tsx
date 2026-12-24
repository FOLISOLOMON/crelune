import { useCallback, useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useQueryClient } from '@tanstack/react-query';
import { Tabs } from 'expo-router';
import {
  Calendar,
  Home,
  LayoutGrid,
  Palette,
  Users,
} from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { DashboardSnapshotResponse } from '@crelune/shared';
import { queryKeys } from '@/api/query-keys';
import { colors, fontFamily, radii, shadows } from '@/theme/tokens';

function useCachedUnreadCount(): number {
  const queryClient = useQueryClient();
  const resolveUnread = useCallback((): number => {
    const notifData = queryClient.getQueryData<{ unreadCount?: number }>(
      queryKeys.notifications.list({ unreadOnly: true, page: 1, limit: 1 })
    );
    if (typeof notifData?.unreadCount === 'number') {
      return notifData.unreadCount;
    }
    const dashData = queryClient.getQueryData<DashboardSnapshotResponse>(
      queryKeys.dashboard
    );
    if (typeof dashData?.unreadNotificationsCount === 'number') {
      return dashData.unreadNotificationsCount;
    }
    return 0;
  }, [queryClient]);

  const [count, setCount] = useState<number>(resolveUnread);

  useEffect(() => {
    setCount(resolveUnread());
    const unsubscribe = queryClient.getQueryCache().subscribe(() => {
      const next = resolveUnread();
      setCount((prev) => (prev === next ? prev : next));
    });
    return unsubscribe;
  }, [queryClient, resolveUnread]);

  return count;
}

export default function TabsLayout() {
  const insets = useSafeAreaInsets();
  const bottomOffset = Math.max(insets.bottom, 12);
  const unreadCount = useCachedUnreadCount();
  const badgeLabel =
    unreadCount > 0
      ? unreadCount > 99
        ? '99+'
        : unreadCount
      : undefined;

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.primary.DEFAULT,
        tabBarInactiveTintColor: '#8A8896',
        tabBarStyle: {
          position: 'absolute',
          left: 16,
          right: 16,
          bottom: bottomOffset,
          backgroundColor: colors.surface.DEFAULT,
          borderTopWidth: 0,
          borderRadius: radii.pill,
          height: 64,
          paddingTop: 6,
          paddingBottom: 6,
          paddingHorizontal: 8,
          ...shadows.floating,
        },
        tabBarLabelStyle: {
          fontFamily: fontFamily.medium,
          fontSize: 10.5,
          lineHeight: 13,
        },
        tabBarBadgeStyle: {
          backgroundColor: colors.primary.DEFAULT,
          color: colors.text.inverted,
          fontFamily: fontFamily.semiBold,
          fontSize: 10,
          minWidth: 18,
          height: 18,
          lineHeight: 14,
        },
        sceneStyle: {
          backgroundColor: colors.background,
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Home',
          tabBarAccessibilityLabel: 'Home tab',
          tabBarIcon: ({ color, focused }) => (
            <View style={[styles.iconPill, focused && styles.iconPillActive]}>
              <Home
                size={20}
                color={color}
                strokeWidth={focused ? 2.1 : 1.65}
              />
            </View>
          ),
        }}
      />
      <Tabs.Screen
        name="calendar"
        options={{
          title: 'Calendar',
          tabBarAccessibilityLabel: 'Calendar tab',
          tabBarIcon: ({ color, focused }) => (
            <View style={[styles.iconPill, focused && styles.iconPillActive]}>
              <Calendar
                size={20}
                color={color}
                strokeWidth={focused ? 2.1 : 1.65}
              />
            </View>
          ),
        }}
      />
      <Tabs.Screen
        name="designs"
        options={{
          title: 'Designs',
          tabBarAccessibilityLabel: 'Designs tab',
          tabBarIcon: ({ color, focused }) => (
            <View style={[styles.iconPill, focused && styles.iconPillActive]}>
              <Palette
                size={20}
                color={color}
                strokeWidth={focused ? 2.1 : 1.65}
              />
            </View>
          ),
        }}
      />
      <Tabs.Screen
        name="members"
        options={{
          title: 'Members',
          tabBarAccessibilityLabel: 'Members tab',
          tabBarIcon: ({ color, focused }) => (
            <View style={[styles.iconPill, focused && styles.iconPillActive]}>
              <Users
                size={20}
                color={color}
                strokeWidth={focused ? 2.1 : 1.65}
              />
            </View>
          ),
        }}
      />
      <Tabs.Screen
        name="more"
        options={{
          title: 'More',
          tabBarAccessibilityLabel:
            unreadCount > 0
              ? `More tab, ${unreadCount} unread notifications`
              : 'More tab',
          tabBarBadge: badgeLabel,
          tabBarIcon: ({ color, focused }) => (
            <View style={[styles.iconPill, focused && styles.iconPillActive]}>
              <LayoutGrid
                size={20}
                color={color}
                strokeWidth={focused ? 2.1 : 1.65}
              />
            </View>
          ),
        }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  iconPill: {
    paddingHorizontal: 12,
    paddingVertical: 3,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconPillActive: {
    backgroundColor: colors.primary.light,
  },
});
