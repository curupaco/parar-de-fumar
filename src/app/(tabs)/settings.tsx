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
import { StepperField } from '@/components/StepperField';
import { COLORS, RADII, SPACING } from '@/constants/theme';
import { useApp } from '@/context/AppContext';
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

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <AmbientBackdrop accent="green" />
      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <Text style={styles.screenTitle}>Ajustes</Text>
        <Text style={styles.screenSub}>
          Personalize sua meta, economia e notificações
        </Text>

        {/* Display Name */}
        <View style={styles.nameCard}>
          <Text style={styles.priceLabel}>Seu nome (opcional)</Text>
          <TextInput
            value={data.profile.displayName ?? ''}
            onChangeText={(text) => updateProfile({ displayName: text })}
            placeholder="Como quer ser chamado"
            placeholderTextColor={COLORS.textMuted}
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
          <Ionicons name="time-outline" size={20} color={COLORS.greenLight} />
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
            placeholderTextColor={COLORS.textMuted}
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

        {/* Alternatives (Optional) */}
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
              trackColor={{ false: '#334155', true: COLORS.purple }}
              thumbColor={data.profile.alternativesEnabled ? '#C4B5FD' : '#94A3B8'}
            />
          </View>

          {data.profile.alternativesEnabled ? (
            <>
              <View style={styles.divider} />
              <Text style={styles.cardTitle}>Nome exibido</Text>
              <View style={styles.chipsRow}>
                {altLabelPresets.map((preset) => {
                  const active = data.profile.alternativeLabel === preset;
                  return (
                    <Pressable
                      key={preset}
                      onPress={() => {
                        void lightTap();
                        updateProfile({ alternativeLabel: preset });
                      }}
                      style={[styles.altChip, active && styles.altChipActive]}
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
              <TextInput
                value={data.profile.alternativeLabel}
                onChangeText={(text) => updateProfile({ alternativeLabel: text })}
                onBlur={() => {
                  if (!data.profile.alternativeLabel.trim()) {
                    updateProfile({ alternativeLabel: 'Alternativo' });
                  }
                }}
                placeholder="Ex: Maconha, Erva..."
                placeholderTextColor={COLORS.textMuted}
                style={styles.altInput}
              />
            </>
          ) : null}
        </View>

        {data.profile.alternativesEnabled ? (
          <>
            <StepperField
              label={`Meta diária (${data.profile.alternativeLabel || 'Alternativo'})`}
              subtitle="Quantas vezes ao dia no máximo"
              value={data.profile.alternativeDailyLimit}
              min={0}
              max={10}
              unit="unid"
              presets={[0, 1, 2, 3]}
              onChange={(v) => updateProfile({ alternativeDailyLimit: v })}
            />
            <View style={[styles.intervalBanner, styles.altBanner]}>
              <Ionicons name="leaf-outline" size={18} color="#C4B5FD" />
              <Text style={[styles.intervalBannerText, { color: '#C4B5FD' }]}>
                {data.profile.alternativeDailyLimit === 0
                  ? 'Meta zero hoje — foco total!'
                  : data.profile.alternativeDailyLimit === 1
                    ? '1 uso liberado por dia (vira às 00:00)'
                    : `Tempo calculado: ${formatInterval(altIntervalMinutes)} entre usos`}
              </Text>
            </View>
          </>
        ) : null}

        {/* Notifications */}
        <Text style={styles.sectionTitle}>NOTIFICAÇÕES</Text>

        <View style={styles.card}>
          <View style={styles.notifTopRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.cardTitle}>Status das notificações</Text>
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
              trackColor={{ false: '#334155', true: COLORS.greenDark }}
              thumbColor={
                data.profile.notifyOnCigaretteReady ? COLORS.greenLight : '#94A3B8'
              }
            />
          </View>
        </View>

        {/* Backup */}
        <Text style={styles.sectionTitle}>BACKUP DE DADOS</Text>

        <View style={styles.card}>
          <Pressable onPress={() => void handleExportBackup()} style={styles.actionRow}>
            <Ionicons name="cloud-upload-outline" size={18} color={COLORS.cyan} />
            <Text style={styles.actionText}>Exportar backup (.json)</Text>
            <Ionicons name="chevron-forward" size={18} color={COLORS.textMuted} />
          </Pressable>

          <View style={styles.divider} />

          <Pressable onPress={() => void handleImportBackup()} style={styles.actionRow}>
            <Ionicons name="cloud-download-outline" size={18} color={COLORS.greenLight} />
            <Text style={styles.actionText}>Restaurar backup (.json)</Text>
            <Ionicons name="chevron-forward" size={18} color={COLORS.textMuted} />
          </Pressable>
        </View>

        {/* Danger Zone */}
        <Text style={styles.sectionTitle}>CONTA E DADOS</Text>

        <View style={styles.card}>
          <Pressable
            onPress={() => router.push('/onboarding')}
            style={styles.actionRow}
          >
            <Ionicons name="refresh" size={18} color={COLORS.textPrimary} />
            <Text style={styles.actionText}>Refazer configuração inicial</Text>
            <Ionicons name="chevron-forward" size={18} color={COLORS.textMuted} />
          </Pressable>

          <View style={styles.divider} />

          <Pressable onPress={handleResetAll} style={styles.actionRow}>
            <Ionicons name="trash-outline" size={18} color={COLORS.redLight} />
            <Text style={[styles.actionText, { color: COLORS.redLight }]}>
              Apagar todo o histórico
            </Text>
          </Pressable>
        </View>

        <View style={styles.aboutCard}>
          <Ionicons name="heart" size={16} color={COLORS.greenLight} />
          <Text style={styles.aboutText}>
            100% gratuito, sem anúncios e com seus dados salvos apenas no seu aparelho 🔒. Apoio comportamental — não substitui acompanhamento médico.
          </Text>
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

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: COLORS.bg,
  },
  scroll: {
    padding: SPACING.xl,
    paddingBottom: 48,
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
    marginTop: -4,
    marginBottom: 4,
  },
  sectionTitle: {
    color: COLORS.textMuted,
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1,
    marginTop: 8,
  },
  intervalBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    backgroundColor: COLORS.greenSoft,
    borderWidth: 1,
    borderColor: 'rgba(16, 185, 129, 0.35)',
    borderRadius: RADII.md,
    padding: SPACING.md,
  },
  intervalBannerText: {
    color: COLORS.greenLight,
    fontSize: 13,
    fontWeight: '800',
  },
  priceCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: COLORS.surface,
    borderRadius: RADII.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.lg,
    gap: SPACING.md,
  },
  priceLabel: {
    color: COLORS.textPrimary,
    fontSize: 15,
    fontWeight: '700',
  },
  priceInput: {
    width: 110,
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    borderRadius: RADII.md,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: COLORS.textPrimary,
    fontSize: 16,
    fontWeight: '800',
    textAlign: 'right',
  },
  nameCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADII.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.lg,
    gap: SPACING.sm,
  },
  nameInput: {
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    borderRadius: RADII.md,
    paddingHorizontal: 14,
    paddingVertical: 11,
    color: COLORS.textPrimary,
    fontSize: 15,
    fontWeight: '600',
  },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: RADII.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.lg,
    gap: SPACING.md,
  },
  notifTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
  },
  cardTitle: {
    color: COLORS.textPrimary,
    fontSize: 15,
    fontWeight: '700',
  },
  cardSub: {
    color: COLORS.textSecondary,
    fontSize: 12,
    lineHeight: 17,
    marginTop: 2,
  },
  testBtn: {
    backgroundColor: COLORS.cyanSoft,
    borderWidth: 1,
    borderColor: COLORS.cyan,
    borderRadius: RADII.md,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  testBtnText: {
    color: COLORS.cyan,
    fontSize: 13,
    fontWeight: '800',
  },
  divider: {
    height: 1,
    backgroundColor: COLORS.border,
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
    color: COLORS.textPrimary,
    fontSize: 15,
    fontWeight: '700',
  },
  aboutCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    backgroundColor: COLORS.surface,
    borderRadius: RADII.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.md,
    marginTop: 4,
  },
  aboutText: {
    flex: 1,
    color: COLORS.textSecondary,
    fontSize: 12,
    lineHeight: 17,
  },
  chipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.sm,
  },
  altChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: RADII.pill,
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  altChipActive: {
    backgroundColor: COLORS.purpleSoft,
    borderColor: COLORS.purple,
  },
  altChipText: {
    color: COLORS.textSecondary,
    fontSize: 12.5,
    fontWeight: '700',
  },
  altChipTextActive: {
    color: '#DDD6FE',
  },
  altInput: {
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    borderRadius: RADII.md,
    paddingHorizontal: 14,
    paddingVertical: 11,
    color: COLORS.textPrimary,
    fontSize: 14,
    fontWeight: '600',
  },
  altBanner: {
    backgroundColor: COLORS.purpleSoft,
    borderColor: 'rgba(139, 92, 246, 0.35)',
  },
});
