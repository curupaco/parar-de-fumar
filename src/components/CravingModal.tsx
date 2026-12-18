import React from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { RADII, SPACING, ThemeColors, getCardShadow } from '@/constants/theme';
import { useTheme, useThemedStyles } from '@/context/ThemeContext';
import { ResistanceReason } from '@/types/app';
import { formatInterval } from '@/utils/calculations';

interface CravingModalProps {
  visible: boolean;
  remainingMinutes: number;
  reason: ResistanceReason;
  itemLabel?: string;
  onWait: () => void;
  onSlip: () => void;
  onOpenBreathing?: () => void;
  onClose: () => void;
}

export function CravingModal({
  visible,
  remainingMinutes,
  reason,
  itemLabel = 'cigarro',
  onWait,
  onSlip,
  onOpenBreathing,
  onClose,
}: CravingModalProps) {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const isLimitReached = reason === 'daily_limit';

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
            <Ionicons name="flame" size={30} color={colors.redLight} />
          </View>

          <Text style={styles.eyebrow}>
            {isLimitReached
              ? `META DE ${itemLabel.toUpperCase()} ATINGIDA`
              : 'AINDA NÃO É A HORA'}
          </Text>

          {!isLimitReached ? (
            <View style={styles.timeBadge}>
              <Text style={styles.timeBadgeText}>
                Faltam {remainingMinutes} {remainingMinutes === 1 ? 'minuto' : 'minutos'}
              </Text>
            </View>
          ) : null}

          <Text style={styles.title}>
            {isLimitReached
              ? `Você já bateu sua meta de hoje! Faltam ${formatInterval(remainingMinutes)} para virar o dia. Não quer esperar?`
              : `Não quer esperar ${remainingMinutes} ${remainingMinutes === 1 ? 'minuto' : 'minutos'}?`}
          </Text>

          <Text style={styles.subtitle}>
            {isLimitReached
              ? 'Segurar agora protege sua sequência e seu bolso. Que tal esperar mais um pouco?'
              : 'A fissura costuma durar só 3 a 5 minutinhos. Respire fundo e mostre quem está no controle!'}
          </Text>

          <View style={styles.actions}>
            <Pressable
              onPress={onWait}
              style={({ pressed }) => [pressed && styles.btnPressed]}
            >
              <LinearGradient
                colors={['#10B981', '#059669']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.primaryBtn}
              >
                <Ionicons name="shield-checkmark" size={20} color="#FFFFFF" />
                <Text style={styles.primaryBtnText}>SIM, VOU ESPERAR</Text>
              </LinearGradient>
            </Pressable>

            <Pressable
              onPress={onSlip}
              style={({ pressed }) => [
                styles.secondaryBtn,
                pressed && styles.btnPressed,
              ]}
            >
              <Text style={styles.secondaryBtnText}>NÃO, VOU FRAQUEJAR</Text>
            </Pressable>

            {onOpenBreathing ? (
              <Pressable
                onPress={onOpenBreathing}
                style={({ pressed }) => [
                  styles.breatheBtn,
                  pressed && styles.btnPressed,
                ]}
              >
                <Ionicons name="pulse-outline" size={17} color={colors.cyan} />
                <Text style={styles.breatheBtnText}>
                  Preciso me acalmar: Respirar 1 min
                </Text>
              </Pressable>
            ) : null}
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
      width: 32,
      height: 32,
      borderRadius: 16,
      backgroundColor: colors.surfaceElevated,
      alignItems: 'center',
      justifyContent: 'center',
    },
    iconRing: {
      width: 64,
      height: 64,
      borderRadius: 32,
      backgroundColor: colors.redSoft,
      borderWidth: 1,
      borderColor: 'rgba(239, 68, 68, 0.35)',
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: SPACING.md,
    },
    eyebrow: {
      color: colors.redLight,
      fontSize: 11,
      fontWeight: '800',
      letterSpacing: 1.2,
      marginBottom: SPACING.xs,
    },
    timeBadge: {
      backgroundColor: colors.redSoft,
      borderWidth: 1,
      borderColor: 'rgba(239, 68, 68, 0.35)',
      paddingHorizontal: 12,
      paddingVertical: 4,
      borderRadius: RADII.pill,
      marginBottom: SPACING.sm,
    },
    timeBadgeText: {
      color: colors.redLight,
      fontSize: 12,
      fontWeight: '800',
    },
    title: {
      color: colors.textPrimary,
      fontSize: 20,
      fontWeight: '800',
      textAlign: 'center',
      lineHeight: 27,
      marginBottom: SPACING.sm,
    },
    subtitle: {
      color: colors.textSecondary,
      fontSize: 14,
      textAlign: 'center',
      lineHeight: 20,
      marginBottom: SPACING.xl,
    },
    actions: {
      width: '100%',
      gap: SPACING.md,
    },
    primaryBtn: {
      height: 52,
      borderRadius: RADII.lg,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
      shadowColor: colors.green,
      shadowOffset: { width: 0, height: 6 },
      shadowOpacity: isDark ? 0.35 : 0.2,
      shadowRadius: 12,
      elevation: 6,
    },
    primaryBtnText: {
      color: '#FFFFFF',
      fontSize: 15,
      fontWeight: '900',
      letterSpacing: 0.6,
    },
    secondaryBtn: {
      height: 48,
      borderRadius: RADII.lg,
      backgroundColor: colors.redSoft,
      borderWidth: 1,
      borderColor: 'rgba(239, 68, 68, 0.38)',
      alignItems: 'center',
      justifyContent: 'center',
    },
    secondaryBtnText: {
      color: colors.redLight,
      fontSize: 14,
      fontWeight: '800',
      letterSpacing: 0.5,
    },
    breatheBtn: {
      height: 44,
      borderRadius: RADII.lg,
      backgroundColor: colors.cyanSoft,
      borderWidth: 1,
      borderColor: 'rgba(6, 182, 212, 0.35)',
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
    },
    breatheBtnText: {
      color: colors.cyan,
      fontSize: 13,
      fontWeight: '800',
    },
    btnPressed: {
      transform: [{ scale: 0.97 }],
      opacity: 0.92,
    },
  });
