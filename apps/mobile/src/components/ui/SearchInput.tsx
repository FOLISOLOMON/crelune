import { useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import { Search, X } from 'lucide-react-native';
import { colors, fontFamily, radii, spacing, touchTarget } from '@/theme/tokens';

export interface SearchInputProps {
  value: string;
  onChangeText: (text: string) => void;
  placeholder?: string;
  accessibilityLabel?: string;
  onFocus?: () => void;
  onBlur?: () => void;
  testID?: string;
}

export function SearchInput({
  value,
  onChangeText,
  placeholder = 'Search…',
  accessibilityLabel = 'Search',
  onFocus,
  onBlur,
  testID,
}: SearchInputProps) {
  const [focused, setFocused] = useState(false);

  return (
    <View style={[styles.wrapper, focused && styles.wrapperFocused]}>
      <Search
        size={18}
        strokeWidth={1.75}
        color={focused ? colors.primary.DEFAULT : colors.text.primary}
        style={styles.leadingIcon}
      />
      <TextInput
        testID={testID}
        accessibilityLabel={accessibilityLabel}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={colors.text.secondary}
        returnKeyType="search"
        autoCorrect={false}
        onFocus={() => {
          setFocused(true);
          onFocus?.();
        }}
        onBlur={() => {
          setFocused(false);
          onBlur?.();
        }}
        style={styles.input}
      />
      {value.length > 0 ? (
        <Pressable
          testID={testID ? `${testID}-clear` : 'search-clear-button'}
          accessibilityRole="button"
          accessibilityLabel="Clear search"
          onPress={() => onChangeText('')}
          style={styles.clearButton}
        >
          <X size={16} color={colors.text.secondary} />
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: touchTarget.min,
    borderWidth: 1.5,
    borderColor: 'transparent',
    borderRadius: radii.pill,
    backgroundColor: colors.surface.muted,
    paddingLeft: spacing.lg,
  },
  wrapperFocused: {
    borderColor: colors.border.focus,
    backgroundColor: colors.surface.DEFAULT,
  },
  leadingIcon: {
    marginRight: spacing.sm,
  },
  input: {
    flex: 1,
    minHeight: touchTarget.min,
    fontFamily: fontFamily.regular,
    fontSize: 14,
    color: colors.text.primary,
    paddingRight: spacing.sm,
  },
  clearButton: {
    width: touchTarget.min,
    height: touchTarget.min,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
