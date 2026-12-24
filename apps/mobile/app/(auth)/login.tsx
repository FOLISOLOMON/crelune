import { type ComponentRef, useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { loginSchema } from '@crelune/shared';
import { Eye, EyeOff, Lock, ShieldCheck } from 'lucide-react-native';
import {
  SafeAreaView,
  useSafeAreaInsets,
} from 'react-native-safe-area-context';
import { SecureStoragePersistenceError } from '@/auth/secure-store';
import {
  AuthSessionError,
  TemporaryRefreshError,
} from '@/auth/session-manager';
import { BrandMark } from '@/components/ui/BrandMark';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { StatusBanner } from '@/components/ui/StatusBanner';
import { MobileConfigError, resolveMobileApiBaseUrl } from '@/config/env';
import { useAuth } from '@/providers/AuthProvider';
import { useNetworkStatus } from '@/providers/NetworkProvider';
import {
  colors,
  fontFamily,
  radii,
  spacing,
  touchTarget,
  typography,
} from '@/theme/tokens';

export default function LoginScreen() {
  const { login, notice, clearNotice } = useAuth();
  const { isOnline } = useNetworkStatus();
  const insets = useSafeAreaInsets();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [focusedField, setFocusedField] = useState<'email' | 'password' | null>(
    null
  );
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [errorTone, setErrorTone] = useState<'error' | 'warning'>('error');

  const passwordInputRef = useRef<ComponentRef<typeof TextInput>>(null);

  let devServerHint: string | null = null;
  if (typeof __DEV__ !== 'undefined' && __DEV__) {
    try {
      devServerHint = resolveMobileApiBaseUrl();
    } catch {
      devServerHint = 'API URL not configured';
    }
  }

  const handleSignIn = async () => {
    if (submitting) return;

    setErrorMessage(null);
    clearNotice();

    if (!isOnline) {
      setErrorTone('warning');
      setErrorMessage(
        'You appear to be offline. Connect to the internet to sign in to CRELUNE.'
      );
      return;
    }

    const parsed = loginSchema.safeParse({
      email: email.trim().toLowerCase(),
      password,
    });
    if (!parsed.success) {
      setErrorTone('error');
      setErrorMessage(
        parsed.error.issues[0]?.message ??
          'Please enter a valid email address and password.'
      );
      return;
    }

    setSubmitting(true);
    try {
      await login(parsed.data.email, parsed.data.password);
    } catch (err) {
      if (err instanceof TemporaryRefreshError) {
        setErrorTone('warning');
        setErrorMessage(err.message);
      } else if (
        err instanceof AuthSessionError ||
        err instanceof SecureStoragePersistenceError ||
        err instanceof MobileConfigError
      ) {
        setErrorTone('error');
        setErrorMessage(err.message);
      } else {
        setErrorTone('error');
        setErrorMessage('Unable to complete sign-in. Please try again.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['bottom']}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          bounces={false}
        >
          {/* Atmospheric Deep Studio Hero (Ref 1 inspired) */}
          <View
            style={[
              styles.hero,
              { paddingTop: Math.max(insets.top, 20) + 28 },
            ]}
          >
            <View style={styles.heroRingOuter} accessible={false} />
            <View style={styles.heroRingInner} accessible={false} />
            <View style={styles.heroBrandCenter}>
              <BrandMark size={64} showWordmark={false} tone="inverted" />
              <Text style={styles.heroWordmark}>CRELUNE</Text>
              <Text style={styles.heroTagline}>
                Create. Organise. Bring ideas to life.
              </Text>
            </View>
          </View>

          {/* Sweeping Curved White Sheet */}
          <View style={styles.sheet}>
            <View style={styles.welcomeHeader}>
              <Text accessibilityRole="header" style={styles.welcomeTitle}>
                Welcome Back
              </Text>
              <Text style={styles.welcomeSubtitle}>
                Sign in with your owner account to manage birthdays, members, and
                studio designs.
              </Text>
            </View>

            {notice ? (
              <StatusBanner
                testID="session-notice-banner"
                tone="warning"
                title="Sign-in required"
                message={notice}
              />
            ) : null}

            {errorMessage ? (
              <StatusBanner
                testID="login-error-banner"
                tone={errorTone}
                message={errorMessage}
              />
            ) : null}

            <View style={styles.formStack}>
              <View style={styles.fieldGroup}>
                <Text style={typography.label} nativeID="email-label">
                  Owner Email
                </Text>
                <TextInput
                  testID="login-email-input"
                  accessibilityLabel="Owner Email"
                  accessibilityLabelledBy="email-label"
                  autoCapitalize="none"
                  autoCorrect={false}
                  autoComplete="email"
                  keyboardType="email-address"
                  returnKeyType="next"
                  editable={!submitting}
                  placeholder="owner@example.com"
                  placeholderTextColor={colors.text.secondary}
                  value={email}
                  onChangeText={setEmail}
                  onFocus={() => setFocusedField('email')}
                  onBlur={() =>
                    setFocusedField((prev) => (prev === 'email' ? null : prev))
                  }
                  onSubmitEditing={() => passwordInputRef.current?.focus()}
                  style={[
                    styles.input,
                    focusedField === 'email' && styles.inputFocused,
                  ]}
                />
              </View>

              <View style={styles.fieldGroup}>
                <Text style={typography.label} nativeID="password-label">
                  Password
                </Text>
                <View style={styles.passwordRow}>
                  <TextInput
                    ref={passwordInputRef}
                    testID="login-password-input"
                    accessibilityLabel="Password"
                    accessibilityLabelledBy="password-label"
                    autoCapitalize="none"
                    autoCorrect={false}
                    autoComplete="password"
                    secureTextEntry={!showPassword}
                    returnKeyType="done"
                    editable={!submitting}
                    placeholder="Enter your password"
                    placeholderTextColor={colors.text.secondary}
                    value={password}
                    onChangeText={setPassword}
                    onFocus={() => setFocusedField('password')}
                    onBlur={() =>
                      setFocusedField((prev) =>
                        prev === 'password' ? null : prev
                      )
                    }
                    onSubmitEditing={() => {
                      void handleSignIn();
                    }}
                    style={[
                      styles.input,
                      styles.passwordInput,
                      focusedField === 'password' && styles.inputFocused,
                    ]}
                  />
                  <Pressable
                    testID="toggle-password-visibility"
                    accessibilityRole="button"
                    accessibilityLabel={
                      showPassword ? 'Hide password' : 'Show password'
                    }
                    onPress={() => setShowPassword((prev) => !prev)}
                    style={styles.eyeButton}
                  >
                    {showPassword ? (
                      <EyeOff
                        size={19}
                        color={colors.text.primary}
                        strokeWidth={1.75}
                      />
                    ) : (
                      <Eye
                        size={19}
                        color={colors.text.primary}
                        strokeWidth={1.75}
                      />
                    )}
                  </Pressable>
                </View>
              </View>

              <PrimaryButton
                testID="login-submit-button"
                label="Sign In to CRELUNE"
                onPress={() => {
                  void handleSignIn();
                }}
                isLoading={submitting}
                disabled={submitting}
                style={styles.submitButton}
              />
            </View>

            <View style={styles.securityFoot}>
              <View style={styles.securityRow}>
                <ShieldCheck
                  size={15}
                  color={colors.primary.DEFAULT}
                  strokeWidth={1.85}
                />
                <Text style={styles.securityText}>
                  Protected by per-device rotating credentials in hardware-backed
                  secure storage.
                </Text>
              </View>
              <View style={styles.securityRow}>
                <Lock
                  size={14}
                  color={colors.text.secondary}
                  strokeWidth={1.85}
                />
                <Text style={styles.securityText}>
                  Single-owner workspace. Public registration is disabled.
                </Text>
              </View>
              {devServerHint ? (
                <Text testID="dev-server-hint" style={styles.devHint}>
                  Dev API target: {devServerHint}
                </Text>
              ) : null}
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.surface.DEFAULT,
  },
  flex: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    backgroundColor: colors.surface.DEFAULT,
  },
  hero: {
    backgroundColor: '#1E1632',
    paddingHorizontal: spacing.xl,
    paddingBottom: 60,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  heroRingOuter: {
    position: 'absolute',
    width: 300,
    height: 300,
    borderRadius: 150,
    borderWidth: 1,
    borderColor: 'rgba(169, 154, 209, 0.16)',
  },
  heroRingInner: {
    position: 'absolute',
    width: 204,
    height: 204,
    borderRadius: 102,
    backgroundColor: 'rgba(101, 65, 165, 0.22)',
  },
  heroBrandCenter: {
    alignItems: 'center',
    gap: spacing.sm,
  },
  heroWordmark: {
    fontFamily: fontFamily.bold,
    fontSize: 22,
    letterSpacing: 3,
    color: colors.text.inverted,
    marginTop: spacing.xs,
  },
  heroTagline: {
    fontFamily: fontFamily.regular,
    fontSize: 13,
    color: 'rgba(255, 255, 255, 0.78)',
    textAlign: 'center',
  },
  sheet: {
    flex: 1,
    marginTop: -28,
    backgroundColor: colors.surface.DEFAULT,
    borderTopLeftRadius: 34,
    borderTopRightRadius: 34,
    paddingHorizontal: spacing['2xl'],
    paddingTop: spacing['2xl'],
    paddingBottom: spacing['2xl'],
    gap: spacing.xl,
  },
  welcomeHeader: {
    alignItems: 'center',
    gap: spacing.xs,
  },
  welcomeTitle: {
    fontFamily: fontFamily.semiBold,
    fontSize: 26,
    lineHeight: 32,
    letterSpacing: -0.6,
    color: colors.text.primary,
    textAlign: 'center',
  },
  welcomeSubtitle: {
    fontFamily: fontFamily.regular,
    fontSize: 13,
    lineHeight: 19,
    color: colors.text.secondary,
    textAlign: 'center',
    maxWidth: 300,
  },
  formStack: {
    gap: spacing.lg,
  },
  fieldGroup: {
    gap: spacing.xs,
  },
  input: {
    minHeight: 52,
    borderWidth: 1.5,
    borderColor: 'transparent',
    borderRadius: radii.md,
    backgroundColor: colors.surface.tonal,
    paddingHorizontal: spacing.lg,
    fontFamily: fontFamily.regular,
    fontSize: 14,
    color: colors.text.primary,
  },
  inputFocused: {
    borderColor: colors.border.focus,
    backgroundColor: colors.surface.DEFAULT,
  },
  passwordRow: {
    position: 'relative',
    justifyContent: 'center',
  },
  passwordInput: {
    paddingRight: 52,
  },
  eyeButton: {
    position: 'absolute',
    right: 2,
    width: touchTarget.min,
    height: touchTarget.min,
    alignItems: 'center',
    justifyContent: 'center',
  },
  submitButton: {
    marginTop: spacing.xs,
  },
  securityFoot: {
    gap: spacing.sm,
    paddingTop: spacing.xs,
  },
  securityRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
  },
  securityText: {
    ...typography.caption,
    fontFamily: fontFamily.regular,
    flex: 1,
    lineHeight: 17,
  },
  devHint: {
    marginTop: spacing.xs,
    fontFamily: fontFamily.medium,
    fontSize: 11,
    color: colors.text.secondary,
    textAlign: 'center',
  },
});
