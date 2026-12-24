import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { AppState } from 'react-native';
import { focusManager } from '@tanstack/react-query';
import { mobileSessionManager } from '@/auth/runtime';
import type { StoredMobileCredentials } from '@/auth/secure-store';
import {
  type SessionManager,
  type SessionSnapshot,
} from '@/auth/session-manager';
import type { SafeMobileRoute } from '@/notifications/deep-link';
import { useNetworkStatus } from '@/providers/NetworkProvider';

export interface AuthContextValue {
  status: SessionSnapshot['status'];
  credentials: StoredMobileCredentials | null;
  user: StoredMobileCredentials['user'] | null;
  device: StoredMobileCredentials['device'] | null;
  notice: string | null;
  isAuthenticated: boolean;
  pendingRoute: SafeMobileRoute | null;
  login: (email: string, password: string) => Promise<StoredMobileCredentials>;
  logout: () => Promise<void>;
  clearNotice: () => void;
  setPendingRoute: (route: SafeMobileRoute | null) => void;
  consumePendingRoute: () => SafeMobileRoute | null;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export interface AuthProviderProps {
  children: React.ReactNode;
  sessionManager?: SessionManager;
}

export function AuthProvider({
  children,
  sessionManager = mobileSessionManager,
}: AuthProviderProps) {
  const { isOnline } = useNetworkStatus();
  const isOnlineRef = useRef(isOnline);
  isOnlineRef.current = isOnline;

  const [snapshot, setSnapshot] = useState<SessionSnapshot>(() =>
    sessionManager.getSnapshot()
  );
  const [pendingRoute, setPendingRouteState] = useState<SafeMobileRoute | null>(
    null
  );
  const pendingRouteRef = useRef<SafeMobileRoute | null>(null);

  const setPendingRoute = useCallback((route: SafeMobileRoute | null) => {
    pendingRouteRef.current = route;
    setPendingRouteState(route);
  }, []);

  const consumePendingRoute = useCallback((): SafeMobileRoute | null => {
    const current = pendingRouteRef.current;
    pendingRouteRef.current = null;
    setPendingRouteState(null);
    return current;
  }, []);

  useEffect(() => {
    const unsubscribe = sessionManager.subscribe((next) => {
      setSnapshot(next);
    });

    if (sessionManager.getSnapshot().status === 'hydrating') {
      void sessionManager.hydrate();
    } else {
      setSnapshot(sessionManager.getSnapshot());
    }

    return unsubscribe;
  }, [sessionManager]);

  // Foreground resume drives React Query focusManager + single-flight proactive refresh when online
  useEffect(() => {
    let lastState: string = AppState.currentState ?? 'active';
    focusManager.setFocused(lastState === 'active');

    const subscription = AppState.addEventListener('change', (nextState) => {
      const isActive = nextState === 'active';
      focusManager.setFocused(isActive);

      const resumedFromBackground =
        (lastState === 'background' || lastState === 'inactive') && isActive;
      lastState = nextState;

      if (resumedFromBackground && isOnlineRef.current) {
        void sessionManager.onAppForeground();
      }
    });

    return () => {
      subscription.remove();
    };
  }, [sessionManager]);

  const login = useCallback(
    (email: string, password: string) => sessionManager.login(email, password),
    [sessionManager]
  );

  const logout = useCallback(async () => {
    setPendingRoute(null);
    await sessionManager.logout();
  }, [sessionManager, setPendingRoute]);

  const clearNotice = useCallback(
    () => sessionManager.clearNotice(),
    [sessionManager]
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      status: snapshot.status,
      credentials: snapshot.credentials,
      user: snapshot.credentials?.user ?? null,
      device: snapshot.credentials?.device ?? null,
      notice: snapshot.notice,
      isAuthenticated:
        snapshot.status === 'authenticated' && snapshot.credentials !== null,
      pendingRoute,
      login,
      logout,
      clearNotice,
      setPendingRoute,
      consumePendingRoute,
    }),
    [
      snapshot,
      pendingRoute,
      login,
      logout,
      clearNotice,
      setPendingRoute,
      consumePendingRoute,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside an AuthProvider.');
  }
  return ctx;
}
