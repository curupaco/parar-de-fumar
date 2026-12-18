import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { Href, useRouter } from 'expo-router';
import { AmbientBackdrop } from '@/components/AmbientBackdrop';
import { BreathingModal } from '@/components/BreathingModal';
import { CravingModal } from '@/components/CravingModal';
import { HomeDetailModal, HomeDetailType } from '@/components/HomeDetailModal';
import { RetroactiveLogModal } from '@/components/RetroactiveLogModal';
import { SegmentedControl } from '@/components/SegmentedControl';
import { SmokingHeroButton } from '@/components/SmokingHeroButton';
import { VictoryModal } from '@/components/VictoryModal';
import { getDailyQuote, getGreeting } from '@/constants/health';
import { pickRandomVictoryMessage, VictoryMessage } from '@/constants/messages';
import {
  APP_MAX_WIDTH,
  RADII,
  SPACING,
  ThemeColors,
  getCardShadow,
} from '@/constants/theme';
import { getTriggerMeta, TRIGGERS } from '@/constants/triggers';
import { useApp } from '@/context/AppContext';
import { useTheme, useThemedStyles } from '@/context/ThemeContext';
import {
  heavyTap,
  lightTap,
  mediumTap,
  successCelebration,
  warningTap,
} from '@/services/haptics';
import { TriggerType } from '@/types/app';
import {
  formatClockTime,
  formatCountdown,
  formatCurrencyBRL,
  formatInterval,
  getFinancialStats,
  getGreenBonusMs,
  getIntervalMinutes,
  getLocalDateKey,
  getStreakDays,
  getSupportItemStatus,
} from '@/utils/calculations';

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
  } = useApp();

  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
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

  const dueSupportCount = useMemo(
    () =>
      data.supportItems.filter(
        (item) => getSupportItemStatus(item, data.supportDoseLogs, now).isDueNow
      ).length,
    [data.supportItems, data.supportDoseLogs, now]
  );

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
        contentContainerStyle={[
          styles.scroll,
          toast ? styles.scrollWithToast : null,
        ]}
        showsVerticalScrollIndicator={false}
        bounces={false}
        alwaysBounceVertical={false}
        overScrollMode="never"
      >
        <View style={styles.innerContainer}>
          {/* Compact Header */}
          <View style={styles.headerRow}>
            <View style={styles.greetingCol}>
              <Text style={styles.greetingText} numberOfLines={1}>
                {greeting}
                {firstName ? `, ${firstName}` : ''}! 💪
              </Text>
              <Text style={styles.quoteText} numberOfLines={1}>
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
              <Ionicons name="wallet-outline" size={14} color={colors.gold} />
              <Text style={styles.savingsText}>
                {formatCurrencyBRL(financial.moneySaved)}
              </Text>
              <Ionicons name="chevron-forward" size={12} color={colors.gold} />
            </Pressable>
          </View>

          {/* Track Switcher (only when alternatives enabled) */}
          {data.profile.alternativesEnabled ? (
            <SegmentedControl
              value={effectiveTrack}
              onChange={setActiveTrack}
              options={[
                {
                  key: 'tobacco',
                  label: `Tabaco (${smokingStatus.smokedToday}/${data.profile.dailyLimit})`,
                  dotColor: smokingStatus.canSmoke ? colors.green : colors.red,
                },
                {
                  key: 'alternative',
                  label: `${altLabel} (${alternativeStatus.smokedToday}/${data.profile.alternativeDailyLimit})`,
                  dotColor: alternativeStatus.canSmoke ? colors.green : colors.red,
                },
              ]}
            />
          ) : null}

          {/* Hero Button */}
          <SmokingHeroButton
            status={activeStatus}
            itemLabel={activeItemLabel}
            onPress={handleHeroPress}
          />

          {/* Compact Green Skip Strip */}
          {activeStatus.canSmoke ? (
            <View style={styles.skipCard}>
              <View style={styles.skipTimerRow}>
                <Ionicons name="timer-outline" size={15} color={colors.greenLight} />
                <Text style={styles.skipTimerText} numberOfLines={1}>
                  {greenBonus.activeSkipStartedAt
                    ? `Ativa há ${formatCountdown(greenBonus.activeSkipElapsedMs)} 🔥`
                    : greenBonus.bonusMs >= 60_000
                      ? `+${formatCountdown(greenBonus.bonusMs)} extras`
                      : 'Sem pressa hoje'}
                </Text>
              </View>
              <Pressable
                onPress={handleSkipGreen}
                style={({ pressed }) => [
                  styles.skipBtn,
                  pressed && { opacity: 0.88, transform: [{ scale: 0.98 }] },
                ]}
              >
                <Ionicons name="shield-checkmark" size={15} color={colors.onGreen} />
                <Text style={styles.skipBtnText}>Pular (+1 Vitória)</Text>
              </Pressable>
            </View>
          ) : null}

          {/* Gentle Step-Down Suggestion */}
          {showStepDown ? (
            <LinearGradient
              colors={[colors.goldSoft, colors.greenSoft]}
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

          {/* 3-Column Clickable KPI Strip */}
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
              <Text style={[styles.kpiValue, { color: colors.cyan }]}>
                {activeDailyLimit === 0
                  ? 'Zero'
                  : activeDailyLimit === 1
                    ? '1x/dia'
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
              <Text style={[styles.kpiValue, { color: colors.greenLight }]}>
                {victoriesToday} 🛡️
              </Text>
              <Text style={styles.kpiHint}>Ver todas ›</Text>
            </Pressable>
          </View>

          {/* Compact Day Progress Strip */}
          {totalSlots > 0 ? (
            <Pressable
              onPress={() => {
                void lightTap();
                setDetailType('today');
              }}
              style={({ pressed }) => [
                styles.dayStrip,
                pressed && { opacity: 0.88 },
              ]}
            >
              <View style={styles.dayDotsRow}>
                {Array.from({ length: Math.min(totalSlots, 12) }).map((_, idx) => {
                  const log = activeLogsToday[idx];
                  const isSlip = log?.kind === 'slip';
                  const isOnTime = log?.kind === 'on_time';
                  return (
                    <View
                      key={idx}
                      style={[
                        styles.miniDot,
                        isOnTime && { backgroundColor: colors.green },
                        isSlip && { backgroundColor: colors.red },
                      ]}
                    />
                  );
                })}
                {totalSlots > 12 ? (
                  <Text style={styles.moreDotsText}>+{totalSlots - 12}</Text>
                ) : null}
              </View>
              <View style={styles.dayStripRight}>
                <Text style={styles.dayStripCaption}>
                  {activeStatus.smokedToday <= activeDailyLimit
                    ? `${Math.max(0, activeDailyLimit - activeStatus.smokedToday)} restantes`
                    : `${activeStatus.smokedToday - activeDailyLimit} acima`}
                </Text>
                <Ionicons name="chevron-forward" size={14} color={colors.textMuted} />
              </View>
            </Pressable>
          ) : null}

          {/* Compact 3-Shortcut Action Row */}
          <View style={styles.shortcutsRow}>
            <Pressable
              onPress={() => {
                void lightTap();
                setBreathingVisible(true);
              }}
              style={({ pressed }) => [
                styles.shortcutCard,
                pressed && { opacity: 0.85, transform: [{ scale: 0.98 }] },
              ]}
            >
              <View style={[styles.shortcutIcon, { backgroundColor: colors.cyanSoft }]}>
                <Ionicons name="pulse-outline" size={18} color={colors.cyan} />
              </View>
              <Text style={styles.shortcutLabel} numberOfLines={1}>
                SOS Fissura
              </Text>
            </Pressable>

            <Pressable
              onPress={() => {
                void lightTap();
                setRetroVisible(true);
              }}
              style={({ pressed }) => [
                styles.shortcutCard,
                pressed && { opacity: 0.85, transform: [{ scale: 0.98 }] },
              ]}
            >
              <View style={[styles.shortcutIcon, { backgroundColor: colors.surfaceElevated }]}>
                <Ionicons name="time-outline" size={18} color={colors.textSecondary} />
              </View>
              <Text style={styles.shortcutLabel} numberOfLines={1}>
                Esqueci antes
              </Text>
            </Pressable>

            <Pressable
              onPress={() => {
                void lightTap();
                router.push('/support');
              }}
              style={({ pressed }) => [
                styles.shortcutCard,
                dueSupportCount > 0 && styles.shortcutCardDue,
                pressed && { opacity: 0.85, transform: [{ scale: 0.98 }] },
              ]}
            >
              <View
                style={[
                  styles.shortcutIcon,
                  {
                    backgroundColor:
                      dueSupportCount > 0 ? colors.goldSoft : colors.purpleSoft,
                  },
                ]}
              >
                <Ionicons
                  name="medkit-outline"
                  size={18}
                  color={dueSupportCount > 0 ? colors.gold : colors.purple}
                />
                {dueSupportCount > 0 ? <View style={styles.shortcutBadgeDot} /> : null}
              </View>
              <Text
                style={[
                  styles.shortcutLabel,
                  dueSupportCount > 0 && { color: colors.gold },
                ]}
                numberOfLines={1}
              >
                {dueSupportCount > 0 ? `Apoio (${dueSupportCount})` : 'Apoio'}
              </Text>
            </Pressable>
          </View>
        </View>
      </ScrollView>

      {/* Floating Undo / Trigger / Feedback Toast */}
      {toast ? (
        <View style={styles.toastWrap} pointerEvents="box-none">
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
        onNavigate={(route) => router.push(route as Href)}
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
      paddingHorizontal: SPACING.xl,
      paddingTop: SPACING.md,
      paddingBottom: SPACING.lg,
    },
    scrollWithToast: {
      paddingBottom: 112,
    },
    innerContainer: {
      width: '100%',
      maxWidth: APP_MAX_WIDTH,
      alignSelf: 'center',
      gap: SPACING.md,
    },
    headerRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: SPACING.md,
    },
    greetingCol: {
      flex: 1,
      gap: 2,
    },
    greetingText: {
      color: colors.textPrimary,
      fontSize: 20,
      fontWeight: '900',
      letterSpacing: -0.3,
    },
    quoteText: {
      color: colors.textSecondary,
      fontSize: 12.5,
    },
    savingsPill: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      backgroundColor: colors.goldSoft,
      borderWidth: 1,
      borderColor: 'rgba(245, 158, 11, 0.35)',
      paddingHorizontal: 11,
      paddingVertical: 7,
      borderRadius: RADII.pill,
    },
    savingsText: {
      color: colors.gold,
      fontSize: 12.5,
      fontWeight: '800',
    },
    skipCard: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: SPACING.sm,
      backgroundColor: colors.greenSoft,
      borderRadius: RADII.lg,
      borderWidth: 1,
      borderColor: 'rgba(16, 185, 129, 0.32)',
      paddingHorizontal: SPACING.md,
      paddingVertical: 9,
    },
    skipTimerRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      flex: 1,
    },
    skipTimerText: {
      color: colors.greenLight,
      fontSize: 12.5,
      fontWeight: '800',
      fontVariant: ['tabular-nums'],
    },
    skipBtn: {
      backgroundColor: colors.green,
      borderRadius: RADII.pill,
      paddingHorizontal: 12,
      paddingVertical: 7,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
    },
    skipBtnText: {
      color: colors.onGreen,
      fontSize: 12,
      fontWeight: '900',
    },
    stepDownCard: {
      backgroundColor: colors.surface,
      borderRadius: RADII.lg,
      borderWidth: 1,
      borderColor: 'rgba(245, 158, 11, 0.35)',
      padding: SPACING.md,
      gap: SPACING.xs,
      ...getCardShadow(isDark),
    },
    stepDownTitle: {
      color: colors.textPrimary,
      fontSize: 14.5,
      fontWeight: '900',
    },
    stepDownSub: {
      color: colors.textSecondary,
      fontSize: 12.5,
      lineHeight: 17,
    },
    stepDownActions: {
      flexDirection: 'row',
      gap: SPACING.sm,
      marginTop: 4,
    },
    stepDownAccept: {
      backgroundColor: colors.green,
      paddingHorizontal: 12,
      paddingVertical: 8,
      borderRadius: RADII.md,
    },
    stepDownAcceptText: {
      color: '#FFFFFF',
      fontSize: 12.5,
      fontWeight: '800',
    },
    stepDownDismiss: {
      backgroundColor: colors.surfaceElevated,
      paddingHorizontal: 12,
      paddingVertical: 8,
      borderRadius: RADII.md,
    },
    stepDownDismissText: {
      color: colors.textSecondary,
      fontSize: 12.5,
      fontWeight: '700',
    },
    kpiRow: {
      flexDirection: 'row',
      gap: SPACING.sm,
    },
    kpiCard: {
      flex: 1,
      backgroundColor: colors.surface,
      borderRadius: RADII.lg,
      borderWidth: 1,
      borderColor: colors.border,
      paddingVertical: 13,
      paddingHorizontal: 8,
      alignItems: 'center',
      gap: 3,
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
      fontSize: 17,
      fontWeight: '900',
    },
    kpiSub: {
      color: colors.textSecondary,
      fontSize: 12.5,
      fontWeight: '700',
    },
    kpiHint: {
      color: colors.textMuted,
      fontSize: 10.5,
      fontWeight: '700',
    },
    dayStrip: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: SPACING.md,
      backgroundColor: colors.surface,
      borderRadius: RADII.md,
      borderWidth: 1,
      borderColor: colors.border,
      paddingHorizontal: SPACING.md,
      paddingVertical: 10,
      ...getCardShadow(isDark),
    },
    dayDotsRow: {
      flexDirection: 'row',
      alignItems: 'center',
      flexWrap: 'wrap',
      gap: 6,
      flex: 1,
    },
    miniDot: {
      width: 10,
      height: 10,
      borderRadius: 5,
      backgroundColor: colors.trackBg,
    },
    moreDotsText: {
      color: colors.textMuted,
      fontSize: 11,
      fontWeight: '700',
    },
    dayStripRight: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 3,
    },
    dayStripCaption: {
      color: colors.textSecondary,
      fontSize: 12,
      fontWeight: '700',
    },
    shortcutsRow: {
      flexDirection: 'row',
      gap: SPACING.sm,
    },
    shortcutCard: {
      flex: 1,
      backgroundColor: colors.surface,
      borderRadius: RADII.lg,
      borderWidth: 1,
      borderColor: colors.border,
      paddingVertical: 12,
      paddingHorizontal: 8,
      alignItems: 'center',
      gap: 6,
      ...getCardShadow(isDark),
    },
    shortcutCardDue: {
      borderColor: 'rgba(245, 158, 11, 0.45)',
    },
    shortcutIcon: {
      width: 34,
      height: 34,
      borderRadius: 12,
      alignItems: 'center',
      justifyContent: 'center',
    },
    shortcutBadgeDot: {
      position: 'absolute',
      top: 4,
      right: 4,
      width: 8,
      height: 8,
      borderRadius: 4,
      backgroundColor: colors.gold,
    },
    shortcutLabel: {
      color: colors.textPrimary,
      fontSize: 11.5,
      fontWeight: '700',
    },
    toastWrap: {
      position: 'absolute',
      left: SPACING.lg,
      right: SPACING.lg,
      bottom: 14,
      alignItems: 'center',
    },
    toast: {
      width: '100%',
      maxWidth: APP_MAX_WIDTH,
      backgroundColor: colors.surface,
      borderWidth: 1.5,
      borderColor: colors.green,
      borderRadius: RADII.md,
      paddingHorizontal: SPACING.lg,
      paddingVertical: 12,
      gap: SPACING.sm,
      ...getCardShadow(isDark),
    },
    toastRed: {
      borderColor: colors.red,
    },
    toastCyan: {
      borderColor: colors.cyan,
    },
    toastTopRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: SPACING.md,
    },
    toastText: {
      flex: 1,
      color: colors.textPrimary,
      fontSize: 13,
      fontWeight: '600',
    },
    toastUndo: {
      color: colors.greenLight,
      fontSize: 12,
      fontWeight: '900',
      letterSpacing: 0.6,
    },
    triggersWrap: {
      gap: 6,
    },
    triggersHint: {
      color: colors.textSecondary,
      fontSize: 11.5,
      fontWeight: '600',
    },
    triggersRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 6,
    },
    triggerChip: {
      backgroundColor: colors.surfaceElevated,
      borderWidth: 1,
      borderColor: colors.borderStrong,
      borderRadius: RADII.pill,
      paddingHorizontal: 10,
      paddingVertical: 5,
    },
    triggerChipText: {
      color: colors.textPrimary,
      fontSize: 11.5,
      fontWeight: '600',
    },
  });
