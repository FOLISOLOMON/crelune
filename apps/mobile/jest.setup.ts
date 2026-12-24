// Global test setup for @crelune/mobile (Jest + React Native Testing Library)
jest.setTimeout(15_000);

jest.mock('react-native-safe-area-context', () => {
  const React = require('react');
  const { View } = require('react-native');
  const insets = { top: 44, right: 0, bottom: 34, left: 0 };
  return {
    SafeAreaProvider: ({ children }: { children: React.ReactNode }) =>
      React.createElement(View, null, children),
    SafeAreaView: ({
      children,
      ...rest
    }: {
      children: React.ReactNode;
      [key: string]: unknown;
    }) => React.createElement(View, rest, children),
    useSafeAreaInsets: () => insets,
    initialWindowMetrics: {
      frame: { x: 0, y: 0, width: 390, height: 844 },
      insets,
    },
  };
});

jest.mock('lucide-react-native', () => {
  const React = require('react');
  const { View } = require('react-native');
  return new Proxy(
    {},
    {
      get: (_target, prop) => {
        if (prop === '__esModule') return true;
        return (props: Record<string, unknown>) =>
          React.createElement(View, { testID: `icon-${String(prop)}`, ...props });
      },
    }
  );
});

jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(async () => undefined),
  notificationAsync: jest.fn(async () => undefined),
  selectionAsync: jest.fn(async () => undefined),
  ImpactFeedbackStyle: { Light: 'light', Medium: 'medium', Heavy: 'heavy' },
  NotificationFeedbackType: { Success: 'success', Warning: 'warning', Error: 'error' },
}));

jest.mock('expo-image', () => {
  const React = require('react');
  const { View } = require('react-native');
  const MockImage = (props: Record<string, unknown>) => React.createElement(View, props);
  MockImage.clearMemoryCache = jest.fn(async () => true);
  MockImage.clearDiskCache = jest.fn(async () => true);
  return { Image: MockImage };
});

jest.mock('expo-device', () => ({
  modelName: 'CRELUNE Test Device',
  osName: 'Android',
  osVersion: '16',
}));

jest.mock('expo-application', () => ({
  nativeApplicationVersion: '0.1.0',
}));

jest.mock('expo-constants', () => ({
  __esModule: true,
  default: {
    expoConfig: {
      version: '0.1.0',
      extra: {
        appVariant: 'development',
        apiBaseUrl: 'https://api.crelune.test',
      },
    },
  },
}));

jest.mock('expo-linking', () => ({
  openURL: jest.fn(async () => true),
  canOpenURL: jest.fn(async () => true),
  openSettings: jest.fn(async () => undefined),
  createURL: jest.fn((path: string) => `crelune-dev://${path}`),
  addEventListener: jest.fn(() => ({ remove: jest.fn() })),
  getInitialURL: jest.fn(async () => null),
}));

jest.mock('expo-splash-screen', () => ({
  preventAutoHideAsync: jest.fn(async () => true),
  hideAsync: jest.fn(async () => true),
}));

jest.mock('expo-font', () => ({
  useFonts: jest.fn(() => [true, null]),
  loadAsync: jest.fn(async () => undefined),
  isLoaded: jest.fn(() => true),
}));

jest.mock('expo-status-bar', () => ({
  StatusBar: () => null,
}));

jest.mock('expo-file-system', () => {
  class MockDirectory {
    public uri: string;
    public exists = false;
    constructor(...parts: unknown[]) {
      const joined = parts
        .map((p) => (typeof p === 'string' ? p : (p as { uri?: string })?.uri ?? ''))
        .filter(Boolean)
        .join('/');
      this.uri = joined.startsWith('file://') ? joined : `file:///cache/${joined}`;
    }
    create = jest.fn(() => {
      this.exists = true;
    });
    delete = jest.fn(() => {
      this.exists = false;
    });
    list = jest.fn(() => []);
  }

  class MockFile {
    public uri: string;
    public name: string;
    public type = 'application/octet-stream';
    public size = 1024;
    public exists = true;
    constructor(...parts: unknown[]) {
      const joined = parts
        .map((p) => (typeof p === 'string' ? p : (p as { uri?: string })?.uri ?? ''))
        .filter(Boolean)
        .join('/');
      this.uri = joined.startsWith('file://') ? joined : `file:///cache/${joined}`;
      this.name = this.uri.split('/').pop() ?? 'file.bin';
    }
    canPreview = jest.fn(async () => true);
    preview = jest.fn(async () => undefined);
    static pickFileAsync = jest.fn(async () => ({ canceled: true, result: null }));
    static downloadFileAsync = jest.fn(async (_url: string, dest: MockFile | MockDirectory) => {
      if (dest instanceof MockFile) return dest;
      return new MockFile(dest, 'downloaded-export.pdf');
    });
    static canPreview = jest.fn(async () => true);
    static preview = jest.fn(async () => undefined);
  }

  return {
    File: MockFile,
    Directory: MockDirectory,
    Paths: {
      cache: new MockDirectory('file:///mock-cache'),
      document: new MockDirectory('file:///mock-document'),
    },
    UploadType: { MULTIPART: 1, BINARY_CONTENT: 0 },
  };
});

jest.mock('expo-crypto', () => {
  let seq = 0;
  return {
    randomUUID: jest.fn(() => {
      seq += 1;
      return `11111111-2222-4333-8444-${String(seq).padStart(12, '0')}`;
    }),
    __resetCryptoSeq: () => {
      seq = 0;
    },
  };
});

jest.mock('expo-secure-store', () => {
  const store = new Map<string, string>();
  return {
    AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY: 1,
    WHEN_UNLOCKED_THIS_DEVICE_ONLY: 2,
    getItemAsync: jest.fn(async (key: string) => store.get(key) ?? null),
    setItemAsync: jest.fn(async (key: string, value: string) => {
      store.set(key, value);
    }),
    deleteItemAsync: jest.fn(async (key: string) => {
      store.delete(key);
    }),
    __resetMockStore: () => store.clear(),
    __getMockStore: () => store,
  };
});

jest.mock('@react-native-community/netinfo', () => {
  let currentState = { isConnected: true, isInternetReachable: true };
  const listeners = new Set();

  const mockNetInfo = {
    fetch: jest.fn(async () => currentState),
    addEventListener: jest.fn((listener: (s: { isConnected: boolean; isInternetReachable: boolean }) => void) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    }),
    __emitNetInfoChange: (nextState: {
      isConnected: boolean;
      isInternetReachable: boolean;
    }) => {
      currentState = nextState;
      for (const listener of Array.from(listeners) as Array<
        (s: { isConnected: boolean; isInternetReachable: boolean }) => void
      >) {
        listener(nextState);
      }
    },
    __resetNetInfo: () => {
      currentState = { isConnected: true, isInternetReachable: true };
      listeners.clear();
    },
  };

  return {
    __esModule: true,
    default: mockNetInfo,
  };
});

// Shared default expo-router mock (individual suites may override via jest.mock if desired)
jest.mock('expo-router', () => {
  const React = require('react');
  const router = {
    push: jest.fn(),
    replace: jest.fn(),
    back: jest.fn(),
    canGoBack: jest.fn(() => true),
    canDismiss: jest.fn(() => false),
    dismissAll: jest.fn(),
    setParams: jest.fn(),
  };
  const navigationListeners = new Map();
  const navigation = {
    addListener: jest.fn((event: string, cb: unknown) => {
      if (!navigationListeners.has(event)) {
        navigationListeners.set(event, new Set());
      }
      navigationListeners.get(event).add(cb);
      return () => {
        navigationListeners.get(event)?.delete(cb);
      };
    }),
    dispatch: jest.fn(),
    setOptions: jest.fn(),
    goBack: jest.fn(),
  };
  let segments: string[] = ['(tabs)'];
  let pathname = '/';
  let params: Record<string, string> = {};

  return {
    useRouter: () => router,
    useSegments: () => segments,
    usePathname: () => pathname,
    useLocalSearchParams: () => params,
    useNavigation: () => navigation,
    useFocusEffect: (cb: () => void | (() => void)) => {
      React.useEffect(() => cb(), [cb]);
    },
    Link: ({ children }: { children: React.ReactNode }) => children,
    Redirect: () => null,
    Stack: Object.assign(
      ({ children }: { children?: React.ReactNode }) => children ?? null,
      { Screen: () => null }
    ),
    Tabs: Object.assign(
      ({ children }: { children?: React.ReactNode }) => children ?? null,
      { Screen: () => null }
    ),
    __mockRouter: router,
    __mockNavigation: navigation,
    __emitNavigationEvent: (event: string, payload: unknown) => {
      const bucket = navigationListeners.get(event);
      if (!bucket) return;
      for (const cb of Array.from(bucket) as Array<(p: unknown) => void>) {
        cb(payload);
      }
    },
    __setMockRoute: (next: {
      segments?: string[];
      pathname?: string;
      params?: Record<string, string>;
    }) => {
      if (next.segments !== undefined) segments = next.segments;
      if (next.pathname !== undefined) pathname = next.pathname;
      if (next.params !== undefined) params = next.params;
    },
    __resetMockRouter: () => {
      router.push.mockClear();
      router.replace.mockClear();
      router.back.mockClear();
      router.canGoBack.mockReset().mockReturnValue(true);
      router.canDismiss.mockReset().mockReturnValue(false);
      router.dismissAll.mockClear();
      router.setParams.mockClear();
      navigation.addListener.mockClear();
      navigation.dispatch.mockClear();
      navigationListeners.clear();
      segments = ['(tabs)'];
      pathname = '/';
      params = {};
    },
  };
});
