import { useEffect, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  Animated,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { SurfaceCard } from '@/components/ui/SurfaceCard';
import { colors, radii, spacing } from '@/theme/tokens';

let cachedReduceMotion: boolean | null = null;
let reduceMotionPromise: Promise<boolean> | null = null;

function resolveReduceMotion(): Promise<boolean> {
  if (cachedReduceMotion !== null) {
    return Promise.resolve(cachedReduceMotion);
  }
  if (!reduceMotionPromise) {
    reduceMotionPromise = AccessibilityInfo.isReduceMotionEnabled()
      .then((enabled) => {
        cachedReduceMotion = Boolean(enabled);
        return cachedReduceMotion;
      })
      .catch(() => {
        cachedReduceMotion = true;
        return true;
      });
  }
  return reduceMotionPromise;
}

export interface SkeletonBlockProps {
  width?: number | `${number}%`;
  height: number;
  borderRadius?: number;
  style?: StyleProp<ViewStyle>;
}

export function SkeletonBlock({
  width = '100%',
  height,
  borderRadius = radii.sm,
  style,
}: SkeletonBlockProps) {
  const opacity = useRef(new Animated.Value(0.6)).current;
  const [reduceMotion, setReduceMotion] = useState<boolean>(
    cachedReduceMotion ?? true
  );

  useEffect(() => {
    if (process.env.NODE_ENV === 'test') {
      return;
    }
    let active = true;
    void resolveReduceMotion().then((enabled) => {
      if (active) setReduceMotion(enabled);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (reduceMotion) {
      opacity.setValue(0.75);
      return;
    }

    const anim = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, {
          toValue: 1,
          duration: 750,
          useNativeDriver: true,
        }),
        Animated.timing(opacity, {
          toValue: 0.5,
          duration: 750,
          useNativeDriver: true,
        }),
      ])
    );
    anim.start();
    return () => anim.stop();
  }, [opacity, reduceMotion]);

  return (
    <Animated.View
      style={[
        styles.block,
        { width, height, borderRadius, opacity },
        style,
      ]}
    />
  );
}

export function ListSkeleton({ count = 4, testID }: { count?: number; testID?: string }) {
  return (
    <View
      testID={testID ?? 'list-skeleton'}
      accessibilityLabel="Loading items"
      style={styles.stack}
    >
      {Array.from({ length: count }).map((_, idx) => (
        <SurfaceCard key={idx} style={styles.rowCard}>
          <SkeletonBlock width={44} height={44} borderRadius={radii.pill} />
          <View style={styles.textLines}>
            <SkeletonBlock width="62%" height={15} />
            <SkeletonBlock width="40%" height={12} />
          </View>
        </SurfaceCard>
      ))}
    </View>
  );
}

export function DetailSkeleton({ testID }: { testID?: string }) {
  return (
    <View
      testID={testID ?? 'detail-skeleton'}
      accessibilityLabel="Loading details"
      style={styles.stack}
    >
      <SurfaceCard style={styles.detailCard}>
        <SkeletonBlock width="55%" height={20} />
        <SkeletonBlock width="38%" height={14} />
        <SkeletonBlock width="100%" height={14} />
        <SkeletonBlock width="84%" height={14} />
      </SurfaceCard>
      <SurfaceCard style={styles.detailCard}>
        <SkeletonBlock width="45%" height={16} />
        <SkeletonBlock width="100%" height={44} />
        <SkeletonBlock width="100%" height={44} />
      </SurfaceCard>
    </View>
  );
}

export function DashboardSkeleton({ testID }: { testID?: string }) {
  return (
    <View
      testID={testID ?? 'dashboard-skeleton'}
      accessibilityLabel="Loading workspace overview"
      style={styles.stack}
    >
      <SurfaceCard style={styles.rowCard}>
        <SkeletonBlock width={38} height={38} borderRadius={radii.md} />
        <View style={styles.textLines}>
          <SkeletonBlock width="54%" height={15} />
          <SkeletonBlock width="36%" height={12} />
        </View>
      </SurfaceCard>
      <View style={styles.metricsGrid}>
        {Array.from({ length: 4 }).map((_, idx) => (
          <SurfaceCard key={idx} style={styles.metricCard}>
            <SkeletonBlock width={38} height={38} borderRadius={12} />
            <SkeletonBlock width="48%" height={24} />
            <SkeletonBlock width="72%" height={12} />
          </SurfaceCard>
        ))}
      </View>
      <SurfaceCard style={styles.detailCard}>
        <SkeletonBlock width="42%" height={16} />
        <SkeletonBlock width="100%" height={48} borderRadius={16} />
        <SkeletonBlock width="100%" height={48} borderRadius={16} />
      </SurfaceCard>
    </View>
  );
}

const styles = StyleSheet.create({
  block: {
    backgroundColor: colors.surface.muted,
  },
  stack: {
    gap: spacing.md + 2,
  },
  rowCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.lg,
  },
  textLines: {
    flex: 1,
    gap: spacing.sm,
  },
  detailCard: {
    gap: spacing.md,
    padding: spacing.lg,
  },
  metricsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.md,
  },
  metricCard: {
    flexBasis: '46%',
    flexGrow: 1,
    gap: spacing.sm,
    padding: spacing.lg,
  },
});
