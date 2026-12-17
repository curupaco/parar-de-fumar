import React, { useMemo, useState } from 'react';
import { Platform, Pressable, ScrollView, Share, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { AmbientBackdrop } from '@/components/AmbientBackdrop';
import { ConfirmModal } from '@/components/ConfirmModal';
import { WeeklyBarChart } from '@/components/WeeklyBarChart';
import { lightTap } from '@/services/haptics';
import { getAchievements } from '@/constants/achievements';
import { getSavingsEquivalent } from '@/constants/health';
import { COLORS, RADII, SPACING } from '@/constants/theme';
import { getTriggerMeta } from '@/constants/triggers';
import { useApp } from '@/context/AppContext';
import {
  formatClockTime,
  formatCurrencyBRL,
  formatDateHeader,
  formatDurationCompact,
  getAlternativeStats,
  getFinancialStats,
  getHealthProgress,
  getLast7DaysChartData,
  getPeriodBreakdown,
  getStreakDays,
  getTriggerBreakdown,
} from '@/utils/calculations';

type HistoryFilter = 'all' | 'cigarettes' | 'alternatives' | 'resistances' | 'support';

interface TimelineEntry {
  id: string;
  kind: 'on_time' | 'slip' | 'alt_on_time' | 'alt_slip' | 'resistance' | 'support';
  timestamp: number;
  dateKey: string;
  title: string;
  subtitle: string;
  badgeColor: string;
  icon: keyof typeof Ionicons.glyphMap;
}

export default function HistoryScreen() {
  const {
    data,
    now,
    deleteCigaretteLog,
    deleteAlternativeLog,
    deleteResistanceLog,
    deleteSupportDoseLog,
  } = useApp();

  const [filter, setFilter] = useState<HistoryFilter>('all');
  const [pendingDelete, setPendingDelete] = useState<TimelineEntry | null>(null);
  const [shareNotice, setShareNotice] = useState<{ title: string; message: string } | null>(null);

  const financial = useMemo(
    () => getFinancialStats(data.profile, data.cigaretteLogs, now),
    [data.profile, data.cigaretteLogs, now]
  );

  const streakDays = useMemo(
    () => getStreakDays(data.profile, data.cigaretteLogs, now),
    [data.profile, data.cigaretteLogs, now]
  );

  const chartDays = useMemo(
    () => getLast7DaysChartData(data.cigaretteLogs, data.resistanceLogs, now),
    [data.cigaretteLogs, data.resistanceLogs, now]
  );

  const health = useMemo(
    () => getHealthProgress(data.profile, data.cigaretteLogs, now),
    [data.profile, data.cigaretteLogs, now]
  );

  const altStats = useMemo(
    () => getAlternativeStats(data.alternativeLogs, now),
    [data.alternativeLogs, now]
  );

  const achievements = useMemo(
    () => getAchievements(data, now),
    [data, now]
  );
  const unlockedBadgesCount = achievements.filter((a) => a.unlocked).length;

  const triggerBreakdown = useMemo(
    () => getTriggerBreakdown(data.cigaretteLogs, data.alternativeLogs),
    [data.cigaretteLogs, data.alternativeLogs]
  );

  const periodData = useMemo(
    () => getPeriodBreakdown(data.cigaretteLogs, data.alternativeLogs),
    [data.cigaretteLogs, data.alternativeLogs]
  );

  const handleShareProgress = async () => {
    const lines = [
      '💪 Minha evolução no PARAR DE FUMAR:',
      `• ${streakDays} ${streakDays === 1 ? 'dia' : 'dias'} na meta`,
      `• ${financial.cigarettesAvoided} cigarros evitados`,
      `• ${data.resistanceLogs.length} vitórias contra a fissura 🛡️`,
      `• ${formatCurrencyBRL(financial.moneySaved)} economizados 💰`,
    ];
    if (health.elapsedMinutes >= 20) {
      lines.push(`• ${formatDurationCompact(health.elapsedMinutes)} sem fumaça agora!`);
    }
    const text = lines.join('\n');
    if (Platform.OS === 'web') {
      try {
        if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
          await navigator.share({ text });
          return;
        }
        if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
          await navigator.clipboard.writeText(text);
          setShareNotice({
            title: 'Resumo copiado!',
            message: 'Sua evolução foi copiada para a área de transferência. Agora é só colar onde quiser.',
          });
          return;
        }
      } catch {
        // User cancelled or clipboard unavailable
      }
      setShareNotice({ title: 'Sua evolução', message: text });
      return;
    }
    try {
      await Share.share({ message: text });
    } catch {
      // User cancelled or sharing unavailable
    }
  };

  const showAlternatives =
    data.profile.alternativesEnabled || data.alternativeLogs.length > 0;
  const altLabel = data.profile.alternativeLabel || 'Alternativo';
  const effectiveFilter: HistoryFilter =
    !showAlternatives && filter === 'alternatives' ? 'all' : filter;

  const groupedTimeline = useMemo(() => {
    const entries: TimelineEntry[] = [];

    if (effectiveFilter === 'all' || effectiveFilter === 'cigarettes') {
      for (const c of data.cigaretteLogs) {
        const triggerMeta = c.trigger ? getTriggerMeta(c.trigger) : null;
        const triggerSuffix = triggerMeta
          ? ` • ${triggerMeta.emoji} ${triggerMeta.label}`
          : '';
        if (c.kind === 'on_time') {
          entries.push({
            id: c.id,
            kind: 'on_time',
            timestamp: c.timestamp,
            dateKey: c.dateKey,
            title: 'Cigarro no tempo',
            subtitle: `Dentro do intervalo${triggerSuffix} • ${formatClockTime(c.timestamp)}`,
            badgeColor: COLORS.green,
            icon: 'checkmark-circle',
          });
        } else {
          entries.push({
            id: c.id,
            kind: 'slip',
            timestamp: c.timestamp,
            dateKey: c.dateKey,
            title: 'Fraquejada registrada',
            subtitle: `${
              c.minutesEarly ? `${c.minutesEarly} min antes` : 'Fora do horário'
            }${triggerSuffix} • ${formatClockTime(c.timestamp)}`,
            badgeColor: COLORS.red,
            icon: 'alert-circle',
          });
        }
      }
    }

    if (effectiveFilter === 'all' || effectiveFilter === 'alternatives') {
      for (const a of data.alternativeLogs) {
        const triggerMeta = a.trigger ? getTriggerMeta(a.trigger) : null;
        const triggerSuffix = triggerMeta
          ? ` • ${triggerMeta.emoji} ${triggerMeta.label}`
          : '';
        if (a.kind === 'on_time') {
          entries.push({
            id: a.id,
            kind: 'alt_on_time',
            timestamp: a.timestamp,
            dateKey: a.dateKey,
            title: `${a.label || altLabel} (no tempo)`,
            subtitle: `Dentro do intervalo${triggerSuffix} • ${formatClockTime(a.timestamp)}`,
            badgeColor: COLORS.purple,
            icon: 'leaf',
          });
        } else {
          entries.push({
            id: a.id,
            kind: 'alt_slip',
            timestamp: a.timestamp,
            dateKey: a.dateKey,
            title: `${a.label || altLabel} (fraquejada)`,
            subtitle: `${
              a.minutesEarly ? `${a.minutesEarly} min antes` : 'Fora do horário'
            }${triggerSuffix} • ${formatClockTime(a.timestamp)}`,
            badgeColor: COLORS.red,
            icon: 'alert-circle',
          });
        }
      }
    }

    if (effectiveFilter === 'all' || effectiveFilter === 'resistances') {
      for (const r of data.resistanceLogs) {
        const isBreathing = r.source === 'breathing';
        const isSkipGreen = r.source === 'skip_green';
        const trackSuffix = r.track === 'alternative' ? ` (${altLabel})` : '';
        entries.push({
          id: r.id,
          kind: 'resistance',
          timestamp: r.timestamp,
          dateKey: r.dateKey,
          title: isBreathing
            ? 'Vitória na Respiração SOS'
            : isSkipGreen
              ? `Vitória! Pulou liberado${trackSuffix}`
              : `Vitória! Esperou${trackSuffix}`,
          subtitle: isBreathing
            ? `Acalmou a fissura • ${formatClockTime(r.timestamp)}`
            : isSkipGreen
              ? `${
                  r.bonusMinutes && r.bonusMinutes > 0
                    ? `+${r.bonusMinutes} min extras`
                    : 'Tempo extra iniciado'
                } • ${formatClockTime(r.timestamp)}`
              : `Segurou faltando ${r.remainingMinutes} min • ${formatClockTime(r.timestamp)}`,
          badgeColor: isBreathing ? COLORS.cyan : isSkipGreen ? COLORS.greenLight : COLORS.gold,
          icon: isBreathing ? 'leaf' : isSkipGreen ? 'flash' : 'shield-checkmark',
        });
      }
    }

    if (effectiveFilter === 'all' || effectiveFilter === 'support') {
      for (const s of data.supportDoseLogs) {
        entries.push({
          id: s.id,
          kind: 'support',
          timestamp: s.timestamp,
          dateKey: s.dateKey,
          title: `${s.itemName}${s.dosage ? ` (${s.dosage})` : ''}`,
          subtitle: `Apoio registrado • ${formatClockTime(s.timestamp)}`,
          badgeColor: COLORS.cyan,
          icon: 'medkit',
        });
      }
    }

    entries.sort((a, b) => b.timestamp - a.timestamp);

    const groups: { dateKey: string; items: TimelineEntry[] }[] = [];
    for (const item of entries) {
      const last = groups[groups.length - 1];
      if (!last || last.dateKey !== item.dateKey) {
        groups.push({ dateKey: item.dateKey, items: [item] });
      } else {
        last.items.push(item);
      }
    }
    return groups;
  }, [
    data.cigaretteLogs,
    data.alternativeLogs,
    data.resistanceLogs,
    data.supportDoseLogs,
    effectiveFilter,
    altLabel,
  ]);

  const handleDeleteEntry = (entry: TimelineEntry) => {
    void lightTap();
    setPendingDelete(entry);
  };

  const confirmDeleteEntry = () => {
    if (!pendingDelete) return;
    if (pendingDelete.kind === 'on_time' || pendingDelete.kind === 'slip') {
      deleteCigaretteLog(pendingDelete.id);
    } else if (pendingDelete.kind === 'alt_on_time' || pendingDelete.kind === 'alt_slip') {
      deleteAlternativeLog(pendingDelete.id);
    } else if (pendingDelete.kind === 'resistance') {
      deleteResistanceLog(pendingDelete.id);
    } else {
      deleteSupportDoseLog(pendingDelete.id);
    }
    setPendingDelete(null);
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <AmbientBackdrop accent="gold" />
      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.headerRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.screenTitle}>Evolução</Text>
            <Text style={styles.screenSub}>
              Seus números, saúde, economia e conquistas
            </Text>
          </View>
          <Pressable
            onPress={() => void handleShareProgress()}
            style={({ pressed }) => [styles.shareBtn, pressed && { opacity: 0.8 }]}
          >
            <Ionicons name="share-social-outline" size={16} color={COLORS.greenLight} />
            <Text style={styles.shareBtnText}>Compartilhar</Text>
          </Pressable>
        </View>

        {/* Hero Savings Card */}
        <LinearGradient
          colors={['rgba(245, 158, 11, 0.22)', 'rgba(16, 185, 129, 0.10)']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.heroSavingsCard}
        >
          <View style={styles.heroSavingsTop}>
            <View>
              <Text style={styles.heroSavingsEyebrow}>ECONOMIA ACUMULADA</Text>
              <Text style={styles.heroSavingsValue}>
                {formatCurrencyBRL(financial.moneySaved)}
              </Text>
            </View>
            <View style={styles.heroSavingsIcon}>
              <Ionicons name="wallet" size={26} color={COLORS.gold} />
            </View>
          </View>
          <View style={styles.equivalentBadge}>
            <Text style={styles.equivalentText}>
              {getSavingsEquivalent(financial.moneySaved)}
            </Text>
          </View>
        </LinearGradient>

        {/* 3-Column Stats */}
        <View style={styles.kpiRow}>
          <View style={styles.kpiBox}>
            <Text style={styles.kpiLabel}>EVITADOS</Text>
            <Text style={[styles.kpiValue, { color: COLORS.greenLight }]}>
              {financial.cigarettesAvoided}
            </Text>
          </View>
          <View style={styles.kpiBox}>
            <Text style={styles.kpiLabel}>VITÓRIAS</Text>
            <Text style={[styles.kpiValue, { color: COLORS.cyan }]}>
              {data.resistanceLogs.length} 🛡️
            </Text>
          </View>
          <View style={styles.kpiBox}>
            <Text style={styles.kpiLabel}>NA META</Text>
            <Text style={styles.kpiValue}>{streakDays}d</Text>
          </View>
        </View>

        {/* Health Recovery Milestones */}
        <View style={styles.healthSection}>
          <View style={styles.healthSectionHeader}>
            <Text style={styles.healthSectionTitle}>Saúde se recuperando</Text>
            <Text style={styles.healthSectionMeta}>
              {formatDurationCompact(health.elapsedMinutes)} sem fumaça • {health.unlockedCount}/{health.milestonesWithStatus.length}
            </Text>
          </View>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.milestonesScroll}
          >
            {health.milestonesWithStatus.map((m) => (
              <View
                key={m.id}
                style={[
                  styles.milestoneCard,
                  m.unlocked && {
                    borderColor: `${m.color}66`,
                    backgroundColor: `${m.color}14`,
                  },
                ]}
              >
                <View style={styles.milestoneTop}>
                  <Ionicons
                    name={m.unlocked ? 'checkmark-circle' : m.icon}
                    size={20}
                    color={m.unlocked ? m.color : COLORS.textMuted}
                  />
                  <Text
                    style={[
                      styles.milestoneTime,
                      m.unlocked && { color: m.color },
                    ]}
                  >
                    {m.timeLabel}
                  </Text>
                </View>
                <Text style={styles.milestoneTitle}>{m.title}</Text>
                <Text style={styles.milestoneDesc} numberOfLines={3}>
                  {m.description}
                </Text>
                <View style={styles.milestoneBarTrack}>
                  <View
                    style={[
                      styles.milestoneBarFill,
                      {
                        width: `${Math.round(m.progress * 100)}%`,
                        backgroundColor: m.color,
                      },
                    ]}
                  />
                </View>
              </View>
            ))}
          </ScrollView>
        </View>

        {/* Weekly Chart */}
        <WeeklyBarChart days={chartDays} dailyLimit={data.profile.dailyLimit} />

        {/* Critical Hours Insight */}
        {periodData.total >= 2 && periodData.peakPeriod ? (
          <View style={styles.triggersCard}>
            <Text style={styles.healthSectionTitle}>Horários críticos</Text>
            <View style={styles.periodsGrid}>
              {periodData.periods.map((p) => {
                const isPeak = p.id === periodData.peakPeriod?.id && p.count > 0;
                return (
                  <View
                    key={p.id}
                    style={[
                      styles.periodBox,
                      isPeak && styles.periodBoxPeak,
                    ]}
                  >
                    <Text style={styles.periodEmoji}>{p.emoji}</Text>
                    <Text style={styles.periodLabel}>{p.label}</Text>
                    <Text style={styles.periodRange}>{p.range}</Text>
                    <Text
                      style={[
                        styles.periodPercent,
                        isPeak && { color: COLORS.gold },
                      ]}
                    >
                      {p.percent}%
                    </Text>
                  </View>
                );
              })}
            </View>
            <Text style={styles.periodTip}>
              Seu horário de maior vontade é {periodData.peakPeriod.label.toLowerCase()} ({periodData.peakPeriod.percent}%). Deixe água ou um apoio por perto nesse período!
            </Text>
          </View>
        ) : null}

        {/* Achievement Badges */}
        <View style={styles.healthSection}>
          <View style={styles.healthSectionHeader}>
            <Text style={styles.healthSectionTitle}>Medalhas</Text>
            <Text style={styles.healthSectionMeta}>
              {unlockedBadgesCount}/{achievements.length} conquistadas
            </Text>
          </View>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.milestonesScroll}
          >
            {achievements.map((badge) => (
              <View
                key={badge.id}
                style={[
                  styles.badgeCard,
                  badge.unlocked && {
                    borderColor: `${badge.color}66`,
                    backgroundColor: `${badge.color}14`,
                  },
                ]}
              >
                <Text style={[styles.badgeEmoji, !badge.unlocked && { opacity: 0.4 }]}>
                  {badge.emoji}
                </Text>
                <Text style={styles.badgeTitle}>{badge.title}</Text>
                <Text style={styles.badgeDesc} numberOfLines={2}>
                  {badge.description}
                </Text>
                <Text
                  style={[
                    styles.badgeProgress,
                    badge.unlocked && { color: badge.color },
                  ]}
                >
                  {badge.progressText}
                </Text>
              </View>
            ))}
          </ScrollView>
        </View>

        {/* Top Triggers Insight */}
        {triggerBreakdown.length > 0 ? (
          <View style={styles.triggersCard}>
            <Text style={styles.healthSectionTitle}>Seus maiores gatilhos</Text>
            {triggerBreakdown.slice(0, 4).map((item) => {
              const meta = getTriggerMeta(item.trigger);
              return (
                <View key={item.trigger} style={styles.triggerRow}>
                  <View style={styles.triggerLabelRow}>
                    <Text style={styles.triggerName}>
                      {meta.emoji} {meta.label}
                    </Text>
                    <Text style={styles.triggerCount}>
                      {item.count}x ({item.percent}%)
                    </Text>
                  </View>
                  <View style={styles.triggerTrack}>
                    <View
                      style={[
                        styles.triggerFill,
                        {
                          width: `${Math.max(8, item.percent)}%`,
                          backgroundColor: meta.color,
                        },
                      ]}
                    />
                  </View>
                </View>
              );
            })}
          </View>
        ) : null}

        {/* Alternatives Summary Card */}
        {showAlternatives ? (
          <View style={styles.altSummaryCard}>
            <View style={styles.altSummaryIcon}>
              <Ionicons name="leaf" size={18} color="#C4B5FD" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.altSummaryTitle}>{altLabel}</Text>
              <Text style={styles.altSummarySub}>
                Hoje: {altStats.todayCount}/{data.profile.alternativeDailyLimit} • Últimos 7 dias: {altStats.last7DaysCount}
              </Text>
            </View>
          </View>
        ) : null}

        {/* Filter Chips */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filtersRow}
        >
          {(
            [
              { key: 'all', label: 'Tudo' },
              { key: 'cigarettes', label: 'Cigarros' },
              ...(showAlternatives
                ? [{ key: 'alternatives' as const, label: altLabel }]
                : []),
              { key: 'resistances', label: 'Vitórias' },
              { key: 'support', label: 'Apoio' },
            ] as const
          ).map((f) => {
            const active = effectiveFilter === f.key;
            return (
              <Pressable
                key={f.key}
                onPress={() => setFilter(f.key)}
                style={[styles.filterChip, active && styles.filterChipActive]}
              >
                <Text
                  style={[
                    styles.filterText,
                    active && styles.filterTextActive,
                  ]}
                >
                  {f.label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {/* Timeline */}
        {groupedTimeline.length === 0 ? (
          <View style={styles.emptyCard}>
            <Ionicons name="calendar-outline" size={32} color={COLORS.textMuted} />
            <Text style={styles.emptyTitle}>Nenhum registro por aqui ainda</Text>
            <Text style={styles.emptySub}>
              Quando você registrar cigarros, vitórias ou doses de apoio, tudo aparecerá aqui.
            </Text>
          </View>
        ) : (
          groupedTimeline.map((group) => (
            <View key={group.dateKey} style={styles.dayGroup}>
              <Text style={styles.dayHeader}>
                {formatDateHeader(group.dateKey, now)}
              </Text>
              <View style={styles.dayList}>
                {group.items.map((entry) => (
                  <View key={entry.id} style={styles.entryRow}>
                    <View
                      style={[
                        styles.entryIcon,
                        { backgroundColor: `${entry.badgeColor}20` },
                      ]}
                    >
                      <Ionicons
                        name={entry.icon}
                        size={18}
                        color={entry.badgeColor}
                      />
                    </View>
                    <View style={styles.entryBody}>
                      <Text style={styles.entryTitle}>{entry.title}</Text>
                      <Text style={styles.entrySub}>{entry.subtitle}</Text>
                    </View>
                    <Pressable
                      onPress={() => handleDeleteEntry(entry)}
                      hitSlop={10}
                      style={styles.deleteBtn}
                    >
                      <Ionicons
                        name="trash-outline"
                        size={16}
                        color={COLORS.textMuted}
                      />
                    </Pressable>
                  </View>
                ))}
              </View>
            </View>
          ))
        )}
      </ScrollView>

      <ConfirmModal
        visible={pendingDelete !== null}
        title="Remover registro?"
        message={
          pendingDelete
            ? `Deseja apagar "${pendingDelete.title}" do histórico?`
            : ''
        }
        confirmLabel="Apagar"
        destructive
        onConfirm={confirmDeleteEntry}
        onCancel={() => setPendingDelete(null)}
      />

      <ConfirmModal
        visible={shareNotice !== null}
        title={shareNotice?.title ?? ''}
        message={shareNotice?.message ?? ''}
        confirmLabel="Fechar"
        cancelLabel={null}
        onConfirm={() => setShareNotice(null)}
        onCancel={() => setShareNotice(null)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: COLORS.bg,
  },
  scroll: {
    padding: SPACING.xl,
    paddingBottom: 48,
    gap: SPACING.lg,
  },
  screenTitle: {
    color: COLORS.textPrimary,
    fontSize: 26,
    fontWeight: '900',
  },
  screenSub: {
    color: COLORS.textSecondary,
    fontSize: 13,
    marginTop: -10,
  },
  heroSavingsCard: {
    borderRadius: RADII.xl,
    borderWidth: 1,
    borderColor: 'rgba(245, 158, 11, 0.35)',
    padding: SPACING.lg,
    gap: SPACING.md,
  },
  heroSavingsTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  heroSavingsEyebrow: {
    color: COLORS.gold,
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1,
  },
  heroSavingsValue: {
    color: COLORS.textPrimary,
    fontSize: 32,
    fontWeight: '900',
    marginTop: 2,
  },
  heroSavingsIcon: {
    width: 50,
    height: 50,
    borderRadius: 16,
    backgroundColor: 'rgba(245, 158, 11, 0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  equivalentBadge: {
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(9, 13, 22, 0.45)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: RADII.pill,
  },
  equivalentText: {
    color: COLORS.textPrimary,
    fontSize: 12.5,
    fontWeight: '700',
  },
  kpiRow: {
    flexDirection: 'row',
    gap: SPACING.sm,
  },
  kpiBox: {
    flex: 1,
    backgroundColor: COLORS.surface,
    borderRadius: RADII.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.md,
    alignItems: 'center',
    gap: 4,
  },
  healthSection: {
    gap: SPACING.sm,
  },
  healthSectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  healthSectionTitle: {
    color: COLORS.textPrimary,
    fontSize: 16,
    fontWeight: '800',
  },
  healthSectionMeta: {
    color: COLORS.greenLight,
    fontSize: 12,
    fontWeight: '700',
  },
  milestonesScroll: {
    gap: SPACING.sm,
  },
  milestoneCard: {
    width: 176,
    backgroundColor: COLORS.surface,
    borderRadius: RADII.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.md,
    gap: 6,
  },
  milestoneTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  milestoneTime: {
    color: COLORS.textMuted,
    fontSize: 11,
    fontWeight: '800',
  },
  milestoneTitle: {
    color: COLORS.textPrimary,
    fontSize: 14,
    fontWeight: '800',
  },
  milestoneDesc: {
    color: COLORS.textSecondary,
    fontSize: 11.5,
    lineHeight: 16,
    flex: 1,
  },
  milestoneBarTrack: {
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(255,255,255,0.08)',
    overflow: 'hidden',
    marginTop: 4,
  },
  milestoneBarFill: {
    height: '100%',
    borderRadius: 2,
  },
  kpiLabel: {
    color: COLORS.textMuted,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.7,
  },
  kpiValue: {
    color: COLORS.textPrimary,
    fontSize: 20,
    fontWeight: '900',
  },
  filtersRow: {
    flexDirection: 'row',
    gap: SPACING.sm,
  },
  filterChip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: RADII.pill,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  filterChipActive: {
    backgroundColor: COLORS.greenSoft,
    borderColor: COLORS.green,
  },
  filterText: {
    color: COLORS.textSecondary,
    fontSize: 13,
    fontWeight: '700',
  },
  filterTextActive: {
    color: COLORS.greenLight,
  },
  emptyCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADII.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.xxl,
    alignItems: 'center',
    gap: SPACING.sm,
  },
  emptyTitle: {
    color: COLORS.textPrimary,
    fontSize: 15,
    fontWeight: '800',
  },
  emptySub: {
    color: COLORS.textSecondary,
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 19,
  },
  dayGroup: {
    gap: SPACING.sm,
  },
  dayHeader: {
    color: COLORS.textSecondary,
    fontSize: 12,
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 0.8,
  },
  dayList: {
    backgroundColor: COLORS.surface,
    borderRadius: RADII.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    overflow: 'hidden',
  },
  entryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    padding: SPACING.md,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  entryIcon: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  entryBody: {
    flex: 1,
    gap: 2,
  },
  entryTitle: {
    color: COLORS.textPrimary,
    fontSize: 14,
    fontWeight: '700',
  },
  entrySub: {
    color: COLORS.textSecondary,
    fontSize: 12,
  },
  deleteBtn: {
    padding: 6,
  },
  altSummaryCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    backgroundColor: COLORS.surface,
    borderRadius: RADII.lg,
    borderWidth: 1,
    borderColor: 'rgba(139, 92, 246, 0.35)',
    padding: SPACING.md,
  },
  altSummaryIcon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: COLORS.purpleSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  altSummaryTitle: {
    color: COLORS.textPrimary,
    fontSize: 14,
    fontWeight: '800',
  },
  altSummarySub: {
    color: COLORS.textSecondary,
    fontSize: 12,
    marginTop: 2,
  },
  badgeCard: {
    width: 146,
    backgroundColor: COLORS.surface,
    borderRadius: RADII.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.md,
    gap: 4,
  },
  badgeEmoji: {
    fontSize: 28,
    marginBottom: 2,
  },
  badgeTitle: {
    color: COLORS.textPrimary,
    fontSize: 13.5,
    fontWeight: '800',
  },
  badgeDesc: {
    color: COLORS.textSecondary,
    fontSize: 11,
    lineHeight: 15,
    flex: 1,
  },
  badgeProgress: {
    color: COLORS.textMuted,
    fontSize: 11,
    fontWeight: '800',
    marginTop: 4,
  },
  triggersCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADII.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.lg,
    gap: SPACING.md,
  },
  triggerRow: {
    gap: 5,
  },
  triggerLabelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  triggerName: {
    color: COLORS.textPrimary,
    fontSize: 13,
    fontWeight: '700',
  },
  triggerCount: {
    color: COLORS.textSecondary,
    fontSize: 12,
    fontWeight: '700',
  },
  triggerTrack: {
    height: 6,
    borderRadius: 3,
    backgroundColor: 'rgba(255,255,255,0.08)',
    overflow: 'hidden',
  },
  triggerFill: {
    height: '100%',
    borderRadius: 3,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.md,
  },
  shareBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: COLORS.greenSoft,
    borderWidth: 1,
    borderColor: 'rgba(16, 185, 129, 0.35)',
    borderRadius: RADII.pill,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  shareBtnText: {
    color: COLORS.greenLight,
    fontSize: 12,
    fontWeight: '800',
  },
  periodsGrid: {
    flexDirection: 'row',
    gap: SPACING.sm,
  },
  periodBox: {
    flex: 1,
    backgroundColor: COLORS.bg,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingVertical: 10,
    paddingHorizontal: 6,
    alignItems: 'center',
    gap: 2,
  },
  periodBoxPeak: {
    backgroundColor: COLORS.goldSoft,
    borderColor: 'rgba(245, 158, 11, 0.45)',
  },
  periodEmoji: {
    fontSize: 18,
  },
  periodLabel: {
    color: COLORS.textPrimary,
    fontSize: 11,
    fontWeight: '800',
  },
  periodRange: {
    color: COLORS.textMuted,
    fontSize: 9.5,
  },
  periodPercent: {
    color: COLORS.textSecondary,
    fontSize: 13,
    fontWeight: '900',
    marginTop: 2,
  },
  periodTip: {
    color: COLORS.textSecondary,
    fontSize: 12,
    lineHeight: 17,
  },
});
