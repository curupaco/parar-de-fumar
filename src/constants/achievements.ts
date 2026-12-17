import { AppData } from '@/types/app';
import { getFinancialStats, getStreakDays } from '@/utils/calculations';

export interface Achievement {
  id: string;
  emoji: string;
  title: string;
  description: string;
  color: string;
  unlocked: boolean;
  progressText: string;
  progress: number;
}

export function getAchievements(
  data: AppData,
  now: number = Date.now()
): Achievement[] {
  const victoriesTotal = data.resistanceLogs.length;
  const breathingTotal = data.resistanceLogs.filter(
    (r) => r.source === 'breathing'
  ).length;
  const skipTotal = data.resistanceLogs.filter(
    (r) => r.source === 'skip_green'
  ).length;
  const streakDays = getStreakDays(data.profile, data.cigaretteLogs, now);
  const financial = getFinancialStats(data.profile, data.cigaretteLogs, now);

  const raw: Omit<Achievement, 'unlocked' | 'progress' | 'progressText'> & {
    current: number;
    target: number;
    unit?: string;
  } extends infer T
    ? (T & { current: number; target: number; unit?: string })[]
    : never = [
    {
      id: 'first_victory',
      emoji: '🛡️',
      title: '1ª Vitória',
      description: 'Resistiu à primeira vontade',
      color: '#10B981',
      current: victoriesTotal,
      target: 1,
    },
    {
      id: 'ten_victories',
      emoji: '🏆',
      title: '10 Vitórias',
      description: 'Venceu 10 fissuras no app',
      color: '#F59E0B',
      current: victoriesTotal,
      target: 10,
    },
    {
      id: 'calm_master',
      emoji: '🫁',
      title: 'Mestre da Calma',
      description: 'Concluiu 3 respirações SOS',
      color: '#06B6D4',
      current: breathingTotal,
      target: 3,
    },
    {
      id: 'ninja_skip',
      emoji: '⚡',
      title: 'Controle Ninja',
      description: 'Pulou 3 cigarros já liberados',
      color: '#8B5CF6',
      current: skipTotal,
      target: 3,
    },
    {
      id: 'streak_3',
      emoji: '🔥',
      title: '3 Dias na Meta',
      description: 'Manteve a meta por 3 dias seguidos',
      color: '#F59E0B',
      current: streakDays,
      target: 3,
      unit: 'd',
    },
    {
      id: 'streak_7',
      emoji: '👑',
      title: 'Semana de Ouro',
      description: '7 dias seguidos dentro da meta',
      color: '#10B981',
      current: streakDays,
      target: 7,
      unit: 'd',
    },
    {
      id: 'saved_50',
      emoji: '💰',
      title: 'R$ 50 Salvos',
      description: 'Economizou R$ 50,00 no bolso',
      color: '#F59E0B',
      current: Math.floor(financial.moneySaved),
      target: 50,
      unit: 'R$',
    },
    {
      id: 'avoided_50',
      emoji: '💎',
      title: '50 Evitados',
      description: 'Deixou de fumar 50 cigarros',
      color: '#06B6D4',
      current: financial.cigarettesAvoided,
      target: 50,
    },
  ];

  return raw.map((item) => {
    const unlocked = item.current >= item.target;
    const clamped = Math.min(item.target, Math.max(0, item.current));
    const progress = item.target > 0 ? clamped / item.target : 1;
    const progressText = unlocked
      ? 'Desbloqueada!'
      : item.unit === 'R$'
        ? `R$ ${clamped} / R$ ${item.target}`
        : `${clamped}/${item.target}${item.unit ? item.unit : ''}`;

    return {
      id: item.id,
      emoji: item.emoji,
      title: item.title,
      description: item.description,
      color: item.color,
      unlocked,
      progressText,
      progress,
    };
  });
}
