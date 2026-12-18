import React, { useEffect, useState } from 'react';
import { Animated, Easing, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { VictoryMessage } from '@/constants/messages';
import { RADII, SPACING, ThemeColors } from '@/constants/theme';
import { useThemedStyles } from '@/context/ThemeContext';

interface VictoryModalProps {
  visible: boolean;
  message: VictoryMessage | null;
  victoriesToday: number;
  bonusText?: string | null;
  onClose: () => void;
}

export function VictoryModal({
  visible,
  message,
  victoriesToday,
  bonusText,
  onClose,
}: VictoryModalProps) {
  const styles = useThemedStyles(createStyles);
  const [scaleAnim] = useState(() => new Animated.Value(0.84));
  const [opacityAnim] = useState(() => new Animated.Value(0));
  const [floatAnim] = useState(() => new Animated.Value(0));
  const [burstAnim] = useState(() => new Animated.Value(0));

  useEffect(() => {
    if (!visible) return;

    scaleAnim.setValue(0.84);
    opacityAnim.setValue(0);
    floatAnim.setValue(0);
    burstAnim.setValue(0);

    Animated.parallel([
      Animated.spring(scaleAnim, {
        toValue: 1,
        useNativeDriver: true,
        speed: 18,
        bounciness: 10,
      }),
      Animated.timing(opacityAnim, {
        toValue: 1,
        duration: 220,
        useNativeDriver: true,
      }),
      Animated.timing(burstAnim, {
        toValue: 1,
        duration: 1400,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]).start();

    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(floatAnim, {
          toValue: -8,
          duration: 1100,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(floatAnim, {
          toValue: 0,
          duration: 1100,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [visible, scaleAnim, opacityAnim, floatAnim, burstAnim]);

  if (!message) return null;

  const particles = [
    { emoji: '🎉', x: -110, y: -90 },
    { emoji: '✨', x: 110, y: -95 },
    { emoji: '💚', x: -125, y: 10 },
    { emoji: '🌟', x: 125, y: 15 },
    { emoji: '🚀', x: -75, y: -135 },
    { emoji: '🏆', x: 75, y: -135 },
  ];

  return (
    <Modal
      visible={visible}
      transparent
      animationType="none"
      onRequestClose={onClose}
    >
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable onPress={() => {}} style={styles.cardWrap}>
          <Animated.View
            style={[
              styles.card,
              {
                opacity: opacityAnim,
                transform: [{ scale: scaleAnim }],
              },
            ]}
          >
            <View style={styles.sparklesRow}>
              {particles.map((p, idx) => (
                <Animated.Text
                  key={idx}
                  pointerEvents="none"
                  style={[
                    styles.burstParticle,
                    {
                      opacity: burstAnim.interpolate({
                        inputRange: [0, 0.2, 1],
                        outputRange: [0, 1, 0],
                      }),
                      transform: [
                        {
                          translateX: burstAnim.interpolate({
                            inputRange: [0, 1],
                            outputRange: [0, p.x],
                          }),
                        },
                        {
                          translateY: burstAnim.interpolate({
                            inputRange: [0, 1],
                            outputRange: [0, p.y],
                          }),
                        },
                        {
                          scale: burstAnim.interpolate({
                            inputRange: [0, 0.4, 1],
                            outputRange: [0.5, 1.25, 0.8],
                          }),
                        },
                      ],
                    },
                  ]}
                >
                  {p.emoji}
                </Animated.Text>
              ))}
              <Text style={styles.sparkle}>✨</Text>
              <Animated.Text
                style={[
                  styles.heroEmoji,
                  { transform: [{ translateY: floatAnim }] },
                ]}
              >
                {message.emoji}
              </Animated.Text>
              <Text style={styles.sparkle}>🎉</Text>
            </View>

            <View style={styles.victoryPill}>
              <Text style={styles.victoryPillText}>
                {victoriesToday === 1
                  ? '1ª VITÓRIA DE HOJE!'
                  : `${victoriesToday} VITÓRIAS HOJE!`}
              </Text>
            </View>

            {bonusText ? (
              <View style={styles.bonusPill}>
                <Text style={styles.bonusPillText}>{bonusText}</Text>
              </View>
            ) : null}

            <Text style={styles.title}>{message.title}</Text>
            <Text style={styles.body}>{message.body}</Text>

            <Pressable
              onPress={onClose}
              style={({ pressed }) => [styles.ctaWrap, pressed && styles.pressed]}
            >
              <LinearGradient
                colors={['#10B981', '#059669']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.ctaBtn}
              >
                <Text style={styles.ctaText}>Valeu, bora continuar! 🚀</Text>
              </LinearGradient>
            </Pressable>
          </Animated.View>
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
    cardWrap: {
      width: '100%',
      maxWidth: 380,
    },
    card: {
      width: '100%',
      backgroundColor: colors.surface,
      borderRadius: RADII.xl,
      borderWidth: 1.5,
      borderColor: 'rgba(16, 185, 129, 0.45)',
      padding: SPACING.xxl,
      alignItems: 'center',
      shadowColor: colors.green,
      shadowOffset: { width: 0, height: 12 },
      shadowOpacity: isDark ? 0.28 : 0.16,
      shadowRadius: 24,
      elevation: 14,
    },
    sparklesRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: SPACING.md,
      marginBottom: SPACING.md,
    },
    burstParticle: {
      position: 'absolute',
      fontSize: 22,
    },
    sparkle: {
      fontSize: 24,
    },
    heroEmoji: {
      fontSize: 64,
    },
    victoryPill: {
      backgroundColor: colors.greenSoft,
      borderWidth: 1,
      borderColor: 'rgba(16, 185, 129, 0.35)',
      paddingHorizontal: 14,
      paddingVertical: 5,
      borderRadius: RADII.pill,
      marginBottom: SPACING.md,
    },
    victoryPillText: {
      color: colors.greenLight,
      fontSize: 11,
      fontWeight: '800',
      letterSpacing: 1,
    },
    bonusPill: {
      backgroundColor: colors.cyanSoft,
      borderWidth: 1,
      borderColor: 'rgba(6, 182, 212, 0.35)',
      paddingHorizontal: 12,
      paddingVertical: 4,
      borderRadius: RADII.pill,
      marginBottom: SPACING.sm,
    },
    bonusPillText: {
      color: colors.cyan,
      fontSize: 11.5,
      fontWeight: '800',
    },
    title: {
      color: colors.textPrimary,
      fontSize: 22,
      fontWeight: '900',
      textAlign: 'center',
      marginBottom: SPACING.sm,
    },
    body: {
      color: colors.textSecondary,
      fontSize: 15,
      lineHeight: 22,
      textAlign: 'center',
      marginBottom: SPACING.xl,
    },
    ctaWrap: {
      width: '100%',
    },
    ctaBtn: {
      height: 52,
      borderRadius: RADII.lg,
      alignItems: 'center',
      justifyContent: 'center',
    },
    ctaText: {
      color: '#FFFFFF',
      fontSize: 16,
      fontWeight: '800',
    },
    pressed: {
      transform: [{ scale: 0.97 }],
      opacity: 0.92,
    },
  });
