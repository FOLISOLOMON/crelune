import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import {
  DESIGN_JOB_STATUSES,
  getAllowedNextDesignJobStatuses,
  type DesignJobDetail,
  type DesignJobStatus,
  type TransitionDesignJobInput,
} from '@crelune/shared';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { StatusBanner } from '@/components/ui/StatusBanner';
import { SurfaceCard } from '@/components/ui/SurfaceCard';
import { TextField } from '@/components/ui/TextField';
import {
  getTransitionActionMeta,
  type TransitionActionMeta,
} from '@/features/designs/design-helpers';
import { colors, spacing, typography } from '@/theme/tokens';

export interface DesignTransitionSectionProps {
  job: DesignJobDetail;
  isOnline: boolean;
  isPending: boolean;
  errorMessage: string | null;
  successMessage: string | null;
  onDismissError: () => void;
  onDismissSuccess: () => void;
  onTransition: (input: TransitionDesignJobInput) => void;
}

export function DesignTransitionSection({
  job,
  isOnline,
  isPending,
  errorMessage,
  successMessage,
  onDismissError,
  onDismissSuccess,
  onTransition,
}: DesignTransitionSectionProps) {
  const [note, setNote] = useState('');
  const [pendingConfirm, setPendingConfirm] =
    useState<TransitionActionMeta | null>(null);

  const allowedStatuses = getAllowedNextDesignJobStatuses(job.status);
  const stageIndex = Math.max(0, DESIGN_JOB_STATUSES.indexOf(job.status)) + 1;
  const totalStages = DESIGN_JOB_STATUSES.length;

  // Clear transition note & confirmation modal when server confirms a new status
  useEffect(() => {
    setNote('');
    setPendingConfirm(null);
  }, [job.status]);

  const dispatchTransition = (target: DesignJobStatus) => {
    const trimmedNote = note.trim();
    const payload: TransitionDesignJobInput = trimmedNote
      ? { status: target, note: trimmedNote }
      : { status: target };
    onTransition(payload);
  };

  const handleActionPress = (meta: TransitionActionMeta) => {
    if (!isOnline || isPending) {
      return;
    }
    onDismissError();
    onDismissSuccess();

    if (meta.requiresConfirmation) {
      setPendingConfirm(meta);
      return;
    }

    dispatchTransition(meta.target);
  };

  const handleConfirmPending = () => {
    if (!pendingConfirm || !isOnline || isPending) {
      return;
    }
    const target = pendingConfirm.target;
    setPendingConfirm(null);
    dispatchTransition(target);
  };

  return (
    <View style={styles.sectionBlock} testID="design-transition-section">
      <SectionHeader
        title="Workflow Status"
        meta={`Stage ${stageIndex} of ${totalStages}`}
      />
      <SurfaceCard style={styles.card}>
        <View style={styles.progressTrack} accessibilityElementsHidden>
          {DESIGN_JOB_STATUSES.slice(0, 7).map((stage, idx) => (
            <View
              key={stage}
              style={[
                styles.progressDot,
                idx < stageIndex && styles.progressDotActive,
              ]}
            />
          ))}
        </View>

        {job.status === 'EXPORTED' ? (
          <StatusBanner
            testID="design-exported-publish-notice"
            tone="info"
            title="Exported is distinct from Published"
            message="Exporting artwork never publishes automatically. Inspect your exported deliverables below, approve the final file, and confirm publication explicitly once released."
          />
        ) : null}

        {errorMessage ? (
          <StatusBanner
            testID="design-transition-error"
            tone="error"
            title="Unable to update status"
            message={errorMessage}
            onDismiss={onDismissError}
          />
        ) : null}

        {successMessage ? (
          <StatusBanner
            testID="design-transition-success"
            tone="success"
            message={successMessage}
            onDismiss={onDismissSuccess}
          />
        ) : null}

        {!isOnline && allowedStatuses.length > 0 ? (
          <StatusBanner
            tone="warning"
            message="You are offline. Reconnect to change workflow status."
          />
        ) : null}

        {allowedStatuses.length === 0 ? (
          <View
            testID="design-transition-terminal-notice"
            style={styles.terminalBox}
          >
            <Text style={typography.secondary}>
              This design job is marked Published and finalised. No further
              workflow transitions are available.
            </Text>
          </View>
        ) : (
          <>
            <TextField
              testID="design-transition-note-input"
              label="Transition Note (optional)"
              value={note}
              onChangeText={setNote}
              placeholder="Add review feedback or release context…"
              maxLength={2000}
              editable={!isPending && isOnline}
            />

            <View style={styles.actionsList}>
              {(() => {
                const primaryNext = allowedStatuses.find(
                  (s, idx) => idx === 0 && s !== 'CANCELLED'
                );
                const secondaryNext = allowedStatuses.filter(
                  (s) => s !== primaryNext && s !== 'CANCELLED'
                );
                const hasCancel = allowedStatuses.includes('CANCELLED');

                const renderTransitionBtn = (
                  nextStatus: DesignJobStatus,
                  isPrimaryForward: boolean,
                  compact = false
                ) => {
                  const actionMeta = getTransitionActionMeta(
                    job.status,
                    nextStatus,
                    isPrimaryForward
                  );
                  return (
                    <PrimaryButton
                      key={nextStatus}
                      testID={`design-transition-btn-${nextStatus}`}
                      label={actionMeta.label}
                      variant={actionMeta.variant}
                      size={compact ? 'sm' : 'md'}
                      fullWidth={!compact}
                      style={compact ? styles.compactActionBtn : undefined}
                      isLoading={isPending}
                      disabled={!isOnline || isPending}
                      accessibilityHint={
                        actionMeta.requiresConfirmation
                          ? 'Opens a confirmation dialog before applying this change.'
                          : undefined
                      }
                      onPress={() => handleActionPress(actionMeta)}
                    />
                  );
                };

                return (
                  <>
                    {primaryNext ? renderTransitionBtn(primaryNext, true) : null}
                    {secondaryNext.length > 0 ? (
                      <View style={styles.secondaryActionsRow}>
                        {secondaryNext.map((s) =>
                          renderTransitionBtn(s, false, secondaryNext.length > 1)
                        )}
                      </View>
                    ) : null}
                    {hasCancel ? renderTransitionBtn('CANCELLED', false) : null}
                  </>
                );
              })()}
            </View>
          </>
        )}
      </SurfaceCard>

      <ConfirmDialog
        testID={
          pendingConfirm?.target === 'PUBLISHED'
            ? 'design-publish-confirm-dialog'
            : 'design-cancel-confirm-dialog'
        }
        visible={pendingConfirm !== null}
        title={pendingConfirm?.confirmTitle ?? 'Confirm Status Change'}
        message={pendingConfirm?.confirmMessage ?? ''}
        confirmLabel={pendingConfirm?.confirmLabel ?? 'Confirm'}
        cancelLabel={pendingConfirm?.cancelLabel ?? 'Cancel'}
        confirmVariant={pendingConfirm?.confirmVariant ?? 'primary'}
        isLoading={isPending}
        onCancel={() => setPendingConfirm(null)}
        onConfirm={handleConfirmPending}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  sectionBlock: {
    gap: spacing.sm,
  },
  card: {
    gap: spacing.md,
  },
  progressTrack: {
    flexDirection: 'row',
    gap: 4,
  },
  progressDot: {
    flex: 1,
    height: 5,
    borderRadius: 9999,
    backgroundColor: colors.surface.tonal,
  },
  progressDotActive: {
    backgroundColor: colors.primary.DEFAULT,
  },
  terminalBox: {
    paddingVertical: spacing.xs,
  },
  actionsList: {
    gap: spacing.sm,
  },
  secondaryActionsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  compactActionBtn: {
    flex: 1,
  },
});
