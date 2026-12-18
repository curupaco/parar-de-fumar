import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { AmbientBackdrop } from '@/components/AmbientBackdrop';
import { ScreenHeader } from '@/components/ScreenHeader';
import { SupportItemModal } from '@/components/SupportItemModal';
import {
  APP_MAX_WIDTH,
  RADII,
  SPACING,
  ThemeColors,
  getCardShadow,
} from '@/constants/theme';
import { useApp } from '@/context/AppContext';
import { useTheme, useThemedStyles } from '@/context/ThemeContext';
import { lightTap, successCelebration } from '@/services/haptics';
import { SupportItem, SupportType } from '@/types/app';
import {
  BUPROPION_LATE_WARNING,
  getLocalDateKey,
  getSupportItemStatus,
  hasLateScheduleTime,
  isBupropionName,
  isLateHour,
} from '@/utils/calculations';

type TypeFilter = 'all' | SupportType;

function getTypeMeta(colors: ThemeColors): Record<
  SupportType,
  {
    label: string;
    verb: string;
    icon: keyof typeof Ionicons.glyphMap;
    color: string;
    emptyDesc: string;
  }
> {
  return {
    patch: {
      label: 'Adesivo (Patch)',
      verb: 'Apliquei agora',
      icon: 'bandage',
      color: colors.purple,
      emptyDesc: '21mg, 14mg ou 7mg • 1x por dia',
    },
    gum: {
      label: 'Chiclete / Pastilha',
      verb: 'Masquei agora',
      icon: 'happy',
      color: colors.gold,
      emptyDesc: '2mg ou 4mg • quando bater a fissura',
    },
    medication: {
      label: 'Remédio / Tratamento',
      verb: 'Tomei agora',
      icon: 'medkit',
      color: colors.cyan,
      emptyDesc: 'Bupropiona, Vareniclina ou outro',
    },
  };
}

export default function SupportScreen() {
  const {
    data,
    now,
    saveSupportItem,
    deleteSupportItem,
    toggleSupportReminder,
    logSupportDose,
    deleteSupportDoseLog,
  } = useApp();

  const { colors, isDark } = useTheme();
  const styles = useThemedStyles(createStyles);
  const TYPE_META = useMemo(() => getTypeMeta(colors), [colors]);

  const [filter, setFilter] = useState<TypeFilter>('all');
  const [modalVisible, setModalVisible] = useState(false);
  const [editingItem, setEditingItem] = useState<SupportItem | null>(null);
  const [initialType, setInitialType] = useState<SupportType | undefined>(undefined);
  const [feedback, setFeedback] = useState<{ text: string; doseId: string } | null>(null);

  useEffect(() => {
    if (!feedback) return;
    const timer = setTimeout(() => setFeedback(null), 5000);
    return () => clearTimeout(timer);
  }, [feedback]);

  const todayKey = getLocalDateKey(now);

  const distinctTypesCount = useMemo(
    () => new Set(data.supportItems.map((i) => i.type)).size,
    [data.supportItems]
  );

  const effectiveFilter = distinctTypesCount > 1 ? filter : 'all';

  const filteredItems = useMemo(() => {
    if (effectiveFilter === 'all') return data.supportItems;
    return data.supportItems.filter((item) => item.type === effectiveFilter);
  }, [data.supportItems, effectiveFilter]);

  const summary = useMemo(() => {
    const dosesToday = data.supportDoseLogs.filter((l) => l.dateKey === todayKey).length;
    const dueCount = data.supportItems.filter(
      (item) => getSupportItemStatus(item, data.supportDoseLogs, now).isDueNow
    ).length;
    return { dosesToday, dueCount };
  }, [data.supportDoseLogs, data.supportItems, todayKey, now]);

  const handleOpenNew = (presetType?: SupportType) => {
    void lightTap();
    setEditingItem(null);
    setInitialType(presetType);
    setModalVisible(true);
  };

  const handleOpenEdit = (item: SupportItem) => {
    void lightTap();
    setEditingItem(item);
    setInitialType(undefined);
    setModalVisible(true);
  };

  const handleTakeDose = (item: SupportItem) => {
    void successCelebration();
    const doseId = logSupportDose(item);
    setFeedback({ text: `${item.name} registrado hoje!`, doseId });
  };

  const handleUndoDose = () => {
    if (!feedback) return;
    void lightTap();
    deleteSupportDoseLog(feedback.doseId);
    setFeedback(null);
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <AmbientBackdrop accent="cyan" />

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
            title="Apoio"
            subtitle="Seus remédios, patches e chicletes"
            rightSlot={
              data.supportItems.length > 0 ? (
                <Pressable onPress={() => handleOpenNew()} style={styles.addBtn}>
                  <Ionicons name="add" size={18} color="#FFFFFF" />
                  <Text style={styles.addBtnText}>Novo</Text>
                </Pressable>
              ) : undefined
            }
          />

          {feedback ? (
            <View style={styles.feedbackBanner}>
              <Ionicons name="checkmark-circle" size={18} color={colors.greenLight} />
              <Text style={styles.feedbackText}>{feedback.text}</Text>
              <Pressable onPress={handleUndoDose} hitSlop={8}>
                <Text style={styles.feedbackUndo}>DESFAZER</Text>
              </Pressable>
            </View>
          ) : null}

          {data.supportItems.length === 0 ? (
            <View style={styles.emptyWrap}>
              <Text style={styles.emptyPrompt}>
                O que você está usando para ajudar a parar?
              </Text>

              {(['patch', 'gum', 'medication'] as const).map((t) => {
                const meta = TYPE_META[t];
                return (
                  <Pressable
                    key={t}
                    onPress={() => handleOpenNew(t)}
                    style={({ pressed }) => [
                      styles.choiceCard,
                      pressed && { opacity: 0.9, transform: [{ scale: 0.99 }] },
                    ]}
                  >
                    <View
                      style={[
                        styles.choiceIcon,
                        { backgroundColor: `${meta.color}20` },
                      ]}
                    >
                      <Ionicons name={meta.icon} size={24} color={meta.color} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.choiceTitle}>{meta.label}</Text>
                      <Text style={styles.choiceSub}>{meta.emptyDesc}</Text>
                    </View>
                    <Ionicons name="add-circle" size={26} color={meta.color} />
                  </Pressable>
                );
              })}

              <Text style={styles.emptyTip}>
                Você recebe lembretes no celular e registra cada uso em 1 toque.
              </Text>
            </View>
          ) : (
            <View style={styles.listWrap}>
              <View style={styles.summaryBar}>
                <Text style={styles.summaryText}>
                  Hoje: <Text style={styles.summaryStrong}>{summary.dosesToday}</Text>{' '}
                  {summary.dosesToday === 1 ? 'uso registrado' : 'usos registrados'}
                </Text>
                {summary.dueCount > 0 ? (
                  <View style={styles.duePill}>
                    <Text style={styles.duePillText}>
                      {summary.dueCount}{' '}
                      {summary.dueCount === 1 ? 'pendente' : 'pendentes'}
                    </Text>
                  </View>
                ) : null}
              </View>

              {distinctTypesCount > 1 ? (
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.filterRow}
                >
                  {(
                    [
                      { key: 'all', label: 'Todos' },
                      { key: 'patch', label: 'Patches' },
                      { key: 'gum', label: 'Chicletes' },
                      { key: 'medication', label: 'Remédios' },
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
              ) : null}

              {filteredItems.map((item) => {
                const meta = TYPE_META[item.type];
                const status = getSupportItemStatus(item, data.supportDoseLogs, now);
                const scheduleSummary =
                  item.scheduleType === 'fixed_times'
                    ? item.fixedTimes.join(', ')
                    : `a cada ${item.intervalHours}h`;
                const showBupLate =
                  isBupropionName(item.name) &&
                  ((item.scheduleType === 'fixed_times' &&
                    hasLateScheduleTime(item.fixedTimes)) ||
                    isLateHour(now));

                const btnTextColor =
                  item.type === 'patch' || !isDark ? '#FFFFFF' : '#090D16';
                const btnCountColor =
                  item.type === 'patch' || !isDark
                    ? 'rgba(255, 255, 255, 0.88)'
                    : 'rgba(9, 13, 22, 0.78)';

                return (
                  <View key={item.id} style={styles.itemCard}>
                    <View style={styles.itemHeader}>
                      <View
                        style={[
                          styles.itemIcon,
                          { backgroundColor: `${meta.color}20` },
                        ]}
                      >
                        <Ionicons name={meta.icon} size={22} color={meta.color} />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.itemName}>
                          {item.name}
                          {item.dosage ? (
                            <Text style={styles.itemDosage}> • {item.dosage}</Text>
                          ) : null}
                        </Text>
                        {item.notes ? (
                          <Text style={styles.itemNotes} numberOfLines={1}>
                            {item.notes}
                          </Text>
                        ) : null}
                      </View>
                      <Pressable
                        onPress={() => handleOpenEdit(item)}
                        hitSlop={8}
                        style={styles.editPill}
                      >
                        <Text style={styles.editPillText}>Editar</Text>
                      </Pressable>
                    </View>

                    <View style={styles.metaRow}>
                      <View
                        style={[
                          styles.statusPill,
                          status.isDueNow && styles.statusPillDue,
                        ]}
                      >
                        <Text
                          style={[
                            styles.statusPillText,
                            status.isDueNow && styles.statusPillTextDue,
                          ]}
                        >
                          {status.statusLabel}
                        </Text>
                      </View>

                      {item.scheduleType === 'as_needed' ? (
                        <View style={styles.reminderPill}>
                          <Ionicons name="flash-outline" size={14} color={colors.gold} />
                          <Text style={[styles.reminderText, { color: colors.textSecondary }]}>
                            Sob demanda
                          </Text>
                        </View>
                      ) : (
                        <Pressable
                          onPress={() => {
                            void lightTap();
                            toggleSupportReminder(item.id);
                          }}
                          style={styles.reminderPill}
                        >
                          <Ionicons
                            name={
                              item.reminderEnabled
                                ? 'notifications'
                                : 'notifications-off-outline'
                            }
                            size={14}
                            color={
                              item.reminderEnabled ? colors.greenLight : colors.textMuted
                            }
                          />
                          <Text
                            style={[
                              styles.reminderText,
                              item.reminderEnabled && { color: colors.textPrimary },
                            ]}
                          >
                            {item.reminderEnabled ? scheduleSummary : 'Sem alerta'}
                          </Text>
                        </Pressable>
                      )}
                    </View>

                    {showBupLate ? (
                      <View style={styles.bupWarningBox}>
                        <Ionicons name="moon-outline" size={14} color={colors.gold} />
                        <Text style={styles.bupWarningText}>
                          {BUPROPION_LATE_WARNING}
                        </Text>
                      </View>
                    ) : null}

                    <Pressable
                      onPress={() => handleTakeDose(item)}
                      style={({ pressed }) => [
                        styles.takeBtn,
                        { backgroundColor: meta.color },
                        pressed && { opacity: 0.88, transform: [{ scale: 0.99 }] },
                      ]}
                    >
                      <View style={styles.takeBtnLeft}>
                        <Ionicons name="checkmark-circle" size={20} color={btnTextColor} />
                        <Text style={[styles.takeBtnText, { color: btnTextColor }]}>
                          {meta.verb}
                        </Text>
                      </View>
                      <Text style={[styles.takeBtnCount, { color: btnCountColor }]}>
                        Hoje: {status.takenTodayCount}x
                      </Text>
                    </Pressable>
                  </View>
                );
              })}

              <Pressable
                onPress={() => handleOpenNew()}
                style={styles.addAnotherBtn}
              >
                <Ionicons name="add-circle-outline" size={18} color={colors.cyan} />
                <Text style={styles.addAnotherText}>Adicionar outro item</Text>
              </Pressable>
            </View>
          )}
        </View>
      </ScrollView>

      <SupportItemModal
        visible={modalVisible}
        editingItem={editingItem}
        initialType={initialType}
        onSave={saveSupportItem}
        onDelete={deleteSupportItem}
        onClose={() => setModalVisible(false)}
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
    addBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      backgroundColor: colors.green,
      paddingHorizontal: 14,
      paddingVertical: 9,
      borderRadius: RADII.pill,
    },
    addBtnText: {
      color: '#FFFFFF',
      fontSize: 13,
      fontWeight: '800',
    },
    feedbackBanner: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: SPACING.sm,
      backgroundColor: colors.greenSoft,
      borderWidth: 1,
      borderColor: colors.green,
      borderRadius: RADII.md,
      paddingHorizontal: SPACING.md,
      paddingVertical: 10,
    },
    feedbackText: {
      flex: 1,
      color: colors.textPrimary,
      fontSize: 13,
      fontWeight: '700',
    },
    feedbackUndo: {
      color: colors.greenLight,
      fontSize: 12,
      fontWeight: '900',
      letterSpacing: 0.5,
    },
    emptyWrap: {
      gap: SPACING.md,
      marginTop: SPACING.xs,
    },
    emptyPrompt: {
      color: colors.textPrimary,
      fontSize: 17,
      fontWeight: '800',
      marginBottom: 4,
    },
    choiceCard: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: SPACING.md,
      backgroundColor: colors.surface,
      borderRadius: RADII.xl,
      borderWidth: 1,
      borderColor: colors.borderStrong,
      padding: SPACING.lg,
      ...getCardShadow(isDark),
    },
    choiceIcon: {
      width: 48,
      height: 48,
      borderRadius: 16,
      alignItems: 'center',
      justifyContent: 'center',
    },
    choiceTitle: {
      color: colors.textPrimary,
      fontSize: 16,
      fontWeight: '800',
    },
    choiceSub: {
      color: colors.textSecondary,
      fontSize: 12.5,
      marginTop: 2,
    },
    emptyTip: {
      color: colors.textMuted,
      fontSize: 12.5,
      textAlign: 'center',
      marginTop: SPACING.sm,
    },
    listWrap: {
      gap: SPACING.md,
    },
    summaryBar: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      backgroundColor: colors.surface,
      borderRadius: RADII.md,
      borderWidth: 1,
      borderColor: colors.border,
      paddingHorizontal: SPACING.md,
      paddingVertical: 10,
      ...getCardShadow(isDark),
    },
    summaryText: {
      color: colors.textSecondary,
      fontSize: 13,
      fontWeight: '600',
    },
    summaryStrong: {
      color: colors.textPrimary,
      fontWeight: '800',
    },
    duePill: {
      backgroundColor: colors.goldSoft,
      borderRadius: RADII.pill,
      paddingHorizontal: 10,
      paddingVertical: 3,
    },
    duePillText: {
      color: colors.gold,
      fontSize: 11,
      fontWeight: '800',
    },
    filterRow: {
      flexDirection: 'row',
      gap: SPACING.sm,
    },
    filterChip: {
      paddingHorizontal: 14,
      paddingVertical: 7,
      borderRadius: RADII.pill,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
    },
    filterChipActive: {
      backgroundColor: colors.cyanSoft,
      borderColor: colors.cyan,
    },
    filterText: {
      color: colors.textSecondary,
      fontSize: 13,
      fontWeight: '700',
    },
    filterTextActive: {
      color: colors.cyan,
    },
    itemCard: {
      backgroundColor: colors.surface,
      borderRadius: RADII.xl,
      borderWidth: 1,
      borderColor: colors.border,
      padding: SPACING.lg,
      gap: SPACING.md,
      ...getCardShadow(isDark),
    },
    itemHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: SPACING.md,
    },
    itemIcon: {
      width: 44,
      height: 44,
      borderRadius: 14,
      alignItems: 'center',
      justifyContent: 'center',
    },
    itemName: {
      color: colors.textPrimary,
      fontSize: 16,
      fontWeight: '800',
    },
    itemDosage: {
      color: colors.textSecondary,
      fontWeight: '700',
    },
    itemNotes: {
      color: colors.textMuted,
      fontSize: 12,
      marginTop: 2,
    },
    editPill: {
      backgroundColor: colors.surfaceElevated,
      borderRadius: RADII.pill,
      paddingHorizontal: 12,
      paddingVertical: 6,
    },
    editPillText: {
      color: colors.textSecondary,
      fontSize: 12,
      fontWeight: '700',
    },
    metaRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: SPACING.sm,
      flexWrap: 'wrap',
    },
    statusPill: {
      backgroundColor: colors.surfaceElevated,
      borderRadius: RADII.pill,
      paddingHorizontal: 10,
      paddingVertical: 5,
    },
    statusPillDue: {
      backgroundColor: colors.goldSoft,
    },
    statusPillText: {
      color: colors.textSecondary,
      fontSize: 12,
      fontWeight: '700',
    },
    statusPillTextDue: {
      color: colors.gold,
    },
    reminderPill: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      backgroundColor: colors.surfaceElevated,
      borderRadius: RADII.pill,
      paddingHorizontal: 10,
      paddingVertical: 5,
    },
    reminderText: {
      color: colors.textMuted,
      fontSize: 12,
      fontWeight: '600',
    },
    bupWarningBox: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      backgroundColor: colors.goldSoft,
      borderRadius: RADII.md,
      borderWidth: 1,
      borderColor: 'rgba(245, 158, 11, 0.35)',
      paddingHorizontal: 10,
      paddingVertical: 7,
    },
    bupWarningText: {
      flex: 1,
      color: colors.gold,
      fontSize: 11.5,
      fontWeight: '700',
      lineHeight: 16,
    },
    takeBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: 16,
      paddingVertical: 13,
      borderRadius: RADII.lg,
    },
    takeBtnLeft: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
    },
    takeBtnText: {
      fontSize: 15,
      fontWeight: '900',
    },
    takeBtnCount: {
      fontSize: 12,
      fontWeight: '800',
    },
    addAnotherBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
      paddingVertical: 14,
      borderRadius: RADII.lg,
      borderWidth: 1,
      borderColor: colors.borderStrong,
      borderStyle: 'dashed',
    },
    addAnotherText: {
      color: colors.cyan,
      fontSize: 14,
      fontWeight: '700',
    },
  });
