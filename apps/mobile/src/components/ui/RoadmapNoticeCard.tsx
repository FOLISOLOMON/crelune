import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { SurfaceCard } from '@/components/ui/SurfaceCard';
import { colors, radii, spacing, typography } from '@/theme/tokens';

export interface RoadmapNoticeCardProps {
  milestoneLabel: string;
  title: string;
  description: string;
  icon: React.ReactNode;
  testID?: string;
}

/**
 * Compact, truthful future-milestone notice card (Events = Milestone 7, Assets = Milestone 8).
 */
export function RoadmapNoticeCard({
  milestoneLabel,
  title,
  description,
  icon,
  testID,
}: RoadmapNoticeCardProps) {
  return (
    <SurfaceCard testID={testID} style={styles.card}>
      <View style={styles.topRow}>
        <View style={styles.iconWrap}>{icon}</View>
        <View style={styles.headerText}>
          <Text style={styles.milestoneTag}>{milestoneLabel}</Text>
          <Text style={typography.cardTitle}>{title}</Text>
        </View>
      </View>
      <Text style={typography.secondary}>{description}</Text>
    </SurfaceCard>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface.muted,
    borderRadius: radii.lg,
    shadowOpacity: 0,
    elevation: 0,
    gap: spacing.sm,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  iconWrap: {
    width: 36,
    height: 36,
    borderRadius: radii.sm,
    backgroundColor: colors.surface.DEFAULT,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerText: {
    flex: 1,
    gap: 1,
  },
  milestoneTag: {
    ...typography.tag,
    textTransform: 'uppercase',
    color: colors.text.secondary,
  },
});
