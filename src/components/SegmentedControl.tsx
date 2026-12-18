import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { RADII, SPACING, ThemeColors, getCardShadow } from '@/constants/theme';
import { useThemedStyles } from '@/context/ThemeContext';
import { lightTap } from '@/services/haptics';

export interface SegmentedOption<T extends string> {
  key: T;
  label: string;
  dotColor?: string;
}

interface SegmentedControlProps<T extends string> {
  options: readonly SegmentedOption<T>[];
  value: T;
  onChange: (key: T) => void;
}

export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
}: SegmentedControlProps<T>) {
  const styles = useThemedStyles(createStyles);

  return (
    <View style={styles.track}>
      {options.map((opt) => {
        const active = opt.key === value;
        return (
          <Pressable
            key={opt.key}
            onPress={() => {
              if (!active) {
                void lightTap();
                onChange(opt.key);
              }
            }}
            style={({ pressed }) => [
              styles.pill,
              active && styles.pillActive,
              pressed && !active && { opacity: 0.75 },
            ]}
          >
            {opt.dotColor ? (
              <View style={[styles.dot, { backgroundColor: opt.dotColor }]} />
            ) : null}
            <Text
              style={[styles.label, active && styles.labelActive]}
              numberOfLines={1}
            >
              {opt.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const createStyles = (colors: ThemeColors, isDark: boolean) =>
  StyleSheet.create({
    track: {
      flexDirection: 'row',
      backgroundColor: colors.surfaceElevated,
      borderRadius: RADII.lg,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 4,
      gap: 4,
    },
    pill: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      paddingVertical: 9,
      paddingHorizontal: SPACING.sm,
      borderRadius: RADII.md,
    },
    pillActive: {
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.borderStrong,
      ...getCardShadow(isDark),
    },
    dot: {
      width: 7,
      height: 7,
      borderRadius: 4,
    },
    label: {
      color: colors.textSecondary,
      fontSize: 13,
      fontWeight: '700',
    },
    labelActive: {
      color: colors.textPrimary,
      fontWeight: '800',
    },
  });
