import React from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { RADII, SPACING, ThemeColors, getCardShadow } from '@/constants/theme';
import { useTheme, useThemedStyles } from '@/context/ThemeContext';
import { formatClockTime } from '@/utils/calculations';

interface RetroactiveLogModalProps {
  visible: boolean;
  itemLabel?: string;
  now: number;
  onSelectMinutesAgo: (minutesAgo: number) => void;
  onClose: () => void;
}

const PRESETS = [
  { minutes: 10, label: 'Há 10 min' },
  { minutes: 20, label: 'Há 20 min' },
  { minutes: 30, label: 'Há 30 min' },
  { minutes: 45, label: 'Há 45 min' },
  { minutes: 60, label: 'Há 1 hora' },
  { minutes: 120, label: 'Há 2 horas' },
];

export function RetroactiveLogModal({
  visible,
  itemLabel = 'cigarro',
  now,
  onSelectMinutesAgo,
  onClose,
}: RetroactiveLogModalProps) {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable style={styles.card} onPress={() => {}}>
          <Pressable onPress={onClose} style={styles.closeBtn} hitSlop={10}>
            <Ionicons name="close" size={20} color={colors.textSecondary} />
          </Pressable>

          <View style={styles.iconRing}>
            <Ionicons name="time-outline" size={28} color={colors.cyan} />
          </View>

          <Text style={styles.title}>
            Quando foi o {itemLabel.toLowerCase()}?
          </Text>
          <Text style={styles.subtitle}>
            O cronômetro e o histórico serão ajustados automaticamente a partir desse horário.
          </Text>

          <View style={styles.grid}>
            {PRESETS.map((p) => {
              const targetTs = now - p.minutes * 60_000;
              return (
                <Pressable
                  key={p.minutes}
                  onPress={() => onSelectMinutesAgo(p.minutes)}
                  style={({ pressed }) => [
                    styles.presetBtn,
                    pressed && styles.presetBtnPressed,
                  ]}
                >
                  <Text style={styles.presetLabel}>{p.label}</Text>
                  <Text style={styles.presetTime}>
                    às {formatClockTime(targetTs)}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const createStyles = (colors: ThemeColors, isDark: boolean) =>
  StyleSheet.create({
    backdrop: {
      flex: 1,
      backgroundColor: colors.modalBackdrop,
      justifyContent: 'center',
      alignItems: 'center',
      padding: SPACING.xl,
    },
    card: {
      width: '100%',
      maxWidth: 380,
      backgroundColor: colors.surface,
      borderRadius: RADII.xl,
      borderWidth: 1,
      borderColor: colors.borderStrong,
      padding: SPACING.xxl,
      alignItems: 'center',
      ...getCardShadow(isDark),
    },
    closeBtn: {
      position: 'absolute',
      top: SPACING.lg,
      right: SPACING.lg,
      width: 34,
      height: 34,
      borderRadius: 17,
      backgroundColor: colors.surfaceElevated,
      alignItems: 'center',
      justifyContent: 'center',
    },
    iconRing: {
      width: 60,
      height: 60,
      borderRadius: 30,
      backgroundColor: colors.cyanSoft,
      borderWidth: 1,
      borderColor: 'rgba(6, 182, 212, 0.35)',
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: SPACING.md,
    },
    title: {
      color: colors.textPrimary,
      fontSize: 20,
      fontWeight: '900',
      textAlign: 'center',
      marginBottom: 6,
    },
    subtitle: {
      color: colors.textSecondary,
      fontSize: 13,
      textAlign: 'center',
      lineHeight: 19,
      marginBottom: SPACING.xl,
    },
    grid: {
      width: '100%',
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: SPACING.sm,
    },
    presetBtn: {
      flexBasis: '48%',
      flexGrow: 1,
      backgroundColor: colors.surfaceElevated,
      borderWidth: 1,
      borderColor: colors.borderStrong,
      borderRadius: RADII.lg,
      paddingVertical: 14,
      paddingHorizontal: 12,
      alignItems: 'center',
      gap: 3,
    },
    presetBtnPressed: {
      transform: [{ scale: 0.97 }],
      borderColor: colors.cyan,
      backgroundColor: colors.cyanSoft,
    },
    presetLabel: {
      color: colors.textPrimary,
      fontSize: 14,
      fontWeight: '800',
    },
    presetTime: {
      color: colors.cyan,
      fontSize: 12,
      fontWeight: '700',
    },
  });
