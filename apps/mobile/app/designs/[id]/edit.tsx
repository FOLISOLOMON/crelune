import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import {
  DESIGN_JOB_STATUS_LABELS,
  type UpdateDesignJobInput,
} from '@crelune/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { invalidateAfterDesignMutation } from '@/api/cache-invalidation';
import { queryKeys } from '@/api/query-keys';
import { mobileApiClient } from '@/auth/runtime';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { DetailSkeleton } from '@/components/ui/SkeletonBlock';
import { StatusBanner } from '@/components/ui/StatusBanner';
import { DesignJobForm } from '@/features/designs/DesignJobForm';
import {
  canEditDesignJob,
  createFormValuesFromJob,
  describeDesignApiError,
  type DescribedDesignError,
} from '@/features/designs/design-helpers';
import { useSafeBack } from '@/hooks/useSafeBack';
import { useSafeTopEdges } from '@/hooks/useSafeTopEdges';
import { useUnsavedChangesGuard } from '@/hooks/useUnsavedChangesGuard';
import { useAuth } from '@/providers/AuthProvider';
import { useNetworkStatus } from '@/providers/NetworkProvider';
import { colors, spacing } from '@/theme/tokens';

function firstParam(value: string | string[] | undefined): string {
  if (Array.isArray(value)) return value[0] ?? '';
  return value ?? '';
}

export default function EditDesignJobScreen() {
  const queryClient = useQueryClient();
  const safeTopEdges = useSafeTopEdges();
  const { isAuthenticated } = useAuth();
  const { isOnline } = useNetworkStatus();

  const rawParams = useLocalSearchParams<{ id?: string | string[] }>();
  const jobId = firstParam(rawParams.id).trim();

  const safeBack = useSafeBack(
    jobId
      ? { pathname: '/designs/[id]', params: { id: jobId } }
      : '/(tabs)/designs'
  );

  const [isDirty, setIsDirty] = useState(false);
  const [serverError, setServerError] = useState<DescribedDesignError | null>(
    null
  );

  const jobQuery = useQuery({
    queryKey: queryKeys.designs.detail(jobId),
    queryFn: () => mobileApiClient.fetchDesignJob(jobId),
    enabled: isAuthenticated && jobId.length > 0,
  });

  const job = jobQuery.data?.job;

  const initialValues = useMemo(
    () => (job ? createFormValuesFromJob(job) : null),
    [job]
  );

  const updateMutation = useMutation({
    mutationFn: (payload: UpdateDesignJobInput) =>
      mobileApiClient.updateDesignJob(jobId, payload),
    onSuccess: async (result) => {
      setServerError(null);
      queryClient.setQueryData(queryKeys.designs.detail(jobId), result);
      await invalidateAfterDesignMutation(
        queryClient,
        jobId,
        result.job.memberId
      );
      unsavedGuard.allowNextNavigation();
      safeBack();
    },
    onError: (err) => {
      setServerError(
        describeDesignApiError(
          err,
          'Unable to save design job changes right now. Please try again.',
          isOnline
        )
      );
    },
  });

  const unsavedGuard = useUnsavedChangesGuard({
    isDirty,
    isSubmitting: updateMutation.isPending,
  });

  const handleRequestLeave = () => {
    unsavedGuard.requestNavigation(safeBack);
  };

  if (!jobId) {
    return (
      <SafeAreaView style={styles.safeArea} edges={safeTopEdges}>
        <ScreenHeader title="Edit Design Job" fallbackHref="/(tabs)/designs" />
        <View style={styles.padded}>
          <StatusBanner
            tone="error"
            title="Invalid design job link"
            message="No design job identifier was provided."
          />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={safeTopEdges}>
      <ScreenHeader
        testID="design-edit-header"
        title="Edit Design Job"
        subtitle={job?.title}
        fallbackHref="/(tabs)/designs"
        onBackPress={handleRequestLeave}
      />

      {jobQuery.isPending && !job ? (
        <View style={styles.padded}>
          <DetailSkeleton testID="design-edit-skeleton" />
        </View>
      ) : jobQuery.isError && !job ? (
        <View style={styles.padded}>
          <StatusBanner
            testID="design-edit-load-error"
            tone={isOnline ? 'error' : 'warning'}
            title={
              describeDesignApiError(
                jobQuery.error,
                'Unable to load design job.',
                isOnline
              ).title
            }
            message={
              describeDesignApiError(
                jobQuery.error,
                'Unable to load design job for editing.',
                isOnline
              ).message
            }
            actionLabel="Retry"
            onAction={() => {
              void jobQuery.refetch();
            }}
          />
        </View>
      ) : job && !canEditDesignJob(job.status) ? (
        <View style={styles.padded}>
          <StatusBanner
            testID="design-edit-locked-banner"
            tone="info"
            title="Editing unavailable"
            message={`Design jobs in ${DESIGN_JOB_STATUS_LABELS[job.status]} status are read-only and cannot be edited.`}
          />
          <PrimaryButton
            label="Return to Design Job"
            variant="secondary"
            fullWidth
            onPress={safeBack}
          />
        </View>
      ) : job && initialValues ? (
        <DesignJobForm
          key={job.id}
          mode="edit"
          initialValues={initialValues}
          initialLinkedMember={job.member}
          initialTemplateBinding={job.templateBinding ?? null}
          submitLabel="Save Changes"
          isSubmitting={updateMutation.isPending}
          serverError={serverError}
          onDismissServerError={() => setServerError(null)}
          onSubmitEdit={(payload) => updateMutation.mutate(payload)}
          onDirtyChange={setIsDirty}
          onCancel={handleRequestLeave}
        />
      ) : null}

      <ConfirmDialog
        testID="design-edit-discard-dialog"
        visible={unsavedGuard.dialogVisible}
        title="Discard unsaved changes?"
        message="You have unsaved edits on this design job. Leaving now will discard those changes."
        confirmLabel="Discard"
        cancelLabel="Keep Editing"
        confirmVariant="danger"
        onConfirm={unsavedGuard.confirmDiscard}
        onCancel={unsavedGuard.cancelDiscard}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  padded: {
    padding: spacing.lg,
    gap: spacing.md,
  },
});
