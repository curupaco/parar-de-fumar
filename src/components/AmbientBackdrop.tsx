import React from 'react';
import { StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';

export type BackdropAccent = 'green' | 'red' | 'gold' | 'cyan';

const ACCENT_COLORS: Record<BackdropAccent, [string, string, string]> = {
  green: ['rgba(16, 185, 129, 0.22)', 'rgba(6, 182, 212, 0.08)', 'rgba(9, 13, 22, 0)'],
  red: ['rgba(239, 68, 68, 0.20)', 'rgba(185, 28, 28, 0.06)', 'rgba(9, 13, 22, 0)'],
  gold: ['rgba(245, 158, 11, 0.18)', 'rgba(16, 185, 129, 0.06)', 'rgba(9, 13, 22, 0)'],
  cyan: ['rgba(6, 182, 212, 0.20)', 'rgba(139, 92, 246, 0.07)', 'rgba(9, 13, 22, 0)'],
};

export function AmbientBackdrop({ accent = 'green' }: { accent?: BackdropAccent }) {
  return (
    <View pointerEvents="none" style={styles.container}>
      <LinearGradient
        colors={ACCENT_COLORS[accent]}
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
    height: 360,
  },
  gradient: {
    flex: 1,
  },
});
