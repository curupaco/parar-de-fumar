import React, { useEffect, useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Circle, Defs, LinearGradient as SvgLinearGradient, Stop } from 'react-native-svg';
import { Ionicons } from '@expo/vector-icons';
import { RADII, ThemeColors } from '@/constants/theme';
import { useTheme, useThemedStyles } from '@/context/ThemeContext';
import { SmokingStatus } from '@/types/app';
import { formatClockTime, formatCountdown } from '@/utils/calculations';

interface SmokingHeroButtonProps {
  status: SmokingStatus;
  itemLabel?: string;
  onPress: () => void;
}

const SIZE = 232;
const STROKE_WIDTH = 10;
const RADIUS = (SIZE - STROKE_WIDTH) / 2;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;
const INNER_SIZE = SIZE - STROKE_WIDTH * 2 - 14;

export function SmokingHeroButton({
  status,
  itemLabel = 'cigarro',
  onPress,
}: SmokingHeroButtonProps) {
  const { colors, isDark } = useTheme();
  const styles = useThemedStyles(createStyles);
  const [pulseAnim] = useState(() => new Animated.Value(1));
  const [pressScale] = useState(() => new Animated.Value(1));

  useEffect(() => {
    if (!status.canSmoke) {
      pulseAnim.stopAnimation();
      pulseAnim.setValue(1);
      return;
    }

    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 1.05,
          duration: 1400,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(pulseAnim, {
          toValue: 1,
          duration: 1400,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [status.canSmoke, pulseAnim]);

  const handlePressIn = () => {
    Animated.spring(pressScale, {
      toValue: 0.94,
      useNativeDriver: true,
      speed: 30,
      bounciness: 4,
    }).start();
  };

  const handlePressOut = () => {
    Animated.spring(pressScale, {
      toValue: 1,
      useNativeDriver: true,
      speed: 24,
      bounciness: 6,
    }).start();
  };

  const strokeDashoffset = CIRCUMFERENCE * (1 - Math.min(1, Math.max(0, status.progress)));
  const isGreen = status.canSmoke;
  const glowColor = isGreen ? colors.greenGlow : colors.redGlow;
  const gradientColors: [string, string] = isGreen
    ? ['#10B981', '#047857']
    : ['#EF4444', '#991B1B'];

  const badgeText = isGreen
    ? status.reason === 'first_of_day'
      ? '1º DO DIA LIBERADO'
      : 'HORA LIBERADA'
    : status.reason === 'daily_limit'
      ? 'META ATINGIDA'
      : 'AGUARDE';

  const mainTitle = isGreen
    ? 'PODE FUMAR'
    : formatCountdown(status.remainingMs);

  const helperLabel = isGreen
    ? itemLabel === 'cigarro'
      ? 'Toque só se for fumar'
      : `Toque para registrar (${itemLabel})`
    : status.reason === 'daily_limit'
      ? 'Libera às 00:00 • Toque se precisar'
      : `Libera às ${formatClockTime(status.nextAllowedAt)}`;

  return (
    <View style={styles.wrapper}>
      <Animated.View
        pointerEvents="none"
        style={[
          styles.halo,
          {
            backgroundColor: glowColor,
            opacity: isDark ? 0.30 : 0.24,
            transform: [{ scale: pulseAnim }],
          },
        ]}
      />

      <Animated.View style={{ transform: [{ scale: pressScale }] }}>
        <Pressable
          onPress={onPress}
          onPressIn={handlePressIn}
          onPressOut={handlePressOut}
          accessibilityRole="button"
          accessibilityLabel={isGreen ? 'Botão verde: pode fumar' : 'Botão vermelho: aguarde'}
          style={styles.touchTarget}
        >
          <Svg width={SIZE} height={SIZE} style={styles.svgRing}>
            <Defs>
              <SvgLinearGradient id="ringGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                <Stop offset="0%" stopColor={isGreen ? '#6EE7B7' : '#FCA5A5'} />
                <Stop offset="100%" stopColor={isGreen ? '#059669' : '#DC2626'} />
              </SvgLinearGradient>
            </Defs>
            <Circle
              cx={SIZE / 2}
              cy={SIZE / 2}
              r={RADIUS}
              stroke={colors.trackBg}
              strokeWidth={STROKE_WIDTH}
              fill="transparent"
            />
            <Circle
              cx={SIZE / 2}
              cy={SIZE / 2}
              r={RADIUS}
              stroke="url(#ringGrad)"
              strokeWidth={STROKE_WIDTH}
              strokeDasharray={`${CIRCUMFERENCE} ${CIRCUMFERENCE}`}
              strokeDashoffset={strokeDashoffset}
              strokeLinecap="round"
              fill="transparent"
              rotation="-90"
              origin={`${SIZE / 2}, ${SIZE / 2}`}
            />
          </Svg>

          <LinearGradient
            colors={gradientColors}
            start={{ x: 0.15, y: 0.1 }}
            end={{ x: 0.85, y: 0.9 }}
            style={styles.innerCircle}
          >
            <View style={styles.badge}>
              <Text style={styles.badgeText}>{badgeText}</Text>
            </View>

            <Ionicons
              name={isGreen ? 'checkmark-circle' : 'time'}
              size={36}
              color="#FFFFFF"
              style={styles.icon}
            />

            <Text
              style={[
                styles.mainTitle,
                !isGreen && styles.countdownTitle,
              ]}
              numberOfLines={1}
              adjustsFontSizeToFit
            >
              {mainTitle}
            </Text>

            <Text style={styles.helperLabel} numberOfLines={1}>
              {helperLabel}
            </Text>
          </LinearGradient>
        </Pressable>
      </Animated.View>
    </View>
  );
}

const createStyles = (colors: ThemeColors, isDark: boolean) =>
  StyleSheet.create({
    wrapper: {
      width: '100%',
      height: SIZE + 32,
      alignItems: 'center',
      justifyContent: 'center',
      overflow: 'hidden',
    },
    halo: {
      position: 'absolute',
      width: SIZE + 16,
      height: SIZE + 16,
      borderRadius: (SIZE + 16) / 2,
    },
    touchTarget: {
      width: SIZE,
      height: SIZE,
      alignItems: 'center',
      justifyContent: 'center',
    },
    svgRing: {
      position: 'absolute',
    },
    innerCircle: {
      width: INNER_SIZE,
      height: INNER_SIZE,
      borderRadius: INNER_SIZE / 2,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: 16,
      borderWidth: 1,
      borderColor: 'rgba(255,255,255,0.24)',
      shadowColor: colors.shadowColor,
      shadowOffset: { width: 0, height: 10 },
      shadowOpacity: isDark ? 0.42 : 0.22,
      shadowRadius: 18,
      elevation: 12,
    },
    badge: {
      backgroundColor: 'rgba(0,0,0,0.24)',
      paddingHorizontal: 10,
      paddingVertical: 4,
      borderRadius: RADII.pill,
      marginBottom: 6,
    },
    badgeText: {
      color: '#FFFFFF',
      fontSize: 9.5,
      fontWeight: '800',
      letterSpacing: 0.9,
    },
    icon: {
      marginBottom: 3,
    },
    mainTitle: {
      color: '#FFFFFF',
      fontSize: 23,
      fontWeight: '900',
      letterSpacing: 0.4,
      textAlign: 'center',
    },
    countdownTitle: {
      fontSize: 31,
      fontVariant: ['tabular-nums'],
      letterSpacing: 1,
    },
    helperLabel: {
      color: 'rgba(255,255,255,0.9)',
      fontSize: 11,
      fontWeight: '600',
      marginTop: 5,
      textAlign: 'center',
    },
  });
