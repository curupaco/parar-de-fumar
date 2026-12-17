import React, { useEffect, useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Circle, Defs, LinearGradient as SvgLinearGradient, Stop } from 'react-native-svg';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, RADII } from '@/constants/theme';
import { SmokingStatus } from '@/types/app';
import { formatClockTime, formatCountdown } from '@/utils/calculations';

interface SmokingHeroButtonProps {
  status: SmokingStatus;
  itemLabel?: string;
  onPress: () => void;
}

const SIZE = 248;
const STROKE_WIDTH = 10;
const RADIUS = (SIZE - STROKE_WIDTH) / 2;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

export function SmokingHeroButton({
  status,
  itemLabel = 'cigarro',
  onPress,
}: SmokingHeroButtonProps) {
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
          toValue: 1.06,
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
  const glowColor = isGreen ? COLORS.greenGlow : COLORS.redGlow;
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
      {/* Ambient breathing halo */}
      <Animated.View
        pointerEvents="none"
        style={[
          styles.halo,
          {
            backgroundColor: glowColor,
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
          {/* SVG Progress Ring */}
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
              stroke="rgba(255,255,255,0.08)"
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

          {/* Inner Gradient Button */}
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
              size={40}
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

const INNER_SIZE = SIZE - STROKE_WIDTH * 2 - 14;

const styles = StyleSheet.create({
  wrapper: {
    width: '100%',
    height: SIZE + 36,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  halo: {
    position: 'absolute',
    width: SIZE + 18,
    height: SIZE + 18,
    borderRadius: (SIZE + 18) / 2,
    opacity: 0.32,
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
    paddingHorizontal: 18,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.25)',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.45,
    shadowRadius: 20,
    elevation: 14,
  },
  badge: {
    backgroundColor: 'rgba(0,0,0,0.26)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: RADII.pill,
    marginBottom: 8,
  },
  badgeText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.9,
  },
  icon: {
    marginBottom: 4,
  },
  mainTitle: {
    color: '#FFFFFF',
    fontSize: 25,
    fontWeight: '900',
    letterSpacing: 0.5,
    textAlign: 'center',
  },
  countdownTitle: {
    fontSize: 34,
    fontVariant: ['tabular-nums'],
    letterSpacing: 1,
  },
  helperLabel: {
    color: 'rgba(255,255,255,0.88)',
    fontSize: 11.5,
    fontWeight: '600',
    marginTop: 6,
    textAlign: 'center',
  },
});
