import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { useQueryClient } from '@tanstack/react-query';
import { Image } from 'expo-image';
import type { MemberDetail } from '@crelune/shared';
import { Camera, ImagePlus, Trash2, Upload, X } from 'lucide-react-native';
import { invalidateAfterMemberPhotoMutation } from '@/api/cache-invalidation';
import { ApiClientError } from '@/api/client';
import { queryKeys } from '@/api/query-keys';
import { mobileApiClient } from '@/auth/runtime';
import { AuthenticatedImage } from '@/components/ui/AuthenticatedImage';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { StatusBanner } from '@/components/ui/StatusBanner';
import { StatusChip } from '@/components/ui/StatusChip';
import {
  formatIsoDateShort,
  formatMemberErrorMessage,
  formatPhotoByteSize,
} from '@/features/members/member-formatters';
import {
  CAMERA_UNAVAILABLE_MESSAGE,
  buildMemberPhotoFormData,
  defaultPhotoPickerAdapter,
  type PhotoPickerAdapter,
  type SelectedPhotoCandidate,
} from '@/media/photo-picker';
import { colors, fontFamily, radii, spacing, typography } from '@/theme/tokens';

export interface MemberPhotoSectionProps {
  member: MemberDetail;
  isOnline: boolean;
  photoPicker?: PhotoPickerAdapter;
  onPhotoMutated?: (updatedMember: MemberDetail) => void;
}

export function MemberPhotoSection({
  member,
  isOnline,
  photoPicker = defaultPhotoPickerAdapter,
  onPhotoMutated,
}: MemberPhotoSectionProps) {
  const queryClient = useQueryClient();

  const [pendingPhoto, setPendingPhoto] =
    useState<SelectedPhotoCandidate | null>(null);
  const [sizeWarning, setSizeWarning] = useState<string | null>(null);
  const [isPicking, setIsPicking] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<number>(0);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [infoNotice, setInfoNotice] = useState<string | null>(null);
  const [successNotice, setSuccessNotice] = useState<string | null>(null);

  const [removeDialogVisible, setRemoveDialogVisible] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  const abortControllerRef = useRef<AbortController | null>(null);
  const isMountedRef = useRef(true);
  const photoCapabilities = photoPicker.getCapabilities();

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      abortControllerRef.current?.abort();
      abortControllerRef.current = null;
    };
  }, []);

  // Reset staged photo if member becomes archived
  useEffect(() => {
    if (!member.isActive) {
      abortControllerRef.current?.abort();
      abortControllerRef.current = null;
      setPendingPhoto(null);
      setSizeWarning(null);
      setUploadError(null);
    }
  }, [member.isActive]);

  const isArchived = !member.isActive;
  const actionsDisabled = isArchived || isUploading || isDeleting || isPicking;

  const handleChooseFromFiles = async () => {
    if (actionsDisabled) return;
    setIsPicking(true);
    setUploadError(null);
    setInfoNotice(null);
    setSuccessNotice(null);

    try {
      const result = await photoPicker.pickFromFiles();
      if (!isMountedRef.current) return;

      if (result.status === 'selected') {
        setPendingPhoto(result.photo);
        setSizeWarning(result.sizeWarning ?? null);
      } else if (result.status === 'invalid' || result.status === 'error') {
        setUploadError(result.message);
      } else if (result.status === 'unavailable') {
        setInfoNotice(result.message);
      }
    } finally {
      if (isMountedRef.current) {
        setIsPicking(false);
      }
    }
  };

  const handleCameraPress = async () => {
    if (actionsDisabled) return;
    setUploadError(null);
    setSuccessNotice(null);

    const result = await photoPicker.captureWithCamera();
    if (!isMountedRef.current) return;

    if (result.status === 'selected') {
      setPendingPhoto(result.photo);
      setSizeWarning(result.sizeWarning ?? null);
      setInfoNotice(null);
    } else if (result.status === 'unavailable') {
      setInfoNotice(result.message);
    } else if (result.status === 'invalid' || result.status === 'error') {
      setUploadError(result.message);
    }
  };

  const handleUploadPendingPhoto = async () => {
    if (!pendingPhoto || isArchived || !isOnline || isUploading) {
      return;
    }

    const controller = new AbortController();
    abortControllerRef.current = controller;

    setIsUploading(true);
    setUploadProgress(0);
    setUploadError(null);
    setInfoNotice(null);
    setSuccessNotice(null);

    try {
      const formData = buildMemberPhotoFormData(pendingPhoto);
      const response = await mobileApiClient.uploadMemberPhoto(
        member.id,
        formData,
        {
          signal: controller.signal,
          onProgress: ({ fraction }) => {
            if (!isMountedRef.current) return;
            const pct = Math.max(0, Math.min(100, Math.round(fraction * 100)));
            setUploadProgress(pct);
          },
        }
      );

      if (!isMountedRef.current) return;

      setUploadProgress(100);
      setPendingPhoto(null);
      setSizeWarning(null);
      setUploadError(null);
      setSuccessNotice('Member portrait updated.');

      queryClient.setQueryData(queryKeys.members.detail(member.id), {
        member: response.member,
      });
      await invalidateAfterMemberPhotoMutation(queryClient, member.id);
      onPhotoMutated?.(response.member);
    } catch (err) {
      if (!isMountedRef.current) return;

      if (err instanceof ApiClientError && err.kind === 'CANCELED') {
        setInfoNotice(
          'Upload canceled. Your selected photo is still ready if you want to try again.'
        );
      } else {
        // Preserve pendingPhoto preview so user can retry without re-picking!
        setUploadError(
          formatMemberErrorMessage(
            err,
            'Photo upload failed. Your selected photo is preserved — tap Retry Upload to try again.',
            isOnline
          )
        );
      }
    } finally {
      if (abortControllerRef.current === controller) {
        abortControllerRef.current = null;
      }
      if (isMountedRef.current) {
        setIsUploading(false);
      }
    }
  };

  const handleCancelUploadInFlight = () => {
    abortControllerRef.current?.abort();
  };

  const handleCancelStagedPhoto = () => {
    if (isUploading) return;
    setPendingPhoto(null);
    setSizeWarning(null);
    setUploadError(null);
    setInfoNotice(null);
  };

  const handleConfirmRemovePhoto = async () => {
    if (isArchived || !isOnline || isDeleting) return;
    setIsDeleting(true);
    setUploadError(null);
    setInfoNotice(null);
    setSuccessNotice(null);

    try {
      const response = await mobileApiClient.deleteMemberPhoto(member.id);
      if (!isMountedRef.current) return;

      setRemoveDialogVisible(false);
      setSuccessNotice('Member portrait removed.');
      queryClient.setQueryData(queryKeys.members.detail(member.id), {
        member: response.member,
      });
      await invalidateAfterMemberPhotoMutation(queryClient, member.id);
      onPhotoMutated?.(response.member);
    } catch (err) {
      if (!isMountedRef.current) return;
      setRemoveDialogVisible(false);
      setUploadError(
        formatMemberErrorMessage(
          err,
          'Could not remove member portrait right now.',
          isOnline
        )
      );
    } finally {
      if (isMountedRef.current) {
        setIsDeleting(false);
      }
    }
  };

  const photoUpdatedLabel = formatIsoDateShort(member.photoUpdatedAt);

  return (
    <View style={styles.container} testID="member-photo-section">
      {/* Large Portrait / Local Staged Preview */}
      <View style={styles.portraitRow}>
        {pendingPhoto ? (
          <View style={styles.stagedFrame}>
            <Image
              testID="member-photo-local-preview"
              accessibilityLabel={`Local preview of selected photo: ${pendingPhoto.name}`}
              source={{ uri: pendingPhoto.uri }}
              cachePolicy="none"
              contentFit="cover"
              style={styles.stagedImage}
            />
          </View>
        ) : (
          <AuthenticatedImage
            testID="member-profile-photo"
            path={member.hasPhoto ? `/api/members/${member.id}/photo` : null}
            versionKey={member.photoUpdatedAt}
            fallbackName={member.fullName}
            shape="avatar"
            size={92}
            accessibilityLabel={
              member.hasPhoto
                ? `Portrait of ${member.fullName}`
                : `Initials avatar for ${member.fullName}`
            }
          />
        )}

        <View style={styles.portraitMeta}>
          {pendingPhoto ? (
            <>
              <StatusChip
                testID="member-photo-staged-label"
                label="Ready to upload — not saved yet"
                tone="warning"
              />
              <Text style={typography.cardTitle} numberOfLines={1}>
                {pendingPhoto.name}
              </Text>
              <Text style={typography.caption}>
                {[
                  formatPhotoByteSize(pendingPhoto.size),
                  pendingPhoto.mimeType,
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </Text>
            </>
          ) : (
            <>
              <Text style={typography.cardTitle}>
                {member.hasPhoto ? 'Member Portrait' : 'No Portrait Yet'}
              </Text>
              <Text style={typography.secondary}>
                {member.hasPhoto
                  ? photoUpdatedLabel
                    ? `Updated ${photoUpdatedLabel}. Ready for birthday flyers and directory cards.`
                    : 'Ready for birthday flyers and directory cards.'
                  : 'Upload a JPEG, PNG, or WebP portrait (max 10 MB) for birthday flyers and directory cards.'}
              </Text>
            </>
          )}
        </View>
      </View>

      {/* Archived Member Notice */}
      {isArchived ? (
        <StatusBanner
          testID="member-photo-archived-notice"
          tone="info"
          title="Photo changes disabled while archived"
          message="Restore this member first to upload, replace, or remove their profile photo."
        />
      ) : null}

      {/* Offline Notice */}
      {!isArchived && !isOnline ? (
        <StatusBanner
          testID="member-photo-offline-notice"
          tone="warning"
          message="You are offline. Reconnect to upload or remove a member photo."
        />
      ) : null}

      {/* Large File Size Advisory */}
      {sizeWarning && pendingPhoto ? (
        <StatusBanner
          testID="member-photo-size-warning"
          tone="warning"
          message={sizeWarning}
        />
      ) : null}

      {/* Info / Camera Unavailable Notice */}
      {infoNotice ? (
        <StatusBanner
          testID="member-photo-info-banner"
          tone="info"
          message={infoNotice}
          onDismiss={() => setInfoNotice(null)}
        />
      ) : null}

      {/* Success Banner */}
      {successNotice ? (
        <StatusBanner
          testID="member-photo-success-banner"
          tone="success"
          message={successNotice}
          onDismiss={() => setSuccessNotice(null)}
        />
      ) : null}

      {/* Upload / Validation Error Banner */}
      {uploadError ? (
        <StatusBanner
          testID="member-photo-error-banner"
          tone="error"
          title="Photo action unsuccessful"
          message={uploadError}
          onDismiss={() => setUploadError(null)}
        />
      ) : null}

      {/* Upload Progress Indicator & Cancel-in-Flight */}
      {isUploading ? (
        <View
          testID="member-photo-upload-progress"
          accessibilityRole="progressbar"
          accessibilityLabel={`Uploading photo ${uploadProgress} percent`}
          accessibilityValue={{ min: 0, max: 100, now: uploadProgress }}
          style={styles.progressBox}
        >
          <View style={styles.progressHeader}>
            <Text style={typography.label}>
              Uploading portrait… {uploadProgress}%
            </Text>
            <PrimaryButton
              testID="member-photo-cancel-upload-button"
              label="Cancel Upload"
              variant="ghost"
              size="sm"
              icon={<X size={14} color={colors.primary.DEFAULT} />}
              onPress={handleCancelUploadInFlight}
            />
          </View>
          <View style={styles.progressTrack}>
            <View
              style={[
                styles.progressFill,
                { width: `${Math.max(4, uploadProgress)}%` },
              ]}
            />
          </View>
        </View>
      ) : null}

      {/* Staged Photo Actions (Upload / Retry / Cancel) */}
      {pendingPhoto && !isUploading ? (
        <View style={styles.actionRow}>
          <PrimaryButton
            testID={
              uploadError
                ? 'member-photo-retry-upload-button'
                : 'member-photo-upload-button'
            }
            label={uploadError ? 'Retry Upload' : 'Upload Photo'}
            variant="primary"
            icon={<Upload size={16} color={colors.text.inverted} />}
            disabled={!isOnline || isArchived}
            onPress={() => {
              void handleUploadPendingPhoto();
            }}
            style={styles.flex}
          />
          <PrimaryButton
            testID="member-photo-cancel-staged-button"
            label="Cancel"
            variant="secondary"
            onPress={handleCancelStagedPhoto}
          />
        </View>
      ) : null}

      {/* Picker / Camera / Remove Actions */}
      {!pendingPhoto && !isUploading ? (
        <View style={styles.actionsStack}>
          <View style={styles.tileRow}>
            <Pressable
              testID="member-photo-choose-button"
              accessibilityRole="button"
              accessibilityLabel={
                member.hasPhoto ? 'Replace Photo' : 'Choose Image File'
              }
              accessibilityState={{ disabled: actionsDisabled || isPicking }}
              disabled={actionsDisabled || isPicking}
              onPress={() => {
                void handleChooseFromFiles();
              }}
              style={({ pressed }) => [
                styles.photoActionTile,
                (actionsDisabled || isPicking) && styles.tileDisabled,
                pressed && styles.pressed,
              ]}
            >
              {isPicking ? (
                <ActivityIndicator size="small" color={colors.text.primary} />
              ) : (
                <ImagePlus size={18} strokeWidth={1.75} color={colors.text.primary} />
              )}
              <Text style={styles.photoActionTileLabel} numberOfLines={1}>
                {member.hasPhoto ? 'Replace Photo' : 'Choose Image'}
              </Text>
            </Pressable>

            <Pressable
              testID="member-photo-camera-button"
              accessibilityRole="button"
              accessibilityLabel="Take Photo (Camera)"
              accessibilityState={{
                disabled: actionsDisabled || !photoCapabilities.canCaptureCamera,
              }}
              disabled={actionsDisabled || !photoCapabilities.canCaptureCamera}
              onPress={() => {
                void handleCameraPress();
              }}
              style={({ pressed }) => [
                styles.photoActionTile,
                (actionsDisabled || !photoCapabilities.canCaptureCamera) &&
                  styles.tileDisabled,
                pressed && styles.pressed,
              ]}
            >
              <Camera
                size={18}
                strokeWidth={1.75}
                color={
                  photoCapabilities.canCaptureCamera
                    ? colors.text.primary
                    : colors.text.secondary
                }
              />
              <Text
                style={[
                  styles.photoActionTileLabel,
                  !photoCapabilities.canCaptureCamera && styles.tileLabelMuted,
                ]}
                numberOfLines={1}
              >
                Take Photo
              </Text>
            </Pressable>
          </View>

          {!photoCapabilities.canCaptureCamera ? (
            <Text
              testID="member-photo-camera-unavailable-caption"
              style={typography.caption}
            >
              {photoCapabilities.cameraUnavailableReason ||
                CAMERA_UNAVAILABLE_MESSAGE}
            </Text>
          ) : null}

          {member.hasPhoto ? (
            <PrimaryButton
              testID="member-photo-remove-button"
              label="Remove Photo"
              variant="ghost"
              size="sm"
              icon={<Trash2 size={15} color={colors.primary.DEFAULT} />}
              disabled={actionsDisabled || !isOnline}
              onPress={() => setRemoveDialogVisible(true)}
              style={styles.removeButton}
            />
          ) : null}
        </View>
      ) : null}

      <ConfirmDialog
        testID="member-photo-remove-dialog"
        visible={removeDialogVisible}
        title="Remove Profile Photo?"
        message={`This removes ${member.fullName}'s stored portrait from CRELUNE. You can upload a new photo later.`}
        confirmLabel="Remove Photo"
        cancelLabel="Cancel"
        confirmVariant="danger"
        isLoading={isDeleting}
        onConfirm={() => {
          void handleConfirmRemovePhoto();
        }}
        onCancel={() => setRemoveDialogVisible(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: spacing.md,
  },
  flex: {
    flex: 1,
  },
  portraitRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.lg,
  },
  stagedFrame: {
    width: 92,
    height: 92,
    borderRadius: radii.pill,
    overflow: 'hidden',
    backgroundColor: colors.primary.light,
    borderWidth: 2,
    borderColor: colors.primary.DEFAULT,
  },
  stagedImage: {
    width: '100%',
    height: '100%',
  },
  portraitMeta: {
    flex: 1,
    gap: spacing.xs,
  },
  progressBox: {
    backgroundColor: colors.surface.tonal,
    borderRadius: radii.md,
    padding: spacing.md,
    gap: spacing.sm,
  },
  progressHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  progressTrack: {
    height: 8,
    borderRadius: radii.pill,
    backgroundColor: '#E5E3EE',
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: radii.pill,
    backgroundColor: colors.primary.DEFAULT,
  },
  actionsStack: {
    gap: spacing.xs,
  },
  actionRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: spacing.sm,
  },
  tileRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  photoActionTile: {
    flex: 1,
    minHeight: 68,
    borderRadius: radii.md,
    backgroundColor: colors.surface.tonal,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.sm,
    gap: 6,
  },
  photoActionTileLabel: {
    fontFamily: fontFamily.medium,
    fontSize: 12,
    color: colors.text.primary,
  },
  tileDisabled: {
    opacity: 0.45,
  },
  tileLabelMuted: {
    color: colors.text.secondary,
  },
  pressed: {
    opacity: 0.78,
  },
  removeButton: {
    alignSelf: 'flex-start',
  },
});
