import { useEffect, useRef, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useQueryClient } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { type Href, useRouter } from 'expo-router';
import type {
  CreateMemberInput,
  DuplicateCandidateSummary,
  MemberDetail,
} from '@crelune/shared';
import { ArrowRight, RotateCcw } from 'lucide-react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  invalidateAfterMemberMutation,
  invalidateAfterMemberPhotoMutation,
} from '@/api/cache-invalidation';
import { queryKeys } from '@/api/query-keys';
import { mobileApiClient } from '@/auth/runtime';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { StatusBanner } from '@/components/ui/StatusBanner';
import { StatusChip } from '@/components/ui/StatusChip';
import { SurfaceCard } from '@/components/ui/SurfaceCard';
import { MemberForm } from '@/features/members/MemberForm';
import {
  extractDuplicateCandidates,
  formatDuplicateMatchReason,
  formatMemberBirthday,
  formatMemberDisplayName,
  formatMemberErrorMessage,
} from '@/features/members/member-formatters';
import { useSafeBack } from '@/hooks/useSafeBack';
import { useSafeTopEdges } from '@/hooks/useSafeTopEdges';
import { useUnsavedChangesGuard } from '@/hooks/useUnsavedChangesGuard';
import {
  buildMemberPhotoFormData,
  type SelectedPhotoCandidate,
} from '@/media/photo-picker';
import { useNetworkStatus } from '@/providers/NetworkProvider';
import { colors, radii, spacing, typography } from '@/theme/tokens';

interface DuplicatePromptState {
  candidates: DuplicateCandidateSummary[];
  payload: CreateMemberInput;
  photo: SelectedPhotoCandidate | null;
}

interface PendingCreatedPhotoState {
  member: MemberDetail;
  photo: SelectedPhotoCandidate;
  errorMessage: string;
}

export default function AddMemberScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const safeTopEdges = useSafeTopEdges();
  const safeBack = useSafeBack('/(tabs)/members');
  const { isOnline } = useNetworkStatus();

  const [isDirty, setIsDirty] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isRetryingPhoto, setIsRetryingPhoto] = useState(false);
  const [photoUploadProgress, setPhotoUploadProgress] = useState<number>(0);
  const [serverError, setServerError] = useState<string | null>(null);
  const [duplicatePrompt, setDuplicatePrompt] =
    useState<DuplicatePromptState | null>(null);
  const [pendingPhotoRecovery, setPendingPhotoRecovery] =
    useState<PendingCreatedPhotoState | null>(null);

  const isMountedRef = useRef(true);
  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const unsavedGuard = useUnsavedChangesGuard({
    isDirty: isDirty && !pendingPhotoRecovery,
    isSubmitting: isSubmitting || isRetryingPhoto,
  });

  const navigateToProfile = (memberId: string) => {
    unsavedGuard.allowNextNavigation();
    router.replace({
      pathname: '/members/[id]',
      params: { id: memberId },
    } as Href);
  };

  const uploadPhotoForCreatedMember = async (
    createdMember: MemberDetail,
    photo: SelectedPhotoCandidate
  ): Promise<boolean> => {
    setPhotoUploadProgress(0);
    try {
      const formData = buildMemberPhotoFormData(photo);
      const photoResponse = await mobileApiClient.uploadMemberPhoto(
        createdMember.id,
        formData,
        {
          onProgress: ({ fraction }) => {
            if (!isMountedRef.current) return;
            setPhotoUploadProgress(
              Math.max(0, Math.min(100, Math.round(fraction * 100)))
            );
          },
        }
      );

      if (!isMountedRef.current) return false;
      queryClient.setQueryData(queryKeys.members.detail(createdMember.id), {
        member: photoResponse.member,
      });
      await invalidateAfterMemberPhotoMutation(queryClient, createdMember.id);
      return true;
    } catch (uploadErr) {
      if (!isMountedRef.current) return false;
      setPendingPhotoRecovery({
        member: createdMember,
        photo,
        errorMessage: formatMemberErrorMessage(
          uploadErr,
          'Portrait upload failed. The member record was saved safely.',
          isOnline
        ),
      });
      return false;
    }
  };

  const submitMemberPayload = async (
    payload: CreateMemberInput,
    selectedPhoto: SelectedPhotoCandidate | null
  ) => {
    setIsSubmitting(true);
    setServerError(null);

    try {
      const response = await mobileApiClient.createMember(payload);
      if (!isMountedRef.current) return;

      const createdMember = response.member;
      setDuplicatePrompt(null);
      queryClient.setQueryData(
        queryKeys.members.detail(createdMember.id),
        response
      );
      await invalidateAfterMemberMutation(queryClient, createdMember.id);

      if (selectedPhoto) {
        const photoUploaded = await uploadPhotoForCreatedMember(
          createdMember,
          selectedPhoto
        );
        if (!isMountedRef.current) return;
        if (!photoUploaded) {
          return;
        }
      }

      navigateToProfile(createdMember.id);
    } catch (err) {
      if (!isMountedRef.current) return;

      const candidates = extractDuplicateCandidates(err);
      if (candidates) {
        setDuplicatePrompt({
          candidates,
          payload,
          photo: selectedPhoto,
        });
        return;
      }

      setDuplicatePrompt(null);
      setServerError(
        formatMemberErrorMessage(
          err,
          'Could not create member right now. Your form details were preserved.',
          isOnline
        )
      );
    } finally {
      if (isMountedRef.current) {
        setIsSubmitting(false);
      }
    }
  };

  const handleConfirmDuplicate = () => {
    if (!duplicatePrompt || isSubmitting) return;
    const confirmedPayload: CreateMemberInput = {
      ...duplicatePrompt.payload,
      confirmDuplicate: true,
    };
    const photo = duplicatePrompt.photo;
    void submitMemberPayload(confirmedPayload, photo);
  };

  const handleRetryCreatedPhoto = async () => {
    if (!pendingPhotoRecovery || isRetryingPhoto || !isOnline) return;
    setIsRetryingPhoto(true);
    try {
      const ok = await uploadPhotoForCreatedMember(
        pendingPhotoRecovery.member,
        pendingPhotoRecovery.photo
      );
      if (ok && isMountedRef.current) {
        navigateToProfile(pendingPhotoRecovery.member.id);
      }
    } finally {
      if (isMountedRef.current) {
        setIsRetryingPhoto(false);
      }
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={safeTopEdges}>
      <ScreenHeader
        testID="add-member-header"
        title="Add Member"
        subtitle={
          pendingPhotoRecovery
            ? 'Member saved — portrait retry'
            : 'New private directory record'
        }
        fallbackHref="/(tabs)/members"
        onBackPress={() => {
          if (pendingPhotoRecovery) {
            navigateToProfile(pendingPhotoRecovery.member.id);
            return;
          }
          unsavedGuard.requestNavigation(safeBack);
        }}
      />

      {pendingPhotoRecovery ? (
        <ScrollView
          contentContainerStyle={styles.recoveryContent}
          showsVerticalScrollIndicator={false}
        >
          <StatusBanner
            testID="member-created-success-banner"
            tone="success"
            title="Member saved"
            message={`${pendingPhotoRecovery.member.fullName} was added to your CRELUNE directory.`}
          />

          <StatusBanner
            testID="member-created-photo-error-banner"
            tone="error"
            title="Portrait upload did not finish"
            message={pendingPhotoRecovery.errorMessage}
          />

          <SurfaceCard
            testID="member-created-photo-retry-card"
            style={styles.recoveryCard}
          >
            <View style={styles.recoveryPreviewRow}>
              <View style={styles.recoveryPhotoFrame}>
                <Image
                  source={{ uri: pendingPhotoRecovery.photo.uri }}
                  cachePolicy="none"
                  contentFit="cover"
                  accessibilityLabel={`Selected portrait for ${pendingPhotoRecovery.member.fullName}`}
                  style={styles.recoveryPhotoImage}
                />
              </View>
              <View style={styles.recoveryMeta}>
                <Text style={typography.cardTitle} numberOfLines={1}>
                  {pendingPhotoRecovery.photo.name}
                </Text>
                <Text style={typography.secondary}>
                  {isRetryingPhoto
                    ? `Retrying upload… ${photoUploadProgress}%`
                    : 'Your selected photo is still ready to upload, or you can skip and add it later from the profile.'}
                </Text>
              </View>
            </View>

            <View style={styles.recoveryActions}>
              <PrimaryButton
                testID="retry-created-member-photo-button"
                label="Retry Photo Upload"
                variant="primary"
                icon={<RotateCcw size={16} color={colors.text.inverted} />}
                isLoading={isRetryingPhoto}
                disabled={!isOnline || isRetryingPhoto}
                onPress={() => {
                  void handleRetryCreatedPhoto();
                }}
              />
              <PrimaryButton
                testID="go-to-created-member-profile-button"
                label="Go to Member Profile"
                variant="secondary"
                icon={<ArrowRight size={16} color={colors.text.primary} />}
                disabled={isRetryingPhoto}
                onPress={() => {
                  navigateToProfile(pendingPhotoRecovery.member.id);
                }}
              />
            </View>
          </SurfaceCard>
        </ScrollView>
      ) : (
        <MemberForm
          mode="create"
          isSubmitting={isSubmitting}
          isOnline={isOnline}
          serverError={serverError}
          onDismissServerError={() => setServerError(null)}
          onDirtyChange={setIsDirty}
          onCancel={() => unsavedGuard.requestNavigation(safeBack)}
          onSubmitCreate={(payload, selectedPhoto) => {
            void submitMemberPayload(payload, selectedPhoto);
          }}
        />
      )}

      {/* 409 Potential Duplicate Confirmation Dialog */}
      <ConfirmDialog
        testID="duplicate-member-dialog"
        visible={duplicatePrompt !== null}
        title="Possible Duplicate Member"
        message="CRELUNE found existing record(s) that match these details. Review them carefully before creating another member."
        confirmLabel="Create Anyway"
        cancelLabel="Cancel"
        confirmVariant="primary"
        isLoading={isSubmitting}
        onConfirm={handleConfirmDuplicate}
        onCancel={() => {
          if (!isSubmitting) {
            setDuplicatePrompt(null);
          }
        }}
      >
        <View style={styles.candidatesList}>
          {duplicatePrompt?.candidates.map((candidate) => (
            <View
              key={candidate.id}
              testID={`duplicate-candidate-${candidate.id}`}
              style={styles.candidateCard}
            >
              <View style={styles.candidateHeaderRow}>
                <Text
                  style={[typography.cardTitle, styles.candidateName]}
                  numberOfLines={2}
                >
                  {formatMemberDisplayName(candidate)}
                </Text>
                {candidate.isArchived ? (
                  <StatusChip
                    testID={`duplicate-candidate-archived-${candidate.id}`}
                    label="Archived"
                    tone="neutral"
                  />
                ) : null}
              </View>
              <Text style={typography.caption}>
                {formatDuplicateMatchReason(candidate.matchReason)}
              </Text>
              {candidate.birthMonth !== null && candidate.birthDay !== null ? (
                <Text style={typography.caption}>
                  Birthday:{' '}
                  {formatMemberBirthday({
                    birthMonth: candidate.birthMonth,
                    birthDay: candidate.birthDay,
                    birthYear: null,
                  })}
                </Text>
              ) : null}
            </View>
          ))}
        </View>
      </ConfirmDialog>

      {/* Unsaved Changes Guard Dialog */}
      <ConfirmDialog
        testID="unsaved-changes-dialog"
        visible={unsavedGuard.dialogVisible}
        title="Discard unsaved member?"
        message="You have unsaved details on this form. Leaving now will discard your changes."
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
  candidatesList: {
    gap: spacing.sm,
  },
  candidateCard: {
    backgroundColor: colors.surface.subtle,
    borderWidth: 1,
    borderColor: colors.border.DEFAULT,
    borderRadius: radii.md,
    padding: spacing.md,
    gap: 3,
  },
  candidateHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  candidateName: {
    flex: 1,
  },
  recoveryContent: {
    padding: spacing.lg,
    gap: spacing.md,
  },
  recoveryCard: {
    gap: spacing.lg,
  },
  recoveryPreviewRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  recoveryPhotoFrame: {
    width: 72,
    height: 72,
    borderRadius: radii.pill,
    overflow: 'hidden',
    backgroundColor: colors.primary.light,
    borderWidth: 1,
    borderColor: colors.lavender.light,
  },
  recoveryPhotoImage: {
    width: '100%',
    height: '100%',
  },
  recoveryMeta: {
    flex: 1,
    gap: spacing.xs,
  },
  recoveryActions: {
    gap: spacing.sm,
  },
});
