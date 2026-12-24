import type { Edge } from 'react-native-safe-area-context';
import { useNetworkStatus } from '@/providers/NetworkProvider';

/**
 * Prevents double top safe-area padding when the root OfflineBar is visible
 * and already occupies the top status bar inset.
 */
export function useSafeTopEdges(): Edge[] {
  const { isOnline, isChecking } = useNetworkStatus();
  const offlineBarVisible = !isChecking && !isOnline;
  return offlineBarVisible ? [] : ['top'];
}
