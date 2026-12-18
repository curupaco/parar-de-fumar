export type ThemeMode = 'dark' | 'light';

export type CigaretteLogKind = 'on_time' | 'slip';

export type ResistanceReason = 'cooldown' | 'daily_limit';

export type SupportType = 'medication' | 'patch' | 'gum';

export type SupportScheduleType = 'fixed_times' | 'interval' | 'as_needed';

export type TriggerType =
  | 'coffee'
  | 'stress'
  | 'meal'
  | 'anxiety'
  | 'social'
  | 'boredom';

export interface UserProfile {
  displayName?: string;
  awakeHours: number;
  dailyLimit: number;
  baselineDailyCigarettes: number;
  packPrice: number;
  cigarettesPerPack: number;
  notifyOnCigaretteReady: boolean;
  alternativesEnabled: boolean;
  alternativeLabel: string;
  alternativeDailyLimit: number;
  stepDownDismissedUntil?: number;
  themeMode?: ThemeMode;
  onboardingCompleted: boolean;
  startedAt: number;
}

export interface CigaretteLog {
  id: string;
  timestamp: number;
  dateKey: string;
  kind: CigaretteLogKind;
  minutesEarly?: number;
  trigger?: TriggerType;
  intervalMinutesAtTime: number;
  dailyLimitAtTime: number;
}

export interface AlternativeLog {
  id: string;
  timestamp: number;
  dateKey: string;
  kind: CigaretteLogKind;
  minutesEarly?: number;
  trigger?: TriggerType;
  label: string;
  intervalMinutesAtTime: number;
  dailyLimitAtTime: number;
}

export interface ResistanceLog {
  id: string;
  timestamp: number;
  dateKey: string;
  remainingMinutes: number;
  reason: ResistanceReason;
  track?: 'tobacco' | 'alternative';
  source?: 'craving' | 'breathing' | 'skip_green';
  bonusMinutes?: number;
}

export interface SupportItem {
  id: string;
  name: string;
  type: SupportType;
  dosage: string;
  scheduleType: SupportScheduleType;
  fixedTimes: string[];
  intervalHours: number;
  reminderEnabled: boolean;
  notes?: string;
  createdAt: number;
}

export interface SupportDoseLog {
  id: string;
  itemId: string;
  itemName: string;
  itemType: SupportType;
  dosage: string;
  timestamp: number;
  dateKey: string;
}

export interface AppData {
  profile: UserProfile;
  cigaretteLogs: CigaretteLog[];
  alternativeLogs: AlternativeLog[];
  resistanceLogs: ResistanceLog[];
  supportItems: SupportItem[];
  supportDoseLogs: SupportDoseLog[];
}

export type SmokingReason = 'first_of_day' | 'ready' | 'cooldown' | 'daily_limit';

export interface SmokingStatus {
  canSmoke: boolean;
  reason: SmokingReason;
  smokedToday: number;
  dailyLimit: number;
  intervalMinutes: number;
  remainingMs: number;
  remainingMinutes: number;
  nextAllowedAt: number;
  progress: number;
  lastSmokeAt: number | null;
}

export interface FinancialStats {
  daysActive: number;
  pricePerCigarette: number;
  cigarettesAvoided: number;
  moneySaved: number;
  projectedMonthlySavings: number;
}

export interface ChartDayData {
  dateKey: string;
  label: string;
  onTimeCount: number;
  slipCount: number;
  totalSmoked: number;
  resistanceCount: number;
  isToday: boolean;
}

export interface SupportItemStatus {
  takenTodayCount: number;
  lastTakenAt: number | null;
  nextDueAt: number | null;
  isDueNow: boolean;
  statusLabel: string;
}
