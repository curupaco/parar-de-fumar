import React, { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { AmbientBackdrop } from '@/components/AmbientBackdrop';
import { StepperField } from '@/components/StepperField';
import { COLORS, RADII, SPACING } from '@/constants/theme';
import { useApp } from '@/context/AppContext';
import { lightTap, successCelebration } from '@/services/haptics';
import { requestNotificationPermissions } from '@/services/notifications';
import { formatCurrencyBRL, formatInterval, getIntervalMinutes } from '@/utils/calculations';

export default function OnboardingScreen() {
  const { data, completeOnboarding } = useApp();
  const router = useRouter();

  const [step, setStep] = useState(0);
  const [displayName, setDisplayName] = useState(data.profile.displayName ?? '');
  const [awakeHours, setAwakeHours] = useState(data.profile.awakeHours ?? 16);
  const [dailyLimit, setDailyLimit] = useState(data.profile.dailyLimit ?? 8);
  const [baselineDaily, setBaselineDaily] = useState(
    data.profile.baselineDailyCigarettes ?? 15
  );
  const [packPriceText, setPackPriceText] = useState(
    String(data.profile.packPrice ?? 12)
  );
  const [cigarettesPerPack, setCigarettesPerPack] = useState(
    data.profile.cigarettesPerPack ?? 20
  );
  const [notifGranted, setNotifGranted] = useState(false);

  const intervalMinutes = getIntervalMinutes(awakeHours, dailyLimit);
  const parsedPrice = Math.max(0, Number(packPriceText.replace(',', '.')) || 0);
  const pricePerCig = cigarettesPerPack > 0 ? parsedPrice / cigarettesPerPack : 0;
  const monthlySavings = Math.max(0, (baselineDaily - dailyLimit) * 30 * pricePerCig);

  const handleEnableNotifications = async () => {
    void lightTap();
    const granted = await requestNotificationPermissions();
    setNotifGranted(granted);
  };

  const handleFinish = async () => {
    await successCelebration();
    completeOnboarding({
      displayName: displayName.trim(),
      awakeHours,
      dailyLimit,
      baselineDailyCigarettes: baselineDaily,
      packPrice: parsedPrice > 0 ? parsedPrice : 12,
      cigarettesPerPack,
    });
    router.replace('/');
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <AmbientBackdrop accent={step === 1 ? 'gold' : step === 2 ? 'cyan' : 'green'} />
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.flex}
      >
        <ScrollView
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* Progress indicator */}
          <View style={styles.topBar}>
            <View style={styles.progressRow}>
              {[0, 1, 2].map((idx) => (
                <View
                  key={idx}
                  style={[
                    styles.progressBar,
                    idx <= step && styles.progressBarActive,
                  ]}
                />
              ))}
            </View>
            {data.profile.onboardingCompleted ? (
              <Pressable
                onPress={() => router.back()}
                hitSlop={10}
                style={styles.cancelBtn}
              >
                <Ionicons name="close" size={20} color={COLORS.textSecondary} />
              </Pressable>
            ) : null}
          </View>

          {step === 0 ? (
            <View style={styles.stepWrap}>
              <View style={styles.heroBadge}>
                <Ionicons name="flame" size={28} color={COLORS.greenLight} />
              </View>
              <Text style={styles.title}>Vamos retomar o controle</Text>
              <Text style={styles.subtitle}>
                Defina sua rotina diária para calcularmos o tempo exato entre um cigarro e outro.
              </Text>

              <View style={styles.inputCard}>
                <Text style={styles.inputLabel}>Como podemos te chamar? (opcional)</Text>
                <TextInput
                  value={displayName}
                  onChangeText={setDisplayName}
                  placeholder="Seu nome ou apelido"
                  placeholderTextColor={COLORS.textMuted}
                  style={styles.priceInput}
                />
              </View>

              <StepperField
                label="Horas acordado por dia"
                subtitle="Tempo médio entre acordar e dormir"
                value={awakeHours}
                min={8}
                max={22}
                unit="h"
                presets={[14, 16, 18]}
                onChange={setAwakeHours}
              />

              <StepperField
                label="Meta de cigarros por dia"
                subtitle="Quantos cigarros quer fumar hoje"
                value={dailyLimit}
                min={0}
                max={40}
                unit="unid"
                presets={[4, 6, 8, 10, 15]}
                onChange={setDailyLimit}
              />

              <LinearGradient
                colors={['rgba(16, 185, 129, 0.18)', 'rgba(16, 185, 129, 0.05)']}
                style={styles.previewCard}
              >
                <Text style={styles.previewLabel}>TEMPO CALCULADO POR CIGARRO</Text>
                <Text style={styles.previewValue}>
                  {dailyLimit > 0 ? formatInterval(intervalMinutes) : 'Zero cigarros por dia! 💪'}
                </Text>
                <Text style={styles.previewHint}>
                  {dailyLimit > 0
                    ? `${awakeHours}h acordado ÷ ${dailyLimit} cigarros = 1 cigarro a cada ${formatInterval(intervalMinutes)}`
                    : 'Seu botão ficará vermelho o dia todo para registrar vitórias.'}
                </Text>
              </LinearGradient>
            </View>
          ) : null}

          {step === 1 ? (
            <View style={styles.stepWrap}>
              <View style={[styles.heroBadge, { backgroundColor: COLORS.goldSoft }]}>
                <Ionicons name="wallet" size={28} color={COLORS.gold} />
              </View>
              <Text style={styles.title}>Sua economia no bolso</Text>
              <Text style={styles.subtitle}>
                Compare com o quanto você fumava antes para ver em tempo real quanto dinheiro está salvando.
              </Text>

              <StepperField
                label="Quantos fumava antes por dia?"
                subtitle="Usado para calcular cigarros evitados"
                value={baselineDaily}
                min={1}
                max={60}
                unit="unid"
                presets={[10, 15, 20, 30]}
                onChange={setBaselineDaily}
              />

              <View style={styles.inputCard}>
                <Text style={styles.inputLabel}>Preço do maço (R$)</Text>
                <TextInput
                  value={packPriceText}
                  onChangeText={setPackPriceText}
                  keyboardType="decimal-pad"
                  placeholder="12,00"
                  placeholderTextColor={COLORS.textMuted}
                  style={styles.priceInput}
                />
              </View>

              <StepperField
                label="Cigarros por maço"
                value={cigarettesPerPack}
                min={10}
                max={30}
                unit="unid"
                presets={[10, 20]}
                onChange={setCigarettesPerPack}
              />

              <LinearGradient
                colors={['rgba(245, 158, 11, 0.18)', 'rgba(245, 158, 11, 0.05)']}
                style={[styles.previewCard, { borderColor: 'rgba(245, 158, 11, 0.35)' }]}
              >
                <Text style={[styles.previewLabel, { color: COLORS.gold }]}>
                  ECONOMIA PROJETADA EM 30 DIAS
                </Text>
                <Text style={styles.previewValue}>
                  {formatCurrencyBRL(monthlySavings)}
                </Text>
                <Text style={styles.previewHint}>
                  Reduzindo de {baselineDaily} para {dailyLimit} cigarros/dia.
                </Text>
              </LinearGradient>
            </View>
          ) : null}

          {step === 2 ? (
            <View style={styles.stepWrap}>
              <View style={[styles.heroBadge, { backgroundColor: COLORS.cyanSoft }]}>
                <Ionicons name="shield-checkmark" size={28} color={COLORS.cyan} />
              </View>
              <Text style={styles.title}>Tudo pronto para começar!</Text>
              <Text style={styles.subtitle}>
                Seu 1º cigarro do dia começa liberado (botão verde). Depois, o relógio entra em ação para te ajudar a segurar a vontade.
              </Text>

              <View style={styles.summaryCard}>
                <View style={styles.summaryRow}>
                  <Text style={styles.summaryKey}>Tempo acordado</Text>
                  <Text style={styles.summaryVal}>{awakeHours}h / dia</Text>
                </View>
                <View style={styles.summaryRow}>
                  <Text style={styles.summaryKey}>Meta diária</Text>
                  <Text style={styles.summaryVal}>{dailyLimit} cigarros</Text>
                </View>
                <View style={styles.summaryRow}>
                  <Text style={styles.summaryKey}>Intervalo por cigarro</Text>
                  <Text style={[styles.summaryVal, { color: COLORS.greenLight }]}>
                    {dailyLimit > 0 ? formatInterval(intervalMinutes) : 'Zero'}
                  </Text>
                </View>
                <View style={styles.summaryRow}>
                  <Text style={styles.summaryKey}>Economia estimada</Text>
                  <Text style={[styles.summaryVal, { color: COLORS.gold }]}>
                    {formatCurrencyBRL(monthlySavings)} / mês
                  </Text>
                </View>
              </View>

              <Pressable
                onPress={handleEnableNotifications}
                style={[
                  styles.notifCard,
                  notifGranted && styles.notifCardActive,
                ]}
              >
                <Ionicons
                  name={notifGranted ? 'notifications' : 'notifications-outline'}
                  size={24}
                  color={notifGranted ? COLORS.greenLight : COLORS.cyan}
                />
                <View style={{ flex: 1 }}>
                  <Text style={styles.notifTitle}>
                    {notifGranted
                      ? 'Notificações ativadas!'
                      : 'Ativar lembretes de apoio'}
                  </Text>
                  <Text style={styles.notifSub}>
                    Para avisar seus horários de remédios, patches e chicletes na aba Apoio.
                  </Text>
                </View>
              </Pressable>
            </View>
          ) : null}
        </ScrollView>

        {/* Bottom Navigation */}
        <View style={styles.footer}>
          {step > 0 ? (
            <Pressable
              onPress={() => {
                void lightTap();
                setStep((s) => s - 1);
              }}
              style={styles.backBtn}
            >
              <Ionicons name="arrow-back" size={20} color={COLORS.textPrimary} />
            </Pressable>
          ) : null}

          <Pressable
            onPress={() => {
              if (step < 2) {
                void lightTap();
                setStep((s) => s + 1);
              } else {
                void handleFinish();
              }
            }}
            style={styles.nextBtnWrap}
          >
            <LinearGradient
              colors={['#10B981', '#059669']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.nextBtn}
            >
              <Text style={styles.nextBtnText}>
                {step < 2 ? 'Continuar' : 'Começar minha jornada 🚀'}
              </Text>
            </LinearGradient>
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: COLORS.bg,
  },
  flex: {
    flex: 1,
  },
  scroll: {
    padding: SPACING.xl,
    paddingBottom: 32,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    marginBottom: SPACING.xxl,
  },
  progressRow: {
    flex: 1,
    flexDirection: 'row',
    gap: 8,
  },
  cancelBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  progressBar: {
    flex: 1,
    height: 4,
    borderRadius: 2,
    backgroundColor: COLORS.surfaceElevated,
  },
  progressBarActive: {
    backgroundColor: COLORS.green,
  },
  stepWrap: {
    gap: SPACING.lg,
  },
  heroBadge: {
    width: 56,
    height: 56,
    borderRadius: 18,
    backgroundColor: COLORS.greenSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    color: COLORS.textPrimary,
    fontSize: 28,
    fontWeight: '900',
    letterSpacing: -0.4,
  },
  subtitle: {
    color: COLORS.textSecondary,
    fontSize: 15,
    lineHeight: 22,
  },
  previewCard: {
    borderRadius: RADII.lg,
    borderWidth: 1,
    borderColor: 'rgba(16, 185, 129, 0.35)',
    padding: SPACING.lg,
    gap: 4,
  },
  previewLabel: {
    color: COLORS.greenLight,
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1,
  },
  previewValue: {
    color: COLORS.textPrimary,
    fontSize: 28,
    fontWeight: '900',
  },
  previewHint: {
    color: COLORS.textSecondary,
    fontSize: 13,
    lineHeight: 18,
  },
  inputCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADII.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.lg,
    gap: SPACING.sm,
  },
  inputLabel: {
    color: COLORS.textPrimary,
    fontSize: 15,
    fontWeight: '700',
  },
  priceInput: {
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    borderRadius: RADII.md,
    paddingHorizontal: 14,
    paddingVertical: 12,
    color: COLORS.textPrimary,
    fontSize: 18,
    fontWeight: '700',
  },
  summaryCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADII.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.lg,
    gap: SPACING.md,
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  summaryKey: {
    color: COLORS.textSecondary,
    fontSize: 14,
  },
  summaryVal: {
    color: COLORS.textPrimary,
    fontSize: 15,
    fontWeight: '800',
  },
  notifCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    backgroundColor: COLORS.surface,
    borderRadius: RADII.lg,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    padding: SPACING.lg,
  },
  notifCardActive: {
    borderColor: COLORS.green,
    backgroundColor: COLORS.greenSoft,
  },
  notifTitle: {
    color: COLORS.textPrimary,
    fontSize: 15,
    fontWeight: '700',
  },
  notifSub: {
    color: COLORS.textSecondary,
    fontSize: 12,
    lineHeight: 17,
    marginTop: 2,
  },
  footer: {
    flexDirection: 'row',
    gap: SPACING.md,
    paddingHorizontal: SPACING.xl,
    paddingVertical: SPACING.lg,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    backgroundColor: COLORS.bg,
  },
  backBtn: {
    width: 54,
    height: 54,
    borderRadius: RADII.lg,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  nextBtnWrap: {
    flex: 1,
  },
  nextBtn: {
    height: 54,
    borderRadius: RADII.lg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  nextBtnText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '800',
  },
});
