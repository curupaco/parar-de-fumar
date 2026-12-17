import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { AmbientBackdrop } from '@/components/AmbientBackdrop';
import { SupportItemModal } from '@/components/SupportItemModal';
import { COLORS, RADII, SPACING } from '@/constants/theme';
import { useApp } from '@/context/AppContext';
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

const TYPE_META: Record<
  SupportType,
  {
    label: string;
    verb: string;
    icon: keyof typeof Ionicons.glyphMap;
    color: string;
    emptyDesc: string;
  }
> = {
  patch: {
    label: 'Adesivo (Patch)',
    verb: 'Apliquei agora',
    icon: 'bandage',
    color: COLORS.purple,
    emptyDesc: '21mg, 14mg ou 7mg • 1x por dia',
  },
  gum: {
    label: 'Chiclete / Pastilha',
    verb: 'Masquei agora',
    icon: 'happy',
    color: COLORS.gold,
    emptyDesc: '2mg ou 4mg • quando bater a fissura',
  },
  medication: {
    label: 'Remédio / Tratamento',
    verb: 'Tomei agora',
    icon: 'medkit',
    color: COLORS.cyan,
    emptyDesc: 'Bupropiona, Vareniclina ou outro',
  },
};

export default function SupportScreen() {
  const {
    data,
    now,
    saveSupportItem,
    deleteSupportItem,
    toggleSupportReminder,
    logSupportDose,
  } = useApp();

  const [filter, setFilter] = useState<TypeFilter>('all');
  const [modalVisible, setModalVisible] = useState(false);
  const [editingItem, setEditingItem] = useState<SupportItem | null>(null);
  const [initialType, setInitialType] = useState<SupportType | undefined>(undefined);
  const [feedback, setFeedback] = useState<string | null>(null);

  useEffect(() => {
    if (!feedback) return;
    const timer = setTimeout(() => setFeedback(null), 3500);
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
    logSupportDose(item);
    setFeedback(`${item.name} registrado hoje!`);
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <AmbientBackdrop accent="cyan" />

      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
      >
        {/* Header */}
        <View style={styles.headerRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.screenTitle}>Apoio</Text>
            <Text style={styles.screenSub}>
              Seus remédios, patches e chicletes
            </Text>
          </View>
          {data.supportItems.length > 0 ? (
            <Pressable onPress={() => handleOpenNew()} style={styles.addBtn}>
              <Ionicons name="add" size={18} color="#FFFFFF" />
              <Text style={styles.addBtnText}>Novo</Text>
            </Pressable>
          ) : null}
        </View>

        {feedback ? (
          <View style={styles.feedbackBanner}>
            <Ionicons name="checkmark-circle" size={18} color={COLORS.greenLight} />
            <Text style={styles.feedbackText}>{feedback}</Text>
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
                      { backgroundColor: `${meta.color}22` },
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
            {/* Today's summary bar */}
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

            {/* Category filter only when 2+ types exist */}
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
            ) : null}

            {/* Clean Item Cards */}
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

              return (
                <View key={item.id} style={styles.itemCard}>
                  {/* Row 1: Identity & Edit */}
                  <View style={styles.itemHeader}>
                    <View
                      style={[
                        styles.itemIcon,
                        { backgroundColor: `${meta.color}22` },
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

                  {/* Row 2: Status & Reminder Toggle */}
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
                        <Ionicons name="flash-outline" size={14} color={COLORS.gold} />
                        <Text style={[styles.reminderText, { color: COLORS.textSecondary }]}>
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
                            item.reminderEnabled ? COLORS.greenLight : COLORS.textMuted
                          }
                        />
                        <Text
                          style={[
                            styles.reminderText,
                            item.reminderEnabled && { color: COLORS.textPrimary },
                          ]}
                        >
                          {item.reminderEnabled ? scheduleSummary : 'Sem alerta'}
                        </Text>
                      </Pressable>
                    )}
                  </View>

                  {/* Row 3: Full-width Primary Action */}
                  {showBupLate ? (
                    <View style={styles.bupWarningBox}>
                      <Ionicons name="moon-outline" size={14} color={COLORS.gold} />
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
                      <Ionicons name="checkmark-circle" size={20} color="#090D16" />
                      <Text style={styles.takeBtnText}>{meta.verb}</Text>
                    </View>
                    <Text style={styles.takeBtnCount}>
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
              <Ionicons name="add-circle-outline" size={18} color={COLORS.cyan} />
              <Text style={styles.addAnotherText}>Adicionar outro item</Text>
            </Pressable>
          </View>
        )}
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
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.md,
  },
  screenTitle: {
    color: COLORS.textPrimary,
    fontSize: 26,
    fontWeight: '900',
  },
  screenSub: {
    color: COLORS.textSecondary,
    fontSize: 13,
    marginTop: 2,
  },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: COLORS.green,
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
    backgroundColor: COLORS.greenSoft,
    borderWidth: 1,
    borderColor: COLORS.green,
    borderRadius: RADII.md,
    paddingHorizontal: SPACING.md,
    paddingVertical: 10,
  },
  feedbackText: {
    color: COLORS.textPrimary,
    fontSize: 13,
    fontWeight: '700',
  },
  emptyWrap: {
    gap: SPACING.md,
    marginTop: SPACING.sm,
  },
  emptyPrompt: {
    color: COLORS.textPrimary,
    fontSize: 17,
    fontWeight: '800',
    marginBottom: 4,
  },
  choiceCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    backgroundColor: COLORS.surface,
    borderRadius: RADII.xl,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    padding: SPACING.lg,
  },
  choiceIcon: {
    width: 48,
    height: 48,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  choiceTitle: {
    color: COLORS.textPrimary,
    fontSize: 16,
    fontWeight: '800',
  },
  choiceSub: {
    color: COLORS.textSecondary,
    fontSize: 12.5,
    marginTop: 2,
  },
  emptyTip: {
    color: COLORS.textMuted,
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
    backgroundColor: COLORS.surface,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: SPACING.md,
    paddingVertical: 10,
  },
  summaryText: {
    color: COLORS.textSecondary,
    fontSize: 13,
    fontWeight: '600',
  },
  summaryStrong: {
    color: COLORS.textPrimary,
    fontWeight: '800',
  },
  duePill: {
    backgroundColor: COLORS.goldSoft,
    borderRadius: RADII.pill,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  duePillText: {
    color: COLORS.gold,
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
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  filterChipActive: {
    backgroundColor: COLORS.cyanSoft,
    borderColor: COLORS.cyan,
  },
  filterText: {
    color: COLORS.textSecondary,
    fontSize: 13,
    fontWeight: '700',
  },
  filterTextActive: {
    color: COLORS.cyan,
  },
  itemCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADII.xl,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.lg,
    gap: SPACING.md,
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
    color: COLORS.textPrimary,
    fontSize: 16,
    fontWeight: '800',
  },
  itemDosage: {
    color: COLORS.textSecondary,
    fontWeight: '700',
  },
  itemNotes: {
    color: COLORS.textMuted,
    fontSize: 12,
    marginTop: 2,
  },
  editPill: {
    backgroundColor: COLORS.surfaceElevated,
    borderRadius: RADII.pill,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  editPillText: {
    color: COLORS.textSecondary,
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
    backgroundColor: COLORS.bg,
    borderRadius: RADII.pill,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  statusPillDue: {
    backgroundColor: COLORS.goldSoft,
  },
  statusPillText: {
    color: COLORS.textSecondary,
    fontSize: 12,
    fontWeight: '700',
  },
  statusPillTextDue: {
    color: COLORS.gold,
  },
  reminderPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: COLORS.bg,
    borderRadius: RADII.pill,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  reminderText: {
    color: COLORS.textMuted,
    fontSize: 12,
    fontWeight: '600',
  },
  bupWarningBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.goldSoft,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: 'rgba(245, 158, 11, 0.35)',
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  bupWarningText: {
    flex: 1,
    color: COLORS.gold,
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
    color: '#090D16',
    fontSize: 15,
    fontWeight: '900',
  },
  takeBtnCount: {
    color: 'rgba(9, 13, 22, 0.78)',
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
    borderColor: COLORS.borderStrong,
    borderStyle: 'dashed',
  },
  addAnotherText: {
    color: COLORS.cyan,
    fontSize: 14,
    fontWeight: '700',
  },
});
