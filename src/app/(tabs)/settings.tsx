import React, { useEffect, useState } from 'react';
import {
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { AmbientBackdrop } from '@/components/AmbientBackdrop';
import { ConfirmModal } from '@/components/ConfirmModal';
import { ScreenHeader } from '@/components/ScreenHeader';
import { SegmentedControl } from '@/components/SegmentedControl';
import { StepperField } from '@/components/StepperField';
import {
  APP_MAX_WIDTH,
  RADII,
  SPACING,
  ThemeColors,
  getCardShadow,
} from '@/constants/theme';
import { useApp } from '@/context/AppContext';
import { useTheme, useThemedStyles } from '@/context/ThemeContext';
import { exportBackupFile, pickAndParseBackupFile } from '@/services/backup';
import { lightTap, successCelebration } from '@/services/haptics';
import {
  getNotificationPermissionStatus,
  requestNotificationPermissions,
  sendTestNotification,
  syncCigaretteNotification,
  syncMedicationNotifications,
} from '@/services/notifications';
import {
  getWebPushStatus,
  sendWebPushTestNotification,
  WebPushStatus,
} from '@/services/webPush';
import { formatInterval, getIntervalMinutes } from '@/utils/calculations';

export default function SettingsScreen() {
  const { data, smokingStatus, updateProfile, restoreBackupData, resetAllData } = useApp();
  const { mode, colors, setThemeMode } = useTheme();
  const styles = useThemedStyles(createStyles);
  const router = useRouter();

  const [editingPrice, setEditingPrice] = useState<string | null>(null);
  const [permStatus, setPermStatus] = useState<'granted' | 'denied' | 'undetermined' | 'web'>('undetermined');
  const [webPushStatus, setWebPushStatus] = useState<WebPushStatus>('unsupported');
  const [dialog, setDialog] = useState<{
    title: string;
    message: string;
    confirmLabel?: string;
    cancelLabel?: string | null;
    destructive?: boolean;
    onConfirm?: () => void;
  } | null>(null);

  useEffect(() => {
    void getNotificationPermissionStatus().then(setPermStatus);
    if (Platform.OS === 'web') {
      void getWebPushStatus(true).then(setWebPushStatus);
    }
  }, []);

  const intervalMinutes = getIntervalMinutes(
    data.profile.awakeHours,
    data.profile.dailyLimit
  );
  const altIntervalMinutes = getIntervalMinutes(
    data.profile.awakeHours,
    data.profile.alternativeDailyLimit
  );
  const altLabelPresets = ['Maconha', 'Erva / Flor', 'Vape / Pod', 'Alternativo'];

  const handlePackPriceChange = (text: string) => {
    setEditingPrice(text);
    const parsed = Number(text.replace(',', '.'));
    if (Number.isFinite(parsed) && parsed > 0) {
      updateProfile({ packPrice: parsed });
    }
  };

  const handleEnableNotifications = async () => {
    void lightTap();
    const granted = await requestNotificationPermissions();
    setPermStatus(granted ? 'granted' : 'denied');
    if (granted) {
      void syncMedicationNotifications(data.supportItems, data.supportDoseLogs);
      void syncCigaretteNotification(data.profile.notifyOnCigaretteReady, smokingStatus);

      if (Platform.OS === 'web') {
        const pushStatus = await getWebPushStatus(true);
        setWebPushStatus(pushStatus);
        if (pushStatus === 'ready') {
          const result = await sendWebPushTestNotification();
          if (result.status === 'scheduled') {
            setDialog({
              title: 'Teste agendado (6s) 🔔',
              message:
                'Bloqueie a tela do celular agora! O aviso em segundo plano vai chegar em cerca de 6 segundos.',
              confirmLabel: 'Entendi',
              cancelLabel: null,
            });
            return;
          }
          if (result.status === 'failed') {
            setDialog({
              title: 'Erro no Push em segundo plano',
              message: `Não foi possível agendar no servidor: ${result.reason}`,
              confirmLabel: 'Fechar',
              cancelLabel: null,
            });
            return;
          }
        }
      }

      await sendTestNotification();
    } else {
      setDialog({
        title: 'Permissão necessária',
        message: 'Libere as notificações nas configurações do navegador para receber seus lembretes.',
        confirmLabel: 'Entendi',
        cancelLabel: null,
      });
    }
  };

  const handleToggleCigaretteNotif = async (val: boolean) => {
    if (val && permStatus !== 'granted') {
      const granted = await requestNotificationPermissions();
      setPermStatus(granted ? 'granted' : 'denied');
      if (Platform.OS === 'web') {
        const pushStatus = await getWebPushStatus();
        setWebPushStatus(pushStatus);
      }
      if (!granted) return;
    }
    updateProfile({ notifyOnCigaretteReady: val });
  };

  const handleExportBackup = async () => {
    void lightTap();
    try {
      const result = await exportBackupFile(data);
      if (result === 'web_unsupported') {
        setDialog({
          title: 'Exportação indisponível',
          message: 'Não foi possível exportar o arquivo de backup neste navegador.',
          confirmLabel: 'Entendi',
          cancelLabel: null,
        });
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Não foi possível exportar o backup.';
      setDialog({
        title: 'Erro ao exportar',
        message,
        confirmLabel: 'Fechar',
        cancelLabel: null,
      });
    }
  };

  const handleImportBackup = async () => {
    void lightTap();
    try {
      const imported = await pickAndParseBackupFile();
      if (!imported) return;

      const totalLogs =
        imported.cigaretteLogs.length +
        imported.alternativeLogs.length +
        imported.resistanceLogs.length;

      setDialog({
        title: 'Restaurar backup?',
        message: `Encontramos ${totalLogs} registros e ${imported.supportItems.length} itens de apoio. Isso substituirá os dados atuais deste aparelho.`,
        confirmLabel: 'Restaurar',
        onConfirm: () => {
          restoreBackupData(imported);
          void successCelebration();
          setDialog({
            title: 'Tudo certo!',
            message: 'Seu backup foi restaurado com sucesso.',
            confirmLabel: 'Fechar',
            cancelLabel: null,
          });
        },
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Não foi possível ler o arquivo.';
      setDialog({
        title: 'Backup inválido',
        message,
        confirmLabel: 'Fechar',
        cancelLabel: null,
      });
    }
  };

  const handleResetAll = () => {
    setDialog({
      title: 'Apagar tudo?',
      message: 'Isso apagará todo o histórico de cigarros, vitórias, remédios e configurações.',
      confirmLabel: 'Apagar tudo',
      destructive: true,
      onConfirm: () => {
        setDialog(null);
        void resetAllData().then(() => {
          router.replace('/onboarding');
        });
      },
    });
  };

  const notifBadge =
    permStatus === 'granted'
      ? {
          label: webPushStatus === 'ready' ? 'Push ativo' : 'Ativas',
          color: colors.greenLight,
          bg: colors.greenSoft,
        }
      : permStatus === 'denied'
        ? { label: 'Bloqueadas', color: colors.redLight, bg: colors.redSoft }
        : { label: 'Pendente', color: colors.gold, bg: colors.goldSoft };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <AmbientBackdrop accent="green" />
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        bounces={false}
        alwaysBounceVertical={false}
        overScrollMode="never"
      >
        <View style={styles.innerContainer}>
          <ScreenHeader
            title="Ajustes"
            subtitle="Personalize sua meta, tema e alertas"
          />

          {/* Appearance */}
          <Text style={styles.sectionTitle}>APARÊNCIA</Text>
          <SegmentedControl
            value={mode}
            onChange={setThemeMode}
            options={[
              { key: 'dark', label: '🌙 Escuro' },
              { key: 'light', label: '☀️ Claro' },
            ]}
          />

          {/* Profile */}
          <Text style={styles.sectionTitle}>PERFIL</Text>
          <View style={styles.nameCard}>
            <Text style={styles.priceLabel}>Seu nome (opcional)</Text>
            <TextInput
              value={data.profile.displayName ?? ''}
              onChangeText={(text) => updateProfile({ displayName: text })}
              placeholder="Como quer ser chamado"
              placeholderTextColor={colors.textMuted}
              style={styles.nameInput}
            />
          </View>

          {/* Routine & Interval */}
          <Text style={styles.sectionTitle}>ROTINA E META DIÁRIA</Text>

          <StepperField
            label="Horas acordado por dia"
            value={data.profile.awakeHours}
            min={8}
            max={22}
            unit="h"
            onChange={(v) => updateProfile({ awakeHours: v })}
          />

          <StepperField
            label="Meta de cigarros por dia"
            value={data.profile.dailyLimit}
            min={0}
            max={40}
            unit="unid"
            onChange={(v) => updateProfile({ dailyLimit: v })}
          />

          <View style={styles.intervalBanner}>
            <Ionicons name="time-outline" size={20} color={colors.greenLight} />
            <Text style={styles.intervalBannerText}>
              {data.profile.dailyLimit > 0
                ? `Tempo calculado: ${formatInterval(intervalMinutes)} por cigarro`
                : 'Meta zero cigarros/dia ativa!'}
            </Text>
          </View>

          {/* Financial Baseline */}
          <Text style={styles.sectionTitle}>CÁLCULO DE ECONOMIA</Text>

          <StepperField
            label="Fumava antes por dia"
            value={data.profile.baselineDailyCigarettes}
            min={1}
            max={60}
            unit="unid"
            onChange={(v) => updateProfile({ baselineDailyCigarettes: v })}
          />

          <View style={styles.priceCard}>
            <Text style={styles.priceLabel}>Preço do maço (R$)</Text>
            <TextInput
              value={editingPrice ?? String(data.profile.packPrice)}
              onChangeText={handlePackPriceChange}
              onBlur={() => setEditingPrice(null)}
              keyboardType="decimal-pad"
              placeholder="12,00"
              placeholderTextColor={colors.textMuted}
              style={styles.priceInput}
            />
          </View>

          <StepperField
            label="Cigarros por maço"
            value={data.profile.cigarettesPerPack}
            min={10}
            max={30}
            unit="unid"
            onChange={(v) => updateProfile({ cigarettesPerPack: v })}
          />

          {/* Alternatives */}
          <Text style={styles.sectionTitle}>ALTERNATIVAS (OPCIONAL)</Text>

          <View style={styles.card}>
            <View style={styles.switchRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.cardTitle}>Controlar alternativas</Text>
                <Text style={styles.cardSub}>
                  Ex.: maconha, ervas ou vape — normalmente 1 a 2x/dia
                </Text>
              </View>
              <Switch
                value={data.profile.alternativesEnabled}
                onValueChange={(val) => {
                  void lightTap();
                  updateProfile({ alternativesEnabled: val });
                }}
                trackColor={{ false: colors.trackBg, true: colors.purple }}
                thumbColor={
                  data.profile.alternativesEnabled ? '#C4B5FD' : colors.textMuted
                }
              />
            </View>

            {data.profile.alternativesEnabled ? (
              <>
                <View style={styles.divider} />

                <View style={styles.altFieldWrap}>
                  <Text style={styles.altFieldLabel}>Nome na tela inicial</Text>
                  <TextInput
                    value={data.profile.alternativeLabel}
                    onChangeText={(text) =>
                      updateProfile({ alternativeLabel: text || 'Alternativo' })
                    }
                    placeholder="Ex: Maconha, Vape, Erva"
                    placeholderTextColor={colors.textMuted}
                    style={styles.altInput}
                  />
                  <View style={styles.altPresetsRow}>
                    {altLabelPresets.map((preset) => {
                      const active = data.profile.alternativeLabel === preset;
                      return (
                        <Pressable
                          key={preset}
                          onPress={() => {
                            void lightTap();
                            updateProfile({ alternativeLabel: preset });
                          }}
                          style={[
                            styles.altChip,
                            active && styles.altChipActive,
                          ]}
                        >
                          <Text
                            style={[
                              styles.altChipText,
                              active && styles.altChipTextActive,
                            ]}
                          >
                            {preset}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>

                <View style={styles.divider} />

                <View style={styles.altLimitRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.cardTitle}>Limite por dia</Text>
                    <Text style={styles.cardSub}>
                      {data.profile.alternativeDailyLimit > 1
                        ? `Intervalo: ${formatInterval(altIntervalMinutes)}`
                        : '1x por dia'}
                    </Text>
                  </View>
                  <View style={styles.miniStepper}>
                    <Pressable
                      onPress={() => {
                        void lightTap();
                        updateProfile({
                          alternativeDailyLimit: Math.max(
                            1,
                            data.profile.alternativeDailyLimit - 1
                          ),
                        });
                      }}
                      style={styles.miniBtn}
                    >
                      <Ionicons name="remove" size={18} color={colors.textPrimary} />
                    </Pressable>
                    <Text style={styles.miniVal}>
                      {data.profile.alternativeDailyLimit}
                    </Text>
                    <Pressable
                      onPress={() => {
                        void lightTap();
                        updateProfile({
                          alternativeDailyLimit: Math.min(
                            10,
                            data.profile.alternativeDailyLimit + 1
                          ),
                        });
                      }}
                      style={styles.miniBtn}
                    >
                      <Ionicons name="add" size={18} color={colors.textPrimary} />
                    </Pressable>
                  </View>
                </View>
              </>
            ) : null}
          </View>

          {/* Notifications */}
          <Text style={styles.sectionTitle}>NOTIFICAÇÕES</Text>

          <View style={styles.card}>
            <View style={styles.notifTopRow}>
              <View style={{ flex: 1, gap: 4 }}>
                <View style={styles.notifTitleRow}>
                  <Text style={styles.cardTitle}>Status das notificações</Text>
                  <View style={[styles.statusBadge, { backgroundColor: notifBadge.bg }]}>
                    <Text style={[styles.statusBadgeText, { color: notifBadge.color }]}>
                      {notifBadge.label}
                    </Text>
                  </View>
                </View>
                <Text style={styles.cardSub}>
                  {permStatus === 'granted'
                    ? Platform.OS === 'web'
                      ? webPushStatus === 'ready'
                        ? 'Push em segundo plano ativo — avisa mesmo com a tela apagada'
                        : webPushStatus === 'server_unconfigured'
                          ? 'Ativas com o app aberto (configure VAPID + QStash na Vercel para tela apagada)'
                          : 'Ativas para remédios, patches e metas'
                      : 'Ativas para remédios, patches e metas'
                    : permStatus === 'denied'
                      ? 'Bloqueadas no navegador — libere nas configurações do site'
                      : permStatus === 'web'
                        ? 'No iPhone, adicione à Tela de Início para ativar notificações'
                        : 'Toque em Ativar para liberar os avisos'}
                </Text>
              </View>
              {permStatus !== 'web' ? (
                <Pressable onPress={handleEnableNotifications} style={styles.testBtn}>
                  <Text style={styles.testBtnText}>
                    {permStatus === 'granted' ? 'Testar' : 'Ativar'}
                  </Text>
                </Pressable>
              ) : null}
            </View>

            <View style={styles.divider} />

            <View style={styles.switchRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.cardTitle}>Avisar quando ficar verde</Text>
                <Text style={styles.cardSub}>
                  Desligado por padrão para evitar gatilhos se você esqueceu de fumar.
                </Text>
              </View>
              <Switch
                value={data.profile.notifyOnCigaretteReady}
                onValueChange={handleToggleCigaretteNotif}
                trackColor={{ false: colors.trackBg, true: colors.greenDark }}
                thumbColor={
                  data.profile.notifyOnCigaretteReady ? colors.greenLight : colors.textMuted
                }
              />
            </View>
          </View>

          {/* Backup & Data */}
          <Text style={styles.sectionTitle}>BACKUP E DADOS</Text>

          <View style={styles.card}>
            <Pressable onPress={() => void handleExportBackup()} style={styles.actionRow}>
              <Ionicons name="cloud-upload-outline" size={18} color={colors.cyan} />
              <Text style={styles.actionText}>Exportar backup (.json)</Text>
              <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
            </Pressable>

            <View style={styles.divider} />

            <Pressable onPress={() => void handleImportBackup()} style={styles.actionRow}>
              <Ionicons name="cloud-download-outline" size={18} color={colors.greenLight} />
              <Text style={styles.actionText}>Restaurar backup (.json)</Text>
              <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
            </Pressable>

            <View style={styles.divider} />

            <Pressable onPress={() => router.push('/conheca')} style={styles.actionRow}>
              <Ionicons name="information-circle-outline" size={18} color={colors.textPrimary} />
              <Text style={styles.actionText}>Sobre o app (página inicial)</Text>
              <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
            </Pressable>

            <View style={styles.divider} />

            <Pressable
              onPress={() => router.push('/onboarding')}
              style={styles.actionRow}
            >
              <Ionicons name="refresh" size={18} color={colors.textPrimary} />
              <Text style={styles.actionText}>Refazer configuração inicial</Text>
              <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
            </Pressable>

            <View style={styles.divider} />

            <Pressable onPress={handleResetAll} style={styles.actionRow}>
              <Ionicons name="trash-outline" size={18} color={colors.redLight} />
              <Text style={[styles.actionText, { color: colors.redLight }]}>
                Apagar todo o histórico
              </Text>
            </Pressable>
          </View>

          <View style={styles.aboutCard}>
            <Ionicons name="heart" size={16} color={colors.greenLight} />
            <Text style={styles.aboutText}>
              100% gratuito, sem anúncios e com seus dados salvos apenas no seu aparelho 🔒. Apoio comportamental — não substitui acompanhamento médico.
            </Text>
          </View>
        </View>
      </ScrollView>

      <ConfirmModal
        visible={dialog !== null}
        title={dialog?.title ?? ''}
        message={dialog?.message ?? ''}
        confirmLabel={dialog?.confirmLabel}
        cancelLabel={dialog?.cancelLabel}
        destructive={dialog?.destructive}
        onConfirm={() => {
          if (dialog?.onConfirm) {
            dialog.onConfirm();
          } else {
            setDialog(null);
          }
        }}
        onCancel={() => setDialog(null)}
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
      gap: SPACING.md,
    },
    sectionTitle: {
      color: colors.textMuted,
      fontSize: 11,
      fontWeight: '800',
      letterSpacing: 1,
      marginTop: 6,
    },
    intervalBanner: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: SPACING.sm,
      backgroundColor: colors.greenSoft,
      borderWidth: 1,
      borderColor: 'rgba(16, 185, 129, 0.35)',
      borderRadius: RADII.md,
      padding: SPACING.md,
    },
    intervalBannerText: {
      color: colors.greenLight,
      fontSize: 13,
      fontWeight: '800',
    },
    nameCard: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: SPACING.md,
      backgroundColor: colors.surface,
      borderRadius: RADII.lg,
      borderWidth: 1,
      borderColor: colors.border,
      padding: SPACING.lg,
      ...getCardShadow(isDark),
    },
    nameInput: {
      flex: 1,
      maxWidth: 190,
      backgroundColor: colors.surfaceElevated,
      borderWidth: 1,
      borderColor: colors.borderStrong,
      borderRadius: RADII.md,
      paddingHorizontal: 12,
      paddingVertical: 8,
      color: colors.textPrimary,
      fontSize: 15,
      fontWeight: '700',
      textAlign: 'right',
    },
    priceCard: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      backgroundColor: colors.surface,
      borderRadius: RADII.lg,
      borderWidth: 1,
      borderColor: colors.border,
      padding: SPACING.lg,
      ...getCardShadow(isDark),
    },
    priceLabel: {
      color: colors.textPrimary,
      fontSize: 15,
      fontWeight: '700',
    },
    priceInput: {
      minWidth: 96,
      backgroundColor: colors.surfaceElevated,
      borderWidth: 1,
      borderColor: colors.borderStrong,
      borderRadius: RADII.md,
      paddingHorizontal: 14,
      paddingVertical: 8,
      color: colors.textPrimary,
      fontSize: 17,
      fontWeight: '800',
      textAlign: 'right',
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
    notifTopRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: SPACING.md,
    },
    notifTitleRow: {
      flexDirection: 'row',
      alignItems: 'center',
      flexWrap: 'wrap',
      gap: SPACING.sm,
    },
    statusBadge: {
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderRadius: RADII.pill,
    },
    statusBadgeText: {
      fontSize: 11,
      fontWeight: '800',
    },
    cardTitle: {
      color: colors.textPrimary,
      fontSize: 15,
      fontWeight: '700',
    },
    cardSub: {
      color: colors.textSecondary,
      fontSize: 12,
      lineHeight: 17,
    },
    testBtn: {
      backgroundColor: colors.cyanSoft,
      borderWidth: 1,
      borderColor: colors.cyan,
      borderRadius: RADII.pill,
      paddingHorizontal: 14,
      paddingVertical: 8,
    },
    testBtnText: {
      color: colors.cyan,
      fontSize: 12.5,
      fontWeight: '800',
    },
    divider: {
      height: 1,
      backgroundColor: colors.border,
    },
    switchRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: SPACING.md,
    },
    actionRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: SPACING.md,
      paddingVertical: 4,
    },
    actionText: {
      flex: 1,
      color: colors.textPrimary,
      fontSize: 15,
      fontWeight: '600',
    },
    aboutCard: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: SPACING.sm,
      backgroundColor: colors.surface,
      borderRadius: RADII.lg,
      borderWidth: 1,
      borderColor: colors.border,
      padding: SPACING.lg,
      marginTop: 4,
      ...getCardShadow(isDark),
    },
    aboutText: {
      flex: 1,
      color: colors.textSecondary,
      fontSize: 12.5,
      lineHeight: 18,
    },
    altFieldWrap: {
      gap: SPACING.sm,
    },
    altFieldLabel: {
      color: colors.textSecondary,
      fontSize: 12,
      fontWeight: '700',
    },
    altInput: {
      backgroundColor: colors.surfaceElevated,
      borderWidth: 1,
      borderColor: colors.borderStrong,
      borderRadius: RADII.md,
      paddingHorizontal: 12,
      paddingVertical: 10,
      color: colors.textPrimary,
      fontSize: 15,
      fontWeight: '700',
    },
    altPresetsRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: SPACING.xs,
    },
    altChip: {
      paddingHorizontal: 10,
      paddingVertical: 6,
      borderRadius: RADII.pill,
      backgroundColor: colors.surfaceElevated,
      borderWidth: 1,
      borderColor: colors.border,
    },
    altChipActive: {
      backgroundColor: colors.purpleSoft,
      borderColor: colors.purple,
    },
    altChipText: {
      color: colors.textSecondary,
      fontSize: 12,
      fontWeight: '600',
    },
    altChipTextActive: {
      color: colors.purple,
      fontWeight: '700',
    },
    altLimitRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: SPACING.md,
    },
    miniStepper: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: SPACING.sm,
    },
    miniBtn: {
      width: 34,
      height: 34,
      borderRadius: 10,
      backgroundColor: colors.surfaceElevated,
      borderWidth: 1,
      borderColor: colors.borderStrong,
      alignItems: 'center',
      justifyContent: 'center',
    },
    miniVal: {
      color: colors.textPrimary,
      fontSize: 17,
      fontWeight: '800',
      minWidth: 26,
      textAlign: 'center',
    },
  });
