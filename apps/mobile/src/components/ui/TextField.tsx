import { useState } from 'react';
import {
  StyleSheet,
  TextInput,
  type StyleProp,
  type TextInputProps,
  type TextStyle,
} from 'react-native';
import { FormField } from '@/components/ui/FormField';
import { colors, fontFamily, radii, spacing, touchTarget } from '@/theme/tokens';

export interface TextFieldProps extends Omit<TextInputProps, 'style'> {
  label: string;
  required?: boolean;
  helperText?: string;
  error?: string | null;
  inputStyle?: StyleProp<TextStyle>;
}

export function TextField({
  label,
  required = false,
  helperText,
  error,
  multiline = false,
  editable = true,
  inputStyle,
  testID,
  accessibilityLabel,
  onFocus,
  onBlur,
  ...rest
}: TextFieldProps) {
  const [focused, setFocused] = useState(false);
  const labelId = testID ? `${testID}-label` : undefined;

  return (
    <FormField
      label={label}
      required={required}
      helperText={helperText}
      error={error}
      nativeID={labelId}
    >
      <TextInput
        {...rest}
        testID={testID}
        multiline={multiline}
        editable={editable}
        accessibilityLabel={accessibilityLabel ?? label}
        accessibilityLabelledBy={labelId}
        placeholderTextColor={colors.text.secondary}
        onFocus={(e) => {
          setFocused(true);
          onFocus?.(e);
        }}
        onBlur={(e) => {
          setFocused(false);
          onBlur?.(e);
        }}
        style={[
          styles.input,
          multiline && styles.multiline,
          focused && styles.focused,
          Boolean(error) && styles.errorBorder,
          !editable && styles.disabled,
          inputStyle,
        ]}
      />
    </FormField>
  );
}

const styles = StyleSheet.create({
  input: {
    minHeight: touchTarget.min,
    borderWidth: 1.5,
    borderColor: 'transparent',
    borderRadius: radii.md,
    backgroundColor: colors.surface.tonal,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    fontFamily: fontFamily.regular,
    fontSize: 14,
    color: colors.text.primary,
  },
  multiline: {
    minHeight: 96,
    textAlignVertical: 'top',
    paddingTop: spacing.md,
  },
  focused: {
    borderColor: colors.border.focus,
    backgroundColor: colors.surface.DEFAULT,
  },
  errorBorder: {
    borderColor: colors.status.error.DEFAULT,
    backgroundColor: colors.surface.DEFAULT,
  },
  disabled: {
    opacity: 0.65,
  },
});
