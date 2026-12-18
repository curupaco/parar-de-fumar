import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Circle, Defs, LinearGradient as SvgLinearGradient, Stop } from 'react-native-svg';
import { Ionicons } from '@expo/vector-icons';
import { pickRandomVictoryMessage, VictoryMessage } from '@/constants/messages';
import { RADII, SPACING, ThemeColors } from '@/constants/theme';
import { useTheme, useThemedStyles } from '@/context/ThemeContext';
import { lightTap, mediumTap, successCelebration } from '@/services/haptics';

type DemoMode = 'green' | 'red' | 'craving' | 'victory' | 'slip';

const RING_SIZE = 166;
const STROKE = 8;
const RADIUS = (RING_SIZE - STROKE) / 2;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;
const INNER = RING_SIZE - STROKE * 2 - 12;

export function LandingSimulator() {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const [mode, setMode] = useState<DemoMode>('green');
  const [demoSmoked, setDemoSmoked] = useState(0);
  const [demoVictories, setDemoVictories] = useState(0);
  const [victoryMsg, setVictoryMsg] = useState<VictoryMessage | null>(null);
  const [lastIdx, setLastIdx] = useState<number | undefined>(undefined);

  const isGreen = mode === 'green';

  const handleCirclePress = () => {
    if (mode === 'green') {
      void mediumTap();
      setDemoSmoked((s) => s + 1);
      setMode('red');
    } else if (mode === 'red') {
      void lightTap();
      setMode('craving');
    }
  };

  const handleWait = () => {
    const { message, index } = pickRandomVictoryMessage(lastIdx);
    setLastIdx(index);
    setVictoryMsg(message);
    setDemoVictories((v) => v + 1);
    setMode('victory');
    void successCelebration();
  };

  const handleSlip = () => {
    void mediumTap();
    setDemoSmoked((s) => s + 1);
    setMode('slip');
  };

  const handleReset = () => {
    void lightTap();
    setMode('green');
    setDemoSmoked(0);
    setDemoVictories(0);
    setVictoryMsg(null);
  };

  return (
    <View style={styles.container}>
      <View style={styles.phoneFrame}>
        <View style={styles.notch} />

        <View style={styles.miniHeader}>
          <Text style={styles.miniBrand}>SIMULAÇÃO AO VIVO</Text>
          <View style={styles.miniStatsRow}>
            <Text style={styles.miniStatText}>Hoje: {demoSmoked}/8</Text>
            <Text style={[styles.miniStatText, { color: colors.greenLight }]}>
              Vitórias: {demoVictories} 🛡️
            </Text>
          </View>
        </View>

        {mode === 'green' || mode === 'red' ? (
          <View style={styles.heroWrap}>
            <Pressable
              onPress={handleCirclePress}
              style={({ pressed }) => [
                styles.ringTouch,
                pressed && { transform: [{ scale: 0.96 }] },
              ]}
            >
              <Svg width={RING_SIZE} height={RING_SIZE} style={styles.svg}>
                <Defs>
                  <SvgLinearGradient id="demoRing" x1="0%" y1="0%" x2="100%" y2="100%">
                    <Stop offset="0%" stopColor={isGreen ? '#6EE7B7' : '#FCA5A5'} />
                    <Stop offset="100%" stopColor={isGreen ? '#059669' : '#DC2626'} />
                  </SvgLinearGradient>
                </Defs>
                <Circle
                  cx={RING_SIZE / 2}
                  cy={RING_SIZE / 2}
                  r={RADIUS}
                  stroke={colors.trackBg}
                  strokeWidth={STROKE}
                  fill="transparent"
                />
                <Circle
                  cx={RING_SIZE / 2}
                  cy={RING_SIZE / 2}
                  r={RADIUS}
                  stroke="url(#demoRing)"
                  strokeWidth={STROKE}
                  strokeDasharray={`${CIRCUMFERENCE} ${CIRCUMFERENCE}`}
                  strokeDashoffset={isGreen ? 0 : CIRCUMFERENCE * 0.65}
                  strokeLinecap="round"
                  fill="transparent"
                  rotation="-90"
                  origin={`${RING_SIZE / 2}, ${RING_SIZE / 2}`}
                />
              </Svg>

              <LinearGradient
                colors={isGreen ? ['#10B981', '#047857'] : ['#EF4444', '#991B1B']}
                start={{ x: 0.15, y: 0.1 }}
                end={{ x: 0.85, y: 0.9 }}
                style={styles.innerCircle}
              >
                <View style={styles.pillBadge}>
                  <Text style={styles.pillBadgeText}>
                    {isGreen ? 'LIBERADO' : 'AGUARDE'}
                  </Text>
                </View>
                <Ionicons
                  name={isGreen ? 'checkmark-circle' : 'time'}
                  size={26}
                  color="#FFFFFF"
                />
                <Text style={styles.circleTitle}>
                  {isGreen ? 'PODE FUMAR' : '01:59:42'}
                </Text>
                <Text style={styles.circleSub}>
                  {isGreen ? 'Toque para simular' : 'Toque na fissura'}
                </Text>
              </LinearGradient>
            </Pressable>
          </View>
        ) : null}

        {mode === 'craving' ? (
          <View style={styles.modalCard}>
            <Text style={styles.modalEyebrow}>AINDA NÃO É A HORA</Text>
            <Text style={styles.modalTitle}>
              Não quer esperar 120 minutos?
            </Text>
            <Text style={styles.modalSub}>
              A fissura dura só alguns minutinhos. Você está no controle!
            </Text>
            <Pressable onPress={handleWait} style={styles.waitBtn}>
              <Text style={styles.waitBtnText}>SIM, VOU ESPERAR</Text>
            </Pressable>
            <Pressable onPress={handleSlip} style={styles.slipBtn}>
              <Text style={styles.slipBtnText}>NÃO, VOU FRAQUEJAR</Text>
            </Pressable>
          </View>
        ) : null}

        {mode === 'victory' && victoryMsg ? (
          <View style={[styles.modalCard, styles.victoryCard]}>
            <Text style={styles.victoryEmoji}>{victoryMsg.emoji}</Text>
            <Text style={styles.victoryTitle}>{victoryMsg.title}</Text>
            <Text style={styles.victoryBody} numberOfLines={4}>
              {victoryMsg.body}
            </Text>
            <Pressable onPress={() => setMode('red')} style={styles.waitBtn}>
              <Text style={styles.waitBtnText}>Continuar firme 🚀</Text>
            </Pressable>
          </View>
        ) : null}

        {mode === 'slip' ? (
          <View style={styles.modalCard}>
            <Text style={styles.victoryEmoji}>💙</Text>
            <Text style={styles.victoryTitle}>Sem culpa!</Text>
            <Text style={styles.victoryBody}>
              Fraquejada registrada no histórico. O importante é não desistir — o próximo intervalo começa agora.
            </Text>
            <Pressable onPress={() => setMode('red')} style={styles.waitBtn}>
              <Text style={styles.waitBtnText}>Voltar ao relógio</Text>
            </Pressable>
          </View>
        ) : null}

        <View style={styles.footerRow}>
          <Text style={styles.caption}>👆 Clique para experimentar</Text>
          <Pressable onPress={handleReset} style={styles.resetPill}>
            <Text style={styles.resetText}>↺ Reiniciar</Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const createStyles = (colors: ThemeColors, isDark: boolean) =>
  StyleSheet.create({
    container: {
      alignItems: 'center',
      justifyContent: 'center',
    },
    phoneFrame: {
      width: '100%',
      maxWidth: 330,
      minHeight: 372,
      backgroundColor: colors.surface,
      borderRadius: 30,
      borderWidth: 1.5,
      borderColor: colors.borderStrong,
      padding: SPACING.lg,
      justifyContent: 'space-between',
      shadowColor: colors.shadowColor,
      shadowOffset: { width: 0, height: 18 },
      shadowOpacity: isDark ? 0.5 : 0.14,
      shadowRadius: 28,
      elevation: 14,
    },
    notch: {
      width: 68,
      height: 5,
      borderRadius: 3,
      backgroundColor: colors.borderStrong,
      alignSelf: 'center',
      marginBottom: SPACING.sm,
    },
    miniHeader: {
      gap: 4,
    },
    miniBrand: {
      color: colors.cyan,
      fontSize: 10,
      fontWeight: '800',
      letterSpacing: 1,
      textAlign: 'center',
    },
    miniStatsRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      backgroundColor: colors.surfaceElevated,
      borderRadius: RADII.md,
      paddingHorizontal: 12,
      paddingVertical: 8,
      borderWidth: 1,
      borderColor: colors.border,
    },
    miniStatText: {
      color: colors.textPrimary,
      fontSize: 12,
      fontWeight: '800',
    },
    heroWrap: {
      alignItems: 'center',
      justifyContent: 'center',
      paddingVertical: SPACING.md,
    },
    ringTouch: {
      width: RING_SIZE,
      height: RING_SIZE,
      alignItems: 'center',
      justifyContent: 'center',
    },
    svg: {
      position: 'absolute',
    },
    innerCircle: {
      width: INNER,
      height: INNER,
      borderRadius: INNER / 2,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: 10,
      borderWidth: 1,
      borderColor: 'rgba(255,255,255,0.22)',
    },
    pillBadge: {
      backgroundColor: 'rgba(0,0,0,0.26)',
      paddingHorizontal: 8,
      paddingVertical: 2,
      borderRadius: RADII.pill,
      marginBottom: 4,
    },
    pillBadgeText: {
      color: '#FFFFFF',
      fontSize: 9,
      fontWeight: '800',
      letterSpacing: 0.8,
    },
    circleTitle: {
      color: '#FFFFFF',
      fontSize: 18,
      fontWeight: '900',
      marginTop: 2,
      fontVariant: ['tabular-nums'],
    },
    circleSub: {
      color: 'rgba(255,255,255,0.88)',
      fontSize: 10,
      fontWeight: '600',
      marginTop: 2,
      textAlign: 'center',
    },
    modalCard: {
      backgroundColor: colors.surfaceElevated,
      borderRadius: RADII.lg,
      borderWidth: 1,
      borderColor: colors.borderStrong,
      padding: SPACING.lg,
      alignItems: 'center',
      gap: 8,
      marginVertical: SPACING.sm,
    },
    victoryCard: {
      borderColor: 'rgba(16, 185, 129, 0.45)',
    },
    modalEyebrow: {
      color: colors.redLight,
      fontSize: 10,
      fontWeight: '800',
      letterSpacing: 0.9,
    },
    modalTitle: {
      color: colors.textPrimary,
      fontSize: 15,
      fontWeight: '900',
      textAlign: 'center',
    },
    modalSub: {
      color: colors.textSecondary,
      fontSize: 11.5,
      textAlign: 'center',
      lineHeight: 16,
      marginBottom: 4,
    },
    waitBtn: {
      width: '100%',
      backgroundColor: colors.green,
      borderRadius: RADII.md,
      paddingVertical: 11,
      alignItems: 'center',
    },
    waitBtnText: {
      color: '#FFFFFF',
      fontSize: 12.5,
      fontWeight: '900',
    },
    slipBtn: {
      width: '100%',
      backgroundColor: colors.redSoft,
      borderWidth: 1,
      borderColor: 'rgba(239, 68, 68, 0.35)',
      borderRadius: RADII.md,
      paddingVertical: 9,
      alignItems: 'center',
    },
    slipBtnText: {
      color: colors.redLight,
      fontSize: 11.5,
      fontWeight: '800',
    },
    victoryEmoji: {
      fontSize: 34,
    },
    victoryTitle: {
      color: colors.textPrimary,
      fontSize: 16,
      fontWeight: '900',
      textAlign: 'center',
    },
    victoryBody: {
      color: colors.textSecondary,
      fontSize: 12,
      lineHeight: 17,
      textAlign: 'center',
      marginBottom: 4,
    },
    footerRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingTop: SPACING.xs,
    },
    caption: {
      color: colors.textMuted,
      fontSize: 11,
      fontWeight: '600',
    },
    resetPill: {
      backgroundColor: colors.surfaceElevated,
      borderRadius: RADII.pill,
      paddingHorizontal: 10,
      paddingVertical: 4,
    },
    resetText: {
      color: colors.textSecondary,
      fontSize: 11,
      fontWeight: '700',
    },
  });
