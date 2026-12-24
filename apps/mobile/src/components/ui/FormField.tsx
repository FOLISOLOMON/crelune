import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { AlertCircle } from 'lucide-react-native';
import { colors, fontFamily, spacing, typography } from '@/theme/tokens';

export interface FormFieldProps {
  label: string;
  required?: boolean;
  helperText?: string;
  error?: string | null;
  nativeID?: string;
  children: React.ReactNode;
}

export function FormField({
  label,
  required = false,
  helperText,
  error,
  nativeID,
  children,
}: FormFieldProps) {
  return (
    <View style={styles.container}>
      <Text nativeID={nativeID} style={typography.label}>
        {label}
        {required ? <Text style={styles.required}> *</Text> : null}
      </Text>
      {children}
      {error ? (
        <View
          accessibilityRole="alert"
          accessibilityLiveRegion="polite"
          style={styles.errorRow}
        >
          <AlertCircle size={14} color={colors.status.error.DEFAULT} />
          <Text style={styles.errorText}>{error}</Text>
        </View>
      ) : helperText ? (
        <Text style={typography.caption}>{helperText}</Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: spacing.xs,
  },
  required: {
    color: colors.status.error.DEFAULT,
  },
  errorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 2,
  },
  errorText: {
    flex: 1,
    fontFamily: fontFamily.medium,
    fontSize: 12,
    lineHeight: 16,
    color: colors.status.error.text,
  },
});
