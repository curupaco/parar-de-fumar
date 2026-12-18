import React from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { RADII, SPACING, ThemeColors, getCardShadow } from '@/constants/theme';
import { useThemedStyles } from '@/context/ThemeContext';

interface ConfirmModalProps {
  visible: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string | null;
  destructive?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmModal({
  visible,
  title,
  message,
  confirmLabel = 'Confirmar',
  cancelLabel = 'Cancelar',
  destructive = false,
  onConfirm,
  onCancel,
}: ConfirmModalProps) {
  const styles = useThemedStyles(createStyles);

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onCancel}
    >
      <Pressable style={styles.backdrop} onPress={onCancel}>
        <Pressable style={styles.card} onPress={() => {}}>
          <Text style={styles.title}>{title}</Text>
          <Text style={styles.message}>{message}</Text>

          <View style={styles.actions}>
            {cancelLabel !== null && (
              <Pressable
                style={({ pressed }) => [
                  styles.btn,
                  styles.cancelBtn,
                  pressed && styles.pressed,
                ]}
                onPress={onCancel}
              >
                <Text style={styles.cancelText}>{cancelLabel}</Text>
              </Pressable>
            )}

            <Pressable
              style={({ pressed }) => [
                styles.btn,
                destructive ? styles.destructiveBtn : styles.confirmBtn,
                pressed && styles.pressed,
              ]}
              onPress={onConfirm}
            >
              <Text
                style={[
                  styles.confirmText,
                  destructive && styles.destructiveText,
                ]}
              >
                {confirmLabel}
              </Text>
            </Pressable>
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
      padding: SPACING.lg,
    },
    card: {
      width: '100%',
      maxWidth: 400,
      backgroundColor: colors.surface,
      borderRadius: RADII.lg,
      borderWidth: 1,
      borderColor: colors.borderStrong,
      padding: SPACING.lg,
      gap: SPACING.md,
      ...getCardShadow(isDark),
    },
    title: {
      color: colors.textPrimary,
      fontSize: 18,
      fontWeight: '800',
    },
    message: {
      color: colors.textSecondary,
      fontSize: 14,
      lineHeight: 20,
    },
    actions: {
      flexDirection: 'row',
      gap: SPACING.sm,
      marginTop: SPACING.xs,
    },
    btn: {
      flex: 1,
      paddingVertical: 12,
      paddingHorizontal: SPACING.md,
      borderRadius: RADII.md,
      alignItems: 'center',
      justifyContent: 'center',
    },
    cancelBtn: {
      backgroundColor: colors.surfaceElevated,
      borderWidth: 1,
      borderColor: colors.border,
    },
    confirmBtn: {
      backgroundColor: colors.green,
    },
    destructiveBtn: {
      backgroundColor: colors.redSoft,
      borderWidth: 1,
      borderColor: 'rgba(239, 68, 68, 0.45)',
    },
    cancelText: {
      color: colors.textPrimary,
      fontSize: 14,
      fontWeight: '600',
    },
    confirmText: {
      color: colors.onGreen,
      fontSize: 14,
      fontWeight: '700',
    },
    destructiveText: {
      color: colors.redLight,
    },
    pressed: {
      opacity: 0.82,
    },
  });
