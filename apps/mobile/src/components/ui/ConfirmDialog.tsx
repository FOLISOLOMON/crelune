import React from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { colors, shadows, spacing, typography } from '@/theme/tokens';

export interface ConfirmDialogProps {
  visible: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  confirmVariant?: 'primary' | 'danger';
  isLoading?: boolean;
  confirmDisabled?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
  children?: React.ReactNode;
  testID?: string;
}

export function ConfirmDialog({
  visible,
  title,
  message,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  confirmVariant = 'primary',
  isLoading = false,
  confirmDisabled = false,
  onConfirm,
  onCancel,
  children,
  testID,
}: ConfirmDialogProps) {
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={() => {
        if (!isLoading) onCancel();
      }}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.backdrop}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Close dialog"
          style={StyleSheet.absoluteFill}
          onPress={() => {
            if (!isLoading) onCancel();
          }}
        />
        <View
          testID={testID ?? 'confirm-dialog'}
          accessibilityViewIsModal
          style={styles.card}
        >
          <ScrollView
            bounces={false}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.body}
          >
            <Text accessibilityRole="header" style={typography.title}>
              {title}
            </Text>
            <Text style={typography.secondary}>{message}</Text>
            {children ? <View style={styles.slot}>{children}</View> : null}
          </ScrollView>

          <View style={styles.actions}>
            <PrimaryButton
              testID={testID ? `${testID}-cancel` : 'confirm-dialog-cancel'}
              label={cancelLabel}
              variant="secondary"
              disabled={isLoading}
              onPress={onCancel}
              style={styles.actionButton}
            />
            <PrimaryButton
              testID={testID ? `${testID}-confirm` : 'confirm-dialog-confirm'}
              label={confirmLabel}
              variant={confirmVariant}
              isLoading={isLoading}
              disabled={confirmDisabled || isLoading}
              onPress={onConfirm}
              style={styles.actionButton}
            />
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(36, 33, 43, 0.48)',
    justifyContent: 'center',
    padding: spacing.xl,
  },
  card: {
    backgroundColor: colors.surface.DEFAULT,
    borderRadius: 26,
    maxHeight: '85%',
    overflow: 'hidden',
    ...shadows.md,
  },
  body: {
    padding: spacing.xl,
    gap: spacing.sm,
  },
  slot: {
    marginTop: spacing.sm,
    gap: spacing.sm,
  },
  actions: {
    flexDirection: 'row',
    gap: spacing.sm,
    paddingHorizontal: spacing.xl,
    paddingBottom: spacing.xl,
    paddingTop: spacing.sm,
  },
  actionButton: {
    flex: 1,
  },
});
