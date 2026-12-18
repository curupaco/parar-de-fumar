import React, { useState } from 'react';
import {
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { AmbientBackdrop } from '@/components/AmbientBackdrop';
import { LandingSimulator } from '@/components/LandingSimulator';
import {
  LANDING_MAX_WIDTH,
  RADII,
  SPACING,
  ThemeColors,
  getCardShadow,
} from '@/constants/theme';
import { useApp } from '@/context/AppContext';
import { useTheme, useThemedStyles } from '@/context/ThemeContext';
import { lightTap } from '@/services/haptics';

function getPillars(colors: ThemeColors) {
  return [
    {
      num: '01',
      title: 'Redução gradual com intervalo real',
      desc: 'Você informa quantas horas fica acordado e sua meta diária. O app divide o tempo e mostra verde quando pode fumar — e vermelho com contagem regressiva quando ainda não é a hora, com opção de receber aviso no celular assim que ficar verde, mesmo com a tela apagada.',
      icon: 'time' as const,
      color: colors.greenLight,
    },
    {
      num: '02',
      title: 'Acolhimento sem culpa + incentivo',
      desc: 'Se bater a vontade no vermelho, você escolhe: esperar e ganhar uma comemoração animada, ou registrar a fraquejada sem julgamento e recomeçar imediatamente.',
      icon: 'shield-checkmark' as const,
      color: colors.gold,
    },
    {
      num: '03',
      title: 'Respiração SOS de 1 minuto',
      desc: 'A fissura mais forte costuma durar de 3 a 5 minutos. Com 1 toque, uma esfera guiada (4s inspire • 4s segure • 6s solte) ajuda a acalmar a ansiedade na hora.',
      icon: 'pulse' as const,
      color: colors.cyan,
    },
    {
      num: '04',
      title: 'Apoio completo ao tratamento',
      desc: 'Cadastre adesivos (patches), chicletes sob demanda e remédios com horários certos — incluindo cuidado especial avisando para evitar Bupropiona após as 18h por conta do sono.',
      icon: 'medkit' as const,
      color: colors.purple,
    },
  ];
}

const EXTRA_FEATURES = [
  {
    emoji: '💰',
    title: 'Economia real no bolso',
    desc: 'Veja quanto já deixou de gastar e o que esse valor já paga no dia a dia.',
  },
  {
    emoji: '🫀',
    title: '8 Marcos de Saúde',
    desc: 'Acompanhe seu corpo se recuperando de 20 minutos até 30 dias sem fumaça.',
  },
  {
    emoji: '📊',
    title: 'Gatilhos, Horários e Histórico',
    desc: 'Descubra seus horários críticos, compartilhe sua evolução e gerencie ou apague registros quando precisar.',
  },
  {
    emoji: '🔥',
    title: 'Desmame gentil automático',
    desc: 'Após 3 dias seguidos na meta, o app sugere reduzir -1 cigarro/dia no seu ritmo.',
  },
  {
    emoji: '🌿',
    title: 'Alternativas opcionais',
    desc: 'Controle separado para quem também quer moderar outras opções de 1 a 2x/dia.',
  },
  {
    emoji: '💾',
    title: 'Backup .json e registro retroativo',
    desc: 'Esqueceu de marcar antes? Ajuste com 1 toque. Trocou de celular? Exporte e restaure o backup direto no navegador.',
  },
];

const FAQS = [
  {
    q: 'O aplicativo é realmente 100% gratuito?',
    a: 'Sim. Não há planos pagos, assinaturas, recursos bloqueados nem anúncios. Foi criado para ajudar de verdade quem quer deixar o cigarro.',
  },
  {
    q: 'Preciso criar conta, login ou colocar e-mail?',
    a: 'Não. Você abre e começa a usar na hora, sem cadastro e sem senha.',
  },
  {
    q: 'Onde ficam salvos os meus dados?',
    a: 'Todo o seu histórico, metas e configurações ficam salvos localmente apenas no seu aparelho/navegador. Se você optar por ativar os avisos em segundo plano, apenas o lembrete agendado é enviado de forma anônima para o seu navegador.',
  },
  {
    q: 'E se eu trocar de celular ou limpar o navegador?',
    a: 'Na aba Ajustes existe a opção "Exportar backup (.json)". Você salva o arquivo onde preferir e pode restaurar todo o seu histórico com 1 clique.',
  },
  {
    q: 'As notificações funcionam mesmo com a tela apagada?',
    a: 'Sim! O PWA usa Web Push real em segundo plano: tanto os lembretes de remédios e patches quanto a opção "Avisar quando ficar verde" chegam no celular mesmo com o app fechado ou a tela bloqueada (no iPhone, instale na Tela de Início). Em Ajustes → Notificações há um botão de teste em 5 segundos para você conferir.',
  },
  {
    q: 'O aplicativo substitui acompanhamento médico?',
    a: 'Não. Ele é uma ferramenta de apoio comportamental e organização da rotina. Se você usa medicação prescrita, siga sempre as orientações do seu médico.',
  },
];

export default function LandingPage() {
  const { data } = useApp();
  const { colors, isDark, toggleTheme } = useTheme();
  const styles = useThemedStyles(createStyles);
  const PILLARS = getPillars(colors);
  const router = useRouter();
  const { width } = useWindowDimensions();
  const isDesktop = width >= 860;

  const [openFaq, setOpenFaq] = useState<number | null>(0);

  const handleOpenApp = () => {
    void lightTap();
    router.push(data.profile.onboardingCompleted ? '/' : '/onboarding');
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <AmbientBackdrop accent="green" />

      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        bounces={false}
        overScrollMode="never"
      >
        {/* Top Navbar */}
        <View style={styles.container}>
          <View style={styles.navbar}>
            <View style={styles.navBrand}>
              <Image
                source={require('../../assets/icon.png')}
                style={styles.navIcon}
              />
              <View>
                <Text style={styles.navTitle}>PARAR DE FUMAR</Text>
                <Text style={styles.navBadgeText}>100% Gratuito • Sem anúncios</Text>
              </View>
            </View>

            <View style={styles.navActions}>
              <Pressable
                onPress={() => {
                  void lightTap();
                  toggleTheme();
                }}
                style={({ pressed }) => [
                  styles.themeToggleBtn,
                  pressed && { opacity: 0.8 },
                ]}
                accessibilityLabel="Alternar tema claro ou escuro"
              >
                <Ionicons
                  name={isDark ? 'sunny-outline' : 'moon-outline'}
                  size={18}
                  color={colors.textPrimary}
                />
              </Pressable>

              <Pressable
                onPress={handleOpenApp}
                style={({ pressed }) => [
                  styles.navCta,
                  pressed && { opacity: 0.88, transform: [{ scale: 0.98 }] },
                ]}
              >
                <Text style={styles.navCtaText}>Abrir o App →</Text>
              </Pressable>
            </View>
          </View>

          {/* Hero Section */}
          <View style={[styles.heroGrid, isDesktop && styles.heroGridDesktop]}>
            <View style={[styles.heroLeft, isDesktop && { flex: 1.15 }]}>
              <View style={styles.heroPill}>
                <Text style={styles.heroPillText}>
                  💚 Feito para a vida real • Sem julgamentos
                </Text>
              </View>

              <Text style={[styles.heroTitle, isDesktop && styles.heroTitleDesktop]}>
                Retome o controle, um intervalo de cada vez.
              </Text>

              <Text style={styles.heroSubtitle}>
                Um aplicativo gratuito criado por <Text style={styles.boldWhite}>Thiago Costa</Text> durante a própria jornada para largar o tabagismo, recuperar o fôlego e ganhar mais tempo de qualidade com a sua pequena.
              </Text>

              <View style={styles.heroCtaRow}>
                <Pressable
                  onPress={handleOpenApp}
                  style={({ pressed }) => [
                    pressed && { opacity: 0.9, transform: [{ scale: 0.98 }] },
                  ]}
                >
                  <LinearGradient
                    colors={['#10B981', '#059669']}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={styles.primaryCta}
                  >
                    <Text style={styles.primaryCtaText}>
                      Começar minha jornada grátis →
                    </Text>
                  </LinearGradient>
                </Pressable>
              </View>

              <View style={styles.trustRow}>
                <Text style={styles.trustItem}>🔒 Dados só no seu aparelho</Text>
                <Text style={styles.trustItem}>🚫 Zero propagandas</Text>
                <Text style={styles.trustItem}>📱 PWA Android & iPhone</Text>
                <Text style={styles.trustItem}>🔔 Avisos com tela apagada</Text>
              </View>
            </View>

            <View style={[styles.heroRight, isDesktop && { flex: 0.85 }]}>
              <LandingSimulator />
            </View>
          </View>

          {/* Creator Story Section */}
          <LinearGradient
            colors={[colors.greenSoft, colors.surface]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.storyCard}
          >
            <View style={styles.storyHeader}>
              <Ionicons name="heart" size={20} color={colors.greenLight} />
              <Text style={styles.storyEyebrow}>POR QUE ESTE APP EXISTE</Text>
            </View>
            <Text style={styles.storyTitle}>
              &quot;Não foi feito para cobrar. Foi feito para ajudar a vencer um dia difícil.&quot;
            </Text>
            <Text style={styles.storyBody}>
              Eu criei o <Text style={styles.boldWhite}>PARAR DE FUMAR</Text> para me ajudar na minha própria caminhada de deixar o tabaco para trás. Queria retomar o controle da minha rotina sem ser refém do cigarro, melhorar minha saúde, meu sono e meu fôlego — e, acima de tudo, ter mais energia e tempo de qualidade com a minha pequena.
            </Text>
            <Text style={styles.storyBody}>
              Como está me ajudando de verdade, decidi deixar aberto e 100% gratuito, sem anúncios e sem pegadinhas, para que qualquer pessoa possa usar também.
            </Text>
            <Text style={styles.storySignature}>— Thiago Costa</Text>
          </LinearGradient>

          {/* 4 Pillars Methodology */}
          <View style={styles.sectionBlock}>
            <Text style={styles.sectionEyebrow}>A METODOLOGIA</Text>
            <Text style={styles.sectionTitle}>4 pilares simples que funcionam na prática</Text>

            <View style={[styles.grid2, isDesktop && styles.grid2Desktop]}>
              {PILLARS.map((p) => (
                <View
                  key={p.num}
                  style={[styles.pillarCard, isDesktop && styles.pillarCardDesktop]}
                >
                  <View style={styles.pillarTop}>
                    <View
                      style={[
                        styles.pillarIcon,
                        { backgroundColor: `${p.color}20` },
                      ]}
                    >
                      <Ionicons name={p.icon} size={22} color={p.color} />
                    </View>
                    <Text style={[styles.pillarNum, { color: p.color }]}>
                      {p.num}
                    </Text>
                  </View>
                  <Text style={styles.pillarTitle}>{p.title}</Text>
                  <Text style={styles.pillarDesc}>{p.desc}</Text>
                </View>
              ))}
            </View>
          </View>

          {/* Extra Features */}
          <View style={styles.sectionBlock}>
            <Text style={styles.sectionEyebrow}>TUDO EM UM SÓ LUGAR</Text>
            <Text style={styles.sectionTitle}>Feito para acompanhar a vida real</Text>

            <View style={[styles.grid3, isDesktop && styles.grid3Desktop]}>
              {EXTRA_FEATURES.map((f, idx) => (
                <View
                  key={idx}
                  style={[styles.featureCard, isDesktop && styles.featureCardDesktop]}
                >
                  <Text style={styles.featureEmoji}>{f.emoji}</Text>
                  <Text style={styles.featureTitle}>{f.title}</Text>
                  <Text style={styles.featureDesc}>{f.desc}</Text>
                </View>
              ))}
            </View>
          </View>

          {/* How to Install */}
          <View style={styles.sectionBlock}>
            <Text style={styles.sectionEyebrow}>INSTALAÇÃO GRATUITA (PWA)</Text>
            <Text style={styles.sectionTitle}>Use como aplicativo no seu celular</Text>
            <Text style={styles.sectionSub}>
              Sem precisar baixar APK ou passar por loja de aplicativos. Ao instalar na tela inicial, você ganha tela cheia, vibração tátil e avisos em segundo plano mesmo com a tela apagada.
            </Text>

            <View style={[styles.grid2, isDesktop && styles.grid2Desktop]}>
              <View style={[styles.installCard, isDesktop && styles.pillarCardDesktop]}>
                <View style={styles.installHeader}>
                  <Ionicons name="logo-android" size={22} color={colors.greenLight} />
                  <Text style={styles.installTitle}>Android (Chrome)</Text>
                </View>
                <Text style={styles.installStep}>1. Abra o link do app no Google Chrome</Text>
                <Text style={styles.installStep}>2. Toque no menu ⋮ no canto superior direito</Text>
                <Text style={styles.installStep}>3. Toque em &quot;Instalar aplicativo&quot; ou &quot;Adicionar à tela inicial&quot;</Text>
              </View>

              <View style={[styles.installCard, isDesktop && styles.pillarCardDesktop]}>
                <View style={styles.installHeader}>
                  <Ionicons name="logo-apple" size={22} color={colors.textPrimary} />
                  <Text style={styles.installTitle}>iPhone (Safari)</Text>
                </View>
                <Text style={styles.installStep}>1. Abra o link do app no Safari</Text>
                <Text style={styles.installStep}>2. Toque no botão Compartilhar (quadrado com seta)</Text>
                <Text style={styles.installStep}>3. Escolha &quot;Adicionar à Tela de Início&quot; (necessário no iOS 16.4+ para notificações)</Text>
              </View>
            </View>
          </View>

          {/* FAQ Accordion */}
          <View style={styles.sectionBlock}>
            <Text style={styles.sectionEyebrow}>DÚVIDAS FREQUENTES</Text>
            <Text style={styles.sectionTitle}>Perguntas rápidas</Text>

            <View style={styles.faqList}>
              {FAQS.map((item, idx) => {
                const isOpen = openFaq === idx;
                return (
                  <Pressable
                    key={idx}
                    onPress={() => {
                      void lightTap();
                      setOpenFaq(isOpen ? null : idx);
                    }}
                    style={styles.faqItem}
                  >
                    <View style={styles.faqHeader}>
                      <Text style={styles.faqQuestion}>{item.q}</Text>
                      <Ionicons
                        name={isOpen ? 'chevron-up' : 'chevron-down'}
                        size={18}
                        color={colors.textSecondary}
                      />
                    </View>
                    {isOpen ? (
                      <Text style={styles.faqAnswer}>{item.a}</Text>
                    ) : null}
                  </Pressable>
                );
              })}
            </View>
          </View>

          {/* Final CTA Banner */}
          <LinearGradient
            colors={[colors.greenSoft, colors.cyanSoft]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.finalBanner}
          >
            <Text style={styles.finalTitle}>Dê o primeiro passo hoje</Text>
            <Text style={styles.finalSub}>
              Sem cadastro, sem anúncios e sem pressão. Só você retomando o controle no seu ritmo.
            </Text>
            <Pressable
              onPress={handleOpenApp}
              style={({ pressed }) => [
                pressed && { opacity: 0.9, transform: [{ scale: 0.98 }] },
              ]}
            >
              <LinearGradient
                colors={['#10B981', '#059669']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.primaryCta}
              >
                <Text style={styles.primaryCtaText}>Abrir o aplicativo agora →</Text>
              </LinearGradient>
            </Pressable>
          </LinearGradient>

          {/* Footer */}
          <View style={styles.footer}>
            <Text style={styles.footerBrand}>
              PARAR DE FUMAR • Criado por Thiago Costa
            </Text>
            <Text style={styles.footerDisclaimer}>
              Ferramenta gratuita de apoio comportamental — não substitui acompanhamento médico.
            </Text>
          </View>
        </View>
      </ScrollView>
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
  scrollContent: {
    paddingBottom: 60,
  },
  container: {
    width: '100%',
    maxWidth: LANDING_MAX_WIDTH,
    alignSelf: 'center',
    paddingHorizontal: SPACING.xl,
    paddingTop: SPACING.md,
    gap: 44,
  },
  navbar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.md,
  },
  navBrand: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  navIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
  },
  navTitle: {
    color: colors.textPrimary,
    fontSize: 15,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
  navBadgeText: {
    color: colors.greenLight,
    fontSize: 11,
    fontWeight: '700',
  },
  navActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  themeToggleBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  navCta: {
    backgroundColor: colors.greenSoft,
    borderWidth: 1,
    borderColor: colors.green,
    borderRadius: RADII.pill,
    paddingHorizontal: 16,
    paddingVertical: 9,
  },
  navCtaText: {
    color: colors.greenLight,
    fontSize: 13,
    fontWeight: '800',
  },
  heroGrid: {
    gap: SPACING.xxl,
    alignItems: 'center',
  },
  heroGridDesktop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 48,
    paddingVertical: 12,
  },
  heroLeft: {
    width: '100%',
    gap: SPACING.lg,
  },
  heroRight: {
    width: '100%',
    alignItems: 'center',
  },
  heroPill: {
    alignSelf: 'flex-start',
    backgroundColor: colors.greenSoft,
    borderWidth: 1,
    borderColor: 'rgba(16, 185, 129, 0.35)',
    borderRadius: RADII.pill,
    paddingHorizontal: 14,
    paddingVertical: 6,
  },
  heroPillText: {
    color: colors.greenLight,
    fontSize: 12,
    fontWeight: '800',
  },
  heroTitle: {
    color: colors.textPrimary,
    fontSize: 32,
    lineHeight: 38,
    fontWeight: '900',
    letterSpacing: -0.6,
  },
  heroTitleDesktop: {
    fontSize: 44,
    lineHeight: 50,
  },
  heroSubtitle: {
    color: colors.textSecondary,
    fontSize: 16,
    lineHeight: 24,
  },
  boldWhite: {
    color: colors.textPrimary,
    fontWeight: '800',
  },
  heroCtaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.md,
  },
  primaryCta: {
    borderRadius: RADII.lg,
    paddingHorizontal: 24,
    paddingVertical: 16,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: colors.green,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: isDark ? 0.35 : 0.2,
    shadowRadius: 16,
    elevation: 8,
  },
  primaryCtaText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '900',
  },
  trustRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.lg,
  },
  trustItem: {
    color: colors.textMuted,
    fontSize: 12.5,
    fontWeight: '700',
  },
  storyCard: {
    backgroundColor: colors.surface,
    borderRadius: RADII.xl,
    borderWidth: 1,
    borderColor: 'rgba(16, 185, 129, 0.3)',
    padding: SPACING.xxl,
    gap: SPACING.md,
    ...getCardShadow(isDark),
  },
  storyHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  storyEyebrow: {
    color: colors.greenLight,
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1.1,
  },
  storyTitle: {
    color: colors.textPrimary,
    fontSize: 22,
    lineHeight: 29,
    fontWeight: '900',
  },
  storyBody: {
    color: colors.textSecondary,
    fontSize: 15,
    lineHeight: 23,
  },
  storySignature: {
    color: colors.greenLight,
    fontSize: 15,
    fontWeight: '800',
    marginTop: 4,
  },
  sectionBlock: {
    gap: SPACING.md,
  },
  sectionEyebrow: {
    color: colors.cyan,
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1.2,
  },
  sectionTitle: {
    color: colors.textPrimary,
    fontSize: 26,
    fontWeight: '900',
  },
  sectionSub: {
    color: colors.textSecondary,
    fontSize: 15,
    lineHeight: 22,
  },
  grid2: {
    gap: SPACING.md,
  },
  grid2Desktop: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.lg,
  },
  pillarCard: {
    backgroundColor: colors.surface,
    borderRadius: RADII.xl,
    borderWidth: 1,
    borderColor: colors.border,
    padding: SPACING.xl,
    gap: SPACING.sm,
    ...getCardShadow(isDark),
  },
  pillarCardDesktop: {
    width: '48.5%',
  },
  pillarTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  pillarIcon: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pillarNum: {
    fontSize: 13,
    fontWeight: '900',
    letterSpacing: 1,
  },
  pillarTitle: {
    color: colors.textPrimary,
    fontSize: 17,
    fontWeight: '800',
  },
  pillarDesc: {
    color: colors.textSecondary,
    fontSize: 14,
    lineHeight: 21,
  },
  grid3: {
    gap: SPACING.md,
  },
  grid3Desktop: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.md,
  },
  featureCard: {
    backgroundColor: colors.surface,
    borderRadius: RADII.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: SPACING.lg,
    gap: 6,
    ...getCardShadow(isDark),
  },
  featureCardDesktop: {
    width: '31.8%',
  },
  featureEmoji: {
    fontSize: 26,
    marginBottom: 2,
  },
  featureTitle: {
    color: colors.textPrimary,
    fontSize: 15,
    fontWeight: '800',
  },
  featureDesc: {
    color: colors.textSecondary,
    fontSize: 13,
    lineHeight: 19,
  },
  installCard: {
    backgroundColor: colors.surface,
    borderRadius: RADII.xl,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    padding: SPACING.xl,
    gap: SPACING.sm,
    ...getCardShadow(isDark),
  },
  installHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    marginBottom: 4,
  },
  installTitle: {
    color: colors.textPrimary,
    fontSize: 17,
    fontWeight: '800',
  },
  installStep: {
    color: colors.textSecondary,
    fontSize: 14,
    lineHeight: 21,
  },
  faqList: {
    gap: SPACING.sm,
  },
  faqItem: {
    backgroundColor: colors.surface,
    borderRadius: RADII.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: SPACING.lg,
    gap: SPACING.sm,
    ...getCardShadow(isDark),
  },
  faqHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.md,
  },
  faqQuestion: {
    flex: 1,
    color: colors.textPrimary,
    fontSize: 15,
    fontWeight: '800',
  },
  faqAnswer: {
    color: colors.textSecondary,
    fontSize: 14,
    lineHeight: 21,
  },
  finalBanner: {
    backgroundColor: colors.surface,
    borderRadius: RADII.xl,
    borderWidth: 1,
    borderColor: 'rgba(16, 185, 129, 0.35)',
    padding: SPACING.xxl,
    alignItems: 'center',
    gap: SPACING.md,
    ...getCardShadow(isDark),
  },
  finalTitle: {
    color: colors.textPrimary,
    fontSize: 26,
    fontWeight: '900',
    textAlign: 'center',
  },
  finalSub: {
    color: colors.textSecondary,
    fontSize: 15,
    lineHeight: 22,
    textAlign: 'center',
    maxWidth: 520,
    marginBottom: 4,
  },
  footer: {
    alignItems: 'center',
    gap: 6,
    paddingTop: SPACING.md,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  footerBrand: {
    color: colors.textSecondary,
    fontSize: 13,
    fontWeight: '700',
  },
  footerDisclaimer: {
    color: colors.textMuted,
    fontSize: 12,
    textAlign: 'center',
  },
});
