import React, {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import NetInfo, { type NetInfoState } from '@react-native-community/netinfo';
import { onlineManager } from '@tanstack/react-query';

export interface NetworkContextValue {
  isOnline: boolean;
  isChecking: boolean;
}

const NetworkContext = createContext<NetworkContextValue>({
  isOnline: true,
  isChecking: true,
});

export function deriveOnlineState(state: NetInfoState): boolean {
  if (state.isConnected === false) return false;
  if (state.isInternetReachable === false) return false;
  return true;
}

export function NetworkProvider({ children }: { children: React.ReactNode }) {
  const [isOnline, setIsOnline] = useState(true);
  const [isChecking, setIsChecking] = useState(true);

  useEffect(() => {
    let active = true;

    const applyState = (state: NetInfoState) => {
      if (!active) return;
      const nextOnline = deriveOnlineState(state);
      setIsOnline(nextOnline);
      setIsChecking(false);
      onlineManager.setOnline(nextOnline);
    };

    NetInfo.fetch()
      .then(applyState)
      .catch(() => {
        if (!active) return;
        setIsOnline(true);
        setIsChecking(false);
        onlineManager.setOnline(true);
      });

    const unsubscribe = NetInfo.addEventListener(applyState);

    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  const value = useMemo(
    () => ({ isOnline, isChecking }),
    [isOnline, isChecking]
  );

  return (
    <NetworkContext.Provider value={value}>{children}</NetworkContext.Provider>
  );
}

export function useNetworkStatus(): NetworkContextValue {
  return useContext(NetworkContext);
}
