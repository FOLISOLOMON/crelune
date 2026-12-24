import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { type Href, useLocalSearchParams, useRouter } from 'expo-router';
import type { UpdateMemberInput } from '@crelune/shared';
import { UserX } from 'lucide-react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { invalidateAfterMemberMutation } from '@/api/cache-invalidation';
import { ApiClientError } from '@/api/client';
import { queryKeys } from '@/api/query-keys';
import { mobileApiClient } from '@/auth/runtime';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { EmptyState } from '@/components/ui/EmptyState';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { DetailSkeleton } from '@/components/ui/SkeletonBlock';
import { StatusBanner } from '@/components/ui/StatusBanner';
import {
  MemberForm,
  type MemberFormInitialValues,
} from '@/features/members/MemberForm';
import { formatMemberErrorMessage } from '@/features/members/member-formatters';
import { useSafeBack } from '@/hooks/useSafeBack';
import { useSafeTopEdges } from '@/hooks/useSafeTopEdges';
import { useUnsavedChangesGuard } from '@/hooks/useUnsavedChangesGuard';
import { useAuth } from '@/providers/AuthProvider';
import { useNetworkStatus } from '@/providers/NetworkProvider';
import { colors, spacing } from '@/theme/tokens';

function normalizeParamId(raw: string | string[] | undefined): string {
  if (Array.isArray(raw)) {
    return (raw[0] ?? '').trim();
  }
  return (raw ?? '').trim();
}

export default function EditMemberScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const safeTopEdges = useSafeTopEdges();
  const { isAuthenticated } = useAuth();
  const { isOnline } = useNetworkStatus();
  const { id } = useLocalSearchParams<{ id?: string | string[] }>();

  const memberId = normalizeParamId(id);
  const fallbackHref: Href = memberId
    ? ({
        pathname: '/members/[id]',
        params: { id: memberId },
      } as Href)
    : ('/(tabs)/members' as Href);
  const safeBack = useSafeBack(fallbackHref);

  const [isDirty, setIsDirty] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  const memberQuery = useQuery({
    queryKey: queryKeys.members.detail(memberId),
    queryFn: () => mobileApiClient.fetchMember(memberId),
    enabled: isAuthenticated && memberId.length > 0,
  });

  const updateMutation = useMutation({
    mutationFn: (payload: UpdateMemberInput) =>
      mobileApiClient.updateMember(memberId, payload),
    onSuccess: async (result) => {
      setServerError(null);
      queryClient.setQueryData(queryKeys.members.detail(memberId), result);
      await invalidateAfterMemberMutation(queryClient, memberId);
      unsavedGuard.allowNextNavigation();
      safeBack();
    },
    onError: (err) => {
      setServerError(
        formatMemberErrorMessage(
          err,
          'Could not save changes to this member. Your edits were preserved.',
          isOnline
        )
      );
    },
  });

  const unsavedGuard = useUnsavedChangesGuard({
    isDirty,
    isSubmitting: updateMutation.isPending,
  });

  const member = memberQuery.data?.member ?? null;

  const initialValues = useMemo<MemberFormInitialValues | undefined>(() => {
    if (!member) return undefined;
    return {
      fullName: member.fullName,
      preferredName: member.preferredName ?? '',
      birthMonth: member.birthMonth,
      birthDay: member.birthDay,
      birthYearText:
        member.birthYear !== null ? String(member.birthYear) : '',
      phone: member.phone ?? '',
      email: member.email ?? '',
      notes: member.notes ?? '',
    };
  }, [member]);

  const isInitialLoading =
    memberId.length > 0 && memberQuery.isPending && !member;
  const isNotFound =
    memberId.length === 0 ||
    (memberQuery.isError &&
      memberQuery.error instanceof ApiClientError &&
      memberQuery.error.kind === 'NOT_FOUND');

  return (
    <SafeAreaView style={styles.safeArea} edges={safeTopEdges}>
      <ScreenHeader
        testID="edit-member-header"
        title="Edit Member"
        subtitle={member?.fullName}
        fallbackHref={fallbackHref}
        onBackPress={() => unsavedGuard.requestNavigation(safeBack)}
      />

      {isInitialLoading ? (
        <ScrollView contentContainerStyle={styles.stateContainer}>
          <DetailSkeleton testID="edit-member-skeleton" />
        </ScrollView>
      ) : isNotFound ? (
        <View style={styles.stateContainer}>
          <EmptyState
            testID="edit-member-not-found"
            icon={<UserX size={22} color={colors.primary.DEFAULT} />}
            title="Member not found"
            description="This member record could not be loaded for editing."
            actionLabel="Back to Members"
            onAction={() => {
              router.replace('/(tabs)/members' as Href);
            }}
          />
        </View>
      ) : memberQuery.isError && !member ? (
        <View style={styles.stateContainer}>
          <StatusBanner
            testID="edit-member-error-banner"
            tone={isOnline ? 'error' : 'warning'}
            title={isOnline ? 'Unable to load member' : 'Offline mode'}
            message={formatMemberErrorMessage(
              memberQuery.error,
              'Could not load member details right now.',
              isOnline
            )}
          />
          <PrimaryButton
            testID="edit-member-retry-button"
            label="Retry"
            variant="secondary"
            isLoading={memberQuery.isFetching}
            onPress={() => {
              void memberQuery.refetch();
            }}
          />
        </View>
      ) : member && initialValues ? (
        <MemberForm
          key={member.id}
          mode="edit"
          initialValues={initialValues}
          isSubmitting={updateMutation.isPending}
          isOnline={isOnline}
          serverError={serverError}
          onDismissServerError={() => setServerError(null)}
          onDirtyChange={setIsDirty}
          onCancel={() => unsavedGuard.requestNavigation(safeBack)}
          onSubmitEdit={(payload) => {
            setServerError(null);
            updateMutation.mutate(payload);
          }}
          submitLabel="Save Changes"
        />
      ) : null}

      <ConfirmDialog
        testID="unsaved-changes-dialog"
        visible={unsavedGuard.dialogVisible}
        title="Discard unsaved changes?"
        message="You have unsaved edits for this member. Leaving now will discard them."
        confirmLabel="Discard Changes"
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
  stateContainer: {
    padding: spacing.lg,
    gap: spacing.md,
  },
});
