import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { AmbientBackdrop } from '@/components/AmbientBackdrop';
import { BreathingModal } from '@/components/BreathingModal';
import { CravingModal } from '@/components/CravingModal';
import { HomeDetailModal, HomeDetailType } from '@/components/HomeDetailModal';
import { RetroactiveLogModal } from '@/components/RetroactiveLogModal';
import { SmokingHeroButton } from '@/components/SmokingHeroButton';
import { VictoryModal } from '@/components/VictoryModal';
import { getDailyQuote, getGreeting } from '@/constants/health';
import { pickRandomVictoryMessage, VictoryMessage } from '@/constants/messages';
import { COLORS, RADII, SPACING } from '@/constants/theme';
import { getTriggerMeta, TRIGGERS } from '@/constants/triggers';
import { useApp } from '@/context/AppContext';
import {
  heavyTap,
  lightTap,
  mediumTap,
  successCelebration,
  warningTap,
} from '@/services/haptics';
import { SupportItem, TriggerType } from '@/types/app';
import {
  formatClockTime,
  formatCountdown,
  formatCurrencyBRL,
  formatDurationCompact,
  formatInterval,
  getFinancialStats,
  getGreenBonusMs,
  getHealthProgress,
  getIntervalMinutes,
  getLocalDateKey,
  getStreakDays,
  getSupportItemStatus,
  hasLateScheduleTime,
  isBupropionName,
  isLateHour,
} from '@/utils/calculations';

function getSupportVerb(type: SupportItem['type']): string {
  switch (type) {
    case 'medication':
      return 'Tomei';
    case 'patch':
      return 'Apliquei';
    case 'gum':
      return 'Masquei';
  }
}

export default function HomeScreen() {
  const {
    data,
    now,
    smokingStatus,
    alternativeStatus,
    logCigarette,
    deleteCigaretteLog,
    logAlternative,
    deleteAlternativeLog,
    logResistance,
    setLogTrigger,
    acceptStepDown,
    dismissStepDown,
    logSupportDose,
  } = useApp();

  const router = useRouter();
  const [activeTrack, setActiveTrack] = useState<'tobacco' | 'alternative'>('tobacco');
  const [detailType, setDetailType] = useState<HomeDetailType | null>(null);
  const [cravingVisible, setCravingVisible] = useState(false);
  const [retroVisible, setRetroVisible] = useState(false);
  const [breathingVisible, setBreathingVisible] = useState(false);
  const [victoryVisible, setVictoryVisible] = useState(false);
  const [victoryMessage, setVictoryMessage] = useState<VictoryMessage | null>(null);
  const [victoryBonusText, setVictoryBonusText] = useState<string | null>(null);
  const lastMsgIdxRef = useRef<number | undefined>(undefined);

  const [toast, setToast] = useState<{
    text: string;
    undoLogId?: string;
    undoTrack?: 'tobacco' | 'alternative';
    showTriggers?: boolean;
    tone: 'green' | 'red' | 'cyan';
  } | null>(null);

  useEffect(() => {
    if (!toast) return;
    const delay = toast.showTriggers ? 8500 : 5000;
    const timer = setTimeout(() => setToast(null), delay);
    return () => clearTimeout(timer);
  }, [toast]);

  const todayKey = getLocalDateKey(now);
  const greeting = getGreeting(now);
  const firstName = data.profile.displayName?.trim().split(/\s+/)[0] ?? '';
  const dailyQuote = getDailyQuote(todayKey);

  const todayCigaretteLogs = useMemo(
    () =>
      data.cigaretteLogs
        .filter((l) => l.dateKey === todayKey)
        .sort((a, b) => a.timestamp - b.timestamp),
    [data.cigaretteLogs, todayKey]
  );

  const todayAlternativeLogs = useMemo(
    () =>
      data.alternativeLogs
        .filter((l) => l.dateKey === todayKey)
        .sort((a, b) => a.timestamp - b.timestamp),
    [data.alternativeLogs, todayKey]
  );

  const effectiveTrack = data.profile.alternativesEnabled ? activeTrack : 'tobacco';
  const activeStatus =
    effectiveTrack === 'alternative' ? alternativeStatus : smokingStatus;
  const activeLogsToday =
    effectiveTrack === 'alternative' ? todayAlternativeLogs : todayCigaretteLogs;
  const activeDailyLimit =
    effectiveTrack === 'alternative'
      ? data.profile.alternativeDailyLimit
      : data.profile.dailyLimit;
  const altLabel = data.profile.alternativeLabel || 'Alternativo';
  const activeItemLabel = effectiveTrack === 'alternative' ? altLabel : 'cigarro';

  const victoriesToday = useMemo(
    () => data.resistanceLogs.filter((r) => r.dateKey === todayKey).length,
    [data.resistanceLogs, todayKey]
  );

  const financial = useMemo(
    () => getFinancialStats(data.profile, data.cigaretteLogs, now),
    [data.profile, data.cigaretteLogs, now]
  );

  const health = useMemo(
    () => getHealthProgress(data.profile, data.cigaretteLogs, now),
    [data.profile, data.cigaretteLogs, now]
  );

  const streakDays = useMemo(
    () => getStreakDays(data.profile, data.cigaretteLogs, now),
    [data.profile, data.cigaretteLogs, now]
  );

  const greenBonus = useMemo(
    () =>
      getGreenBonusMs(
        data.profile,
        activeStatus,
        data.resistanceLogs,
        effectiveTrack,
        now
      ),
    [data.profile, activeStatus, data.resistanceLogs, effectiveTrack, now]
  );

  const showStepDown =
    effectiveTrack === 'tobacco' &&
    data.profile.dailyLimit > 0 &&
    streakDays >= 3 &&
    (!data.profile.stepDownDismissedUntil ||
      now >= data.profile.stepDownDismissedUntil);

  const nextSupport = useMemo(() => {
    if (data.supportItems.length === 0) return null;
    const enriched = data.supportItems.map((item) => ({
      item,
      status: getSupportItemStatus(item, data.supportDoseLogs, now),
    }));
    enriched.sort((a, b) => {
      if (a.status.isDueNow !== b.status.isDueNow) return a.status.isDueNow ? -1 : 1;
      return (
        (a.status.nextDueAt ?? Number.MAX_SAFE_INTEGER) -
        (b.status.nextDueAt ?? Number.MAX_SAFE_INTEGER)
      );
    });
    return enriched[0];
  }, [data.supportItems, data.supportDoseLogs, now]);

  const showVictory = (bonusText?: string | null) => {
    const { message, index } = pickRandomVictoryMessage(lastMsgIdxRef.current);
    lastMsgIdxRef.current = index;
    setVictoryMessage(message);
    setVictoryBonusText(bonusText ?? null);
    setVictoryVisible(true);
    void successCelebration();
  };

  const handleHeroPress = () => {
    if (activeStatus.canSmoke) {
      void mediumTap();
      const id =
        effectiveTrack === 'alternative'
          ? logAlternative('on_time')
          : logCigarette('on_time');
      const nextMsg =
        activeStatus.smokedToday + 1 >= activeDailyLimit
          ? 'Meta do dia atingida! Libera às 00:00.'
          : `Próximo em ${formatInterval(activeStatus.intervalMinutes)}.`;
      setToast({
        text: `${effectiveTrack === 'alternative' ? altLabel : 'Cigarro'} registrado! ${nextMsg}`,
        undoLogId: id,
        undoTrack: effectiveTrack,
        showTriggers: true,
        tone: 'green',
      });
    } else {
      void warningTap();
      setCravingVisible(true);
    }
  };

  const handleSkipGreen = () => {
    const bonusMins = Math.floor(greenBonus.bonusMs / 60_000);
    logResistance(0, 'cooldown', effectiveTrack, 'skip_green', bonusMins);
    const bonusLabel =
      bonusMins >= 1
        ? `⏱️ +${formatInterval(bonusMins)} extras sem fumar!`
        : '⏱️ Cronômetro da vitória ativo!';
    showVictory(bonusLabel);
  };

  const handleWait = () => {
    setCravingVisible(false);
    const reason = activeStatus.reason === 'daily_limit' ? 'daily_limit' : 'cooldown';
    logResistance(activeStatus.remainingMinutes, reason, effectiveTrack);
    showVictory();
  };

  const handleSlip = () => {
    setCravingVisible(false);
    void heavyTap();
    const id =
      effectiveTrack === 'alternative'
        ? logAlternative('slip', activeStatus.remainingMinutes)
        : logCigarette('slip', activeStatus.remainingMinutes);
    setToast({
      text: 'Fraquejada registrada. Sem culpa — o próximo começa agora!',
      undoLogId: id,
      undoTrack: effectiveTrack,
      showTriggers: true,
      tone: 'red',
    });
  };

  const handlePickTrigger = (trigger: TriggerType) => {
    if (!toast?.undoLogId) return;
    void lightTap();
    const track = toast.undoTrack ?? 'tobacco';
    setLogTrigger(track, toast.undoLogId, trigger);
    const meta = getTriggerMeta(trigger);
    setToast({
      text: `Gatilho salvo: ${meta.emoji} ${meta.label}`,
      tone: toast.tone,
    });
  };

  const handleOpenBreathingFromCraving = () => {
    setCravingVisible(false);
    void lightTap();
    setBreathingVisible(true);
  };

  const handleBreathingComplete = () => {
    setBreathingVisible(false);
    const reason = activeStatus.reason === 'daily_limit' ? 'daily_limit' : 'cooldown';
    const remaining = activeStatus.canSmoke ? 0 : activeStatus.remainingMinutes;
    logResistance(remaining, reason, effectiveTrack, 'breathing');
    showVictory();
  };

  const handleUndo = () => {
    if (!toast?.undoLogId) return;
    if (toast.undoTrack === 'alternative') {
      deleteAlternativeLog(toast.undoLogId);
    } else {
      deleteCigaretteLog(toast.undoLogId);
    }
    setToast(null);
  };

  const handleQuickSupportDose = (item: SupportItem) => {
    void successCelebration();
    logSupportDose(item);
    setToast({
      text: `${item.name} registrado no histórico de hoje!`,
      tone: 'cyan',
    });
  };

  const handleRetroactiveSelect = (minutesAgo: number) => {
    setRetroVisible(false);
    void mediumTap();
    const customTs = Date.now() - minutesAgo * 60_000;
    const kind = activeStatus.canSmoke ? 'on_time' : 'slip';
    const id =
      effectiveTrack === 'alternative'
        ? logAlternative(
            kind,
            kind === 'slip' ? activeStatus.remainingMinutes : undefined,
            customTs
          )
        : logCigarette(
            kind,
            kind === 'slip' ? activeStatus.remainingMinutes : undefined,
            customTs
          );
    setToast({
      text: `Registrado às ${formatClockTime(customTs)}! Cronômetro atualizado.`,
      undoLogId: id,
      undoTrack: effectiveTrack,
      showTriggers: true,
      tone: kind === 'on_time' ? 'green' : 'red',
    });
  };

  const totalSlots = Math.max(activeDailyLimit, activeLogsToday.length);

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <AmbientBackdrop accent={activeStatus.canSmoke ? 'green' : 'red'} />

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={[styles.scroll, toast ? styles.scrollWithToast : null]}
        showsVerticalScrollIndicator={false}
        bounces={false}
        alwaysBounceVertical={false}
        overScrollMode="never"
      >
        {/* Top Header */}
        <View style={styles.headerRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.greetingText}>
              {greeting}
              {firstName ? `, ${firstName}` : ''}! 💪
            </Text>
            <Text style={styles.quoteText} numberOfLines={2}>
              {dailyQuote}
            </Text>
          </View>
          <Pressable
            onPress={() => {
              void lightTap();
              setDetailType('savings');
            }}
            style={({ pressed }) => [
              styles.savingsPill,
              pressed && { opacity: 0.85 },
            ]}
          >
            <Ionicons name="wallet-outline" size={14} color={COLORS.gold} />
            <Text style={styles.savingsText}>
              {formatCurrencyBRL(financial.moneySaved)}
            </Text>
            <Ionicons name="chevron-forward" size={12} color={COLORS.gold} />
          </Pressable>
        </View>

        {/* Track Switcher (when alternatives enabled) */}
        {data.profile.alternativesEnabled ? (
          <View style={styles.trackSwitcher}>
            <Pressable
              onPress={() => {
                void lightTap();
                setActiveTrack('tobacco');
              }}
              style={[
                styles.trackPill,
                effectiveTrack === 'tobacco' && styles.trackPillActive,
              ]}
            >
              <View
                style={[
                  styles.trackDot,
                  {
                    backgroundColor: smokingStatus.canSmoke
                      ? COLORS.green
                      : COLORS.red,
                  },
                ]}
              />
              <Text
                style={[
                  styles.trackText,
                  effectiveTrack === 'tobacco' && styles.trackTextActive,
                ]}
              >
                Tabaco ({smokingStatus.smokedToday}/{data.profile.dailyLimit})
              </Text>
            </Pressable>

            <Pressable
              onPress={() => {
                void lightTap();
                setActiveTrack('alternative');
              }}
              style={[
                styles.trackPill,
                effectiveTrack === 'alternative' && styles.trackPillActiveAlt,
              ]}
            >
              <View
                style={[
                  styles.trackDot,
                  {
                    backgroundColor: alternativeStatus.canSmoke
                      ? COLORS.green
                      : COLORS.red,
                  },
                ]}
              />
              <Text
                style={[
                  styles.trackText,
                  effectiveTrack === 'alternative' && styles.trackTextActive,
                ]}
                numberOfLines={1}
              >
                {altLabel} ({alternativeStatus.smokedToday}/
                {data.profile.alternativeDailyLimit})
              </Text>
            </Pressable>
          </View>
        ) : null}

        {/* Hero Button */}
        <SmokingHeroButton
          status={activeStatus}
          itemLabel={activeItemLabel}
          onPress={handleHeroPress}
        />

        {/* Green-state Skip & Victory Timer */}
        {activeStatus.canSmoke ? (
          <View style={styles.skipCard}>
            <View style={styles.skipTimerRow}>
              <Ionicons name="timer-outline" size={16} color={COLORS.greenLight} />
              <Text style={styles.skipTimerText} numberOfLines={1}>
                {greenBonus.activeSkipStartedAt
                  ? `Vitória ativa há ${formatCountdown(greenBonus.activeSkipElapsedMs)} 🔥`
                  : greenBonus.bonusMs >= 60_000
                    ? `Tempo extra sem fumar: +${formatCountdown(greenBonus.bonusMs)}`
                    : 'Sem pressa — você decide a hora'}
              </Text>
            </View>
            <Pressable
              onPress={handleSkipGreen}
              style={({ pressed }) => [
                styles.skipBtn,
                pressed && { opacity: 0.85, transform: [{ scale: 0.99 }] },
              ]}
            >
              <Ionicons name="shield-checkmark" size={16} color="#090D16" />
              <Text style={styles.skipBtnText}>
                Pular por enquanto (+1 Vitória)
              </Text>
            </Pressable>
          </View>
        ) : null}

        {/* Gentle Step-Down Suggestion */}
        {showStepDown ? (
          <LinearGradient
            colors={['rgba(245, 158, 11, 0.16)', 'rgba(16, 185, 129, 0.10)']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.stepDownCard}
          >
            <Text style={styles.stepDownTitle}>
              🔥 {streakDays} dias seguidos na meta!
            </Text>
            <Text style={styles.stepDownSub}>
              Topa reduzir para {data.profile.dailyLimit - 1} cigarros/dia?
              {data.profile.dailyLimit - 1 > 0
                ? ` Novo intervalo: ${formatInterval(
                    getIntervalMinutes(
                      data.profile.awakeHours,
                      data.profile.dailyLimit - 1
                    )
                  )}.`
                : ' Rumo ao zero cigarro!'}
            </Text>
            <View style={styles.stepDownActions}>
              <Pressable
                onPress={() => {
                  void successCelebration();
                  acceptStepDown();
                  setToast({
                    text: `Meta atualizada para ${data.profile.dailyLimit - 1}/dia! 🚀`,
                    tone: 'green',
                  });
                }}
                style={styles.stepDownAccept}
              >
                <Text style={styles.stepDownAcceptText}>Aceitar (-1/dia)</Text>
              </Pressable>
              <Pressable
                onPress={() => {
                  void lightTap();
                  dismissStepDown();
                }}
                style={styles.stepDownDismiss}
              >
                <Text style={styles.stepDownDismissText}>Agora não</Text>
              </Pressable>
            </View>
          </LinearGradient>
        ) : null}

        {/* 3-Column KPI Strip */}
        <View style={styles.kpiRow}>
          <Pressable
            onPress={() => {
              void lightTap();
              setDetailType('today');
            }}
            style={({ pressed }) => [
              styles.kpiCard,
              pressed && { opacity: 0.85, transform: [{ scale: 0.98 }] },
            ]}
          >
            <Text style={styles.kpiLabel}>HOJE</Text>
            <Text style={styles.kpiValue}>
              {activeStatus.smokedToday}
              <Text style={styles.kpiSub}>/{activeDailyLimit}</Text>
            </Text>
            <Text style={styles.kpiHint}>Detalhes ›</Text>
          </Pressable>

          <Pressable
            onPress={() => {
              void lightTap();
              setDetailType('interval');
            }}
            style={({ pressed }) => [
              styles.kpiCard,
              pressed && { opacity: 0.85, transform: [{ scale: 0.98 }] },
            ]}
          >
            <Text style={styles.kpiLabel}>INTERVALO</Text>
            <Text style={[styles.kpiValue, { color: COLORS.cyan }]}>
              {activeDailyLimit === 0
                ? 'Meta zero'
                : activeDailyLimit === 1
                  ? '1x / dia'
                  : formatInterval(activeStatus.intervalMinutes)}
            </Text>
            <Text style={styles.kpiHint}>Entender ›</Text>
          </Pressable>

          <Pressable
            onPress={() => {
              void lightTap();
              setDetailType('victories');
            }}
            style={({ pressed }) => [
              styles.kpiCard,
              pressed && { opacity: 0.85, transform: [{ scale: 0.98 }] },
            ]}
          >
            <Text style={styles.kpiLabel}>VITÓRIAS</Text>
            <Text style={[styles.kpiValue, { color: COLORS.greenLight }]}>
              {victoriesToday} 🛡️
            </Text>
            <Text style={styles.kpiHint}>Ver todas ›</Text>
          </Pressable>
        </View>

        {/* SOS Fissura Breathing CTA */}
        <Pressable
          onPress={() => {
            void lightTap();
            setBreathingVisible(true);
          }}
          style={({ pressed }) => [pressed && { opacity: 0.9, transform: [{ scale: 0.99 }] }]}
        >
          <LinearGradient
            colors={['rgba(6, 182, 212, 0.18)', 'rgba(16, 185, 129, 0.12)']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.sosCard}
          >
            <View style={styles.sosIconBox}>
              <Ionicons name="leaf" size={22} color={COLORS.cyan} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.sosTitle}>Bateu vontade forte? SOS Fissura</Text>
              <Text style={styles.sosSub}>
                Respiração guiada de 1 min para passar a ansiedade
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={COLORS.cyan} />
          </LinearGradient>
        </Pressable>

        {/* Next Health Milestone */}
        {health.nextMilestone ? (
          <Pressable
            onPress={() => {
              void lightTap();
              setDetailType('health');
            }}
            style={({ pressed }) => [
              styles.healthCard,
              pressed && { opacity: 0.9 },
            ]}
          >
            <View style={styles.healthHeader}>
              <View style={styles.healthTitleRow}>
                <Ionicons
                  name={health.nextMilestone.icon}
                  size={16}
                  color={health.nextMilestone.color}
                />
                <Text style={styles.healthTitle} numberOfLines={1}>
                  Próximo marco: {health.nextMilestone.title}
                </Text>
              </View>
              <View style={styles.healthRightRow}>
                <Text style={styles.healthRemaining} numberOfLines={1}>
                  em {formatDurationCompact(health.remainingMinutesToNext)}
                </Text>
                <Ionicons name="chevron-forward" size={14} color={COLORS.textMuted} />
              </View>
            </View>
            <View style={styles.progressTrack}>
              <View
                style={[
                  styles.progressFill,
                  {
                    width: `${Math.max(4, Math.round(health.nextProgress * 100))}%`,
                    backgroundColor: health.nextMilestone.color,
                  },
                ]}
              />
            </View>
            <Text style={styles.healthDesc}>{health.nextMilestone.description}</Text>
          </Pressable>
        ) : null}

        {/* Daily Slots Progress */}
        {totalSlots > 0 ? (
          <Pressable
            onPress={() => {
              void lightTap();
              setDetailType('today');
            }}
            style={({ pressed }) => [
              styles.slotsCard,
              pressed && { opacity: 0.9 },
            ]}
          >
            <View style={styles.slotsHeader}>
              <Text style={styles.slotsTitle}>
                {effectiveTrack === 'alternative'
                  ? `${altLabel} hoje`
                  : 'Cigarros do dia'}
              </Text>
              <View style={styles.healthRightRow}>
                <Text style={styles.slotsCaption}>
                  {activeStatus.smokedToday <= activeDailyLimit
                    ? `${Math.max(0, activeDailyLimit - activeStatus.smokedToday)} restantes`
                    : `${activeStatus.smokedToday - activeDailyLimit} acima da meta`}
                </Text>
                <Ionicons name="chevron-forward" size={14} color={COLORS.textMuted} />
              </View>
            </View>
            <View style={styles.dotsWrap}>
              {Array.from({ length: totalSlots }).map((_, idx) => {
                const log = activeLogsToday[idx];
                const isSlip = log?.kind === 'slip';
                const isOnTime = log?.kind === 'on_time';
                return (
                  <View
                    key={idx}
                    style={[
                      styles.slotDot,
                      isOnTime && styles.slotDotGreen,
                      isSlip && styles.slotDotRed,
                    ]}
                  />
                );
              })}
            </View>
            <View style={styles.slotLegendRow}>
              <View style={styles.slotLegendItem}>
                <View style={[styles.legendDot, { backgroundColor: COLORS.green }]} />
                <Text style={styles.legendText}>No tempo</Text>
              </View>
              <View style={styles.slotLegendItem}>
                <View style={[styles.legendDot, { backgroundColor: COLORS.red }]} />
                <Text style={styles.legendText}>Fraquejada</Text>
              </View>
              <View style={styles.slotLegendItem}>
                <View
                  style={[
                    styles.legendDot,
                    { backgroundColor: 'rgba(255,255,255,0.12)' },
                  ]}
                />
                <Text style={styles.legendText}>Disponível</Text>
              </View>
            </View>
          </Pressable>
        ) : null}

        {/* Retroactive Log Shortcut */}
        <Pressable
          onPress={() => {
            void lightTap();
            setRetroVisible(true);
          }}
          style={({ pressed }) => [
            styles.retroBtn,
            pressed && { opacity: 0.8 },
          ]}
        >
          <Ionicons name="time-outline" size={16} color={COLORS.textSecondary} />
          <Text style={styles.retroBtnText}>Esqueci de registrar mais cedo</Text>
        </Pressable>

        {/* Quick Support Card */}
        {nextSupport ? (
          <View style={styles.supportCard}>
            <Pressable
              onPress={() => {
                void lightTap();
                router.push('/support');
              }}
              style={({ pressed }) => [
                styles.supportInfo,
                pressed && { opacity: 0.8 },
              ]}
            >
              <View style={styles.supportBadgeRow}>
                <Ionicons
                  name={
                    nextSupport.item.type === 'medication'
                      ? 'medkit'
                      : nextSupport.item.type === 'patch'
                        ? 'bandage'
                        : 'happy'
                  }
                  size={15}
                  color={COLORS.cyan}
                />
                <Text style={styles.supportEyebrow}>APOIO DE HOJE • VER TODOS ›</Text>
              </View>
              <Text style={styles.supportName}>
                {nextSupport.item.name}
                {nextSupport.item.dosage ? ` • ${nextSupport.item.dosage}` : ''}
              </Text>
              <Text style={styles.supportStatus}>
                {nextSupport.status.statusLabel}
              </Text>
              {isBupropionName(nextSupport.item.name) &&
              ((nextSupport.item.scheduleType === 'fixed_times' &&
                hasLateScheduleTime(nextSupport.item.fixedTimes)) ||
                isLateHour(now)) ? (
                <Text style={styles.bupHomeWarning}>
                  ⚠️ Após as 18h pode causar dificuldade para dormir
                </Text>
              ) : null}
            </Pressable>

            <Pressable
              onPress={() => handleQuickSupportDose(nextSupport.item)}
              style={({ pressed }) => [
                styles.supportActionBtn,
                pressed && { opacity: 0.85 },
              ]}
            >
              <Text style={styles.supportActionText}>
                {getSupportVerb(nextSupport.item.type)}
              </Text>
            </Pressable>
          </View>
        ) : null}
      </ScrollView>

      {/* Floating Undo / Trigger / Feedback Toast */}
      {toast ? (
        <View
          style={[
            styles.toast,
            toast.tone === 'red' && styles.toastRed,
            toast.tone === 'cyan' && styles.toastCyan,
          ]}
        >
          <View style={styles.toastTopRow}>
            <Text style={styles.toastText}>{toast.text}</Text>
            {toast.undoLogId ? (
              <Pressable onPress={handleUndo} hitSlop={8}>
                <Text style={styles.toastUndo}>DESFAZER</Text>
              </Pressable>
            ) : null}
          </View>

          {toast.showTriggers ? (
            <View style={styles.triggersWrap}>
              <Text style={styles.triggersHint}>O que deu vontade? (opcional)</Text>
              <View style={styles.triggersRow}>
                {TRIGGERS.map((t) => (
                  <Pressable
                    key={t.id}
                    onPress={() => handlePickTrigger(t.id)}
                    style={styles.triggerChip}
                  >
                    <Text style={styles.triggerChipText}>
                      {t.emoji} {t.label}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </View>
          ) : null}
        </View>
      ) : null}

      <CravingModal
        visible={cravingVisible}
        remainingMinutes={activeStatus.remainingMinutes}
        reason={activeStatus.reason === 'daily_limit' ? 'daily_limit' : 'cooldown'}
        itemLabel={activeItemLabel}
        onWait={handleWait}
        onSlip={handleSlip}
        onOpenBreathing={handleOpenBreathingFromCraving}
        onClose={() => setCravingVisible(false)}
      />

      <RetroactiveLogModal
        visible={retroVisible}
        itemLabel={activeItemLabel}
        now={now}
        onSelectMinutesAgo={handleRetroactiveSelect}
        onClose={() => setRetroVisible(false)}
      />

      <BreathingModal
        visible={breathingVisible}
        onComplete={handleBreathingComplete}
        onClose={() => setBreathingVisible(false)}
      />

      <VictoryModal
        visible={victoryVisible}
        message={victoryMessage}
        victoriesToday={victoriesToday}
        bonusText={victoryBonusText}
        onClose={() => setVictoryVisible(false)}
      />

      <HomeDetailModal
        visible={detailType !== null}
        detailType={detailType}
        track={effectiveTrack}
        onClose={() => setDetailType(null)}
        onNavigate={(route) => router.push(route)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: COLORS.bg,
    overflow: 'hidden',
  },
  scrollView: {
    flex: 1,
  },
  scroll: {
    paddingHorizontal: SPACING.xl,
    paddingTop: SPACING.md,
    paddingBottom: SPACING.lg,
    gap: SPACING.sm + 2,
  },
  scrollWithToast: {
    paddingBottom: 112,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: SPACING.md,
  },
  greetingText: {
    color: COLORS.textPrimary,
    fontSize: 20,
    fontWeight: '900',
  },
  quoteText: {
    color: COLORS.textSecondary,
    fontSize: 12.5,
    lineHeight: 17,
    marginTop: 2,
  },
  savingsPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.goldSoft,
    borderWidth: 1,
    borderColor: 'rgba(245, 158, 11, 0.35)',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: RADII.pill,
  },
  savingsText: {
    color: COLORS.gold,
    fontSize: 13,
    fontWeight: '800',
  },
  trackSwitcher: {
    flexDirection: 'row',
    backgroundColor: COLORS.surface,
    borderRadius: RADII.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 4,
    gap: 4,
  },
  trackPill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingVertical: 10,
    paddingHorizontal: 10,
    borderRadius: RADII.md,
  },
  trackPillActive: {
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
  },
  trackPillActiveAlt: {
    backgroundColor: COLORS.purpleSoft,
    borderWidth: 1,
    borderColor: 'rgba(139, 92, 246, 0.45)',
  },
  trackDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  trackText: {
    color: COLORS.textSecondary,
    fontSize: 13,
    fontWeight: '700',
  },
  trackTextActive: {
    color: COLORS.textPrimary,
    fontWeight: '800',
  },
  kpiRow: {
    flexDirection: 'row',
    gap: SPACING.sm,
  },
  kpiCard: {
    flex: 1,
    backgroundColor: COLORS.surface,
    borderRadius: RADII.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingVertical: 14,
    paddingHorizontal: 10,
    alignItems: 'center',
    gap: 4,
  },
  kpiLabel: {
    color: COLORS.textMuted,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  kpiValue: {
    color: COLORS.textPrimary,
    fontSize: 18,
    fontWeight: '900',
  },
  kpiSub: {
    color: COLORS.textSecondary,
    fontSize: 13,
    fontWeight: '700',
  },
  kpiHint: {
    color: COLORS.textMuted,
    fontSize: 10.5,
    fontWeight: '700',
    marginTop: 1,
  },
  healthRightRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  sosCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    borderRadius: RADII.lg,
    borderWidth: 1,
    borderColor: 'rgba(6, 182, 212, 0.35)',
    padding: SPACING.md,
  },
  sosIconBox: {
    width: 42,
    height: 42,
    borderRadius: 14,
    backgroundColor: 'rgba(6, 182, 212, 0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sosTitle: {
    color: COLORS.textPrimary,
    fontSize: 14,
    fontWeight: '800',
  },
  sosSub: {
    color: COLORS.textSecondary,
    fontSize: 12,
    marginTop: 1,
  },
  healthCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADII.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.lg,
    gap: SPACING.sm,
  },
  healthHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.sm,
  },
  healthTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flex: 1,
  },
  healthTitle: {
    color: COLORS.textPrimary,
    fontSize: 13.5,
    fontWeight: '800',
  },
  healthRemaining: {
    color: COLORS.greenLight,
    fontSize: 12,
    fontWeight: '800',
  },
  progressTrack: {
    height: 7,
    borderRadius: 4,
    backgroundColor: 'rgba(255,255,255,0.08)',
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 4,
  },
  healthDesc: {
    color: COLORS.textSecondary,
    fontSize: 12,
    lineHeight: 17,
  },
  slotsCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADII.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.lg,
    gap: SPACING.md,
  },
  slotsHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  slotsTitle: {
    color: COLORS.textPrimary,
    fontSize: 14,
    fontWeight: '700',
  },
  slotsCaption: {
    color: COLORS.textSecondary,
    fontSize: 12,
    fontWeight: '600',
  },
  dotsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  slotDot: {
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  slotDotGreen: {
    backgroundColor: COLORS.green,
    borderColor: COLORS.greenLight,
  },
  slotDotRed: {
    backgroundColor: COLORS.red,
    borderColor: COLORS.redLight,
  },
  slotLegendRow: {
    flexDirection: 'row',
    gap: SPACING.lg,
  },
  slotLegendItem: {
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
    color: COLORS.textMuted,
    fontSize: 11,
    fontWeight: '600',
  },
  supportCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    backgroundColor: COLORS.surface,
    borderRadius: RADII.lg,
    borderWidth: 1,
    borderColor: 'rgba(6, 182, 212, 0.3)',
    padding: SPACING.lg,
  },
  supportInfo: {
    flex: 1,
    gap: 2,
  },
  supportBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  supportEyebrow: {
    color: COLORS.cyan,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  supportName: {
    color: COLORS.textPrimary,
    fontSize: 15,
    fontWeight: '800',
  },
  supportStatus: {
    color: COLORS.textSecondary,
    fontSize: 12,
  },
  bupHomeWarning: {
    color: COLORS.gold,
    fontSize: 11.5,
    fontWeight: '700',
    marginTop: 2,
  },
  supportActionBtn: {
    backgroundColor: COLORS.cyanSoft,
    borderWidth: 1,
    borderColor: COLORS.cyan,
    borderRadius: RADII.md,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  supportActionText: {
    color: COLORS.cyan,
    fontSize: 13,
    fontWeight: '800',
  },
  toast: {
    position: 'absolute',
    left: SPACING.lg,
    right: SPACING.lg,
    bottom: 14,
    backgroundColor: '#0F291E',
    borderWidth: 1,
    borderColor: COLORS.green,
    borderRadius: RADII.md,
    paddingHorizontal: SPACING.lg,
    paddingVertical: 12,
    gap: SPACING.sm,
  },
  toastTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.md,
  },
  triggersWrap: {
    gap: 6,
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.1)',
  },
  triggersHint: {
    color: COLORS.textSecondary,
    fontSize: 11,
    fontWeight: '700',
  },
  triggersRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  triggerChip: {
    backgroundColor: 'rgba(9, 13, 22, 0.55)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.14)',
    borderRadius: RADII.pill,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  triggerChipText: {
    color: COLORS.textPrimary,
    fontSize: 11.5,
    fontWeight: '700',
  },
  skipCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADII.lg,
    borderWidth: 1,
    borderColor: 'rgba(16, 185, 129, 0.3)',
    padding: SPACING.md,
    gap: SPACING.sm,
  },
  skipTimerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  skipTimerText: {
    color: COLORS.greenLight,
    fontSize: 12.5,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  skipBtn: {
    backgroundColor: COLORS.greenLight,
    borderRadius: RADII.md,
    paddingVertical: 11,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
  },
  skipBtnText: {
    color: '#090D16',
    fontSize: 13.5,
    fontWeight: '900',
  },
  stepDownCard: {
    borderRadius: RADII.lg,
    borderWidth: 1,
    borderColor: 'rgba(245, 158, 11, 0.35)',
    padding: SPACING.lg,
    gap: SPACING.sm,
  },
  stepDownTitle: {
    color: COLORS.textPrimary,
    fontSize: 15,
    fontWeight: '900',
  },
  stepDownSub: {
    color: COLORS.textSecondary,
    fontSize: 13,
    lineHeight: 18,
  },
  stepDownActions: {
    flexDirection: 'row',
    gap: SPACING.sm,
    marginTop: 4,
  },
  stepDownAccept: {
    backgroundColor: COLORS.green,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: RADII.md,
  },
  stepDownAcceptText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '800',
  },
  stepDownDismiss: {
    backgroundColor: 'rgba(255,255,255,0.08)',
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: RADII.md,
  },
  stepDownDismissText: {
    color: COLORS.textSecondary,
    fontSize: 13,
    fontWeight: '700',
  },
  retroBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: 'rgba(17, 24, 39, 0.55)',
  },
  retroBtnText: {
    color: COLORS.textSecondary,
    fontSize: 12.5,
    fontWeight: '700',
  },
  toastRed: {
    backgroundColor: '#2A1215',
    borderColor: COLORS.red,
  },
  toastCyan: {
    backgroundColor: '#0D2630',
    borderColor: COLORS.cyan,
  },
  toastText: {
    flex: 1,
    color: COLORS.textPrimary,
    fontSize: 13,
    fontWeight: '600',
  },
  toastUndo: {
    color: COLORS.greenLight,
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 0.6,
  },
});
