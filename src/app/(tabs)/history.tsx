import React, { useMemo, useState } from 'react';
import { Platform, Pressable, ScrollView, Share, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { AmbientBackdrop } from '@/components/AmbientBackdrop';
import { ConfirmModal } from '@/components/ConfirmModal';
import { ScreenHeader } from '@/components/ScreenHeader';
import { SegmentedControl } from '@/components/SegmentedControl';
import { WeeklyBarChart } from '@/components/WeeklyBarChart';
import { getAchievements } from '@/constants/achievements';
import { getSavingsEquivalent } from '@/constants/health';
import {
  APP_MAX_WIDTH,
  RADII,
  SPACING,
  ThemeColors,
  getCardShadow,
} from '@/constants/theme';
import { getTriggerMeta } from '@/constants/triggers';
import { useApp } from '@/context/AppContext';
import { useTheme, useThemedStyles } from '@/context/ThemeContext';
import { lightTap } from '@/services/haptics';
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

type EvolutionSubTab = 'summary' | 'health' | 'timeline';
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

  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const params = useLocalSearchParams<{ tab?: string }>();
  const router = useRouter();

  const [manualTab, setManualTab] = useState<EvolutionSubTab>('summary');
  const paramTab: EvolutionSubTab | undefined =
    params.tab === 'summary' || params.tab === 'health' || params.tab === 'timeline'
      ? params.tab
      : undefined;
  const activeTab: EvolutionSubTab = paramTab ?? manualTab;

  const handleTabChange = (next: EvolutionSubTab) => {
    setManualTab(next);
    if (paramTab) {
      router.setParams({ tab: undefined });
    }
  };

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
    void lightTap();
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
            badgeColor: colors.green,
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
            badgeColor: colors.red,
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
            title: `${a.label || altLabel} no tempo`,
            subtitle: `Dentro do intervalo${triggerSuffix} • ${formatClockTime(a.timestamp)}`,
            badgeColor: colors.purple,
            icon: 'sparkles',
          });
        } else {
          entries.push({
            id: a.id,
            kind: 'alt_slip',
            timestamp: a.timestamp,
            dateKey: a.dateKey,
            title: `${a.label || altLabel} antecipado`,
            subtitle: `${
              a.minutesEarly ? `${a.minutesEarly} min antes` : 'Fora do horário'
            }${triggerSuffix} • ${formatClockTime(a.timestamp)}`,
            badgeColor: colors.red,
            icon: 'alert-circle',
          });
        }
      }
    }

    if (effectiveFilter === 'all' || effectiveFilter === 'resistances') {
      for (const r of data.resistanceLogs) {
        const isBreathing = r.source === 'breathing';
        const isSkip = r.source === 'skip_green';
        entries.push({
          id: r.id,
          kind: 'resistance',
          timestamp: r.timestamp,
          dateKey: r.dateKey,
          title: isBreathing
            ? 'Vitória com Respiração SOS'
            : isSkip
              ? 'Pulou cigarro liberado!'
              : 'Resistiu à fissura!',
          subtitle: isSkip
            ? `${r.bonusMinutes ? `+${r.bonusMinutes} min extras • ` : ''}${formatClockTime(r.timestamp)}`
            : `${r.remainingMinutes > 0 ? `Faltavam ${r.remainingMinutes} min • ` : ''}${formatClockTime(r.timestamp)}`,
          badgeColor: colors.cyan,
          icon: isBreathing ? 'pulse' : isSkip ? 'flash' : 'shield-checkmark',
        });
      }
    }

    if (effectiveFilter === 'all' || effectiveFilter === 'support') {
      for (const d of data.supportDoseLogs) {
        entries.push({
          id: d.id,
          kind: 'support',
          timestamp: d.timestamp,
          dateKey: d.dateKey,
          title: `${d.itemName}${d.dosage ? ` (${d.dosage})` : ''}`,
          subtitle: `Apoio registrado • ${formatClockTime(d.timestamp)}`,
          badgeColor: colors.gold,
          icon:
            d.itemType === 'medication'
              ? 'medkit'
              : d.itemType === 'patch'
                ? 'bandage'
                : 'happy',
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
    colors.green,
    colors.red,
    colors.purple,
    colors.cyan,
    colors.gold,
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
        style={styles.scrollView}
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
        bounces={false}
        alwaysBounceVertical={false}
        overScrollMode="never"
      >
        <View style={styles.innerContainer}>
          <ScreenHeader
            title="Evolução"
            subtitle="Seus números, saúde e conquistas"
            rightSlot={
              <Pressable
                onPress={() => void handleShareProgress()}
                style={({ pressed }) => [styles.shareBtn, pressed && { opacity: 0.8 }]}
              >
                <Ionicons name="share-social-outline" size={16} color={colors.greenLight} />
                <Text style={styles.shareBtnText}>Compartilhar</Text>
              </Pressable>
            }
          />

          <SegmentedControl
            value={activeTab}
            onChange={handleTabChange}
            options={[
              { key: 'summary', label: 'Resumo' },
              { key: 'health', label: 'Saúde' },
              { key: 'timeline', label: 'Histórico' },
            ]}
          />

          {activeTab === 'summary' ? (
            <>
              <LinearGradient
                colors={[colors.goldSoft, colors.greenSoft]}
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
                    <Ionicons name="wallet" size={24} color={colors.gold} />
                  </View>
                </View>
                <View style={styles.equivalentBadge}>
                  <Text style={styles.equivalentText}>
                    {getSavingsEquivalent(financial.moneySaved)}
                  </Text>
                </View>
              </LinearGradient>

              <View style={styles.kpiRow}>
                <View style={styles.kpiBox}>
                  <Text style={styles.kpiLabel}>EVITADOS</Text>
                  <Text style={[styles.kpiValue, { color: colors.greenLight }]}>
                    {financial.cigarettesAvoided}
                  </Text>
                </View>
                <View style={styles.kpiBox}>
                  <Text style={styles.kpiLabel}>VITÓRIAS</Text>
                  <Text style={[styles.kpiValue, { color: colors.cyan }]}>
                    {data.resistanceLogs.length} 🛡️
                  </Text>
                </View>
                <View style={styles.kpiBox}>
                  <Text style={styles.kpiLabel}>NA META</Text>
                  <Text style={styles.kpiValue}>{streakDays}d</Text>
                </View>
              </View>

              <WeeklyBarChart days={chartDays} dailyLimit={data.profile.dailyLimit} />

              {periodData.total >= 2 && periodData.peakPeriod ? (
                <View style={styles.card}>
                  <Text style={styles.sectionTitle}>Horários críticos</Text>
                  <View style={styles.periodsGrid}>
                    {periodData.periods.map((p) => {
                      const isPeak = p.id === periodData.peakPeriod?.id && p.count > 0;
                      return (
                        <View
                          key={p.id}
                          style={[styles.periodBox, isPeak && styles.periodBoxPeak]}
                        >
                          <Text style={styles.periodEmoji}>{p.emoji}</Text>
                          <Text style={styles.periodLabel}>{p.label}</Text>
                          <Text style={styles.periodRange}>{p.range}</Text>
                          <Text
                            style={[
                              styles.periodPercent,
                              isPeak && { color: colors.gold },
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

              {triggerBreakdown.length > 0 ? (
                <View style={styles.card}>
                  <Text style={styles.sectionTitle}>Seus maiores gatilhos</Text>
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
                        <View style={styles.track}>
                          <View
                            style={[
                              styles.trackFill,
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

              {showAlternatives ? (
                <View style={styles.altSummaryCard}>
                  <View style={styles.altSummaryIcon}>
                    <Ionicons name="sparkles" size={18} color={colors.purple} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.altSummaryTitle}>{altLabel}</Text>
                    <Text style={styles.altSummarySub}>
                      Hoje: {altStats.todayCount}/{data.profile.alternativeDailyLimit} • Últimos 7 dias: {altStats.last7DaysCount}
                    </Text>
                  </View>
                </View>
              ) : null}
            </>
          ) : null}

          {activeTab === 'health' ? (
            <>
              <View style={styles.card}>
                <View style={styles.healthHeroRow}>
                  <View>
                    <Text style={styles.kpiLabel}>TEMPO SEM FUMAÇA</Text>
                    <Text style={[styles.heroSavingsValue, { color: colors.greenLight }]}>
                      {formatDurationCompact(health.elapsedMinutes)}
                    </Text>
                  </View>
                  <View style={styles.healthCountPill}>
                    <Text style={styles.healthCountText}>
                      {health.unlockedCount}/{health.milestonesWithStatus.length} marcos
                    </Text>
                  </View>
                </View>
                <View style={styles.track}>
                  <View
                    style={[
                      styles.trackFill,
                      {
                        width: `${Math.max(
                          4,
                          Math.round(
                            (health.unlockedCount /
                              Math.max(1, health.milestonesWithStatus.length)) *
                              100
                          )
                        )}%`,
                        backgroundColor: colors.green,
                      },
                    ]}
                  />
                </View>
              </View>

              <View style={styles.sectionBlock}>
                <Text style={styles.sectionTitle}>Marcos de saúde</Text>
                {health.milestonesWithStatus.map((m) => (
                  <View
                    key={m.id}
                    style={[
                      styles.milestoneRowCard,
                      m.unlocked && {
                        borderColor: `${m.color}55`,
                      },
                    ]}
                  >
                    <View
                      style={[
                        styles.milestoneIconBox,
                        { backgroundColor: m.unlocked ? `${m.color}20` : colors.surfaceElevated },
                      ]}
                    >
                      <Ionicons
                        name={m.unlocked ? 'checkmark-circle' : m.icon}
                        size={20}
                        color={m.unlocked ? m.color : colors.textMuted}
                      />
                    </View>
                    <View style={styles.milestoneBody}>
                      <View style={styles.milestoneTop}>
                        <Text style={styles.milestoneTitle}>{m.title}</Text>
                        <Text
                          style={[
                            styles.milestoneTime,
                            m.unlocked && { color: m.color },
                          ]}
                        >
                          {m.unlocked ? 'Conquistado' : m.timeLabel}
                        </Text>
                      </View>
                      <Text style={styles.milestoneDesc}>{m.description}</Text>
                      {!m.unlocked ? (
                        <View style={styles.track}>
                          <View
                            style={[
                              styles.trackFill,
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

              <View style={styles.sectionBlock}>
                <View style={styles.sectionHeaderRow}>
                  <Text style={styles.sectionTitle}>Medalhas</Text>
                  <Text style={styles.sectionMeta}>
                    {unlockedBadgesCount}/{achievements.length} conquistadas
                  </Text>
                </View>
                <View style={styles.badgesGrid}>
                  {achievements.map((badge) => (
                    <View
                      key={badge.id}
                      style={[
                        styles.badgeCard,
                        badge.unlocked && {
                          borderColor: `${badge.color}55`,
                        },
                      ]}
                    >
                      <Text style={[styles.badgeEmoji, !badge.unlocked && { opacity: 0.4 }]}>
                        {badge.emoji}
                      </Text>
                      <Text style={styles.badgeTitle}>{badge.title}</Text>
                      <Text style={styles.badgeDesc}>{badge.description}</Text>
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
                </View>
              </View>
            </>
          ) : null}

          {activeTab === 'timeline' ? (
            <>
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
                      onPress={() => {
                        void lightTap();
                        setFilter(f.key);
                      }}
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

              {groupedTimeline.length === 0 ? (
                <View style={styles.emptyCard}>
                  <Ionicons name="calendar-outline" size={32} color={colors.textMuted} />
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
                      {group.items.map((entry, idx) => (
                        <View
                          key={entry.id}
                          style={[
                            styles.entryRow,
                            idx === group.items.length - 1 && { borderBottomWidth: 0 },
                          ]}
                        >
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
                              color={colors.textMuted}
                            />
                          </Pressable>
                        </View>
                      ))}
                    </View>
                  </View>
                ))
              )}
            </>
          ) : null}
        </View>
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

const createStyles = (colors: ThemeColors, isDark: boolean) =>
  StyleSheet.create({
    safeArea: {
      flex: 1,
      backgroundColor: colors.bg,
      overflow: 'hidden',
    },
    scrollView: {
      flex: 1,
    },
    scroll: {
      padding: SPACING.xl,
      paddingBottom: 40,
    },
    innerContainer: {
      width: '100%',
      maxWidth: APP_MAX_WIDTH,
      alignSelf: 'center',
      gap: SPACING.lg,
    },
    shareBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      backgroundColor: colors.greenSoft,
      borderWidth: 1,
      borderColor: 'rgba(16, 185, 129, 0.35)',
      borderRadius: RADII.pill,
      paddingHorizontal: 12,
      paddingVertical: 8,
    },
    shareBtnText: {
      color: colors.greenLight,
      fontSize: 12,
      fontWeight: '800',
    },
    heroSavingsCard: {
      backgroundColor: colors.surface,
      borderRadius: RADII.xl,
      borderWidth: 1,
      borderColor: 'rgba(245, 158, 11, 0.35)',
      padding: SPACING.lg,
      gap: SPACING.md,
      ...getCardShadow(isDark),
    },
    heroSavingsTop: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    heroSavingsEyebrow: {
      color: colors.gold,
      fontSize: 11,
      fontWeight: '800',
      letterSpacing: 1,
    },
    heroSavingsValue: {
      color: colors.textPrimary,
      fontSize: 30,
      fontWeight: '900',
      marginTop: 2,
    },
    heroSavingsIcon: {
      width: 48,
      height: 48,
      borderRadius: 15,
      backgroundColor: colors.goldSoft,
      alignItems: 'center',
      justifyContent: 'center',
    },
    equivalentBadge: {
      alignSelf: 'flex-start',
      backgroundColor: colors.surfaceGlass,
      paddingHorizontal: 12,
      paddingVertical: 6,
      borderRadius: RADII.pill,
    },
    equivalentText: {
      color: colors.textPrimary,
      fontSize: 12.5,
      fontWeight: '700',
    },
    kpiRow: {
      flexDirection: 'row',
      gap: SPACING.sm,
    },
    kpiBox: {
      flex: 1,
      backgroundColor: colors.surface,
      borderRadius: RADII.lg,
      borderWidth: 1,
      borderColor: colors.border,
      padding: SPACING.md,
      alignItems: 'center',
      gap: 4,
      ...getCardShadow(isDark),
    },
    kpiLabel: {
      color: colors.textMuted,
      fontSize: 10,
      fontWeight: '800',
      letterSpacing: 0.8,
    },
    kpiValue: {
      color: colors.textPrimary,
      fontSize: 20,
      fontWeight: '900',
    },
    card: {
      backgroundColor: colors.surface,
      borderRadius: RADII.lg,
      borderWidth: 1,
      borderColor: colors.border,
      padding: SPACING.lg,
      gap: SPACING.md,
      ...getCardShadow(isDark),
    },
    sectionBlock: {
      gap: SPACING.sm,
    },
    sectionHeaderRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    sectionTitle: {
      color: colors.textPrimary,
      fontSize: 16,
      fontWeight: '800',
    },
    sectionMeta: {
      color: colors.textSecondary,
      fontSize: 12,
      fontWeight: '700',
    },
    periodsGrid: {
      flexDirection: 'row',
      gap: SPACING.sm,
    },
    periodBox: {
      flex: 1,
      backgroundColor: colors.surfaceElevated,
      borderRadius: RADII.md,
      borderWidth: 1,
      borderColor: colors.border,
      paddingVertical: 10,
      paddingHorizontal: 6,
      alignItems: 'center',
      gap: 2,
    },
    periodBoxPeak: {
      backgroundColor: colors.goldSoft,
      borderColor: 'rgba(245, 158, 11, 0.45)',
    },
    periodEmoji: {
      fontSize: 18,
    },
    periodLabel: {
      color: colors.textPrimary,
      fontSize: 11,
      fontWeight: '800',
    },
    periodRange: {
      color: colors.textMuted,
      fontSize: 9.5,
    },
    periodPercent: {
      color: colors.textSecondary,
      fontSize: 13,
      fontWeight: '900',
      marginTop: 2,
    },
    periodTip: {
      color: colors.textSecondary,
      fontSize: 12.5,
      lineHeight: 18,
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
      color: colors.textPrimary,
      fontSize: 13,
      fontWeight: '700',
    },
    triggerCount: {
      color: colors.textSecondary,
      fontSize: 12,
      fontWeight: '700',
    },
    track: {
      height: 6,
      borderRadius: 3,
      backgroundColor: colors.trackBg,
      overflow: 'hidden',
    },
    trackFill: {
      height: '100%',
      borderRadius: 3,
    },
    altSummaryCard: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: SPACING.md,
      backgroundColor: colors.surface,
      borderRadius: RADII.lg,
      borderWidth: 1,
      borderColor: 'rgba(139, 92, 246, 0.35)',
      padding: SPACING.md,
      ...getCardShadow(isDark),
    },
    altSummaryIcon: {
      width: 38,
      height: 38,
      borderRadius: 12,
      backgroundColor: colors.purpleSoft,
      alignItems: 'center',
      justifyContent: 'center',
    },
    altSummaryTitle: {
      color: colors.textPrimary,
      fontSize: 14,
      fontWeight: '800',
    },
    altSummarySub: {
      color: colors.textSecondary,
      fontSize: 12,
      marginTop: 2,
    },
    healthHeroRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    healthCountPill: {
      backgroundColor: colors.greenSoft,
      borderWidth: 1,
      borderColor: 'rgba(16, 185, 129, 0.35)',
      paddingHorizontal: 12,
      paddingVertical: 6,
      borderRadius: RADII.pill,
    },
    healthCountText: {
      color: colors.greenLight,
      fontSize: 12,
      fontWeight: '800',
    },
    milestoneRowCard: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: SPACING.md,
      backgroundColor: colors.surface,
      borderRadius: RADII.lg,
      borderWidth: 1,
      borderColor: colors.border,
      padding: SPACING.md,
      ...getCardShadow(isDark),
    },
    milestoneIconBox: {
      width: 40,
      height: 40,
      borderRadius: 12,
      alignItems: 'center',
      justifyContent: 'center',
    },
    milestoneBody: {
      flex: 1,
      gap: 4,
    },
    milestoneTop: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: SPACING.sm,
    },
    milestoneTitle: {
      color: colors.textPrimary,
      fontSize: 14,
      fontWeight: '800',
      flex: 1,
    },
    milestoneTime: {
      color: colors.textMuted,
      fontSize: 11.5,
      fontWeight: '800',
    },
    milestoneDesc: {
      color: colors.textSecondary,
      fontSize: 12.5,
      lineHeight: 17,
    },
    badgesGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: SPACING.sm,
    },
    badgeCard: {
      flexBasis: '48%',
      flexGrow: 1,
      maxWidth: '49%',
      backgroundColor: colors.surface,
      borderRadius: RADII.lg,
      borderWidth: 1,
      borderColor: colors.border,
      padding: SPACING.md,
      gap: 4,
      ...getCardShadow(isDark),
    },
    badgeEmoji: {
      fontSize: 28,
      marginBottom: 2,
    },
    badgeTitle: {
      color: colors.textPrimary,
      fontSize: 13.5,
      fontWeight: '800',
    },
    badgeDesc: {
      color: colors.textSecondary,
      fontSize: 11.5,
      lineHeight: 16,
      flex: 1,
    },
    badgeProgress: {
      color: colors.textMuted,
      fontSize: 11,
      fontWeight: '800',
      marginTop: 4,
    },
    filtersRow: {
      flexDirection: 'row',
      gap: SPACING.sm,
    },
    filterChip: {
      paddingHorizontal: 14,
      paddingVertical: 8,
      borderRadius: RADII.pill,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
    },
    filterChipActive: {
      backgroundColor: colors.greenSoft,
      borderColor: colors.green,
    },
    filterText: {
      color: colors.textSecondary,
      fontSize: 13,
      fontWeight: '700',
    },
    filterTextActive: {
      color: colors.greenLight,
    },
    emptyCard: {
      backgroundColor: colors.surface,
      borderRadius: RADII.lg,
      borderWidth: 1,
      borderColor: colors.border,
      padding: SPACING.xxl,
      alignItems: 'center',
      gap: SPACING.sm,
      ...getCardShadow(isDark),
    },
    emptyTitle: {
      color: colors.textPrimary,
      fontSize: 16,
      fontWeight: '800',
    },
    emptySub: {
      color: colors.textSecondary,
      fontSize: 13,
      textAlign: 'center',
      lineHeight: 19,
    },
    dayGroup: {
      gap: SPACING.xs,
    },
    dayHeader: {
      color: colors.textMuted,
      fontSize: 11.5,
      fontWeight: '800',
      textTransform: 'uppercase',
      letterSpacing: 0.8,
      paddingHorizontal: 2,
    },
    dayList: {
      backgroundColor: colors.surface,
      borderRadius: RADII.lg,
      borderWidth: 1,
      borderColor: colors.border,
      paddingHorizontal: SPACING.md,
      ...getCardShadow(isDark),
    },
    entryRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: SPACING.md,
      paddingVertical: 12,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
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
      color: colors.textPrimary,
      fontSize: 14,
      fontWeight: '700',
    },
    entrySub: {
      color: colors.textSecondary,
      fontSize: 12,
    },
    deleteBtn: {
      padding: 6,
    },
  });
