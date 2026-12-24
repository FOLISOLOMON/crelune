import { useCallback } from 'react';
import { type Href, useRouter } from 'expo-router';

/**
 * Navigates back safely if history exists; otherwise replaces with a fallback route
 * so cold-start deep links never trap the user on a dead-end screen.
 */
export function useSafeBack(fallbackHref: Href = '/(tabs)') {
  const router = useRouter();

  return useCallback(() => {
    if (typeof router.canGoBack === 'function' && router.canGoBack()) {
      router.back();
      return;
    }
    router.replace(fallbackHref);
  }, [router, fallbackHref]);
}
