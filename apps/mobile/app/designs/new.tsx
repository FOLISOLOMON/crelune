import { useMemo, useState } from 'react';
import { StyleSheet } from 'react-native';
import type { CreateDesignJobInput } from '@crelune/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { invalidateAfterDesignMutation } from '@/api/cache-invalidation';
import { mobileApiClient } from '@/auth/runtime';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { DesignJobForm } from '@/features/designs/DesignJobForm';
import {
  createInitialFormValuesFromParams,
  describeDesignApiError,
  type DescribedDesignError,
} from '@/features/designs/design-helpers';
import { useSafeBack } from '@/hooks/useSafeBack';
import { useSafeTopEdges } from '@/hooks/useSafeTopEdges';
import { useUnsavedChangesGuard } from '@/hooks/useUnsavedChangesGuard';
import { useNetworkStatus } from '@/providers/NetworkProvider';
import { colors } from '@/theme/tokens';

function firstParam(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

export default function NewDesignJobScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const safeTopEdges = useSafeTopEdges();
  const safeBack = useSafeBack('/(tabs)/designs');
  const { isOnline } = useNetworkStatus();

  const rawParams = useLocalSearchParams<{
    memberId?: string | string[];
    category?: string | string[];
    birthdayTargetYear?: string | string[];
    templateId?: string | string[];
    templateVersionId?: string | string[];
    dueDate?: string | string[];
    title?: string | string[];
  }>();

  const memberIdParam = firstParam(rawParams.memberId);
  const categoryParam = firstParam(rawParams.category);
  const birthdayTargetYearParam = firstParam(rawParams.birthdayTargetYear);
  const templateIdParam = firstParam(rawParams.templateId);
  const templateVersionIdParam = firstParam(rawParams.templateVersionId);
  const dueDateParam = firstParam(rawParams.dueDate);
  const titleParam = firstParam(rawParams.title);

  const initialValues = useMemo(
    () =>
      createInitialFormValuesFromParams({
        memberId: memberIdParam,
        category: categoryParam,
        birthdayTargetYear: birthdayTargetYearParam,
        templateId: templateIdParam,
        templateVersionId: templateVersionIdParam,
        dueDate: dueDateParam,
        title: titleParam,
      }),
    [
      memberIdParam,
      categoryParam,
      birthdayTargetYearParam,
      templateIdParam,
      templateVersionIdParam,
      dueDateParam,
      titleParam,
    ]
  );

  const [isDirty, setIsDirty] = useState(false);
  const [serverError, setServerError] = useState<DescribedDesignError | null>(
    null
  );

  const createMutation = useMutation({
    mutationFn: (payload: CreateDesignJobInput) =>
      mobileApiClient.createDesignJob(payload),
    onSuccess: async (result) => {
      setServerError(null);
      await invalidateAfterDesignMutation(
        queryClient,
        result.job.id,
        result.job.memberId
      );
      unsavedGuard.allowNextNavigation();
      router.replace({
        pathname: '/designs/[id]',
        params: { id: result.job.id },
      });
    },
    onError: (err) => {
      setServerError(
        describeDesignApiError(
          err,
          'Unable to create design job right now. Please check your details and try again.',
          isOnline
        )
      );
    },
  });

  const unsavedGuard = useUnsavedChangesGuard({
    isDirty,
    isSubmitting: createMutation.isPending,
  });

  const handleRequestLeave = () => {
    unsavedGuard.requestNavigation(safeBack);
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={safeTopEdges}>
      <ScreenHeader
        testID="design-new-header"
        title="New Design Job"
        subtitle="Create creative request"
        fallbackHref="/(tabs)/designs"
        onBackPress={handleRequestLeave}
      />

      <DesignJobForm
        mode="create"
        initialValues={initialValues}
        submitLabel="Create Design Job"
        isSubmitting={createMutation.isPending}
        serverError={serverError}
        onDismissServerError={() => setServerError(null)}
        onSubmitCreate={(payload) => createMutation.mutate(payload)}
        onDirtyChange={setIsDirty}
        onCancel={handleRequestLeave}
      />

      <ConfirmDialog
        testID="design-new-discard-dialog"
        visible={unsavedGuard.dialogVisible}
        title="Discard unsaved design brief?"
        message="You have unsaved details in this design job. Leaving now will discard your changes."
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
});
