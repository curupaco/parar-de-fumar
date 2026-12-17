import { TriggerType } from '@/types/app';

export interface TriggerMeta {
  id: TriggerType;
  emoji: string;
  label: string;
  color: string;
}

export const TRIGGERS: TriggerMeta[] = [
  { id: 'coffee', emoji: '☕', label: 'Café', color: '#F59E0B' },
  { id: 'stress', emoji: '😤', label: 'Estresse', color: '#EF4444' },
  { id: 'meal', emoji: '🍽️', label: 'Refeição', color: '#10B981' },
  { id: 'anxiety', emoji: '💭', label: 'Ansiedade', color: '#8B5CF6' },
  { id: 'social', emoji: '🍻', label: 'Social', color: '#06B6D4' },
  { id: 'boredom', emoji: '😐', label: 'Tédio', color: '#94A3B8' },
];

export function getTriggerMeta(id: TriggerType): TriggerMeta {
  return TRIGGERS.find((t) => t.id === id) ?? TRIGGERS[0];
}
