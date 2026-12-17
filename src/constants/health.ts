import { Ionicons } from '@expo/vector-icons';

export interface HealthMilestone {
  id: string;
  minutes: number;
  timeLabel: string;
  title: string;
  description: string;
  icon: keyof typeof Ionicons.glyphMap;
  color: string;
}

export const HEALTH_MILESTONES: HealthMilestone[] = [
  {
    id: '20m',
    minutes: 20,
    timeLabel: '20 min',
    title: 'Pressão e batimentos',
    description: 'Sua frequência cardíaca e pressão arterial começam a normalizar.',
    icon: 'heart',
    color: '#10B981',
  },
  {
    id: '2h',
    minutes: 120,
    timeLabel: '2 horas',
    title: 'Nicotina caindo',
    description: 'Os níveis de nicotina no sangue começam a baixar.',
    icon: 'water',
    color: '#06B6D4',
  },
  {
    id: '8h',
    minutes: 480,
    timeLabel: '8 horas',
    title: 'Mais oxigênio',
    description: 'O monóxido de carbono cai pela metade e o oxigênio sobe.',
    icon: 'leaf',
    color: '#34D399',
  },
  {
    id: '24h',
    minutes: 1440,
    timeLabel: '24 horas',
    title: 'Coração protegido',
    description: 'O risco de estresse cardíaco agudo já começa a diminuir.',
    icon: 'pulse',
    color: '#F59E0B',
  },
  {
    id: '48h',
    minutes: 2880,
    timeLabel: '48 horas',
    title: 'Paladar e olfato',
    description: 'Terminações nervosas se recuperam; cheiros e sabores melhoram.',
    icon: 'restaurant',
    color: '#8B5CF6',
  },
  {
    id: '72h',
    minutes: 4320,
    timeLabel: '72 horas',
    title: 'Fôlego mais leve',
    description: 'Os brônquios relaxam e respirar fica visivelmente mais fácil.',
    icon: 'fitness',
    color: '#10B981',
  },
  {
    id: '7d',
    minutes: 10080,
    timeLabel: '7 dias',
    title: 'Livre da nicotina',
    description: 'A dependência física da nicotina já foi superada!',
    icon: 'shield-checkmark',
    color: '#06B6D4',
  },
  {
    id: '30d',
    minutes: 43200,
    timeLabel: '30 dias',
    title: 'Pulmões renovados',
    description: 'Sua circulação e capacidade pulmonar evoluem fortemente.',
    icon: 'trophy',
    color: '#F59E0B',
  },
];

export const DAILY_QUOTES: string[] = [
  'Cada cigarro que você adia é uma vitória silenciosa do seu corpo.',
  'A fissura passa em poucos minutos; a liberdade fica para sempre.',
  'Você não está perdendo um hábito — está ganhando fôlego, tempo e saúde.',
  'Um "não" agora vale mais do que mil promessas para amanhã.',
  'Seu pulmão já está trabalhando duro para se limpar hoje.',
  'Não precisa vencer o mês inteiro hoje — só o próximo minuto.',
  'Você é muito maior do que a vontade passageira de fumar.',
  'Respirar fundo sem peso no peito é o melhor presente que você se dá.',
  'Progresso é progresso, mesmo nos dias mais difíceis. Continue!',
  'Olha quanta força você já mostrou chegando até aqui.',
  'Cada hora sem fumaça é dinheiro no bolso e vida nova no sangue.',
  'Hoje é um ótimo dia para cuidar de você com carinho e firmeza.',
];

export const CRAVING_TIPS: string[] = [
  'Beba um copo grande de água bem gelada devagar.',
  'Lave o rosto e os pulsos com água fria para resetar o foco.',
  'Mude de cômodo ou dê uma volta rápida de 2 minutos.',
  'Masque um chiclete ou chupe uma bala sem açúcar.',
  'Escove os dentes — o sabor fresco ajuda a cortar a vontade.',
  'Alongue os ombros e o pescoço enquanto solta o ar devagar.',
  'Mande uma mensagem para alguém querido para distrair a mente.',
  'Lembre-se: o pico da fissura dura apenas 3 a 5 minutos.',
];

export function getGreeting(now: number = Date.now()): string {
  const hour = new Date(now).getHours();
  if (hour >= 5 && hour < 12) return 'Bom dia';
  if (hour >= 12 && hour < 18) return 'Boa tarde';
  return 'Boa noite';
}

export function getDailyQuote(dateKey: string): string {
  let hash = 0;
  for (let i = 0; i < dateKey.length; i++) {
    hash = (hash * 31 + dateKey.charCodeAt(i)) | 0;
  }
  const index = Math.abs(hash) % DAILY_QUOTES.length;
  return DAILY_QUOTES[index];
}

export function getSavingsEquivalent(moneySaved: number): string {
  if (moneySaved < 8) return 'Cada real conta — continue firme!';
  if (moneySaved < 25) return 'Já paga um café caprichado ☕';
  if (moneySaved < 50) return 'Já paga um lanche especial 🍔';
  if (moneySaved < 120) return 'Já paga uma pizza ou cinema 🍕';
  if (moneySaved < 250) return 'Já paga um jantar incrível 🍽️';
  if (moneySaved < 600) return 'Já paga um fone ou tênis novo 🎧';
  return 'Já paga uma viagem de fim de semana ✈️';
}
