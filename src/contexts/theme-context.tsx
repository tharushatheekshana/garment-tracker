import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SystemUI from 'expo-system-ui';
import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
} from 'react';
import {
  type ImageStyle,
  Platform,
  StyleSheet,
  type TextStyle,
  useColorScheme,
  type ViewStyle,
} from 'react-native';

import type { PickerOption } from '@/components/option-picker-modal';
import { type AppPalette, DarkPalette, LightPalette } from '@/constants/theme';

export type ThemePreference = 'system' | 'light' | 'dark';
export type ResolvedColorScheme = 'light' | 'dark';

export const APPEARANCE_OPTIONS: readonly PickerOption[] = [
  { id: 'system', label: 'System' },
  { id: 'light', label: 'Light' },
  { id: 'dark', label: 'Dark' },
];

const STORAGE_KEY = 'trendypass.theme.v1';

type ThemeContextValue = {
  preference: ThemePreference;
  preferenceLabel: string;
  setPreference: (next: ThemePreference) => void;
  colorScheme: ResolvedColorScheme;
  isDark: boolean;
  themeReady: boolean;
  palette: AppPalette;
  statusBarStyle: 'light' | 'dark';
};

const DEFAULT_CONTEXT: ThemeContextValue = {
  preference: 'system',
  preferenceLabel: 'System',
  setPreference: () => {},
  colorScheme: 'light',
  isDark: false,
  themeReady: true,
  palette: LightPalette,
  statusBarStyle: 'dark',
};

const ThemeContext = createContext<ThemeContextValue>(DEFAULT_CONTEXT);

const subscribeHydration = () => () => {};
const getHydratedClient = () => true;
const getHydratedServer = () => false;

export function AppThemeProvider({ children }: { children: ReactNode }) {
  const systemScheme = useColorScheme();
  const [preference, setPreferenceState] = useState<ThemePreference>('system');
  const [themeReady, setThemeReady] = useState(Platform.OS === 'web');
  const hydrated = useSyncExternalStore(
    subscribeHydration,
    getHydratedClient,
    Platform.OS === 'web' ? getHydratedServer : getHydratedClient,
  );

  useEffect(() => {
    let active = true;
    void AsyncStorage.getItem(STORAGE_KEY)
      .then((raw) => {
        if (!active) return;
        if (raw === 'system' || raw === 'light' || raw === 'dark') {
          setPreferenceState(raw);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setThemeReady(true);
      });
    return () => {
      active = false;
    };
  }, []);

  const setPreference = useCallback((next: ThemePreference) => {
    setPreferenceState(next);
    void AsyncStorage.setItem(STORAGE_KEY, next).catch(() => {});
  }, []);

  const colorScheme: ResolvedColorScheme = !hydrated
    ? 'light'
    : preference === 'system'
      ? systemScheme === 'dark'
        ? 'dark'
        : 'light'
      : preference;
  const isDark = colorScheme === 'dark';
  const palette = isDark ? DarkPalette : LightPalette;
  const statusBarStyle: 'light' | 'dark' = isDark ? 'light' : 'dark';

  useEffect(() => {
    if (Platform.OS === 'web') {
      if (typeof document !== 'undefined') {
        document.documentElement.dataset.theme = colorScheme;
        document.documentElement.style.colorScheme = colorScheme;
        document.documentElement.style.backgroundColor = palette.bgPage;
      }
      return;
    }
    void SystemUI.setBackgroundColorAsync(palette.bgPage).catch(() => {});
  }, [colorScheme, palette.bgPage]);

  const preferenceLabel =
    APPEARANCE_OPTIONS.find((item) => item.id === preference)?.label ?? 'System';

  const value = useMemo<ThemeContextValue>(
    () => ({
      preference,
      preferenceLabel,
      setPreference,
      colorScheme,
      isDark,
      themeReady,
      palette,
      statusBarStyle,
    }),
    [
      preference,
      preferenceLabel,
      setPreference,
      colorScheme,
      isDark,
      themeReady,
      palette,
      statusBarStyle,
    ],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
  return useContext(ThemeContext);
}

type NamedStyles = Record<string, ViewStyle | TextStyle | ImageStyle>;

export function useThemedStyles<T extends NamedStyles>(
  createStyles: (palette: AppPalette, isDark: boolean) => T,
): Readonly<T> {
  const { palette, isDark } = useTheme();
  return useMemo(() => StyleSheet.create(createStyles(palette, isDark)), [createStyles, palette, isDark]);
}
