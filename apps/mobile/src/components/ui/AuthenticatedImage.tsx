import { useEffect, useRef, useState } from 'react';
import {
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { Image, type ImageContentFit } from 'expo-image';
import { ImageOff } from 'lucide-react-native';
import { mobileApiClient, mobileSessionManager } from '@/auth/runtime';
import { useAuth } from '@/providers/AuthProvider';
import { colors, fontFamily, radii } from '@/theme/tokens';

export interface AuthenticatedImageProps {
  /** Backend relative API path, e.g. `/api/members/<id>/photo` */
  path: string | null;
  /** Cache-busting version token (e.g., `photoUpdatedAt` or `exportId`) */
  versionKey?: string | null;
  /** Initials fallback label for portraits (e.g., member's full name) */
  fallbackName?: string;
  /** Render mode: circular avatar vs rectangular artwork/preview */
  shape?: 'avatar' | 'rect';
  size?: number;
  width?: number | `${number}%`;
  height?: number;
  borderRadius?: number;
  contentFit?: ImageContentFit;
  accessibilityLabel: string;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

function getInitials(name?: string): string {
  if (!name || !name.trim()) return '?';
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return `${parts[0]![0] ?? ''}${parts[parts.length - 1]![0] ?? ''}`.toUpperCase();
}

/**
 * Private authenticated image renderer backed by `expo-image`.
 *
 * Security Guarantees:
 * - Passes `Authorization: Bearer <accessToken>` strictly via HTTP headers (never in URL).
 * - Uses `cachePolicy="memory"` exclusively — zero unencrypted private photos written to disk.
 * - Self-heals at most once via `mobileSessionManager.handleUnauthorized` if a 15m token expires.
 */
export function AuthenticatedImage({
  path,
  versionKey,
  fallbackName,
  shape = 'avatar',
  size = 44,
  width,
  height,
  borderRadius,
  contentFit = 'cover',
  accessibilityLabel,
  style,
  testID,
}: AuthenticatedImageProps) {
  const { credentials } = useAuth();
  const [failed, setFailed] = useState(false);
  const [retryToken, setRetryToken] = useState<string | null>(null);
  const hasRetriedAuthRef = useRef(false);

  useEffect(() => {
    setFailed(false);
    setRetryToken(null);
    hasRetriedAuthRef.current = false;
  }, [path, versionKey]);

  const activeToken = retryToken ?? credentials?.accessToken ?? null;
  const resolvedWidth = shape === 'avatar' ? size : (width ?? '100%');
  const resolvedHeight = shape === 'avatar' ? size : (height ?? 200);
  const resolvedRadius =
    borderRadius ?? (shape === 'avatar' ? radii.pill : radii.md);

  let fullUri: string | null = null;
  if (path && activeToken) {
    try {
      const normalized = path.startsWith('/') ? path : `/${path}`;
      const base = mobileApiClient.getBaseUrl();
      const suffix = versionKey ? `?v=${encodeURIComponent(versionKey)}` : '';
      fullUri = `${base}${normalized}${suffix}`;
    } catch {
      fullUri = null;
    }
  }

  if (!fullUri || !activeToken || failed) {
    return (
      <View
        testID={testID ? `${testID}-fallback` : undefined}
        accessibilityLabel={accessibilityLabel}
        style={[
          styles.fallback,
          shape === 'rect' ? styles.rectFallback : styles.avatarFallback,
          {
            width: resolvedWidth,
            height: resolvedHeight,
            borderRadius: resolvedRadius,
          },
          style,
        ]}
      >
        {shape === 'avatar' && fallbackName ? (
          <Text
            style={[
              styles.initials,
              { fontSize: Math.max(13, Math.round(size * 0.36)) },
            ]}
          >
            {getInitials(fallbackName)}
          </Text>
        ) : (
          <ImageOff size={20} color={colors.text.secondary} />
        )}
      </View>
    );
  }

  return (
    <View
      style={[
        styles.imageContainer,
        shape === 'rect' ? styles.rectContainer : styles.avatarContainer,
        {
          width: resolvedWidth,
          height: resolvedHeight,
          borderRadius: resolvedRadius,
        },
        style,
      ]}
    >
      <Image
        testID={testID}
        accessibilityLabel={accessibilityLabel}
        source={{
          uri: fullUri,
          headers: {
            Authorization: `Bearer ${activeToken}`,
            'X-Crelune-Client': 'mobile',
          },
          cacheKey: `${path}::${versionKey ?? 'v0'}`,
        }}
        cachePolicy="memory"
        contentFit={contentFit}
        style={styles.image}
        onError={() => {
          if (hasRetriedAuthRef.current) {
            setFailed(true);
            return;
          }
          hasRetriedAuthRef.current = true;
          const snap = mobileSessionManager.getAccessTokenSnapshot();
          if (!snap) {
            setFailed(true);
            return;
          }
          void mobileSessionManager
            .handleUnauthorized(snap.accessToken, snap.generation)
            .then((nextCreds) => {
              if (nextCreds.accessToken !== activeToken) {
                setRetryToken(nextCreds.accessToken);
              } else {
                setFailed(true);
              }
            })
            .catch(() => {
              setFailed(true);
            });
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  imageContainer: {
    overflow: 'hidden',
    borderWidth: 1,
  },
  avatarContainer: {
    backgroundColor: colors.primary.light,
    borderWidth: 1,
    borderColor: colors.border.subtle,
  },
  rectContainer: {
    backgroundColor: colors.surface.muted,
    borderColor: colors.border.DEFAULT,
  },
  image: {
    width: '100%',
    height: '100%',
  },
  fallback: {
    backgroundColor: colors.primary.light,
    borderWidth: 1,
    borderColor: colors.lavender.light,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  avatarFallback: {
    backgroundColor: colors.primary.light,
    borderColor: colors.lavender.light,
  },
  rectFallback: {
    backgroundColor: colors.surface.muted,
    borderColor: colors.border.DEFAULT,
  },
  initials: {
    fontFamily: fontFamily.semiBold,
    color: colors.primary.DEFAULT,
    letterSpacing: 0.4,
  },
});
