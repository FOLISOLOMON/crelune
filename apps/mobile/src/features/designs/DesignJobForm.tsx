import { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {
  DESIGN_CATEGORIES,
  DESIGN_CATEGORY_LABELS,
  DESIGN_PRIORITIES,
  DESIGN_PRIORITY_LABELS,
  type CreateDesignJobInput,
  type DesignCategory,
  type DesignPriority,
  type LinkedMemberSummary,
  type MemberDirectoryItem,
  type UpdateDesignJobInput,
} from '@crelune/shared';
import { useQuery } from '@tanstack/react-query';
import {
  Check,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Users,
  X,
} from 'lucide-react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { queryKeys } from '@/api/query-keys';
import { mobileApiClient } from '@/auth/runtime';
import { AuthenticatedImage } from '@/components/ui/AuthenticatedImage';
import { CivilDateSelector } from '@/components/ui/CivilDateSelector';
import { EmptyState } from '@/components/ui/EmptyState';
import { FormField } from '@/components/ui/FormField';
import { ListRow } from '@/components/ui/ListRow';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { SearchInput } from '@/components/ui/SearchInput';
import { StatusBanner } from '@/components/ui/StatusBanner';
import { SurfaceCard } from '@/components/ui/SurfaceCard';
import { TextField } from '@/components/ui/TextField';
import {
  areDesignJobFormValuesEqual,
  describeDesignApiError,
  validateAndBuildCreatePayload,
  validateAndBuildUpdatePayload,
  type DescribedDesignError,
  type DesignJobFieldErrors,
  type DesignJobFormValues,
} from '@/features/designs/design-helpers';
import { useAuth } from '@/providers/AuthProvider';
import { useNetworkStatus } from '@/providers/NetworkProvider';
import { colors, fontFamily, radii, spacing, touchTarget, typography } from '@/theme/tokens';

export interface DesignJobFormProps {
  mode: 'create' | 'edit';
  initialValues: DesignJobFormValues;
  initialLinkedMember?: LinkedMemberSummary | null;
  submitLabel: string;
  isSubmitting: boolean;
  serverError: DescribedDesignError | null;
  onDismissServerError?: () => void;
  onSubmitCreate?: (payload: CreateDesignJobInput) => void;
  onSubmitEdit?: (payload: UpdateDesignJobInput) => void;
  onDirtyChange?: (isDirty: boolean) => void;
  onCancel?: () => void;
}

const PLATFORM_PRESETS = [
  'WhatsApp Status',
  'Instagram Portrait',
  'Print Flyer',
  'Projection 16:9',
] as const;

const DIMENSION_PRESETS = [
  '1080x1350',
  '1080x1920',
  '1080x1080',
  'A4',
] as const;

const INITIAL_STATUS_OPTIONS: readonly {
  value: 'DRAFT' | 'PENDING';
  label: string;
}[] = [
  { value: 'DRAFT', label: 'Draft' },
  { value: 'PENDING', label: 'Pending' },
];

export function DesignJobForm({
  mode,
  initialValues,
  initialLinkedMember = null,
  submitLabel,
  isSubmitting,
  serverError,
  onDismissServerError,
  onSubmitCreate,
  onSubmitEdit,
  onDirtyChange,
  onCancel,
}: DesignJobFormProps) {
  const { user, isAuthenticated } = useAuth();
  const { isOnline } = useNetworkStatus();

  const [values, setValues] = useState<DesignJobFormValues>(initialValues);
  const [selectedMember, setSelectedMember] = useState<
    Pick<
      MemberDirectoryItem,
      'id' | 'fullName' | 'preferredName' | 'hasPhoto' | 'photoUpdatedAt'
    > | null
  >(initialLinkedMember);
  const [fieldErrors, setFieldErrors] = useState<DesignJobFieldErrors>({});
  const [memberModalVisible, setMemberModalVisible] = useState(false);
  const [memberSearch, setMemberSearch] = useState('');
  const [showManualDueDate, setShowManualDueDate] = useState(false);
  const [showOptionalNotes, setShowOptionalNotes] = useState(
    Boolean(initialValues.referenceNotes.trim())
  );

  const isDirty = useMemo(
    () => !areDesignJobFormValuesEqual(values, initialValues),
    [values, initialValues]
  );

  useEffect(() => {
    onDirtyChange?.(isDirty);
  }, [isDirty, onDirtyChange]);

  const shouldLoadMembers =
    isAuthenticated &&
    (memberModalVisible || (Boolean(values.memberId) && !selectedMember));

  const membersQuery = useQuery({
    queryKey: queryKeys.members.list({ status: 'active', limit: 100 }),
    queryFn: () =>
      mobileApiClient.fetchMembers({ status: 'active', limit: 100 }),
    enabled: shouldLoadMembers,
  });

  useEffect(() => {
    if (!values.memberId || selectedMember?.id === values.memberId) {
      return;
    }
    const found = membersQuery.data?.members.find(
      (m) => m.id === values.memberId
    );
    if (found) {
      setSelectedMember(found);
    }
  }, [values.memberId, selectedMember, membersQuery.data]);

  const filteredMembers = useMemo(() => {
    const all = membersQuery.data?.members ?? [];
    const q = memberSearch.trim().toLowerCase();
    if (!q) return all;
    return all.filter((m) => {
      const full = m.fullName.toLowerCase();
      const pref = (m.preferredName ?? '').toLowerCase();
      return full.includes(q) || pref.includes(q);
    });
  }, [membersQuery.data, memberSearch]);

  const clearFieldError = (field: keyof DesignJobFormValues | 'form') => {
    setFieldErrors((prev) => {
      if (!prev[field] && !prev.form) return prev;
      const next = { ...prev };
      delete next[field];
      delete next.form;
      return next;
    });
  };

  const updateField = <K extends keyof DesignJobFormValues>(
    field: K,
    nextValue: DesignJobFormValues[K]
  ) => {
    setValues((prev) => ({ ...prev, [field]: nextValue }));
    clearFieldError(field);
  };

  const handleSelectCategory = (nextCategory: DesignCategory) => {
    setValues((prev) => ({
      ...prev,
      category: nextCategory,
      birthdayTargetYear:
        nextCategory === 'BIRTHDAY_FLYER' ? prev.birthdayTargetYear : '',
    }));
    setFieldErrors((prev) => {
      const next = { ...prev };
      delete next.category;
      delete next.form;
      if (nextCategory !== 'BIRTHDAY_FLYER') {
        delete next.birthdayTargetYear;
        delete next.memberId;
      }
      return next;
    });
  };

  const handleSelectPriority = (nextPriority: DesignPriority) => {
    updateField('priority', nextPriority);
  };

  const handleSelectMember = (member: MemberDirectoryItem) => {
    setSelectedMember(member);
    updateField('memberId', member.id);
    setMemberModalVisible(false);
    setMemberSearch('');
  };

  const handleClearMember = () => {
    setSelectedMember(null);
    updateField('memberId', null);
  };

  const handleSubmit = () => {
    if (!isOnline || isSubmitting) {
      return;
    }
    onDismissServerError?.();

    if (mode === 'create') {
      const result = validateAndBuildCreatePayload(values);
      if (!result.ok) {
        setFieldErrors(result.errors);
        return;
      }
      setFieldErrors({});
      onSubmitCreate?.(result.data);
      return;
    }

    const result = validateAndBuildUpdatePayload(values, initialValues);
    if (!result.ok) {
      setFieldErrors(result.errors);
      return;
    }
    setFieldErrors({});
    onSubmitEdit?.(result.data);
  };

  const isBirthdayFlyer = values.category === 'BIRTHDAY_FLYER';
  const serverBannerTone =
    serverError?.code === 'DUPLICATE_BIRTHDAY_DESIGN_JOB' ||
    serverError?.code === 'BIRTHDAY_PREP_ALREADY_LINKED'
      ? 'warning'
      : 'error';

  const memberDisplayName = selectedMember
    ? selectedMember.preferredName || selectedMember.fullName
    : values.memberId
      ? `Selected member (${values.memberId})`
      : null;

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      style={styles.flex}
    >
      <ScrollView
        testID="design-job-form-scroll"
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {!isOnline ? (
          <StatusBanner
            testID="design-form-offline-banner"
            tone="warning"
            title="Offline mode"
            message="You are offline. Reconnect to save design job changes."
          />
        ) : null}

        {serverError ? (
          <StatusBanner
            testID="design-form-server-error"
            tone={serverBannerTone}
            title={serverError.title}
            message={serverError.message}
            onDismiss={onDismissServerError}
          />
        ) : null}

        {fieldErrors.form ? (
          <StatusBanner
            testID="design-form-validation-error"
            tone="error"
            message={fieldErrors.form}
          />
        ) : null}

        {/* Core Details */}
        <SurfaceCard style={styles.sectionCard}>
          <Text accessibilityRole="header" style={typography.sectionTitle}>
            Design Brief
          </Text>

          <TextField
            testID="design-form-title"
            label="Title"
            required
            value={values.title}
            onChangeText={(text) => updateField('title', text)}
            placeholder="e.g. Ama Mensah Birthday Flyer"
            maxLength={160}
            error={fieldErrors.title}
            editable={!isSubmitting}
          />

          <FormField
            label="Category"
            required
            error={fieldErrors.category}
            helperText={
              isBirthdayFlyer
                ? 'Birthday Flyer jobs require a linked member and target year.'
                : undefined
            }
          >
            <View style={styles.chipGrid}>
              {DESIGN_CATEGORIES.map((cat) => {
                const selected = values.category === cat;
                return (
                  <Pressable
                    key={cat}
                    testID={`design-form-category-${cat}`}
                    accessibilityRole="button"
                    accessibilityLabel={DESIGN_CATEGORY_LABELS[cat]}
                    accessibilityState={{ selected, disabled: isSubmitting }}
                    disabled={isSubmitting}
                    onPress={() => handleSelectCategory(cat)}
                    style={({ pressed }) => [
                      styles.optionPill,
                      selected
                        ? styles.optionPillSelected
                        : styles.optionPillUnselected,
                      pressed && styles.pressed,
                    ]}
                  >
                    <Text
                      style={[
                        styles.optionPillText,
                        selected
                          ? styles.optionPillTextSelected
                          : styles.optionPillTextUnselected,
                      ]}
                    >
                      {DESIGN_CATEGORY_LABELS[cat]}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </FormField>

          <FormField label="Priority" required error={fieldErrors.priority}>
            <View style={styles.segmentedRow}>
              {DESIGN_PRIORITIES.map((priority) => {
                const selected = values.priority === priority;
                return (
                  <Pressable
                    key={priority}
                    testID={`design-form-priority-${priority}`}
                    accessibilityRole="button"
                    accessibilityLabel={`Priority ${DESIGN_PRIORITY_LABELS[priority]}`}
                    accessibilityState={{ selected, disabled: isSubmitting }}
                    disabled={isSubmitting}
                    onPress={() => handleSelectPriority(priority)}
                    style={({ pressed }) => [
                      styles.prioritySegmentBtn,
                      selected
                        ? styles.optionPillSelected
                        : styles.optionPillUnselected,
                      pressed && styles.pressed,
                    ]}
                  >
                    <Text
                      numberOfLines={1}
                      style={[
                        styles.optionPillText,
                        selected
                          ? styles.optionPillTextSelected
                          : styles.optionPillTextUnselected,
                      ]}
                    >
                      {DESIGN_PRIORITY_LABELS[priority]}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </FormField>

          {mode === 'create' ? (
            <FormField
              label="Initial Status"
              helperText="Start in Draft while gathering details, or Pending to place directly in the active queue."
              error={fieldErrors.initialStatus}
            >
              <View style={styles.segmentedRow}>
                {INITIAL_STATUS_OPTIONS.map((opt) => {
                  const selected = values.initialStatus === opt.value;
                  return (
                    <Pressable
                      key={opt.value}
                      testID={`design-form-initial-status-${opt.value}`}
                      accessibilityRole="button"
                      accessibilityLabel={`Initial status ${opt.label}`}
                      accessibilityState={{ selected, disabled: isSubmitting }}
                      disabled={isSubmitting}
                      onPress={() => updateField('initialStatus', opt.value)}
                      style={({ pressed }) => [
                        styles.segmentBtn,
                        selected
                          ? styles.optionPillSelected
                          : styles.optionPillUnselected,
                        pressed && styles.pressed,
                      ]}
                    >
                      <Text
                        style={[
                          styles.optionPillText,
                          selected
                            ? styles.optionPillTextSelected
                            : styles.optionPillTextUnselected,
                        ]}
                      >
                        {opt.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </FormField>
          ) : null}
        </SurfaceCard>

        {/* Member & Schedule */}
        <SurfaceCard style={styles.sectionCard}>
          <Text accessibilityRole="header" style={typography.sectionTitle}>
            Member & Schedule
          </Text>

          <FormField
            label="Linked Member"
            required={isBirthdayFlyer}
            error={fieldErrors.memberId}
            helperText={
              isBirthdayFlyer
                ? 'Required so this flyer links to the member’s birthday preparation.'
                : 'Optional. Link a member if this artwork features them.'
            }
          >
            <View style={styles.memberTriggerRow}>
              <Pressable
                testID="design-form-member-picker-trigger"
                accessibilityRole="button"
                accessibilityLabel={
                  memberDisplayName
                    ? `Linked member: ${memberDisplayName}. Tap to change.`
                    : isBirthdayFlyer
                      ? 'Choose linked member (required)'
                      : 'Choose linked member (optional)'
                }
                disabled={isSubmitting}
                onPress={() => setMemberModalVisible(true)}
                style={({ pressed }) => [
                  styles.memberTrigger,
                  Boolean(fieldErrors.memberId) && styles.errorBorder,
                  pressed && styles.pressed,
                ]}
              >
                {selectedMember ? (
                  <AuthenticatedImage
                    path={
                      selectedMember.hasPhoto
                        ? `/api/members/${encodeURIComponent(selectedMember.id)}/photo`
                        : null
                    }
                    versionKey={selectedMember.photoUpdatedAt}
                    fallbackName={
                      selectedMember.preferredName || selectedMember.fullName
                    }
                    size={32}
                    accessibilityLabel={
                      selectedMember.preferredName || selectedMember.fullName
                    }
                  />
                ) : (
                  <Users size={18} color={colors.primary.DEFAULT} />
                )}
                <Text
                  style={[
                    styles.memberTriggerText,
                    !memberDisplayName && styles.placeholderText,
                  ]}
                  numberOfLines={1}
                >
                  {memberDisplayName ??
                    (isBirthdayFlyer
                      ? 'Choose member (required)'
                      : 'Choose member (optional)')}
                </Text>
                <ChevronRight size={18} color={colors.text.secondary} />
              </Pressable>

              {values.memberId && !isSubmitting ? (
                <Pressable
                  testID="design-form-member-clear"
                  accessibilityRole="button"
                  accessibilityLabel="Clear linked member"
                  onPress={handleClearMember}
                  style={styles.clearIconBtn}
                >
                  <X size={16} color={colors.text.secondary} />
                </Pressable>
              ) : null}
            </View>
          </FormField>

          {isBirthdayFlyer ? (
            <TextField
              testID="design-form-birthday-year"
              label="Birthday Target Year"
              required
              value={values.birthdayTargetYear}
              onChangeText={(text) =>
                updateField(
                  'birthdayTargetYear',
                  text.replace(/[^0-9]/g, '').slice(0, 4)
                )
              }
              keyboardType="number-pad"
              maxLength={4}
              placeholder="e.g. 2026"
              helperText="Required for Birthday Flyer jobs (2000–2200)."
              error={fieldErrors.birthdayTargetYear}
              editable={!isSubmitting}
            />
          ) : null}

          <View style={styles.dueDateBlock}>
            <CivilDateSelector
              testID="design-form-due-date"
              label="Due Date"
              value={values.dueDate}
              onChange={(iso) => updateField('dueDate', iso)}
              timezone={user?.timezone}
              error={showManualDueDate ? null : fieldErrors.dueDate}
              disabled={isSubmitting}
              helperText="Date-only civil deadline (YYYY-MM-DD) without timezone shifting."
            />

            <Pressable
              testID="design-form-due-date-manual-toggle"
              accessibilityRole="button"
              accessibilityLabel={
                showManualDueDate
                  ? 'Hide manual date input'
                  : 'Enter due date manually in YYYY-MM-DD format'
              }
              onPress={() => setShowManualDueDate((prev) => !prev)}
              style={styles.manualDateToggle}
            >
              <Text style={styles.manualDateToggleText}>
                {showManualDueDate
                  ? 'Hide manual date entry'
                  : 'Type date (YYYY-MM-DD) instead'}
              </Text>
            </Pressable>

            {showManualDueDate ? (
              <TextField
                testID="design-form-due-date-manual-input"
                label="Due Date (YYYY-MM-DD)"
                value={values.dueDate}
                onChangeText={(text) => updateField('dueDate', text)}
                placeholder="YYYY-MM-DD"
                autoCorrect={false}
                autoCapitalize="none"
                maxLength={10}
                error={fieldErrors.dueDate}
                editable={!isSubmitting}
              />
            ) : null}
          </View>
        </SurfaceCard>

        {/* Specifications & Notes */}
        <SurfaceCard style={styles.sectionCard}>
          <Text accessibilityRole="header" style={typography.sectionTitle}>
            Specifications & Notes
          </Text>

          <View style={styles.presetFieldGroup}>
            <TextField
              testID="design-form-target-platform"
              label="Target Platform"
              value={values.targetPlatform}
              onChangeText={(text) => updateField('targetPlatform', text)}
              placeholder="e.g. WhatsApp Status, Instagram, Print"
              maxLength={120}
              error={fieldErrors.targetPlatform}
              editable={!isSubmitting}
            />
            <View style={styles.presetChipRow}>
              {PLATFORM_PRESETS.map((preset) => {
                const active = values.targetPlatform.trim() === preset;
                return (
                  <Pressable
                    key={preset}
                    testID={`design-form-platform-preset-${preset.replace(/\s+/g, '-')}`}
                    accessibilityRole="button"
                    accessibilityLabel={`Use platform preset ${preset}`}
                    accessibilityState={{ selected: active }}
                    disabled={isSubmitting}
                    onPress={() => updateField('targetPlatform', preset)}
                    style={[
                      styles.presetChip,
                      active && styles.presetChipActive,
                    ]}
                  >
                    <Text
                      style={[
                        styles.presetChipText,
                        active && styles.presetChipTextActive,
                      ]}
                    >
                      {preset}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          <View style={styles.presetFieldGroup}>
            <TextField
              testID="design-form-dimensions"
              label="Dimensions"
              value={values.dimensions}
              onChangeText={(text) => updateField('dimensions', text)}
              placeholder="e.g. 1080x1350 or A4 Print"
              maxLength={120}
              error={fieldErrors.dimensions}
              editable={!isSubmitting}
            />
            <View style={styles.presetChipRow}>
              {DIMENSION_PRESETS.map((preset) => {
                const active = values.dimensions.trim() === preset;
                return (
                  <Pressable
                    key={preset}
                    testID={`design-form-dimension-preset-${preset}`}
                    accessibilityRole="button"
                    accessibilityLabel={`Use dimensions preset ${preset}`}
                    accessibilityState={{ selected: active }}
                    disabled={isSubmitting}
                    onPress={() => updateField('dimensions', preset)}
                    style={[
                      styles.presetChip,
                      active && styles.presetChipActive,
                    ]}
                  >
                    <Text
                      style={[
                        styles.presetChipText,
                        active && styles.presetChipTextActive,
                      ]}
                    >
                      {preset}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          <TextField
            testID="design-form-required-text"
            label="Required Text"
            value={values.requiredText}
            onChangeText={(text) => updateField('requiredText', text)}
            placeholder="Exact names, dates, greetings, or scripture to include…"
            multiline
            maxLength={4000}
            error={fieldErrors.requiredText}
            editable={!isSubmitting}
          />

          <TextField
            testID="design-form-notes"
            label="Production Notes"
            value={values.notes}
            onChangeText={(text) => updateField('notes', text)}
            placeholder="Additional studio workflow notes…"
            multiline
            maxLength={2000}
            error={fieldErrors.notes}
            editable={!isSubmitting}
          />

          <Pressable
            testID="design-form-optional-notes-toggle"
            accessibilityRole="button"
            accessibilityLabel={
              showOptionalNotes
                ? 'Hide optional reference notes'
                : 'Show optional reference notes'
            }
            onPress={() => setShowOptionalNotes((prev) => !prev)}
            style={styles.optionalNotesToggle}
          >
            <Text style={styles.manualDateToggleText}>
              {showOptionalNotes
                ? 'Hide reference notes'
                : 'Add reference notes (optional)'}
            </Text>
            {showOptionalNotes ? (
              <ChevronUp size={16} color={colors.primary.DEFAULT} />
            ) : (
              <ChevronDown size={16} color={colors.primary.DEFAULT} />
            )}
          </Pressable>

          {showOptionalNotes ? (
            <View style={styles.optionalNotesStack}>
              <TextField
                testID="design-form-reference-notes"
                label="Reference Notes"
                value={values.referenceNotes}
                onChangeText={(text) => updateField('referenceNotes', text)}
                placeholder="Visual style, mood, colours, or photo crop notes…"
                multiline
                maxLength={4000}
                error={fieldErrors.referenceNotes}
                editable={!isSubmitting}
              />
            </View>
          ) : null}
        </SurfaceCard>

        {/* Actions */}
        <View style={styles.actionsStack}>
          <PrimaryButton
            testID="design-form-submit"
            label={submitLabel}
            fullWidth
            isLoading={isSubmitting}
            disabled={!isOnline || isSubmitting}
            onPress={handleSubmit}
          />
          {onCancel ? (
            <PrimaryButton
              testID="design-form-cancel"
              label="Cancel"
              variant="secondary"
              fullWidth
              disabled={isSubmitting}
              onPress={onCancel}
            />
          ) : null}
        </View>
      </ScrollView>

      {/* Member Picker Modal */}
      <Modal
        visible={memberModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setMemberModalVisible(false)}
      >
        <View style={styles.modalBackdrop}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Close member picker"
            style={StyleSheet.absoluteFill}
            onPress={() => setMemberModalVisible(false)}
          />
          <SafeAreaView style={styles.modalSheet} edges={['bottom']}>
            <View style={styles.dragHandle} />
            <View style={styles.modalHeader}>
              <Text accessibilityRole="header" style={typography.title}>
                Select Linked Member
              </Text>
              <Pressable
                testID="design-member-picker-close"
                accessibilityRole="button"
                accessibilityLabel="Close member picker"
                onPress={() => setMemberModalVisible(false)}
                style={styles.modalCloseBtn}
              >
                <X size={18} color={colors.text.primary} />
              </Pressable>
            </View>

            <View style={styles.modalSearchWrap}>
              <SearchInput
                testID="design-member-picker-search"
                value={memberSearch}
                onChangeText={setMemberSearch}
                placeholder="Search active members…"
                accessibilityLabel="Search active members"
              />
            </View>

            {membersQuery.isPending ? (
              <View style={styles.modalCentered}>
                <ActivityIndicator size="small" color={colors.primary.DEFAULT} />
                <Text style={typography.secondary}>Loading active members…</Text>
              </View>
            ) : membersQuery.isError ? (
              <View style={styles.modalErrorWrap}>
                <StatusBanner
                  tone="error"
                  title="Unable to load members"
                  message={
                    describeDesignApiError(
                      membersQuery.error,
                      'Could not load active members.',
                      isOnline
                    ).message
                  }
                  actionLabel="Retry"
                  onAction={() => {
                    void membersQuery.refetch();
                  }}
                />
              </View>
            ) : (
              <FlatList
                testID="design-member-picker-list"
                data={filteredMembers}
                keyExtractor={(item) => item.id}
                keyboardShouldPersistTaps="handled"
                contentContainerStyle={styles.modalListContent}
                ListEmptyComponent={
                  <EmptyState
                    icon={<Users size={22} color={colors.primary.DEFAULT} />}
                    title="No matching members"
                    description={
                      memberSearch.trim()
                        ? 'Try a different member name or clear the search.'
                        : 'Add active members in the Members tab first.'
                    }
                  />
                }
                renderItem={({ item, index }) => {
                  const isSelected = values.memberId === item.id;
                  const displayName = item.preferredName || item.fullName;
                  return (
                    <ListRow
                      testID={`design-member-option-${item.id}`}
                      title={displayName}
                      subtitle={
                        item.preferredName && item.preferredName !== item.fullName
                          ? item.fullName
                          : undefined
                      }
                      showDivider={index > 0}
                      leading={
                        <AuthenticatedImage
                          path={
                            item.hasPhoto
                              ? `/api/members/${encodeURIComponent(item.id)}/photo`
                              : null
                          }
                          versionKey={item.photoUpdatedAt}
                          fallbackName={displayName}
                          size={40}
                          accessibilityLabel={displayName}
                        />
                      }
                      trailing={
                        isSelected ? (
                          <Check size={18} color={colors.primary.DEFAULT} />
                        ) : null
                      }
                      onPress={() => handleSelectMember(item)}
                    />
                  );
                }}
              />
            )}

            {values.memberId ? (
              <View style={styles.modalFooter}>
                <PrimaryButton
                  label="Clear Selection"
                  variant="secondary"
                  fullWidth
                  onPress={() => {
                    handleClearMember();
                    setMemberModalVisible(false);
                  }}
                />
              </View>
            ) : null}
          </SafeAreaView>
        </View>
      </Modal>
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
  chipGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  optionPill: {
    minHeight: touchTarget.min,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radii.md,
    borderWidth: 1.5,
    borderColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
  },
  optionPillSelected: {
    backgroundColor: colors.primary.DEFAULT,
    borderColor: colors.primary.DEFAULT,
  },
  optionPillUnselected: {
    backgroundColor: colors.surface.tonal,
    borderColor: 'transparent',
  },
  optionPillText: {
    fontFamily: fontFamily.semiBold,
    fontSize: 13,
  },
  optionPillTextSelected: {
    color: colors.text.inverted,
  },
  optionPillTextUnselected: {
    color: colors.text.primary,
  },
  segmentedRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  segmentBtn: {
    flex: 1,
    minHeight: touchTarget.min,
    borderRadius: radii.md,
    borderWidth: 1.5,
    borderColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
  },
  prioritySegmentBtn: {
    flex: 1,
    minHeight: touchTarget.min,
    borderRadius: radii.md,
    borderWidth: 1.5,
    borderColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.xs,
  },
  presetFieldGroup: {
    gap: spacing.xs,
  },
  presetChipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  presetChip: {
    minHeight: 36,
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    borderRadius: radii.pill,
    backgroundColor: colors.surface.tonal,
    justifyContent: 'center',
  },
  presetChipActive: {
    backgroundColor: colors.primary.light,
  },
  presetChipText: {
    fontFamily: fontFamily.semiBold,
    fontSize: 12,
    color: colors.text.secondary,
  },
  presetChipTextActive: {
    color: colors.primary.DEFAULT,
  },
  optionalNotesToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 40,
    paddingVertical: spacing.xs,
  },
  optionalNotesStack: {
    gap: spacing.md,
  },
  templateOptionBadge: {
    width: 40,
    height: 40,
    borderRadius: radii.sm,
    backgroundColor: '#F3F3F6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  memberTriggerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  memberTrigger: {
    flex: 1,
    minHeight: touchTarget.min,
    borderWidth: 1.5,
    borderColor: 'transparent',
    borderRadius: radii.md,
    backgroundColor: colors.surface.tonal,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  memberTriggerText: {
    flex: 1,
    fontFamily: fontFamily.regular,
    fontSize: 14,
    color: colors.text.primary,
  },
  placeholderText: {
    color: colors.text.secondary,
  },
  errorBorder: {
    borderColor: colors.status.error.DEFAULT,
  },
  clearIconBtn: {
    width: touchTarget.min,
    height: touchTarget.min,
    borderRadius: radii.md,
    backgroundColor: colors.surface.tonal,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dueDateBlock: {
    gap: spacing.sm,
  },
  manualDateToggle: {
    alignSelf: 'flex-start',
    minHeight: 36,
    justifyContent: 'center',
    paddingVertical: spacing.xs,
  },
  manualDateToggleText: {
    fontFamily: fontFamily.semiBold,
    fontSize: 13,
    color: colors.primary.DEFAULT,
  },
  actionsStack: {
    gap: spacing.sm,
  },
  pressed: {
    opacity: 0.82,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(24, 23, 31, 0.48)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    height: '88%',
    backgroundColor: colors.surface.DEFAULT,
    borderTopLeftRadius: radii.xl,
    borderTopRightRadius: radii.xl,
    overflow: 'hidden',
  },
  dragHandle: {
    width: 36,
    height: 4,
    borderRadius: radii.pill,
    backgroundColor: '#DDDCE3',
    alignSelf: 'center',
    marginTop: spacing.sm,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingLeft: spacing.xl,
    paddingRight: spacing.md,
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F0F5',
  },
  modalCloseBtn: {
    width: 38,
    height: 38,
    borderRadius: radii.pill,
    backgroundColor: colors.surface.tonal,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalSearchWrap: {
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.md,
    paddingBottom: spacing.sm,
  },
  modalCentered: {
    padding: spacing['2xl'],
    alignItems: 'center',
    gap: spacing.sm,
  },
  modalErrorWrap: {
    padding: spacing.xl,
  },
  modalListContent: {
    paddingHorizontal: spacing.xl,
    paddingBottom: spacing['2xl'],
  },
  modalFooter: {
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
    borderTopWidth: 1,
    borderTopColor: '#F1F0F5',
    backgroundColor: colors.surface.DEFAULT,
  },
});
