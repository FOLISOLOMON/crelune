import { ScrollView, StyleSheet, Text, View } from 'react-native';
import * as Application from 'expo-application';
import Constants from 'expo-constants';
import {
  Cake,
  CalendarClock,
  Lock,
  Monitor,
  ShieldCheck,
  Smartphone,
} from 'lucide-react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { BrandMark } from '@/components/ui/BrandMark';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { StatusChip } from '@/components/ui/StatusChip';
import { SurfaceCard } from '@/components/ui/SurfaceCard';
import { getAppVariant, resolveMobileApiBaseUrl } from '@/config/env';
import { useSafeTopEdges } from '@/hooks/useSafeTopEdges';
import { useAuth } from '@/providers/AuthProvider';
import { useNetworkStatus } from '@/providers/NetworkProvider';
import { colors, radii, spacing, typography } from '@/theme/tokens';

const SECURITY_CONTROLS = [
  {
    key: 'sessions',
    title: '15-Minute Rotating Device Sessions',
    description:
      'Signed Bearer access tokens expire every 15 minutes and pair with single-use 30-day rotating refresh tokens with automatic reuse detection.',
  },
  {
    key: 'storage',
    title: 'Hardware-Backed SecureStore',
    description:
      'Session credentials and your device installation identifier stay inside iOS Keychain or Android Keystore via expo-secure-store — never in plaintext storage.',
  },
  {
    key: 'photos',
    title: 'Private Memory-Cached Photos',
    description:
      'Member portraits are stored privately with EXIF/GPS metadata stripped, fetched only over authenticated requests, cached in memory only, and cleared on sign-out.',
  },
  {
    key: 'owner',
    title: 'Single-Owner Workspace',
    description:
      'CRELUNE enforces owner-only access with zero public directories, zero self-registration, and explicit owner sign-off before publishing exported artwork.',
  },
] as const;

const HELP_GUIDANCE = [
  {
    key: 'birthdays',
    title: 'How Birthdays & Leap Days Work',
    body: 'Birthdays use date-only civil semantics so dates never shift across device timezones, and unknown birth years are never invented. Members born on 29 February follow your chosen leap-day policy (28 Feb or 1 Mar) in non-leap years.',
    icon: Cake,
  },
  {
    key: 'affinity',
    title: 'Why Affinity Editing Runs on Windows',
    body: 'Full Affinity 3.3 document editing and local workspace preparation run on your Windows studio computer through the CRELUNE Windows Creative Agent. Mobile focuses on quick member updates, portrait uploads, design tracking, export review, and approval.',
    icon: Monitor,
  },
  {
    key: 'lost-phone',
    title: 'Revoking a Lost or Replaced Phone',
    body: 'Open Connected Devices on another signed-in device or sign in to CRELUNE Web Settings on your desktop to revoke the phone immediately. Revocation terminates every session on that device without signing out your other devices.',
    icon: Smartphone,
  },
  {
    key: 'roadmap',
    title: 'Upcoming Milestones 7 & 8',
    body: 'Events & Programmes (service schedules, programme checklists, and linked event designs) will join CRELUNE in Milestone 7. The Asset Library (logos, backgrounds, textures, and finished creative artwork) will arrive in Milestone 8.',
    icon: CalendarClock,
  },
] as const;

export default function AboutAndHelpScreen() {
  const topEdges = useSafeTopEdges();
  const { user, device } = useAuth();
  const { isOnline } = useNetworkStatus();

  const appVersion =
    Application.nativeApplicationVersion ??
    Constants.expoConfig?.version ??
    '0.1.0';
  const variant = getAppVariant();

  let apiTarget = 'Not configured';
  try {
    apiTarget = resolveMobileApiBaseUrl();
  } catch {
    apiTarget = 'Not configured';
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={topEdges}>
      <ScreenHeader
        testID="about-header"
        title="About & Help"
        subtitle="CRELUNE Mobile"
        fallbackHref="/(tabs)/more"
      />

      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {/* Brand Identity Hero */}
        <SurfaceCard testID="about-brand-card" style={styles.heroCard}>
          <BrandMark size={48} showWordmark showTagline />
          <Text style={typography.secondary}>
            A personal creative and media operations platform for organising
            members, birthdays, design workflows, templates, and creative
            deliverables.
          </Text>
          <Text style={typography.caption}>
            Pronounced kreh-LOON · Single-owner studio companion
          </Text>
        </SurfaceCard>

        {/* Practical Help & Guidance */}
        <View style={styles.sectionBlock}>
          <SectionHeader title="Help & Studio Guidance" />
          <View testID="about-help-card" style={styles.helpStack}>
            {HELP_GUIDANCE.map((topic) => {
              const Icon = topic.icon;
              return (
                <SurfaceCard key={topic.key} style={styles.helpCard}>
                  <View style={styles.helpHeader}>
                    <View style={styles.badgeIcon}>
                      <Icon size={16} color={colors.primary.DEFAULT} />
                    </View>
                    <Text style={[typography.cardTitle, styles.flex]}>
                      {topic.title}
                    </Text>
                  </View>
                  <Text style={typography.secondary}>{topic.body}</Text>
                </SurfaceCard>
              );
            })}
          </View>
        </View>

        {/* Security & Privacy Overview */}
        <View style={styles.sectionBlock}>
          <SectionHeader title="Security & Privacy" />
          <SurfaceCard testID="about-security-card" style={styles.listCard}>
            <View style={styles.securityHeader}>
              <View style={styles.badgeIcon}>
                <ShieldCheck size={18} color={colors.primary.DEFAULT} />
              </View>
              <View style={styles.flex}>
                <Text style={typography.cardTitle}>
                  Built to Protect Community Records
                </Text>
                <Text style={typography.caption}>
                  All data flows exclusively through your authenticated CRELUNE
                  API over HTTPS.
                </Text>
              </View>
            </View>

            {SECURITY_CONTROLS.map((item) => (
              <View key={item.key} style={styles.controlItem}>
                <View style={styles.controlHeader}>
                  <Lock size={14} strokeWidth={1.75} color={colors.text.primary} />
                  <Text style={typography.label}>{item.title}</Text>
                </View>
                <Text style={typography.secondary}>{item.description}</Text>
              </View>
            ))}
          </SurfaceCard>
        </View>

        {/* Build & Connection Information */}
        <View style={styles.sectionBlock}>
          <SectionHeader title="Build & Connection" />
          <SurfaceCard testID="about-build-card" style={styles.infoCard}>
            <View style={styles.infoRow}>
              <Text style={typography.caption}>App Version</Text>
              <Text testID="about-app-version" style={typography.label}>
                {appVersion}
              </Text>
            </View>

            <View style={[styles.infoRow, styles.infoRowDivider]}>
              <Text style={typography.caption}>Build Variant</Text>
              <Text testID="about-app-variant" style={typography.label}>
                {variant}
              </Text>
            </View>

            <View style={[styles.infoRow, styles.infoRowDivider]}>
              <Text style={typography.caption}>API Target</Text>
              <Text
                testID="about-api-target"
                style={[typography.secondary, styles.apiTargetText]}
                numberOfLines={2}
              >
                {apiTarget}
              </Text>
            </View>

            <View style={[styles.infoRow, styles.infoRowDivider]}>
              <Text style={typography.caption}>Connection</Text>
              <StatusChip
                testID="about-connection-status"
                label={isOnline ? 'Online' : 'Offline'}
                tone={isOnline ? 'success' : 'warning'}
              />
            </View>

            <View style={[styles.infoRow, styles.infoRowDivider]}>
              <Text style={typography.caption}>Workspace</Text>
              <Text style={typography.label}>
                {user?.organisationName ?? 'CRELUNE Operations'}
              </Text>
            </View>

            {device?.deviceName ? (
              <View style={[styles.infoRow, styles.infoRowDivider]}>
                <Text style={typography.caption}>Registered Device</Text>
                <Text style={typography.secondary}>{device.deviceName}</Text>
              </View>
            ) : null}
          </SurfaceCard>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.md,
    gap: spacing.lg,
    paddingBottom: spacing['3xl'],
  },
  flex: {
    flex: 1,
  },
  heroCard: {
    gap: spacing.md,
    borderRadius: radii.xl - 4,
  },
  sectionBlock: {
    gap: spacing.sm,
  },
  infoCard: {
    gap: 0,
  },
  infoRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    paddingVertical: spacing.sm + 2,
  },
  infoRowDivider: {
    borderTopWidth: 1,
    borderTopColor: '#F1F0F5',
  },
  apiTargetText: {
    flexShrink: 1,
    textAlign: 'right',
    color: colors.text.primary,
  },
  listCard: {
    gap: spacing.md,
  },
  securityHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  badgeIcon: {
    width: 36,
    height: 36,
    borderRadius: radii.sm,
    backgroundColor: '#F3F3F6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  controlItem: {
    gap: spacing.xs,
    paddingTop: spacing.md,
    borderTopWidth: 1,
    borderTopColor: '#F1F0F5',
  },
  controlHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  helpStack: {
    gap: spacing.md,
  },
  helpCard: {
    gap: spacing.sm,
  },
  helpHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
});
