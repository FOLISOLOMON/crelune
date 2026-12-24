import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { BirthdayCalendarMemberItem } from '@crelune/shared';
import * as Haptics from 'expo-haptics';
import {
  ChevronRight,
  ClipboardCheck,
  Palette,
  Sparkles,
} from 'lucide-react-native';
import { AuthenticatedImage } from '@/components/ui/AuthenticatedImage';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { StatusChip } from '@/components/ui/StatusChip';
import { SurfaceCard } from '@/components/ui/SurfaceCard';
import {
  formatBirthdayHeadlineDate,
  formatDaysUntilLabel,
} from '@/features/calendar/calendar-helpers';
import {
  getBirthdayPrepStatusMeta,
  getDesignJobStatusMeta,
} from '@/theme/status-tones';
import {
  colors,
  fontFamily,
  radii,
  spacing,
  touchTarget,
  typography,
} from '@/theme/tokens';

export interface BirthdayMemberCardProps {
  item: BirthdayCalendarMemberItem;
  onPressMember: (item: BirthdayCalendarMemberItem) => void;
  onPressUpdatePrep: (item: BirthdayCalendarMemberItem) => void;
  onPressCreateFlyer: (item: BirthdayCalendarMemberItem) => void;
  onPressLinkedDesign: (designJobId: string) => void;
  testIDPrefix?: string;
}

export function BirthdayMemberCard({
  item,
  onPressMember,
  onPressUpdatePrep,
  onPressCreateFlyer,
  onPressLinkedDesign,
  testIDPrefix = 'birthday-card',
}: BirthdayMemberCardProps) {
  const displayName = item.preferredName || item.fullName;
  const showFullNameSub =
    Boolean(item.preferredName) && item.preferredName !== item.fullName;
  const headlineDate = formatBirthdayHeadlineDate(item);
  const relativeLabel = formatDaysUntilLabel(item.daysUntil, item.isToday);
  const prepMeta = getBirthdayPrepStatusMeta(item.prepStatus);
  const designMeta = item.designJobStatus
    ? getDesignJobStatusMeta(item.designJobStatus)
    : null;
  const photoPath = item.hasPhoto
    ? `/api/members/${encodeURIComponent(item.memberId)}/photo`
    : null;

  return (
    <SurfaceCard
      testID={`${testIDPrefix}-${item.memberId}`}
      style={styles.card}
    >
      {/* Tappable Member Identity Header */}
      <Pressable
        testID={`${testIDPrefix}-member-${item.memberId}`}
        accessibilityRole="button"
        accessibilityLabel={`${displayName}, birthday ${headlineDate}, ${relativeLabel}, status ${prepMeta.label}`}
        accessibilityHint="Opens member profile details"
        onPress={() => {
          void Haptics.selectionAsync().catch(() => {});
          onPressMember(item);
        }}
        style={({ pressed }) => [
          styles.memberRow,
          pressed && styles.pressed,
        ]}
      >
        <AuthenticatedImage
          testID={`${testIDPrefix}-avatar-${item.memberId}`}
          path={photoPath}
          versionKey={item.photoUpdatedAt}
          fallbackName={displayName}
          shape="avatar"
          size={48}
          accessibilityLabel={`${displayName} portrait`}
        />

        <View style={styles.identityText}>
          <View style={styles.nameStatusRow}>
            <Text style={[typography.cardTitle, styles.nameText]} numberOfLines={2}>
              {displayName}
            </Text>
            <StatusChip
              testID={`${testIDPrefix}-prep-chip-${item.memberId}`}
              label={prepMeta.label}
              tone={prepMeta.tone}
              accessibilityLabel={`Preparation status: ${prepMeta.label}`}
            />
          </View>
          {showFullNameSub ? (
            <Text style={typography.caption} numberOfLines={1}>
              {item.fullName}
            </Text>
          ) : null}

          <View style={styles.dateRow}>
            <Text
              testID={`${testIDPrefix}-date-${item.memberId}`}
              style={styles.dateText}
            >
              {headlineDate}
            </Text>
            <Text style={styles.separator} accessible={false}>
              ·
            </Text>
            <Text
              testID={`${testIDPrefix}-relative-${item.memberId}`}
              style={[
                styles.relativeText,
                item.isToday && styles.relativeTodayText,
              ]}
            >
              {relativeLabel}
            </Text>
            {item.isLeapDayAdjusted ? (
              <StatusChip
                testID={`${testIDPrefix}-leap-chip-${item.memberId}`}
                label="Leap-day observed"
                tone="info"
                accessibilityLabel={`Leap-day observed on ${headlineDate} for February 29 birthday`}
              />
            ) : null}
            {!item.hasPhoto ? (
              <StatusChip
                testID={`${testIDPrefix}-no-photo-chip-${item.memberId}`}
                label="No photo"
                tone="warning"
                accessibilityLabel={`${displayName} is missing a profile photo`}
              />
            ) : null}
          </View>
        </View>

        <ChevronRight size={18} color={colors.text.secondary} />
      </Pressable>

      {item.prepNotes ? (
        <Text
          testID={`${testIDPrefix}-notes-${item.memberId}`}
          style={styles.notesPreview}
          numberOfLines={2}
        >
          Note: {item.prepNotes}
        </Text>
      ) : null}

      {/* Linked Design Job Pill */}
      {item.designJobId ? (
        <Pressable
          testID={`${testIDPrefix}-design-pill-${item.memberId}`}
          accessibilityRole="button"
          accessibilityLabel={`Linked design job: ${
            item.designJobTitle || 'Birthday flyer'
          }${designMeta ? `, ${designMeta.label}` : ''}`}
          accessibilityHint="Opens linked design job details"
          onPress={() => {
            void Haptics.selectionAsync().catch(() => {});
            onPressLinkedDesign(item.designJobId!);
          }}
          style={({ pressed }) => [
            styles.designPill,
            pressed && styles.pressed,
          ]}
        >
          <View style={styles.designPillLeft}>
            <View style={styles.designIconWrap}>
              <Palette size={15} color={colors.primary.DEFAULT} />
            </View>
            <View style={styles.designPillTextWrap}>
              <Text style={styles.designPillTitle} numberOfLines={1}>
                {item.designJobTitle || 'Linked Birthday Flyer'}
              </Text>
              {designMeta ? (
                <StatusChip
                  label={designMeta.label}
                  tone={designMeta.tone}
                  style={styles.designStatusChip}
                />
              ) : null}
            </View>
          </View>
          <ChevronRight size={16} color={colors.primary.DEFAULT} />
        </Pressable>
      ) : null}

      {/* Operational Action Buttons */}
      <View style={styles.actionRow}>
        <PrimaryButton
          testID={`${testIDPrefix}-update-prep-${item.memberId}`}
          label="Update Prep"
          variant="secondary"
          size="sm"
          icon={<ClipboardCheck size={15} color={colors.text.primary} />}
          accessibilityLabel={`Update preparation status for ${displayName}`}
          onPress={() => onPressUpdatePrep(item)}
          style={styles.actionButton}
        />

        {!item.designJobId ? (
          <PrimaryButton
            testID={`${testIDPrefix}-create-flyer-${item.memberId}`}
            label="Create Flyer"
            variant="primary"
            size="sm"
            icon={<Sparkles size={15} color={colors.text.inverted} />}
            accessibilityLabel={`Create birthday flyer for ${displayName}`}
            onPress={() => onPressCreateFlyer(item)}
            style={styles.actionButton}
          />
        ) : null}
      </View>
    </SurfaceCard>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: spacing.sm,
  },
  memberRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: touchTarget.min,
  },
  identityText: {
    flex: 1,
    gap: 2,
  },
  nameStatusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  nameText: {
    flexShrink: 1,
  },
  dateRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 6,
    marginTop: 2,
  },
  dateText: {
    fontFamily: fontFamily.semiBold,
    fontSize: 13,
    lineHeight: 18,
    color: colors.text.primary,
    fontVariant: ['tabular-nums'],
  },
  separator: {
    fontFamily: fontFamily.regular,
    fontSize: 13,
    color: colors.text.secondary,
  },
  relativeText: {
    fontFamily: fontFamily.medium,
    fontSize: 13,
    lineHeight: 18,
    color: colors.text.secondary,
  },
  relativeTodayText: {
    color: colors.primary.DEFAULT,
    fontFamily: fontFamily.bold,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: spacing.xs,
  },
  notesPreview: {
    fontFamily: fontFamily.regular,
    fontSize: 12,
    lineHeight: 17,
    color: colors.text.secondary,
  },
  designPill: {
    minHeight: touchTarget.min,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 2,
    borderRadius: radii.md,
    backgroundColor: colors.surface.tonal,
  },
  designPillLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  designIconWrap: {
    width: 32,
    height: 32,
    borderRadius: radii.sm,
    backgroundColor: colors.surface.DEFAULT,
    alignItems: 'center',
    justifyContent: 'center',
  },
  designPillTextWrap: {
    flex: 1,
    gap: 4,
  },
  designPillTitle: {
    fontFamily: fontFamily.semiBold,
    fontSize: 13,
    color: colors.text.primary,
  },
  designStatusChip: {
    alignSelf: 'flex-start',
  },
  actionRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    paddingTop: spacing.xs + 2,
    borderTopWidth: 1,
    borderTopColor: '#F1F0F5',
  },
  actionButton: {
    flex: 1,
    minWidth: 132,
  },
  pressed: {
    opacity: 0.78,
  },
});
