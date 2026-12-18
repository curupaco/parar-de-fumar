import React, { createContext, useCallback, useContext, useEffect, useMemo } from 'react';
import { Platform } from 'react-native';
import { DARK_COLORS, LIGHT_COLORS, ThemeColors } from '@/constants/theme';
import { useApp } from '@/context/AppContext';
import { ThemeMode } from '@/types/app';

interface ThemeContextValue {
  mode: ThemeMode;
  isDark: boolean;
  colors: ThemeColors;
  setThemeMode: (mode: ThemeMode) => void;
  toggleTheme: () => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const { data, updateProfile } = useApp();
  const mode: ThemeMode = data.profile.themeMode === 'light' ? 'light' : 'dark';
  const isDark = mode === 'dark';
  const colors = isDark ? DARK_COLORS : LIGHT_COLORS;

  const setThemeMode = useCallback(
    (nextMode: ThemeMode) => {
      updateProfile({ themeMode: nextMode });
    },
    [updateProfile]
  );

  const toggleTheme = useCallback(() => {
    updateProfile({ themeMode: isDark ? 'light' : 'dark' });
  }, [isDark, updateProfile]);

  useEffect(() => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') return;
    document.documentElement.style.backgroundColor = colors.bg;
    document.body.style.backgroundColor = colors.bg;
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      meta.setAttribute('content', colors.bg);
    }
  }, [colors.bg]);

  const value = useMemo(
    () => ({ mode, isDark, colors, setThemeMode, toggleTheme }),
    [mode, isDark, colors, setThemeMode, toggleTheme]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    return {
      mode: 'dark',
      isDark: true,
      colors: DARK_COLORS,
      setThemeMode: () => {},
      toggleTheme: () => {},
    };
  }
  return ctx;
}

export function useThemedStyles<T>(
  factory: (colors: ThemeColors, isDark: boolean) => T
): T {
  const { colors, isDark } = useTheme();
  return useMemo(() => factory(colors, isDark), [factory, colors, isDark]);
}
