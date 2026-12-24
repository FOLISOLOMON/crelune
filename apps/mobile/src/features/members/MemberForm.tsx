import { useEffect, useMemo, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Image } from 'expo-image';
import {
  MEMBER_EMAIL_MAX_LENGTH,
  MEMBER_NAME_MAX_LENGTH,
  MEMBER_NOTES_MAX_LENGTH,
  MEMBER_PHONE_MAX_LENGTH,
  MEMBER_PREFERRED_NAME_MAX_LENGTH,
  createMemberSchema,
  updateMemberSchema,
  validateBirthdayTuple,
  type CreateMemberInput,
  type UpdateMemberInput,
} from '@crelune/shared';
import { Camera, ImagePlus, Trash2 } from 'lucide-react-native';
import { BirthdayDateSelector } from '@/components/ui/BirthdayDateSelector';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { StatusBanner } from '@/components/ui/StatusBanner';
import { StatusChip } from '@/components/ui/StatusChip';
import { SurfaceCard } from '@/components/ui/SurfaceCard';
import { TextField } from '@/components/ui/TextField';
import { formatPhotoByteSize } from '@/features/members/member-formatters';
import {
  CAMERA_UNAVAILABLE_MESSAGE,
  defaultPhotoPickerAdapter,
  type PhotoPickerAdapter,
  type SelectedPhotoCandidate,
} from '@/media/photo-picker';
import { colors, radii, spacing, typography } from '@/theme/tokens';

export interface MemberFormInitialValues {
  fullName: string;
  preferredName: string;
  birthMonth: number | null;
  birthDay: number | null;
  birthYearText: string;
  phone: string;
  email: string;
  notes: string;
}

interface MemberFormFieldErrors {
  fullName?: string;
  preferredName?: string;
  birthday?: string;
  phone?: string;
  email?: string;
  notes?: string;
  form?: string;
}

export interface MemberFormProps {
  mode: 'create' | 'edit';
  initialValues?: Partial<MemberFormInitialValues>;
  isSubmitting: boolean;
  isOnline: boolean;
  serverError?: string | null;
  onDismissServerError?: () => void;
  onDirtyChange?: (isDirty: boolean) => void;
  onCancel: () => void;
  onSubmitCreate?: (
    payload: CreateMemberInput,
    selectedPhoto: SelectedPhotoCandidate | null
  ) => void;
  onSubmitEdit?: (payload: UpdateMemberInput) => void;
  photoPicker?: PhotoPickerAdapter;
  disabled?: boolean;
  submitLabel?: string;
}

const EMPTY_INITIAL_VALUES: MemberFormInitialValues = {
  fullName: '',
  preferredName: '',
  birthMonth: null,
  birthDay: null,
  birthYearText: '',
  phone: '',
  email: '',
  notes: '',
};

function normalizeInitialValues(
  values?: Partial<MemberFormInitialValues>
): MemberFormInitialValues {
  return {
    fullName: values?.fullName ?? EMPTY_INITIAL_VALUES.fullName,
    preferredName: values?.preferredName ?? EMPTY_INITIAL_VALUES.preferredName,
    birthMonth: values?.birthMonth ?? EMPTY_INITIAL_VALUES.birthMonth,
    birthDay: values?.birthDay ?? EMPTY_INITIAL_VALUES.birthDay,
    birthYearText: values?.birthYearText ?? EMPTY_INITIAL_VALUES.birthYearText,
    phone: values?.phone ?? EMPTY_INITIAL_VALUES.phone,
    email: values?.email ?? EMPTY_INITIAL_VALUES.email,
    notes: values?.notes ?? EMPTY_INITIAL_VALUES.notes,
  };
}

function mapZodIssuesToFieldErrors(
  issues: readonly { path: (string | number)[]; message: string }[]
): MemberFormFieldErrors {
  const mapped: MemberFormFieldErrors = {};
  for (const issue of issues) {
    const key = String(issue.path[0] ?? 'form');
    if (key === 'fullName' && !mapped.fullName) {
      mapped.fullName = issue.message;
    } else if (key === 'preferredName' && !mapped.preferredName) {
      mapped.preferredName = issue.message;
    } else if (
      (key === 'birthMonth' || key === 'birthDay' || key === 'birthYear') &&
      !mapped.birthday
    ) {
      mapped.birthday = issue.message;
    } else if (key === 'phone' && !mapped.phone) {
      mapped.phone = issue.message;
    } else if (key === 'email' && !mapped.email) {
      mapped.email = issue.message;
    } else if (key === 'notes' && !mapped.notes) {
      mapped.notes = issue.message;
    } else if (!mapped.form) {
      mapped.form = issue.message;
    }
  }
  return mapped;
}

export function MemberForm({
  mode,
  initialValues,
  isSubmitting,
  isOnline,
  serverError,
  onDismissServerError,
  onDirtyChange,
  onCancel,
  onSubmitCreate,
  onSubmitEdit,
  photoPicker = defaultPhotoPickerAdapter,
  disabled = false,
  submitLabel,
}: MemberFormProps) {
  const baseline = useMemo(
    () => normalizeInitialValues(initialValues),
    [initialValues]
  );

  const [fullName, setFullName] = useState(baseline.fullName);
  const [preferredName, setPreferredName] = useState(baseline.preferredName);
  const [birthMonth, setBirthMonth] = useState<number | null>(
    baseline.birthMonth
  );
  const [birthDay, setBirthDay] = useState<number | null>(baseline.birthDay);
  const [birthYearText, setBirthYearText] = useState(baseline.birthYearText);
  const [phone, setPhone] = useState(baseline.phone);
  const [email, setEmail] = useState(baseline.email);
  const [notes, setNotes] = useState(baseline.notes);

  const [selectedPhoto, setSelectedPhoto] =
    useState<SelectedPhotoCandidate | null>(null);
  const [photoSizeWarning, setPhotoSizeWarning] = useState<string | null>(null);
  const [photoNotice, setPhotoNotice] = useState<{
    tone: 'info' | 'error';
    message: string;
  } | null>(null);
  const [isPickingPhoto, setIsPickingPhoto] = useState(false);

  const [fieldErrors, setFieldErrors] = useState<MemberFormFieldErrors>({});

  const isDirty = useMemo(() => {
    const fieldsChanged =
      fullName !== baseline.fullName ||
      preferredName !== baseline.preferredName ||
      birthMonth !== baseline.birthMonth ||
      birthDay !== baseline.birthDay ||
      birthYearText !== baseline.birthYearText ||
      phone !== baseline.phone ||
      email !== baseline.email ||
      notes !== baseline.notes;
    return fieldsChanged || (mode === 'create' && selectedPhoto !== null);
  }, [
    fullName,
    preferredName,
    birthMonth,
    birthDay,
    birthYearText,
    phone,
    email,
    notes,
    baseline,
    mode,
    selectedPhoto,
  ]);

  useEffect(() => {
    onDirtyChange?.(isDirty);
  }, [isDirty, onDirtyChange]);

  const clearFieldError = (field: keyof MemberFormFieldErrors) => {
    setFieldErrors((prev) => {
      if (!prev[field] && !prev.form) return prev;
      const next = { ...prev };
      delete next[field];
      delete next.form;
      return next;
    });
  };

  const handlePickPhoto = async () => {
    if (isSubmitting || disabled || isPickingPhoto) return;
    setIsPickingPhoto(true);
    setPhotoNotice(null);
    try {
      const result = await photoPicker.pickFromFiles();
      if (result.status === 'selected') {
        setSelectedPhoto(result.photo);
        setPhotoSizeWarning(result.sizeWarning ?? null);
      } else if (result.status === 'invalid' || result.status === 'error') {
        setPhotoNotice({ tone: 'error', message: result.message });
      } else if (result.status === 'unavailable') {
        setPhotoNotice({ tone: 'info', message: result.message });
      }
    } finally {
      setIsPickingPhoto(false);
    }
  };

  const handleCameraPress = async () => {
    if (isSubmitting || disabled || isPickingPhoto) return;
    setPhotoNotice(null);
    const result = await photoPicker.captureWithCamera();
    if (result.status === 'selected') {
      setSelectedPhoto(result.photo);
      setPhotoSizeWarning(result.sizeWarning ?? null);
    } else if (result.status === 'unavailable') {
      setPhotoNotice({ tone: 'info', message: result.message });
    } else if (result.status === 'invalid' || result.status === 'error') {
      setPhotoNotice({ tone: 'error', message: result.message });
    }
  };

  const handleSubmit = () => {
    if (isSubmitting || disabled || !isOnline) {
      return;
    }

    onDismissServerError?.();

    const trimmedYear = birthYearText.trim();
    let parsedBirthYear: number | null = null;
    if (trimmedYear.length > 0) {
      if (!/^\d{4}$/.test(trimmedYear)) {
        setFieldErrors({
          birthday:
            'Birth year must be a 4-digit year (e.g. 1994) or left blank.',
        });
        return;
      }
      parsedBirthYear = Number(trimmedYear);
    }

    const birthdayTupleCheck = validateBirthdayTuple({
      birthMonth,
      birthDay,
      birthYear: parsedBirthYear,
    });

    if (!birthdayTupleCheck.valid) {
      setFieldErrors({
        birthday: birthdayTupleCheck.reason,
      });
      return;
    }

    const rawPayload = {
      fullName,
      preferredName: preferredName.trim() ? preferredName : null,
      birthMonth: birthdayTupleCheck.hasBirthday
        ? birthdayTupleCheck.birthMonth
        : null,
      birthDay: birthdayTupleCheck.hasBirthday
        ? birthdayTupleCheck.birthDay
        : null,
      birthYear: birthdayTupleCheck.hasBirthday
        ? birthdayTupleCheck.birthYear
        : null,
      phone: phone.trim() ? phone : null,
      email: email.trim() ? email : null,
      notes: notes.trim() ? notes : null,
    };

    if (mode === 'create') {
      const parsed = createMemberSchema.safeParse({
        ...rawPayload,
        confirmDuplicate: false,
      });
      if (!parsed.success) {
        setFieldErrors(mapZodIssuesToFieldErrors(parsed.error.issues));
        return;
      }
      setFieldErrors({});
      onSubmitCreate?.(parsed.data, selectedPhoto);
      return;
    }

    const parsed = updateMemberSchema.safeParse(rawPayload);
    if (!parsed.success) {
      setFieldErrors(mapZodIssuesToFieldErrors(parsed.error.issues));
      return;
    }
    setFieldErrors({});
    onSubmitEdit?.(parsed.data);
  };

  const formBlocked = isSubmitting || disabled;
  const hasValidationErrors = Object.keys(fieldErrors).length > 0;
  const primaryButtonLabel =
    submitLabel ?? (mode === 'create' ? 'Save Member' : 'Save Changes');

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      style={styles.flex}
    >
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {!isOnline ? (
          <StatusBanner
            testID="member-form-offline-banner"
            tone="warning"
            title="Offline — saving unavailable"
            message="Reconnect to the internet before saving member details."
          />
        ) : null}

        {serverError ? (
          <StatusBanner
            testID="member-form-server-error"
            tone="error"
            title="Unable to save member"
            message={serverError}
            onDismiss={onDismissServerError}
          />
        ) : null}

        {hasValidationErrors ? (
          <StatusBanner
            testID="member-form-validation-banner"
            tone="error"
            title="Check highlighted fields"
            message={
              fieldErrors.form ??
              fieldErrors.fullName ??
              fieldErrors.birthday ??
              fieldErrors.phone ??
              fieldErrors.email ??
              fieldErrors.preferredName ??
              fieldErrors.notes ??
              'Please fix the highlighted fields before saving.'
            }
          />
        ) : null}

        <SurfaceCard style={styles.sectionCard}>
          <SectionHeader title="Identity & Birthday" />

          <TextField
            testID="member-form-full-name"
            label="Full Name"
            required
            placeholder="e.g. Ama Mensah"
            value={fullName}
            onChangeText={(text) => {
              setFullName(text);
              clearFieldError('fullName');
            }}
            autoCapitalize="words"
            autoComplete="name"
            returnKeyType="next"
            maxLength={MEMBER_NAME_MAX_LENGTH}
            editable={!formBlocked}
            error={fieldErrors.fullName}
          />

          <TextField
            testID="member-form-preferred-name"
            label="Preferred Name"
            placeholder="Optional display name"
            helperText="Shown alongside full name in lists and flyers when provided."
            value={preferredName}
            onChangeText={(text) => {
              setPreferredName(text);
              clearFieldError('preferredName');
            }}
            autoCapitalize="words"
            returnKeyType="next"
            maxLength={MEMBER_PREFERRED_NAME_MAX_LENGTH}
            editable={!formBlocked}
            error={fieldErrors.preferredName}
          />

          <BirthdayDateSelector
            testIDPrefix="member-birthday"
            birthMonth={birthMonth}
            birthDay={birthDay}
            birthYearText={birthYearText}
            onChangeMonth={(month) => {
              setBirthMonth(month);
              clearFieldError('birthday');
            }}
            onChangeDay={(day) => {
              setBirthDay(day);
              clearFieldError('birthday');
            }}
            onChangeYearText={(yearText) => {
              setBirthYearText(yearText);
              clearFieldError('birthday');
            }}
            onClear={() => {
              setBirthMonth(null);
              setBirthDay(null);
              setBirthYearText('');
              clearFieldError('birthday');
            }}
            error={fieldErrors.birthday}
            disabled={formBlocked}
          />
        </SurfaceCard>

        <SurfaceCard style={styles.sectionCard}>
          <SectionHeader title="Contact & Notes" />

          <TextField
            testID="member-form-phone"
            label="Phone Number"
            placeholder="e.g. +233 20 123 4567"
            value={phone}
            onChangeText={(text) => {
              setPhone(text);
              clearFieldError('phone');
            }}
            keyboardType="phone-pad"
            autoComplete="tel"
            maxLength={MEMBER_PHONE_MAX_LENGTH}
            editable={!formBlocked}
            error={fieldErrors.phone}
          />

          <TextField
            testID="member-form-email"
            label="Email Address"
            placeholder="Optional email address"
            value={email}
            onChangeText={(text) => {
              setEmail(text);
              clearFieldError('email');
            }}
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="email"
            maxLength={MEMBER_EMAIL_MAX_LENGTH}
            editable={!formBlocked}
            error={fieldErrors.email}
          />

          <TextField
            testID="member-form-notes"
            label="Notes"
            placeholder="Ministry role, portrait preferences, or helpful reminders…"
            helperText="Private operational notes visible only to you."
            value={notes}
            onChangeText={(text) => {
              setNotes(text);
              clearFieldError('notes');
            }}
            multiline
            numberOfLines={4}
            maxLength={MEMBER_NOTES_MAX_LENGTH}
            editable={!formBlocked}
            error={fieldErrors.notes}
          />
        </SurfaceCard>

        {mode === 'create' ? (
          <SurfaceCard style={styles.sectionCard}>
            <SectionHeader title="Member Portrait" meta="Optional" />
            <Text style={typography.secondary}>
              Attach a JPEG, PNG, or WebP portrait (up to 10 MB). You can also
              add or update a portrait later on the member&apos;s profile.
            </Text>

            {photoNotice ? (
              <StatusBanner
                testID="member-form-photo-notice"
                tone={photoNotice.tone}
                message={photoNotice.message}
                onDismiss={() => setPhotoNotice(null)}
              />
            ) : null}

            {selectedPhoto ? (
              <View style={styles.selectedPhotoBlock}>
                <View style={styles.selectedPhotoRow}>
                  <View style={styles.previewFrame}>
                    <Image
                      testID="member-form-photo-preview"
                      accessibilityLabel={`Selected portrait preview: ${selectedPhoto.name}`}
                      source={{ uri: selectedPhoto.uri }}
                      cachePolicy="none"
                      contentFit="cover"
                      style={styles.previewImage}
                    />
                  </View>
                  <View style={styles.selectedPhotoMeta}>
                    <StatusChip
                      testID="member-form-photo-pending-badge"
                      label="Will upload after member is saved"
                      tone="primary"
                    />
                    <Text style={typography.cardTitle} numberOfLines={1}>
                      {selectedPhoto.name}
                    </Text>
                    {formatPhotoByteSize(selectedPhoto.size) ? (
                      <Text style={typography.caption}>
                        {formatPhotoByteSize(selectedPhoto.size)} ·{' '}
                        {selectedPhoto.mimeType}
                      </Text>
                    ) : (
                      <Text style={typography.caption}>
                        {selectedPhoto.mimeType}
                      </Text>
                    )}
                  </View>
                </View>

                {photoSizeWarning ? (
                  <StatusBanner tone="warning" message={photoSizeWarning} />
                ) : null}

                <View style={styles.photoActionRow}>
                  <PrimaryButton
                    testID="member-form-change-photo"
                    label="Change Photo"
                    variant="secondary"
                    size="sm"
                    disabled={formBlocked || isPickingPhoto}
                    onPress={() => {
                      void handlePickPhoto();
                    }}
                    style={styles.flex}
                  />
                  <PrimaryButton
                    testID="member-form-remove-photo"
                    label="Remove"
                    variant="ghost"
                    size="sm"
                    icon={<Trash2 size={15} color={colors.primary.DEFAULT} />}
                    disabled={formBlocked}
                    onPress={() => {
                      setSelectedPhoto(null);
                      setPhotoSizeWarning(null);
                      setPhotoNotice(null);
                    }}
                  />
                </View>
              </View>
            ) : (
              <>
                <View style={styles.photoActionRow}>
                  <PrimaryButton
                    testID="member-form-pick-photo"
                    label="Choose Image File"
                    variant="secondary"
                    size="sm"
                    icon={<ImagePlus size={16} color={colors.text.primary} />}
                    isLoading={isPickingPhoto}
                    disabled={formBlocked}
                    onPress={() => {
                      void handlePickPhoto();
                    }}
                    style={styles.flex}
                  />
                  <PrimaryButton
                    testID="member-form-camera-photo"
                    label="Take Photo (Camera)"
                    variant="ghost"
                    size="sm"
                    icon={
                      <Camera
                        size={16}
                        color={
                          photoPicker.getCapabilities().canCaptureCamera
                            ? colors.primary.DEFAULT
                            : colors.text.secondary
                        }
                      />
                    }
                    disabled={
                      formBlocked ||
                      isPickingPhoto ||
                      !photoPicker.getCapabilities().canCaptureCamera
                    }
                    onPress={() => {
                      void handleCameraPress();
                    }}
                  />
                </View>
                {!photoPicker.getCapabilities().canCaptureCamera ? (
                  <Text style={typography.caption}>
                    {photoPicker.getCapabilities().cameraUnavailableReason ||
                      CAMERA_UNAVAILABLE_MESSAGE}
                  </Text>
                ) : null}
              </>
            )}
          </SurfaceCard>
        ) : null}

        <View style={styles.footerActions}>
          <PrimaryButton
            testID="member-form-cancel"
            label="Cancel"
            variant="secondary"
            disabled={isSubmitting}
            onPress={onCancel}
            style={styles.flex}
          />
          <PrimaryButton
            testID="member-form-submit"
            label={primaryButtonLabel}
            variant="primary"
            isLoading={isSubmitting}
            disabled={formBlocked || !isOnline}
            onPress={handleSubmit}
            style={styles.flex}
          />
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.md,
    gap: spacing.lg,
    paddingBottom: spacing['3xl'],
  },
  sectionCard: {
    gap: spacing.md,
  },
  selectedPhotoBlock: {
    gap: spacing.md,
  },
  selectedPhotoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  previewFrame: {
    width: 72,
    height: 72,
    borderRadius: radii.pill,
    overflow: 'hidden',
    backgroundColor: colors.surface.tonal,
  },
  previewImage: {
    width: '100%',
    height: '100%',
  },
  selectedPhotoMeta: {
    flex: 1,
    gap: spacing.xs,
  },
  photoActionRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: spacing.sm,
  },
  footerActions: {
    flexDirection: 'row',
    gap: spacing.md,
    marginTop: spacing.xs,
  },
});
