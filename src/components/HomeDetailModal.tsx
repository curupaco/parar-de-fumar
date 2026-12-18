import React, { useMemo } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { getSavingsEquivalent } from '@/constants/health';
import { APP_MAX_WIDTH, RADII, SPACING, ThemeColors } from '@/constants/theme';
import { getTriggerMeta } from '@/constants/triggers';
import { useApp } from '@/context/AppContext';
import { useTheme, useThemedStyles } from '@/context/ThemeContext';
import {
  formatClockTime,
  formatCurrencyBRL,
  formatDurationCompact,
  formatInterval,
  getFinancialStats,
  getHealthProgress,
  getLocalDateKey,
} from '@/utils/calculations';

export type HomeDetailType =
  | 'savings'
  | 'today'
  | 'interval'
  | 'victories'
  | 'health';

export type HomeDetailNavigationRoute =
  | '/history'
  | '/history?tab=summary'
  | '/history?tab=health'
  | '/history?tab=timeline'
  | '/settings';

interface HomeDetailModalProps {
  visible: boolean;
  detailType: HomeDetailType | null;
  track: 'tobacco' | 'alternative';
  onClose: () => void;
  onNavigate: (route: HomeDetailNavigationRoute) => void;
}

export function HomeDetailModal({
  visible,
  detailType,
  track,
  onClose,
  onNavigate,
}: HomeDetailModalProps) {
  const { data, now, smokingStatus, alternativeStatus } = useApp();
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);

  const todayKey = getLocalDateKey(now);
  const financial = useMemo(
    () => getFinancialStats(data.profile, data.cigaretteLogs, now),
    [data.profile, data.cigaretteLogs, now]
  );
  const health = useMemo(
    () => getHealthProgress(data.profile, data.cigaretteLogs, now),
    [data.profile, data.cigaretteLogs, now]
  );

  if (!visible || !detailType) return null;

  const modalTitles: Record<
    HomeDetailType,
    { title: string; icon: keyof typeof Ionicons.glyphMap; color: string }
  > = {
    savings: { title: 'Sua Economia', icon: 'wallet', color: colors.gold },
    today: { title: 'Resumo de Hoje', icon: 'today', color: colors.greenLight },
    interval: { title: 'Como funciona seu ritmo', icon: 'time', color: colors.cyan },
    victories: { title: 'Suas Vitórias', icon: 'shield-checkmark', color: colors.greenLight },
    health: { title: 'Recuperação do Corpo', icon: 'heart', color: colors.greenLight },
  };

  const headerMeta = modalTitles[detailType];
  const isAlt = track === 'alternative';
  const activeStatus = isAlt ? alternativeStatus : smokingStatus;
  const altLabel = data.profile.alternativeLabel || 'Alternativo';
  const itemLabel = isAlt ? altLabel : 'cigarros';
  const activeLimit = isAlt
    ? data.profile.alternativeDailyLimit
    : data.profile.dailyLimit;

  const todayLogsAsc = (isAlt ? data.alternativeLogs : data.cigaretteLogs)
    .filter((l) => l.dateKey === todayKey)
    .sort((a, b) => a.timestamp - b.timestamp);
  const todayLogs = [...todayLogsAsc].reverse();
  const totalSlots = Math.max(activeLimit, todayLogsAsc.length);

  const onTimeToday = todayLogs.filter((l) => l.kind === 'on_time').length;
  const slipsToday = todayLogs.filter((l) => l.kind === 'slip').length;

  const todayResistances = data.resistanceLogs
    .filter((r) => r.dateKey === todayKey)
    .sort((a, b) => b.timestamp - a.timestamp);

  const cravingCount = data.resistanceLogs.filter(
    (r) => !r.source || r.source === 'craving'
  ).length;
  const skipCount = data.resistanceLogs.filter(
    (r) => r.source === 'skip_green'
  ).length;
  const breathingCount = data.resistanceLogs.filter(
    (r) => r.source === 'breathing'
  ).length;
  const totalBonusMinutes = data.resistanceLogs.reduce(
    (acc, r) => acc + (r.bonusMinutes ?? 0),
    0
  );

  const navigateAndClose = (route: HomeDetailNavigationRoute) => {
    onClose();
    onNavigate(route);
  };

  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable style={styles.sheet} onPress={() => {}}>
          <View style={styles.dragHandle} />
          <View style={styles.header}>
            <View style={styles.headerTitleRow}>
              <View
                style={[
                  styles.headerIcon,
                  { backgroundColor: `${headerMeta.color}22` },
                ]}
              >
                <Ionicons
                  name={headerMeta.icon}
                  size={20}
                  color={headerMeta.color}
                />
              </View>
              <Text style={styles.headerTitle}>{headerMeta.title}</Text>
            </View>
            <Pressable onPress={onClose} style={styles.closeBtn} hitSlop={10}>
              <Ionicons name="close" size={20} color={colors.textSecondary} />
            </Pressable>
          </View>

          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.content}
          >
            {detailType === 'savings' ? (
              <>
                <View style={styles.heroCard}>
                  <Text style={styles.heroEyebrow}>ECONOMIA ACUMULADA</Text>
                  <Text style={[styles.heroValue, { color: colors.gold }]}>
                    {formatCurrencyBRL(financial.moneySaved)}
                  </Text>
                  <Text style={styles.heroSub}>
                    {getSavingsEquivalent(financial.moneySaved)}
                  </Text>
                </View>

                <View style={styles.rowsCard}>
                  <View style={styles.infoRow}>
                    <Text style={styles.rowKey}>Cigarros evitados</Text>
                    <Text style={[styles.rowVal, { color: colors.greenLight }]}>
                      {financial.cigarettesAvoided} unid
                    </Text>
                  </View>
                  <View style={styles.infoRow}>
                    <Text style={styles.rowKey}>Valor por cigarro</Text>
                    <Text style={styles.rowVal}>
                      {formatCurrencyBRL(financial.pricePerCigarette)}
                    </Text>
                  </View>
                  <View style={styles.infoRow}>
                    <Text style={styles.rowKey}>Projeção em 30 dias</Text>
                    <Text style={[styles.rowVal, { color: colors.gold }]}>
                      {formatCurrencyBRL(financial.projectedMonthlySavings)}
                    </Text>
                  </View>
                  <View style={[styles.infoRow, { borderBottomWidth: 0 }]}>
                    <Text style={styles.rowKey}>Projeção em 1 ano</Text>
                    <Text style={[styles.rowVal, { color: colors.gold }]}>
                      {formatCurrencyBRL(financial.projectedMonthlySavings * 12)}
                    </Text>
                  </View>
                </View>

                <View style={styles.actionsRow}>
                  <Pressable
                    onPress={() => navigateAndClose('/history?tab=summary')}
                    style={styles.primaryBtn}
                  >
                    <Text style={styles.primaryBtnText}>Ver Evolução</Text>
                  </Pressable>
                  <Pressable
                    onPress={() => navigateAndClose('/settings')}
                    style={styles.secondaryBtn}
                  >
                    <Text style={styles.secondaryBtnText}>Ajustar preço</Text>
                  </Pressable>
                </View>
              </>
            ) : null}

            {detailType === 'today' ? (
              <>
                <View style={styles.summaryStrip}>
                  <View style={styles.miniStat}>
                    <Text style={styles.miniLabel}>TOTAL HOJE</Text>
                    <Text style={styles.miniValue}>
                      {activeStatus.smokedToday}/{activeLimit}
                    </Text>
                  </View>
                  <View style={styles.miniStat}>
                    <Text style={styles.miniLabel}>NO TEMPO</Text>
                    <Text style={[styles.miniValue, { color: colors.greenLight }]}>
                      {onTimeToday}
                    </Text>
                  </View>
                  <View style={styles.miniStat}>
                    <Text style={styles.miniLabel}>FRAQUEJADAS</Text>
                    <Text style={[styles.miniValue, { color: colors.redLight }]}>
                      {slipsToday}
                    </Text>
                  </View>
                </View>

                {totalSlots > 0 ? (
                  <View style={styles.dotsCard}>
                    <View style={styles.dotsHeader}>
                      <Text style={styles.rowVal}>
                        {isAlt ? `${altLabel} hoje` : 'Cigarros do dia'}
                      </Text>
                      <Text style={styles.rowHint}>
                        {activeStatus.smokedToday <= activeLimit
                          ? `${Math.max(0, activeLimit - activeStatus.smokedToday)} restantes`
                          : `${activeStatus.smokedToday - activeLimit} acima da meta`}
                      </Text>
                    </View>
                    <View style={styles.dotsWrap}>
                      {Array.from({ length: totalSlots }).map((_, idx) => {
                        const log = todayLogsAsc[idx];
                        const isSlip = log?.kind === 'slip';
                        const isOnTime = log?.kind === 'on_time';
                        return (
                          <View
                            key={idx}
                            style={[
                              styles.slotDot,
                              isOnTime && { backgroundColor: colors.green },
                              isSlip && { backgroundColor: colors.red },
                            ]}
                          />
                        );
                      })}
                    </View>
                    <View style={styles.legendRow}>
                      <View style={styles.legendItem}>
                        <View style={[styles.legendDot, { backgroundColor: colors.green }]} />
                        <Text style={styles.legendText}>No tempo</Text>
                      </View>
                      <View style={styles.legendItem}>
                        <View style={[styles.legendDot, { backgroundColor: colors.red }]} />
                        <Text style={styles.legendText}>Fraquejada</Text>
                      </View>
                      <View style={styles.legendItem}>
                        <View style={[styles.legendDot, { backgroundColor: colors.trackBg }]} />
                        <Text style={styles.legendText}>Disponível</Text>
                      </View>
                    </View>
                  </View>
                ) : null}

                {todayLogs.length === 0 ? (
                  <View style={styles.emptyBox}>
                    <Text style={styles.emptyTitle}>
                      Nenhum registro de {itemLabel} hoje! 💚
                    </Text>
                    <Text style={styles.emptySub}>
                      Continue no seu ritmo. Cada hora sem fumar já faz diferença no seu corpo.
                    </Text>
                  </View>
                ) : (
                  <View style={styles.rowsCard}>
                    {todayLogs.map((log, idx) => {
                      const trig = log.trigger ? getTriggerMeta(log.trigger) : null;
                      const isSlip = log.kind === 'slip';
                      return (
                        <View
                          key={log.id}
                          style={[
                            styles.listRow,
                            idx === todayLogs.length - 1 && { borderBottomWidth: 0 },
                          ]}
                        >
                          <Ionicons
                            name={isSlip ? 'alert-circle' : 'checkmark-circle'}
                            size={18}
                            color={isSlip ? colors.redLight : colors.greenLight}
                          />
                          <View style={{ flex: 1 }}>
                            <Text style={styles.rowVal}>
                              {isSlip ? 'Fraquejada' : 'No tempo'}
                              {trig ? ` • ${trig.emoji} ${trig.label}` : ''}
                            </Text>
                            {isSlip && log.minutesEarly ? (
                              <Text style={styles.rowHint}>
                                Faltavam {log.minutesEarly} min
                              </Text>
                            ) : null}
                          </View>
                          <Text style={styles.rowTime}>
                            {formatClockTime(log.timestamp)}
                          </Text>
                        </View>
                      );
                    })}
                  </View>
                )}

                <Pressable
                  onPress={() => navigateAndClose('/history?tab=timeline')}
                  style={styles.primaryBtn}
                >
                  <Text style={styles.primaryBtnText}>Ver histórico completo</Text>
                </Pressable>
              </>
            ) : null}

            {detailType === 'interval' ? (
              <>
                <View style={styles.heroCard}>
                  <Text style={styles.heroEyebrow}>CÁLCULO DO SEU RITMO</Text>
                  <Text style={[styles.heroValue, { color: colors.cyan }]}>
                    {activeLimit === 0
                      ? 'Meta zero'
                      : activeLimit === 1
                        ? '1x por dia'
                        : formatInterval(activeStatus.intervalMinutes)}
                  </Text>
                  <Text style={styles.heroSub}>
                    {activeLimit > 1
                      ? `${data.profile.awakeHours}h acordado ÷ ${activeLimit} por dia = ${formatInterval(activeStatus.intervalMinutes)} entre cada um`
                      : activeLimit === 1
                        ? '1 uso liberado por dia; depois aguarda virar o dia.'
                        : 'Você definiu meta zero: o botão fica vermelho para registrar vitórias.'}
                  </Text>
                </View>

                <View style={styles.rowsCard}>
                  <View style={styles.infoRow}>
                    <Text style={styles.rowKey}>Último registro hoje</Text>
                    <Text style={styles.rowVal}>
                      {activeStatus.lastSmokeAt
                        ? `às ${formatClockTime(activeStatus.lastSmokeAt)}`
                        : 'Nenhum hoje'}
                    </Text>
                  </View>
                  <View style={styles.infoRow}>
                    <Text style={styles.rowKey}>Status atual</Text>
                    <Text
                      style={[
                        styles.rowVal,
                        {
                          color: activeStatus.canSmoke
                            ? colors.greenLight
                            : colors.redLight,
                        },
                      ]}
                    >
                      {activeStatus.canSmoke
                        ? 'Liberado (Verde)'
                        : `Libera às ${formatClockTime(activeStatus.nextAllowedAt)}`}
                    </Text>
                  </View>
                  <View style={[styles.infoRow, { borderBottomWidth: 0 }]}>
                    <Text style={styles.rowKey}>Virada do dia</Text>
                    <Text style={styles.rowVal}>00:00 (automática)</Text>
                  </View>
                </View>

                <Pressable
                  onPress={() => navigateAndClose('/settings')}
                  style={styles.primaryBtn}
                >
                  <Text style={styles.primaryBtnText}>Ajustar horas e meta</Text>
                </Pressable>
              </>
            ) : null}

            {detailType === 'victories' ? (
              <>
                <View style={styles.summaryStrip}>
                  <View style={styles.miniStat}>
                    <Text style={styles.miniLabel}>HOJE</Text>
                    <Text style={[styles.miniValue, { color: colors.greenLight }]}>
                      {todayResistances.length} 🛡️
                    </Text>
                  </View>
                  <View style={styles.miniStat}>
                    <Text style={styles.miniLabel}>TOTAL</Text>
                    <Text style={styles.miniValue}>
                      {data.resistanceLogs.length}
                    </Text>
                  </View>
                  <View style={styles.miniStat}>
                    <Text style={styles.miniLabel}>TEMPO EXTRA</Text>
                    <Text style={[styles.miniValue, { color: colors.cyan }]}>
                      +{totalBonusMinutes}m
                    </Text>
                  </View>
                </View>

                <View style={styles.rowsCard}>
                  <View style={styles.infoRow}>
                    <Text style={styles.rowKey}>🛡️ Esperou no vermelho</Text>
                    <Text style={styles.rowVal}>{cravingCount}x</Text>
                  </View>
                  <View style={styles.infoRow}>
                    <Text style={styles.rowKey}>⚡ Pulou no verde</Text>
                    <Text style={styles.rowVal}>{skipCount}x</Text>
                  </View>
                  <View style={[styles.infoRow, { borderBottomWidth: 0 }]}>
                    <Text style={styles.rowKey}>🫁 Respiração SOS</Text>
                    <Text style={styles.rowVal}>{breathingCount}x</Text>
                  </View>
                </View>

                {todayResistances.length > 0 ? (
                  <View style={styles.rowsCard}>
                    {todayResistances.slice(0, 6).map((r, idx) => (
                      <View
                        key={r.id}
                        style={[
                          styles.listRow,
                          idx === Math.min(5, todayResistances.length - 1) && {
                            borderBottomWidth: 0,
                          },
                        ]}
                      >
                        <Ionicons
                          name={
                            r.source === 'breathing'
                              ? 'pulse-outline'
                              : r.source === 'skip_green'
                                ? 'flash'
                                : 'shield-checkmark'
                          }
                          size={16}
                          color={colors.greenLight}
                        />
                        <Text style={[styles.rowVal, { flex: 1 }]}>
                          {r.source === 'breathing'
                            ? 'Respiração SOS'
                            : r.source === 'skip_green'
                              ? 'Pulou liberado'
                              : `Esperou (${r.remainingMinutes} min)`}
                        </Text>
                        <Text style={styles.rowTime}>
                          {formatClockTime(r.timestamp)}
                        </Text>
                      </View>
                    ))}
                  </View>
                ) : null}

                <Pressable
                  onPress={() => navigateAndClose('/history?tab=health')}
                  style={styles.primaryBtn}
                >
                  <Text style={styles.primaryBtnText}>Ver medalhas e evolução</Text>
                </Pressable>
              </>
            ) : null}

            {detailType === 'health' ? (
              <>
                <View style={styles.heroCard}>
                  <Text style={styles.heroEyebrow}>TEMPO SEM FUMAÇA</Text>
                  <Text style={[styles.heroValue, { color: colors.greenLight }]}>
                    {formatDurationCompact(health.elapsedMinutes)}
                  </Text>
                  <Text style={styles.heroSub}>
                    {health.unlockedCount} de {health.milestonesWithStatus.length} marcos conquistados
                  </Text>
                </View>

                <View style={styles.rowsCard}>
                  {health.milestonesWithStatus.map((m, idx) => (
                    <View
                      key={m.id}
                      style={[
                        styles.milestoneRow,
                        idx === health.milestonesWithStatus.length - 1 && {
                          borderBottomWidth: 0,
                        },
                      ]}
                    >
                      <Ionicons
                        name={m.unlocked ? 'checkmark-circle' : m.icon}
                        size={20}
                        color={m.unlocked ? m.color : colors.textMuted}
                      />
                      <View style={{ flex: 1, gap: 4 }}>
                        <View style={styles.milestoneTitleRow}>
                          <Text style={styles.rowVal}>{m.title}</Text>
                          <Text
                            style={[
                              styles.milestoneBadge,
                              m.unlocked && { color: m.color },
                            ]}
                          >
                            {m.unlocked ? 'Conquistado' : m.timeLabel}
                          </Text>
                        </View>
                        <Text style={styles.rowHint}>{m.description}</Text>
                        {!m.unlocked ? (
                          <View style={styles.barTrack}>
                            <View
                              style={[
                                styles.barFill,
                                {
                                  width: `${Math.max(4, Math.round(m.progress * 100))}%`,
                                  backgroundColor: m.color,
                                },
                              ]}
                            />
                          </View>
                        ) : null}
                      </View>
                    </View>
                  ))}
                </View>
              </>
            ) : null}
          </ScrollView>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    backdrop: {
      flex: 1,
      backgroundColor: colors.modalBackdrop,
      justifyContent: 'flex-end',
      alignItems: 'center',
    },
    sheet: {
      width: '100%',
      maxWidth: APP_MAX_WIDTH,
      backgroundColor: colors.surface,
      borderTopLeftRadius: RADII.xl,
      borderTopRightRadius: RADII.xl,
      borderTopWidth: 1,
      borderColor: colors.borderStrong,
      maxHeight: '85%',
      paddingTop: SPACING.sm,
    },
    dragHandle: {
      width: 38,
      height: 4,
      borderRadius: 2,
      backgroundColor: colors.borderStrong,
      alignSelf: 'center',
      marginBottom: SPACING.sm,
    },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: SPACING.xl,
      paddingBottom: SPACING.md,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
    },
    headerTitleRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: SPACING.sm,
    },
    headerIcon: {
      width: 34,
      height: 34,
      borderRadius: 11,
      alignItems: 'center',
      justifyContent: 'center',
    },
    headerTitle: {
      color: colors.textPrimary,
      fontSize: 18,
      fontWeight: '800',
    },
    closeBtn: {
      width: 34,
      height: 34,
      borderRadius: 17,
      backgroundColor: colors.surfaceElevated,
      alignItems: 'center',
      justifyContent: 'center',
    },
    content: {
      padding: SPACING.xl,
      paddingBottom: 36,
      gap: SPACING.md,
    },
    heroCard: {
      backgroundColor: colors.bg,
      borderRadius: RADII.lg,
      borderWidth: 1,
      borderColor: colors.border,
      padding: SPACING.lg,
      gap: 4,
    },
    heroEyebrow: {
      color: colors.textMuted,
      fontSize: 10.5,
      fontWeight: '800',
      letterSpacing: 0.9,
    },
    heroValue: {
      fontSize: 28,
      fontWeight: '900',
    },
    heroSub: {
      color: colors.textSecondary,
      fontSize: 13,
      lineHeight: 18,
    },
    summaryStrip: {
      flexDirection: 'row',
      gap: SPACING.sm,
    },
    miniStat: {
      flex: 1,
      backgroundColor: colors.bg,
      borderRadius: RADII.md,
      borderWidth: 1,
      borderColor: colors.border,
      padding: SPACING.md,
      alignItems: 'center',
      gap: 3,
    },
    miniLabel: {
      color: colors.textMuted,
      fontSize: 10,
      fontWeight: '800',
    },
    miniValue: {
      color: colors.textPrimary,
      fontSize: 18,
      fontWeight: '900',
    },
    dotsCard: {
      backgroundColor: colors.bg,
      borderRadius: RADII.lg,
      borderWidth: 1,
      borderColor: colors.border,
      padding: SPACING.lg,
      gap: SPACING.sm,
    },
    dotsHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
    },
    dotsWrap: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 8,
    },
    slotDot: {
      width: 16,
      height: 16,
      borderRadius: 8,
      backgroundColor: colors.trackBg,
    },
    legendRow: {
      flexDirection: 'row',
      gap: SPACING.md,
      marginTop: 2,
    },
    legendItem: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
    },
    legendDot: {
      width: 8,
      height: 8,
      borderRadius: 4,
    },
    legendText: {
      color: colors.textMuted,
      fontSize: 11,
      fontWeight: '600',
    },
    rowsCard: {
      backgroundColor: colors.bg,
      borderRadius: RADII.lg,
      borderWidth: 1,
      borderColor: colors.border,
      paddingHorizontal: SPACING.lg,
    },
    infoRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingVertical: 13,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
    },
    listRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: SPACING.md,
      paddingVertical: 12,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
    },
    rowKey: {
      color: colors.textSecondary,
      fontSize: 13.5,
    },
    rowVal: {
      color: colors.textPrimary,
      fontSize: 14,
      fontWeight: '700',
    },
    rowHint: {
      color: colors.textSecondary,
      fontSize: 12,
      lineHeight: 17,
    },
    rowTime: {
      color: colors.textMuted,
      fontSize: 12.5,
      fontWeight: '700',
    },
    emptyBox: {
      backgroundColor: colors.bg,
      borderRadius: RADII.lg,
      borderWidth: 1,
      borderColor: colors.border,
      padding: SPACING.xl,
      alignItems: 'center',
      gap: 6,
    },
    emptyTitle: {
      color: colors.textPrimary,
      fontSize: 15,
      fontWeight: '800',
      textAlign: 'center',
    },
    emptySub: {
      color: colors.textSecondary,
      fontSize: 13,
      textAlign: 'center',
      lineHeight: 18,
    },
    actionsRow: {
      flexDirection: 'row',
      gap: SPACING.sm,
    },
    primaryBtn: {
      flex: 1,
      backgroundColor: colors.green,
      borderRadius: RADII.lg,
      height: 48,
      alignItems: 'center',
      justifyContent: 'center',
    },
    primaryBtnText: {
      color: '#FFFFFF',
      fontSize: 14.5,
      fontWeight: '800',
    },
    secondaryBtn: {
      flex: 1,
      backgroundColor: colors.surfaceElevated,
      borderRadius: RADII.lg,
      borderWidth: 1,
      borderColor: colors.borderStrong,
      height: 48,
      alignItems: 'center',
      justifyContent: 'center',
    },
    secondaryBtnText: {
      color: colors.textPrimary,
      fontSize: 14.5,
      fontWeight: '700',
    },
    milestoneRow: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: SPACING.md,
      paddingVertical: 13,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
    },
    milestoneTitleRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: SPACING.sm,
    },
    milestoneBadge: {
      color: colors.textMuted,
      fontSize: 11.5,
      fontWeight: '800',
    },
    barTrack: {
      height: 5,
      borderRadius: 3,
      backgroundColor: colors.trackBg,
      overflow: 'hidden',
      marginTop: 2,
    },
    barFill: {
      height: '100%',
      borderRadius: 3,
    },
  });
