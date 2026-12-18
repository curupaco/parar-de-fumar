import React, { useState } from 'react';
import { LayoutChangeEvent, StyleSheet, Text, View } from 'react-native';
import Svg, { Line, Rect, Text as SvgText } from 'react-native-svg';
import { RADII, SPACING, ThemeColors, getCardShadow } from '@/constants/theme';
import { useTheme, useThemedStyles } from '@/context/ThemeContext';
import { ChartDayData } from '@/types/app';

interface WeeklyBarChartProps {
  days: ChartDayData[];
  dailyLimit: number;
}

const CHART_HEIGHT = 156;
const TOP_PAD = 22;
const BOTTOM_PAD = 26;
const PLOT_HEIGHT = CHART_HEIGHT - TOP_PAD - BOTTOM_PAD;

export function WeeklyBarChart({ days, dailyLimit }: WeeklyBarChartProps) {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const [width, setWidth] = useState(300);

  const handleLayout = (e: LayoutChangeEvent) => {
    const w = e.nativeEvent.layout.width;
    if (w > 0) setWidth(w);
  };

  const maxData = Math.max(
    dailyLimit,
    ...days.map((d) => d.totalSmoked),
    1
  );
  const scaleMax = Math.max(maxData, 4);

  const slotWidth = width / Math.max(1, days.length);
  const barWidth = Math.min(26, Math.max(14, slotWidth * 0.44));

  const limitY =
    dailyLimit > 0
      ? TOP_PAD + PLOT_HEIGHT * (1 - Math.min(1, dailyLimit / scaleMax))
      : null;

  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <Text style={styles.title}>Últimos 7 dias</Text>
        <View style={styles.legend}>
          <View style={styles.legendItem}>
            <View style={[styles.dot, { backgroundColor: colors.green }]} />
            <Text style={styles.legendText}>No tempo</Text>
          </View>
          <View style={styles.legendItem}>
            <View style={[styles.dot, { backgroundColor: colors.red }]} />
            <Text style={styles.legendText}>Fraquejada</Text>
          </View>
          <View style={styles.legendItem}>
            <View style={[styles.dot, { backgroundColor: colors.gold }]} />
            <Text style={styles.legendText}>Meta</Text>
          </View>
        </View>
      </View>

      <View onLayout={handleLayout} style={styles.svgContainer}>
        <Svg width={width} height={CHART_HEIGHT}>
          <Line
            x1={8}
            y1={TOP_PAD + PLOT_HEIGHT}
            x2={width - 8}
            y2={TOP_PAD + PLOT_HEIGHT}
            stroke={colors.borderStrong}
            strokeWidth={1}
          />

          {limitY !== null ? (
            <>
              <Line
                x1={8}
                y1={limitY}
                x2={width - 8}
                y2={limitY}
                stroke={colors.gold}
                strokeWidth={1.5}
                strokeDasharray="5,4"
                opacity={0.75}
              />
              <SvgText
                x={width - 10}
                y={Math.max(11, limitY - 4)}
                fill={colors.gold}
                fontSize={10}
                fontWeight="700"
                textAnchor="end"
              >
                {`meta ${dailyLimit}`}
              </SvgText>
            </>
          ) : null}

          {days.map((day, idx) => {
            const centerX = slotWidth * idx + slotWidth / 2;
            const barX = centerX - barWidth / 2;

            const onTimeHeight = (day.onTimeCount / scaleMax) * PLOT_HEIGHT;
            const slipHeight = (day.slipCount / scaleMax) * PLOT_HEIGHT;
            const totalHeight = onTimeHeight + slipHeight;

            const onTimeY = TOP_PAD + PLOT_HEIGHT - onTimeHeight;
            const slipY = onTimeY - slipHeight;
            const labelY = TOP_PAD + PLOT_HEIGHT - totalHeight - 6;

            return (
              <React.Fragment key={day.dateKey}>
                <Rect
                  x={barX}
                  y={TOP_PAD}
                  width={barWidth}
                  height={PLOT_HEIGHT}
                  rx={6}
                  fill={colors.trackBg}
                />

                {onTimeHeight > 0 ? (
                  <Rect
                    x={barX}
                    y={onTimeY}
                    width={barWidth}
                    height={onTimeHeight}
                    rx={slipHeight > 0 ? 0 : 6}
                    fill={colors.green}
                  />
                ) : null}

                {slipHeight > 0 ? (
                  <Rect
                    x={barX}
                    y={slipY}
                    width={barWidth}
                    height={slipHeight}
                    rx={6}
                    fill={colors.red}
                  />
                ) : null}

                {day.totalSmoked > 0 ? (
                  <SvgText
                    x={centerX}
                    y={Math.max(12, labelY)}
                    fill={colors.textPrimary}
                    fontSize={11}
                    fontWeight="700"
                    textAnchor="middle"
                  >
                    {day.totalSmoked}
                  </SvgText>
                ) : null}

                <SvgText
                  x={centerX}
                  y={CHART_HEIGHT - 6}
                  fill={day.isToday ? colors.greenLight : colors.textSecondary}
                  fontSize={11}
                  fontWeight={day.isToday ? '800' : '600'}
                  textAnchor="middle"
                >
                  {day.label}
                </SvgText>
              </React.Fragment>
            );
          })}
        </Svg>
      </View>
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
      ...getCardShadow(isDark),
    },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: SPACING.sm,
      flexWrap: 'wrap',
      gap: SPACING.sm,
    },
    title: {
      color: colors.textPrimary,
      fontSize: 16,
      fontWeight: '800',
    },
    legend: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: SPACING.md,
    },
    legendItem: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
    },
    dot: {
      width: 8,
      height: 8,
      borderRadius: 4,
    },
    legendText: {
      color: colors.textSecondary,
      fontSize: 11,
      fontWeight: '600',
    },
    svgContainer: {
      width: '100%',
      height: CHART_HEIGHT,
    },
  });
