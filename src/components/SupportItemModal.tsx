import React, { useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { APP_MAX_WIDTH, RADII, SPACING, ThemeColors } from '@/constants/theme';
import { SaveSupportItemInput } from '@/context/AppContext';
import { useTheme, useThemedStyles } from '@/context/ThemeContext';
import { lightTap } from '@/services/haptics';
import { SupportItem, SupportScheduleType, SupportType } from '@/types/app';
import { hasLateScheduleTime, isBupropionName, isOralMedicationName } from '@/utils/calculations';

interface SupportItemModalProps {
  visible: boolean;
  editingItem?: SupportItem | null;
  initialType?: SupportType;
  onSave: (input: SaveSupportItemInput) => void;
  onDelete?: (id: string) => void;
  onClose: () => void;
}

function getTypeMeta(colors: ThemeColors): Record<
  SupportType,
  {
    label: string;
    icon: keyof typeof Ionicons.glyphMap;
    color: string;
    defaultName: string;
    defaultDosage: string;
    defaultSchedule: SupportScheduleType;
    defaultTimes: string[];
    defaultInterval: number;
    defaultReminder: boolean;
    nameSuggestions: string[];
    dosagePresets: string[];
    placeholder: string;
  }
> {
  return {
    patch: {
      label: 'Patch',
      icon: 'bandage',
      color: colors.purple,
      defaultName: 'Adesivo de Nicotina',
      defaultDosage: '21mg',
      defaultSchedule: 'fixed_times',
      defaultTimes: ['08:00'],
      defaultInterval: 24,
      defaultReminder: true,
      nameSuggestions: ['Adesivo de Nicotina', 'Nicorette Patch'],
      dosagePresets: ['21mg', '14mg', '7mg'],
      placeholder: 'Ex: Adesivo de Nicotina',
    },
    gum: {
      label: 'Chiclete',
      icon: 'happy',
      color: colors.gold,
      defaultName: 'Chiclete de Nicotina',
      defaultDosage: '2mg',
      defaultSchedule: 'as_needed',
      defaultTimes: ['09:00', '14:00', '19:00'],
      defaultInterval: 2,
      defaultReminder: false,
      nameSuggestions: ['Chiclete de Nicotina', 'Pastilha de Nicotina'],
      dosagePresets: ['2mg', '4mg'],
      placeholder: 'Ex: Chiclete de Nicotina',
    },
    medication: {
      label: 'Remédio',
      icon: 'medkit',
      color: colors.cyan,
      defaultName: 'Bupropiona',
      defaultDosage: '150mg',
      defaultSchedule: 'fixed_times',
      defaultTimes: ['08:00', '16:00'],
      defaultInterval: 12,
      defaultReminder: true,
      nameSuggestions: ['Bupropiona', 'Vareniclina', 'Nortriptilina'],
      dosagePresets: ['150mg', '1mg', '0,5mg'],
      placeholder: 'Ex: Bupropiona, Vareniclina',
    },
  };
}

const TYPE_ORDER: SupportType[] = ['patch', 'gum', 'medication'];
const COMMON_TIMES = [
  '07:00',
  '08:00',
  '09:00',
  '12:00',
  '14:00',
  '16:00',
  '18:00',
  '20:00',
  '22:00',
];

function formatHHMM(h: number, m: number): string {
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function SupportItemModal({
  visible,
  editingItem,
  initialType,
  onSave,
  onDelete,
  onClose,
}: SupportItemModalProps) {
  if (!visible) return null;

  return (
    <SupportItemForm
      key={editingItem?.id ?? initialType ?? 'new'}
      editingItem={editingItem}
      initialType={initialType}
      onSave={onSave}
      onDelete={onDelete}
      onClose={onClose}
    />
  );
}

function SupportItemForm({
  editingItem,
  initialType,
  onSave,
  onDelete,
  onClose,
}: Omit<SupportItemModalProps, 'visible'>) {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const TYPE_META = getTypeMeta(colors);
  const startType: SupportType = editingItem?.type ?? initialType ?? 'patch';
  const startMeta = TYPE_META[startType];

  const [type, setType] = useState<SupportType>(startType);
  const [name, setName] = useState(
    editingItem ? editingItem.name : initialType ? startMeta.defaultName : ''
  );
  const [dosage, setDosage] = useState(editingItem?.dosage ?? startMeta.defaultDosage);
  const [scheduleType, setScheduleType] = useState<SupportScheduleType>(
    editingItem?.scheduleType ?? startMeta.defaultSchedule
  );
  const [fixedTimes, setFixedTimes] = useState<string[]>(
    editingItem
      ? editingItem.fixedTimes.length > 0
        ? editingItem.fixedTimes
        : startMeta.defaultTimes
      : startMeta.defaultTimes
  );
  const [intervalHours, setIntervalHours] = useState(
    editingItem?.intervalHours || startMeta.defaultInterval
  );
  const [reminderEnabled, setReminderEnabled] = useState(
    editingItem?.reminderEnabled ?? startMeta.defaultReminder
  );
  const [notes, setNotes] = useState(editingItem?.notes ?? '');
  const [showNotes, setShowNotes] = useState(Boolean(editingItem?.notes));
  const [showCustomTime, setShowCustomTime] = useState(false);
  const [customHour, setCustomHour] = useState(10);
  const [customMinute, setCustomMinute] = useState(0);
  const [nameError, setNameError] = useState('');

  const activeMeta = TYPE_META[type];
  const customOnlyTimes = fixedTimes.filter((t) => !COMMON_TIMES.includes(t));
  const showBupropionWarning =
    isBupropionName(name) &&
    scheduleType === 'fixed_times' &&
    hasLateScheduleTime(fixedTimes);

  const handleSelectType = (nextType: SupportType) => {
    void lightTap();
    const prevDefaultName = TYPE_META[type].defaultName;
    const nextMeta = TYPE_META[nextType];
    setType(nextType);

    if (!editingItem) {
      if (!name.trim() || name === prevDefaultName) {
        setName(nextMeta.defaultName);
      }
      setDosage(nextMeta.defaultDosage);
      setScheduleType(nextMeta.defaultSchedule);
      setFixedTimes(nextMeta.defaultTimes);
      setIntervalHours(nextMeta.defaultInterval);
      setReminderEnabled(nextMeta.defaultReminder);
    }
  };

  const handleToggleTime = (time: string) => {
    void lightTap();
    setFixedTimes((prev) => {
      if (prev.includes(time)) {
        if (prev.length <= 1) return prev;
        return prev.filter((t) => t !== time);
      }
      return [...prev, time].sort();
    });
  };

  const handleAddCustomTime = () => {
    void lightTap();
    const formatted = formatHHMM(customHour, customMinute);
    if (!fixedTimes.includes(formatted)) {
      setFixedTimes((prev) => [...prev, formatted].sort());
    }
    setShowCustomTime(false);
  };

  const handleSave = () => {
    if (!name.trim()) {
      setNameError('Digite ou escolha um nome acima.');
      return;
    }

    onSave({
      id: editingItem?.id,
      name: name.trim(),
      type,
      dosage: dosage.trim(),
      scheduleType,
      fixedTimes: scheduleType === 'fixed_times' ? fixedTimes : [],
      intervalHours: scheduleType === 'interval' ? Math.max(1, intervalHours) : 4,
      reminderEnabled: scheduleType === 'as_needed' ? false : reminderEnabled,
      notes: notes.trim() || undefined,
    });
    onClose();
  };

  const [confirmingDelete, setConfirmingDelete] = useState(false);

  const handleConfirmDelete = () => {
    if (!editingItem || !onDelete) return;
    if (!confirmingDelete) {
      void lightTap();
      setConfirmingDelete(true);
      return;
    }
    onDelete(editingItem.id);
    setConfirmingDelete(false);
    onClose();
  };

  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.backdrop}
      >
        <Pressable style={styles.backdropDismiss} onPress={onClose} />
        <View style={styles.sheet}>
          <View style={styles.dragHandle} />
          <View style={styles.sheetHeader}>
            <Text style={styles.sheetTitle}>
              {editingItem ? 'Editar apoio' : 'Adicionar apoio'}
            </Text>
            <Pressable onPress={onClose} style={styles.closeBtn} hitSlop={10}>
              <Ionicons name="close" size={20} color={colors.textSecondary} />
            </Pressable>
          </View>

          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.scrollContent}
            keyboardShouldPersistTaps="handled"
          >
            {/* Type selector (locked when editing) */}
            {editingItem ? (
              <View style={styles.lockedTypeBadge}>
                <Ionicons
                  name={activeMeta.icon}
                  size={18}
                  color={activeMeta.color}
                />
                <Text style={styles.lockedTypeText}>
                  Categoria: {activeMeta.label}
                </Text>
              </View>
            ) : (
              <View style={styles.typeRow}>
                {TYPE_ORDER.map((t) => {
                  const opt = TYPE_META[t];
                  const selected = t === type;
                  return (
                    <Pressable
                      key={t}
                      onPress={() => handleSelectType(t)}
                      style={[
                        styles.typePill,
                        selected && {
                          backgroundColor: `${opt.color}22`,
                          borderColor: opt.color,
                        },
                      ]}
                    >
                      <Ionicons
                        name={opt.icon}
                        size={18}
                        color={selected ? opt.color : colors.textSecondary}
                      />
                      <Text
                        style={[
                          styles.typePillText,
                          selected && { color: colors.textPrimary },
                        ]}
                      >
                        {opt.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            )}

            {/* Name + quick suggestions */}
            <View style={styles.section}>
              <Text style={styles.fieldLabel}>Nome</Text>
              <TextInput
                value={name}
                onChangeText={(v) => {
                  setName(v);
                  if (nameError) setNameError('');
                  if (!editingItem && isOralMedicationName(v) && type !== 'medication') {
                    const med = TYPE_META.medication;
                    setType('medication');
                    setScheduleType('fixed_times');
                    setFixedTimes(med.defaultTimes);
                    setReminderEnabled(true);
                  }
                }}
                placeholder={activeMeta.placeholder}
                placeholderTextColor={colors.textMuted}
                style={styles.input}
              />
              {nameError ? <Text style={styles.errorText}>{nameError}</Text> : null}
              <View style={styles.chipsRow}>
                {activeMeta.nameSuggestions.map((s) => (
                  <Pressable
                    key={s}
                    onPress={() => {
                      void lightTap();
                      setName(s);
                      setNameError('');
                    }}
                    style={[styles.chip, name === s && styles.chipActive]}
                  >
                    <Text style={[styles.chipText, name === s && styles.chipTextActive]}>
                      {s}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </View>

            {/* Dosage */}
            <View style={styles.section}>
              <Text style={styles.fieldLabel}>Dosagem</Text>
              <View style={styles.chipsRow}>
                {activeMeta.dosagePresets.map((preset) => (
                  <Pressable
                    key={preset}
                    onPress={() => {
                      void lightTap();
                      setDosage(preset);
                    }}
                    style={[styles.chip, dosage === preset && styles.chipActive]}
                  >
                    <Text
                      style={[
                        styles.chipText,
                        dosage === preset && styles.chipTextActive,
                      ]}
                    >
                      {preset}
                    </Text>
                  </Pressable>
                ))}
                <TextInput
                  value={dosage}
                  onChangeText={setDosage}
                  placeholder="Outra"
                  placeholderTextColor={colors.textMuted}
                  style={styles.inlineDosageInput}
                />
              </View>
            </View>

            {/* Schedule */}
            <View style={styles.section}>
              <Text style={styles.fieldLabel}>Quando usar?</Text>
              <View style={styles.segmentRow}>
                {type === 'gum' ? (
                  <Pressable
                    onPress={() => {
                      void lightTap();
                      setScheduleType('as_needed');
                    }}
                    style={[
                      styles.segmentBtn,
                      scheduleType === 'as_needed' && styles.segmentBtnActive,
                    ]}
                  >
                    <Text
                      style={[
                        styles.segmentText,
                        scheduleType === 'as_needed' && styles.segmentTextActive,
                      ]}
                      numberOfLines={1}
                    >
                      Quando precisar
                    </Text>
                  </Pressable>
                ) : (
                  <Pressable
                    onPress={() => {
                      void lightTap();
                      if (scheduleType === 'as_needed' && !editingItem) {
                        setReminderEnabled(true);
                      }
                      setScheduleType('fixed_times');
                    }}
                    style={[
                      styles.segmentBtn,
                      scheduleType === 'fixed_times' && styles.segmentBtnActive,
                    ]}
                  >
                    <Text
                      style={[
                        styles.segmentText,
                        scheduleType === 'fixed_times' && styles.segmentTextActive,
                      ]}
                      numberOfLines={1}
                    >
                      Horários fixos
                    </Text>
                  </Pressable>
                )}
                <Pressable
                  onPress={() => {
                    void lightTap();
                    if (scheduleType === 'as_needed' && !editingItem) {
                      setReminderEnabled(true);
                    }
                    setScheduleType('interval');
                  }}
                  style={[
                    styles.segmentBtn,
                    scheduleType === 'interval' && styles.segmentBtnActive,
                  ]}
                >
                  <Text
                    style={[
                      styles.segmentText,
                      scheduleType === 'interval' && styles.segmentTextActive,
                    ]}
                    numberOfLines={1}
                  >
                    A cada Xh
                  </Text>
                </Pressable>
              </View>

              {scheduleType === 'as_needed' ? (
                <View style={styles.asNeededBox}>
                  <Ionicons name="flash-outline" size={18} color={colors.gold} />
                  <Text style={styles.asNeededText}>
                    Sem horário fixo — registre com 1 toque sempre que bater a fissura.
                  </Text>
                </View>
              ) : scheduleType === 'fixed_times' ? (
                <View style={styles.scheduleBox}>
                  <View style={styles.timesGrid}>
                    {COMMON_TIMES.map((t) => {
                      const active = fixedTimes.includes(t);
                      return (
                        <Pressable
                          key={t}
                          onPress={() => handleToggleTime(t)}
                          style={[styles.timePill, active && styles.timePillActive]}
                        >
                          <Text
                            style={[
                              styles.timePillText,
                              active && styles.timePillTextActive,
                            ]}
                          >
                            {t}
                          </Text>
                        </Pressable>
                      );
                    })}
                    {customOnlyTimes.map((t) => (
                      <Pressable
                        key={t}
                        onPress={() => handleToggleTime(t)}
                        style={[styles.timePill, styles.timePillActive]}
                      >
                        <Text style={[styles.timePillText, styles.timePillTextActive]}>
                          {t} ×
                        </Text>
                      </Pressable>
                    ))}
                  </View>

                  {!showCustomTime ? (
                    <Pressable
                      onPress={() => setShowCustomTime(true)}
                      style={styles.customToggleBtn}
                    >
                      <Ionicons name="add-circle-outline" size={16} color={colors.cyan} />
                      <Text style={styles.customToggleText}>Outro horário</Text>
                    </Pressable>
                  ) : (
                    <View style={styles.customPickerRow}>
                      <View style={styles.miniStepper}>
                        <Pressable
                          onPress={() => setCustomHour((h) => (h + 23) % 24)}
                          style={styles.miniBtn}
                        >
                          <Ionicons name="remove" size={16} color={colors.textPrimary} />
                        </Pressable>
                        <Text style={styles.miniVal}>
                          {String(customHour).padStart(2, '0')}h
                        </Text>
                        <Pressable
                          onPress={() => setCustomHour((h) => (h + 1) % 24)}
                          style={styles.miniBtn}
                        >
                          <Ionicons name="add" size={16} color={colors.textPrimary} />
                        </Pressable>
                      </View>

                      <View style={styles.miniStepper}>
                        <Pressable
                          onPress={() => setCustomMinute((m) => (m + 45) % 60)}
                          style={styles.miniBtn}
                        >
                          <Ionicons name="remove" size={16} color={colors.textPrimary} />
                        </Pressable>
                        <Text style={styles.miniVal}>
                          {String(customMinute).padStart(2, '0')}m
                        </Text>
                        <Pressable
                          onPress={() => setCustomMinute((m) => (m + 15) % 60)}
                          style={styles.miniBtn}
                        >
                          <Ionicons name="add" size={16} color={colors.textPrimary} />
                        </Pressable>
                      </View>

                      <Pressable onPress={handleAddCustomTime} style={styles.confirmTimeBtn}>
                        <Text style={styles.confirmTimeText}>Usar</Text>
                      </Pressable>
                    </View>
                  )}
                </View>
              ) : (
                <View style={styles.scheduleBox}>
                  <View style={styles.chipsRow}>
                    {[2, 4, 6, 8, 12, 24].map((h) => (
                      <Pressable
                        key={h}
                        onPress={() => {
                          void lightTap();
                          setIntervalHours(h);
                        }}
                        style={[
                          styles.timePill,
                          intervalHours === h && styles.timePillActive,
                        ]}
                      >
                        <Text
                          style={[
                            styles.timePillText,
                            intervalHours === h && styles.timePillTextActive,
                          ]}
                        >
                          {h}h
                        </Text>
                      </Pressable>
                    ))}
                  </View>
                  <View style={styles.intervalRow}>
                    <Text style={styles.intervalLabel}>Ajuste fino</Text>
                    <View style={styles.miniStepper}>
                      <Pressable
                        onPress={() => setIntervalHours((h) => Math.max(1, h - 1))}
                        style={styles.miniBtn}
                      >
                        <Ionicons name="remove" size={16} color={colors.textPrimary} />
                      </Pressable>
                      <Text style={styles.intervalValue}>{intervalHours}h</Text>
                      <Pressable
                        onPress={() => setIntervalHours((h) => Math.min(48, h + 1))}
                        style={styles.miniBtn}
                      >
                        <Ionicons name="add" size={16} color={colors.textPrimary} />
                      </Pressable>
                    </View>
                  </View>
                </View>
              )}

              {showBupropionWarning ? (
                <View style={styles.warningBanner}>
                  <Ionicons name="moon-outline" size={18} color={colors.gold} />
                  <Text style={styles.warningText}>
                    Atenção com o sono: não é recomendado tomar Bupropiona após as 18h, pois pode causar dificuldade para dormir. Se possível, prefira horários mais cedo.
                  </Text>
                </View>
              ) : null}
            </View>

            {/* Reminder Switch (hidden for as_needed) */}
            {scheduleType !== 'as_needed' ? (
              <View style={styles.switchRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.switchTitle}>Notificação no celular</Text>
                  <Text style={styles.switchSub}>
                    Avisar automaticamente nos horários acima
                  </Text>
                </View>
                <Switch
                  value={reminderEnabled}
                  onValueChange={setReminderEnabled}
                  trackColor={{ false: colors.trackBg, true: colors.greenDark }}
                  thumbColor={reminderEnabled ? colors.greenLight : colors.textMuted}
                />
              </View>
            ) : null}

            {/* Optional Notes */}
            {!showNotes ? (
              <Pressable
                onPress={() => setShowNotes(true)}
                style={styles.customToggleBtn}
              >
                <Ionicons name="document-text-outline" size={16} color={colors.textSecondary} />
                <Text style={styles.notesToggleText}>Adicionar observação (opcional)</Text>
              </Pressable>
            ) : (
              <TextInput
                value={notes}
                onChangeText={setNotes}
                placeholder="Ex: Aplicar em pele limpa e seca"
                placeholderTextColor={colors.textMuted}
                style={styles.input}
              />
            )}

            <Pressable onPress={handleSave} style={styles.saveBtn}>
              <Text style={styles.saveBtnText}>
                {editingItem ? 'Salvar alterações' : 'Salvar apoio'}
              </Text>
            </Pressable>

            {editingItem && onDelete ? (
              confirmingDelete ? (
                <View style={styles.confirmDeleteBox}>
                  <Text style={styles.confirmDeleteTitle}>
                    Excluir &quot;{editingItem.name}&quot; do seu Apoio?
                  </Text>
                  <View style={styles.confirmDeleteActions}>
                    <Pressable
                      onPress={() => setConfirmingDelete(false)}
                      style={[styles.confirmDeleteBtn, styles.cancelDeleteBtn]}
                    >
                      <Text style={styles.cancelDeleteText}>Cancelar</Text>
                    </Pressable>
                    <Pressable
                      onPress={handleConfirmDelete}
                      style={[styles.confirmDeleteBtn, styles.doDeleteBtn]}
                    >
                      <Text style={styles.doDeleteText}>Confirmar exclusão</Text>
                    </Pressable>
                  </View>
                </View>
              ) : (
                <Pressable onPress={handleConfirmDelete} style={styles.deleteBtn}>
                  <Ionicons name="trash-outline" size={16} color={colors.redLight} />
                  <Text style={styles.deleteBtnText}>Excluir este item</Text>
                </Pressable>
              )
            ) : null}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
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
  backdropDismiss: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  },
  sheet: {
    width: '100%',
    maxWidth: APP_MAX_WIDTH,
    backgroundColor: colors.surface,
    borderTopLeftRadius: RADII.xl,
    borderTopRightRadius: RADII.xl,
    borderTopWidth: 1,
    borderColor: colors.borderStrong,
    maxHeight: '90%',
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
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SPACING.xl,
    paddingBottom: SPACING.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  sheetTitle: {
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
  scrollContent: {
    padding: SPACING.xl,
    paddingBottom: 40,
    gap: SPACING.lg,
  },
  typeRow: {
    flexDirection: 'row',
    gap: SPACING.sm,
  },
  lockedTypeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    alignSelf: 'flex-start',
    backgroundColor: colors.surfaceElevated,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: RADII.pill,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  lockedTypeText: {
    color: colors.textPrimary,
    fontSize: 13,
    fontWeight: '700',
  },
  typePill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 12,
    borderRadius: RADII.md,
    backgroundColor: colors.surfaceElevated,
    borderWidth: 1,
    borderColor: colors.border,
  },
  typePillText: {
    color: colors.textSecondary,
    fontSize: 13,
    fontWeight: '700',
  },
  section: {
    gap: SPACING.sm,
  },
  fieldLabel: {
    color: colors.textSecondary,
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.7,
  },
  input: {
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: RADII.md,
    paddingHorizontal: 14,
    paddingVertical: 12,
    color: colors.textPrimary,
    fontSize: 15,
  },
  errorText: {
    color: colors.redLight,
    fontSize: 12,
    fontWeight: '600',
  },
  chipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.sm,
    alignItems: 'center',
  },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: RADII.pill,
    backgroundColor: colors.surfaceElevated,
    borderWidth: 1,
    borderColor: colors.border,
  },
  chipActive: {
    backgroundColor: colors.greenSoft,
    borderColor: colors.green,
  },
  chipText: {
    color: colors.textSecondary,
    fontSize: 13,
    fontWeight: '600',
  },
  chipTextActive: {
    color: colors.greenLight,
    fontWeight: '700',
  },
  inlineDosageInput: {
    minWidth: 78,
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: RADII.pill,
    paddingHorizontal: 12,
    paddingVertical: 6,
    color: colors.textPrimary,
    fontSize: 13,
    fontWeight: '600',
    textAlign: 'center',
  },
  segmentRow: {
    flexDirection: 'row',
    backgroundColor: colors.bg,
    borderRadius: RADII.md,
    padding: 4,
    borderWidth: 1,
    borderColor: colors.border,
  },
  segmentBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: RADII.sm,
    alignItems: 'center',
  },
  segmentBtnActive: {
    backgroundColor: colors.surfaceElevated,
  },
  segmentText: {
    color: colors.textSecondary,
    fontSize: 12,
    fontWeight: '700',
  },
  segmentTextActive: {
    color: colors.textPrimary,
  },
  asNeededBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    backgroundColor: colors.bg,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: 'rgba(245, 158, 11, 0.3)',
    padding: SPACING.md,
  },
  asNeededText: {
    flex: 1,
    color: colors.textSecondary,
    fontSize: 12.5,
    lineHeight: 18,
  },
  warningBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    backgroundColor: colors.goldSoft,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: 'rgba(245, 158, 11, 0.4)',
    padding: SPACING.md,
  },
  warningText: {
    flex: 1,
    color: colors.textPrimary,
    fontSize: 12,
    lineHeight: 17,
    fontWeight: '600',
  },
  scheduleBox: {
    backgroundColor: colors.bg,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: SPACING.md,
    gap: SPACING.md,
  },
  timesGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.sm,
  },
  timePill: {
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: RADII.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  timePillActive: {
    backgroundColor: colors.greenSoft,
    borderColor: colors.green,
  },
  timePillText: {
    color: colors.textSecondary,
    fontSize: 13,
    fontWeight: '700',
  },
  timePillTextActive: {
    color: colors.greenLight,
  },
  customToggleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
    paddingVertical: 4,
  },
  customToggleText: {
    color: colors.cyan,
    fontSize: 13,
    fontWeight: '700',
  },
  notesToggleText: {
    color: colors.textSecondary,
    fontSize: 13,
    fontWeight: '600',
  },
  customPickerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.sm,
  },
  miniStepper: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  miniBtn: {
    width: 30,
    height: 30,
    borderRadius: 8,
    backgroundColor: colors.surfaceElevated,
    alignItems: 'center',
    justifyContent: 'center',
  },
  miniVal: {
    color: colors.textPrimary,
    fontSize: 14,
    fontWeight: '800',
    minWidth: 32,
    textAlign: 'center',
  },
  confirmTimeBtn: {
    backgroundColor: colors.cyan,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: RADII.md,
  },
  confirmTimeText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '800',
  },
  intervalRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  intervalLabel: {
    color: colors.textSecondary,
    fontSize: 13,
    fontWeight: '600',
  },
  intervalValue: {
    color: colors.greenLight,
    fontSize: 16,
    fontWeight: '800',
    minWidth: 36,
    textAlign: 'center',
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    backgroundColor: colors.bg,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: SPACING.md,
  },
  switchTitle: {
    color: colors.textPrimary,
    fontSize: 14,
    fontWeight: '700',
  },
  switchSub: {
    color: colors.textSecondary,
    fontSize: 12,
    marginTop: 2,
  },
  saveBtn: {
    backgroundColor: colors.green,
    borderRadius: RADII.lg,
    height: 52,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveBtnText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '800',
  },
  deleteBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
  },
  deleteBtnText: {
    color: colors.redLight,
    fontSize: 14,
    fontWeight: '700',
  },
  confirmDeleteBox: {
    backgroundColor: colors.redSoft,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: 'rgba(239, 68, 68, 0.35)',
    padding: SPACING.md,
    gap: SPACING.sm,
  },
  confirmDeleteTitle: {
    color: colors.textPrimary,
    fontSize: 13.5,
    fontWeight: '700',
    textAlign: 'center',
  },
  confirmDeleteActions: {
    flexDirection: 'row',
    gap: SPACING.sm,
  },
  confirmDeleteBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: RADII.md,
    alignItems: 'center',
  },
  cancelDeleteBtn: {
    backgroundColor: colors.surfaceElevated,
    borderWidth: 1,
    borderColor: colors.border,
  },
  doDeleteBtn: {
    backgroundColor: colors.red,
  },
  cancelDeleteText: {
    color: colors.textPrimary,
    fontSize: 13,
    fontWeight: '600',
  },
  doDeleteText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
});
