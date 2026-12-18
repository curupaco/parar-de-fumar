import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { RADII, SPACING, ThemeColors, getCardShadow } from '@/constants/theme';
import { useTheme, useThemedStyles } from '@/context/ThemeContext';
import { lightTap } from '@/services/haptics';

interface StepperFieldProps {
  label: string;
  subtitle?: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  presets?: number[];
  onChange: (value: number) => void;
}

export function StepperField({
  label,
  subtitle,
  value,
  min,
  max,
  step = 1,
  unit,
  presets,
  onChange,
}: StepperFieldProps) {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);

  const handleDelta = (delta: number) => {
    const next = Math.min(max, Math.max(min, Math.round((value + delta) * 100) / 100));
    if (next !== value) {
      void lightTap();
      onChange(next);
    }
  };

  return (
    <View style={styles.card}>
      <View style={styles.headerRow}>
        <View style={styles.labelCol}>
          <Text style={styles.label}>{label}</Text>
          {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
        </View>
        <View style={styles.stepperRow}>
          <Pressable
            onPress={() => handleDelta(-step)}
            disabled={value <= min}
            style={({ pressed }) => [
              styles.stepBtn,
              value <= min && styles.stepBtnDisabled,
              pressed && styles.stepBtnPressed,
            ]}
          >
            <Ionicons name="remove" size={20} color={value <= min ? colors.textMuted : colors.textPrimary} />
          </Pressable>

          <View style={styles.valueBox}>
            <Text style={styles.valueText}>
              {value}
              {unit ? <Text style={styles.unitText}> {unit}</Text> : null}
            </Text>
          </View>

          <Pressable
            onPress={() => handleDelta(step)}
            disabled={value >= max}
            style={({ pressed }) => [
              styles.stepBtn,
              value >= max && styles.stepBtnDisabled,
              pressed && styles.stepBtnPressed,
            ]}
          >
            <Ionicons name="add" size={20} color={value >= max ? colors.textMuted : colors.textPrimary} />
          </Pressable>
        </View>
      </View>

      {presets && presets.length > 0 ? (
        <View style={styles.presetsRow}>
          {presets.map((p) => {
            const active = p === value;
            return (
              <Pressable
                key={p}
                onPress={() => {
                  void lightTap();
                  onChange(p);
                }}
                style={[styles.presetChip, active && styles.presetChipActive]}
              >
                <Text style={[styles.presetText, active && styles.presetTextActive]}>
                  {p}
                  {unit ? ` ${unit}` : ''}
                </Text>
              </Pressable>
            );
          })}
        </View>
      ) : null}
    </View>
  );
}

const createStyles = (colors: ThemeColors, isDark: boolean) =>
  StyleSheet.create({
    card: {
      backgroundColor: colors.surface,
      borderRadius: RADII.lg,
      borderWidth: 1,
      borderColor: colors.border,
      padding: SPACING.lg,
      gap: SPACING.md,
      ...getCardShadow(isDark),
    },
    headerRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: SPACING.md,
    },
    labelCol: {
      flex: 1,
      gap: 2,
    },
    label: {
      color: colors.textPrimary,
      fontSize: 15,
      fontWeight: '700',
    },
    subtitle: {
      color: colors.textSecondary,
      fontSize: 12,
      lineHeight: 16,
    },
    stepperRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: SPACING.sm,
    },
    stepBtn: {
      width: 38,
      height: 38,
      borderRadius: RADII.md,
      backgroundColor: colors.surfaceElevated,
      borderWidth: 1,
      borderColor: colors.borderStrong,
      alignItems: 'center',
      justifyContent: 'center',
    },
    stepBtnDisabled: {
      opacity: 0.4,
    },
    stepBtnPressed: {
      transform: [{ scale: 0.94 }],
    },
    valueBox: {
      minWidth: 64,
      alignItems: 'center',
      justifyContent: 'center',
    },
    valueText: {
      color: colors.textPrimary,
      fontSize: 20,
      fontWeight: '800',
    },
    unitText: {
      color: colors.textSecondary,
      fontSize: 13,
      fontWeight: '600',
    },
    presetsRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: SPACING.sm,
    },
    presetChip: {
      paddingHorizontal: 12,
      paddingVertical: 6,
      borderRadius: RADII.pill,
      backgroundColor: colors.surfaceElevated,
      borderWidth: 1,
      borderColor: colors.border,
    },
    presetChipActive: {
      backgroundColor: colors.greenSoft,
      borderColor: colors.green,
    },
    presetText: {
      color: colors.textSecondary,
      fontSize: 12,
      fontWeight: '600',
    },
    presetTextActive: {
      color: colors.greenLight,
      fontWeight: '700',
    },
  });
