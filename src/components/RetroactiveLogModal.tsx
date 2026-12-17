import React from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, RADII, SPACING } from '@/constants/theme';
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
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={styles.backdrop}>
        <View style={styles.card}>
          <Pressable onPress={onClose} style={styles.closeBtn} hitSlop={10}>
            <Ionicons name="close" size={20} color={COLORS.textSecondary} />
          </Pressable>

          <View style={styles.iconRing}>
            <Ionicons name="time-outline" size={28} color={COLORS.cyan} />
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
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(5, 8, 15, 0.84)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: SPACING.xl,
  },
  card: {
    width: '100%',
    maxWidth: 380,
    backgroundColor: COLORS.surface,
    borderRadius: RADII.xl,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    padding: SPACING.xxl,
    alignItems: 'center',
  },
  closeBtn: {
    position: 'absolute',
    top: SPACING.lg,
    right: SPACING.lg,
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: COLORS.surfaceElevated,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconRing: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: COLORS.cyanSoft,
    borderWidth: 1,
    borderColor: 'rgba(6, 182, 212, 0.35)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: SPACING.md,
  },
  title: {
    color: COLORS.textPrimary,
    fontSize: 20,
    fontWeight: '900',
    textAlign: 'center',
    marginBottom: 6,
  },
  subtitle: {
    color: COLORS.textSecondary,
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
    width: '48.5%',
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    borderRadius: RADII.lg,
    paddingVertical: 14,
    paddingHorizontal: 12,
    alignItems: 'center',
    gap: 3,
  },
  presetBtnPressed: {
    transform: [{ scale: 0.97 }],
    borderColor: COLORS.cyan,
    backgroundColor: COLORS.cyanSoft,
  },
  presetLabel: {
    color: COLORS.textPrimary,
    fontSize: 14,
    fontWeight: '800',
  },
  presetTime: {
    color: COLORS.cyan,
    fontSize: 12,
    fontWeight: '700',
  },
});
