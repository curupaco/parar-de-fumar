import { ViewStyle } from 'react-native';

export interface ThemeColors {
  bg: string;
  bgDeep: string;
  surface: string;
  surfaceElevated: string;
  surfaceGlass: string;
  border: string;
  borderStrong: string;

  textPrimary: string;
  textSecondary: string;
  textMuted: string;

  green: string;
  greenLight: string;
  greenDark: string;
  greenSoft: string;
  greenGlow: string;

  red: string;
  redLight: string;
  redDark: string;
  redSoft: string;
  redGlow: string;

  gold: string;
  goldSoft: string;

  purple: string;
  purpleSoft: string;

  cyan: string;
  cyanSoft: string;

  tabBarBg: string;
  modalBackdrop: string;
  onAccent: string;
  onGreen: string;
  trackBg: string;
  shadowColor: string;
}

export const DARK_COLORS: ThemeColors = {
  bg: '#0A0D12',
  bgDeep: '#05070A',
  surface: '#121721',
  surfaceElevated: '#1A2130',
  surfaceGlass: 'rgba(18, 23, 33, 0.88)',
  border: 'rgba(255, 255, 255, 0.08)',
  borderStrong: 'rgba(255, 255, 255, 0.15)',

  textPrimary: '#F8FAFC',
  textSecondary: '#94A3B8',
  textMuted: '#64748B',

  green: '#10B981',
  greenLight: '#34D399',
  greenDark: '#059669',
  greenSoft: 'rgba(16, 185, 129, 0.14)',
  greenGlow: 'rgba(16, 185, 129, 0.30)',

  red: '#EF4444',
  redLight: '#F87171',
  redDark: '#B91C1C',
  redSoft: 'rgba(239, 68, 68, 0.14)',
  redGlow: 'rgba(239, 68, 68, 0.28)',

  gold: '#F59E0B',
  goldSoft: 'rgba(245, 158, 11, 0.14)',

  purple: '#8B5CF6',
  purpleSoft: 'rgba(139, 92, 246, 0.14)',

  cyan: '#06B6D4',
  cyanSoft: 'rgba(6, 182, 212, 0.14)',

  tabBarBg: '#0D121B',
  modalBackdrop: 'rgba(3, 6, 12, 0.78)',
  onAccent: '#FFFFFF',
  onGreen: '#FFFFFF',
  trackBg: 'rgba(255, 255, 255, 0.08)',
  shadowColor: '#000000',
};

export const LIGHT_COLORS: ThemeColors = {
  bg: '#F3F6FA',
  bgDeep: '#E8EEF5',
  surface: '#FFFFFF',
  surfaceElevated: '#EDF2F7',
  surfaceGlass: 'rgba(255, 255, 255, 0.92)',
  border: 'rgba(15, 23, 42, 0.07)',
  borderStrong: 'rgba(15, 23, 42, 0.14)',

  textPrimary: '#0F172A',
  textSecondary: '#475569',
  textMuted: '#64748B',

  green: '#059669',
  greenLight: '#047857',
  greenDark: '#065F46',
  greenSoft: 'rgba(5, 150, 105, 0.11)',
  greenGlow: 'rgba(16, 185, 129, 0.22)',

  red: '#DC2626',
  redLight: '#B91C1C',
  redDark: '#991B1B',
  redSoft: 'rgba(220, 38, 38, 0.10)',
  redGlow: 'rgba(239, 68, 68, 0.20)',

  gold: '#D97706',
  goldSoft: 'rgba(217, 119, 6, 0.12)',

  purple: '#7C3AED',
  purpleSoft: 'rgba(124, 58, 237, 0.10)',

  cyan: '#0284C7',
  cyanSoft: 'rgba(2, 132, 199, 0.10)',

  tabBarBg: '#FFFFFF',
  modalBackdrop: 'rgba(15, 23, 42, 0.45)',
  onAccent: '#FFFFFF',
  onGreen: '#FFFFFF',
  trackBg: 'rgba(15, 23, 42, 0.08)',
  shadowColor: '#0F172A',
};

export const COLORS = DARK_COLORS;

export const APP_MAX_WIDTH = 520;
export const LANDING_MAX_WIDTH = 1080;

export const SPACING = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
} as const;

export const RADII = {
  sm: 10,
  md: 14,
  lg: 20,
  xl: 26,
  pill: 999,
} as const;

export function getCardShadow(isDark: boolean): ViewStyle {
  if (isDark) return {};
  return {
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.06,
    shadowRadius: 10,
    elevation: 2,
  };
}
