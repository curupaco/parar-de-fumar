import React, { useEffect, useState } from 'react';
import { Animated, Easing, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { CRAVING_TIPS } from '@/constants/health';
import { COLORS, RADII, SPACING } from '@/constants/theme';
import { lightTap } from '@/services/haptics';

interface BreathingModalProps {
  visible: boolean;
  onComplete: () => void;
  onClose: () => void;
}

const CYCLE_DURATION = 14; // 4s inspire + 4s hold + 6s exhale

function getPhaseInfo(cyclePos: number) {
  if (cyclePos < 4) {
    return {
      key: 'inhale' as const,
      label: 'Inspire pelo nariz',
      hint: 'Encha o pulmão devagar e com calma',
      remaining: 4 - cyclePos,
      targetScale: 1.32,
      durationMs: 3800,
      color: COLORS.greenLight,
    };
  }
  if (cyclePos < 8) {
    return {
      key: 'hold' as const,
      label: 'Segure suavemente',
      hint: 'Sinta a tensão saindo dos ombros',
      remaining: 8 - cyclePos,
      targetScale: 1.32,
      durationMs: 400,
      color: COLORS.cyan,
    };
  }
  return {
    key: 'exhale' as const,
    label: 'Solte devagar pela boca',
    hint: 'Deixe a vontade ir embora junto com o ar',
    remaining: 14 - cyclePos,
    targetScale: 0.88,
    durationMs: 5600,
    color: COLORS.purple,
  };
}

export function BreathingModal({
  visible,
  onComplete,
  onClose,
}: BreathingModalProps) {
  if (!visible) return null;
  return <BreathingSession onComplete={onComplete} onClose={onClose} />;
}

function BreathingSession({
  onComplete,
  onClose,
}: Omit<BreathingModalProps, 'visible'>) {
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [tipIndex, setTipIndex] = useState(() =>
    Math.floor(Math.random() * CRAVING_TIPS.length)
  );
  const [orbScale] = useState(() => new Animated.Value(0.88));
  const [haloOpacity] = useState(() => new Animated.Value(0.35));

  const cyclePos = elapsedSeconds % CYCLE_DURATION;
  const cycleNumber = Math.min(4, Math.floor(elapsedSeconds / CYCLE_DURATION) + 1);
  const phase = getPhaseInfo(cyclePos);

  useEffect(() => {
    const timer = setInterval(() => {
      setElapsedSeconds((prev) => {
        const next = prev + 1;
        const pos = next % CYCLE_DURATION;
        if (pos === 0 || pos === 4 || pos === 8) {
          void lightTap();
        }
        if (pos === 0 && next > 0) {
          setTipIndex((idx) => (idx + 1) % CRAVING_TIPS.length);
        }
        return next;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    Animated.parallel([
      Animated.timing(orbScale, {
        toValue: phase.targetScale,
        duration: phase.durationMs,
        easing: Easing.inOut(Easing.ease),
        useNativeDriver: true,
      }),
      Animated.timing(haloOpacity, {
        toValue: phase.key === 'exhale' ? 0.25 : 0.65,
        duration: phase.durationMs,
        easing: Easing.inOut(Easing.ease),
        useNativeDriver: true,
      }),
    ]).start();
  }, [phase.key, phase.targetScale, phase.durationMs, orbScale, haloOpacity]);

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.card}>
          <Pressable onPress={onClose} style={styles.closeBtn} hitSlop={10}>
            <Ionicons name="close" size={20} color={COLORS.textSecondary} />
          </Pressable>

          <View style={styles.pill}>
            <Text style={styles.pillText}>
              SOS FISSURA • CICLO {cycleNumber} DE 4
            </Text>
          </View>

          <Text style={styles.phaseLabel}>{phase.label}</Text>
          <Text style={styles.phaseHint}>{phase.hint}</Text>

          {/* Animated Breathing Orb */}
          <View style={styles.orbContainer}>
            <Animated.View
              style={[
                styles.orbHalo,
                {
                  backgroundColor: phase.color,
                  opacity: haloOpacity,
                  transform: [{ scale: orbScale }],
                },
              ]}
            />
            <Animated.View
              style={[
                styles.orbCore,
                {
                  borderColor: phase.color,
                  transform: [{ scale: orbScale }],
                },
              ]}
            >
              <Text style={styles.orbSeconds}>{phase.remaining}s</Text>
            </Animated.View>
          </View>

          {/* Practical Distraction Tip */}
          <View style={styles.tipBox}>
            <Ionicons name="bulb-outline" size={18} color={COLORS.gold} />
            <Text style={styles.tipText}>{CRAVING_TIPS[tipIndex]}</Text>
          </View>

          <Pressable
            onPress={onComplete}
            style={({ pressed }) => [styles.ctaWrap, pressed && { opacity: 0.9 }]}
          >
            <LinearGradient
              colors={['#10B981', '#059669']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.ctaBtn}
            >
              <Ionicons name="shield-checkmark" size={20} color="#FFFFFF" />
              <Text style={styles.ctaText}>Me sinto melhor! (+1 Vitória)</Text>
            </LinearGradient>
          </Pressable>

          <Pressable onPress={onClose} style={styles.skipBtn}>
            <Text style={styles.skipText}>Fechar</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(5, 8, 15, 0.9)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: SPACING.xl,
  },
  card: {
    width: '100%',
    maxWidth: 390,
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
  pill: {
    backgroundColor: COLORS.cyanSoft,
    borderWidth: 1,
    borderColor: 'rgba(6, 182, 212, 0.35)',
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: RADII.pill,
    marginBottom: SPACING.md,
  },
  pillText: {
    color: COLORS.cyan,
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1,
  },
  phaseLabel: {
    color: COLORS.textPrimary,
    fontSize: 22,
    fontWeight: '900',
    textAlign: 'center',
  },
  phaseHint: {
    color: COLORS.textSecondary,
    fontSize: 13,
    textAlign: 'center',
    marginTop: 4,
  },
  orbContainer: {
    width: 196,
    height: 196,
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: SPACING.xl,
  },
  orbHalo: {
    position: 'absolute',
    width: 136,
    height: 136,
    borderRadius: 68,
  },
  orbCore: {
    width: 116,
    height: 116,
    borderRadius: 58,
    backgroundColor: '#0D1526',
    borderWidth: 2.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  orbSeconds: {
    color: COLORS.textPrimary,
    fontSize: 30,
    fontWeight: '900',
    fontVariant: ['tabular-nums'],
  },
  tipBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    backgroundColor: COLORS.bg,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.md,
    marginBottom: SPACING.lg,
    width: '100%',
  },
  tipText: {
    flex: 1,
    color: COLORS.textSecondary,
    fontSize: 12.5,
    lineHeight: 18,
  },
  ctaWrap: {
    width: '100%',
  },
  ctaBtn: {
    height: 52,
    borderRadius: RADII.lg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  ctaText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '800',
  },
  skipBtn: {
    marginTop: SPACING.md,
    paddingVertical: 6,
    paddingHorizontal: 16,
  },
  skipText: {
    color: COLORS.textMuted,
    fontSize: 13,
    fontWeight: '700',
  },
});
