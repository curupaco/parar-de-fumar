import React from 'react';
import { StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useTheme } from '@/context/ThemeContext';

export type BackdropAccent = 'green' | 'red' | 'gold' | 'cyan';

const DARK_ACCENTS: Record<BackdropAccent, [string, string, string]> = {
  green: ['rgba(16, 185, 129, 0.20)', 'rgba(6, 182, 212, 0.06)', 'rgba(10, 13, 18, 0)'],
  red: ['rgba(239, 68, 68, 0.18)', 'rgba(185, 28, 28, 0.05)', 'rgba(10, 13, 18, 0)'],
  gold: ['rgba(245, 158, 11, 0.16)', 'rgba(16, 185, 129, 0.05)', 'rgba(10, 13, 18, 0)'],
  cyan: ['rgba(6, 182, 212, 0.18)', 'rgba(139, 92, 246, 0.06)', 'rgba(10, 13, 18, 0)'],
};

const LIGHT_ACCENTS: Record<BackdropAccent, [string, string, string]> = {
  green: ['rgba(16, 185, 129, 0.10)', 'rgba(6, 182, 212, 0.04)', 'rgba(243, 246, 250, 0)'],
  red: ['rgba(239, 68, 68, 0.09)', 'rgba(220, 38, 38, 0.03)', 'rgba(243, 246, 250, 0)'],
  gold: ['rgba(245, 158, 11, 0.10)', 'rgba(16, 185, 129, 0.03)', 'rgba(243, 246, 250, 0)'],
  cyan: ['rgba(2, 132, 199, 0.09)', 'rgba(124, 58, 237, 0.03)', 'rgba(243, 246, 250, 0)'],
};

export function AmbientBackdrop({ accent = 'green' }: { accent?: BackdropAccent }) {
  const { isDark } = useTheme();
  const gradientColors = isDark ? DARK_ACCENTS[accent] : LIGHT_ACCENTS[accent];

  return (
    <View pointerEvents="none" style={styles.container}>
      <LinearGradient
        colors={gradientColors}
        start={{ x: 0.5, y: 0 }}
        end={{ x: 0.5, y: 1 }}
        style={styles.gradient}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 320,
  },
  gradient: {
    flex: 1,
  },
});
