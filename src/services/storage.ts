import AsyncStorage from '@react-native-async-storage/async-storage';
import { AppData, SupportItem, UserProfile } from '@/types/app';
import { isOralMedicationName } from '@/utils/calculations';

const STORAGE_KEY = '@parar_de_fumar:v1';

export const DEFAULT_PROFILE: UserProfile = {
  displayName: '',
  awakeHours: 16,
  dailyLimit: 8,
  baselineDailyCigarettes: 15,
  packPrice: 12,
  cigarettesPerPack: 20,
  notifyOnCigaretteReady: false,
  alternativesEnabled: false,
  alternativeLabel: 'Alternativo',
  alternativeDailyLimit: 2,
  themeMode: 'dark',
  onboardingCompleted: false,
  startedAt: Date.now(),
};

export function createDefaultAppData(): AppData {
  return {
    profile: { ...DEFAULT_PROFILE, startedAt: Date.now() },
    cigaretteLogs: [],
    alternativeLogs: [],
    resistanceLogs: [],
    supportItems: [],
    supportDoseLogs: [],
  };
}

export function sanitizeSupportItem(item: SupportItem): SupportItem {
  const type = isOralMedicationName(item.name) ? 'medication' : item.type;
  let scheduleType = item.scheduleType;
  let fixedTimes = item.fixedTimes;
  let reminderEnabled = item.reminderEnabled;

  if (type !== 'gum' && scheduleType === 'as_needed') {
    scheduleType = 'fixed_times';
    fixedTimes =
      fixedTimes.length > 0
        ? fixedTimes
        : type === 'medication'
          ? ['08:00', '16:00']
          : ['08:00'];
    reminderEnabled = true;
  }

  return {
    ...item,
    type,
    scheduleType,
    fixedTimes,
    reminderEnabled,
  };
}

export async function loadAppData(): Promise<AppData> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return createDefaultAppData();
    }

    const parsed = JSON.parse(raw) as Partial<AppData>;
    return {
      profile: {
        ...DEFAULT_PROFILE,
        ...(parsed.profile ?? {}),
      },
      cigaretteLogs: Array.isArray(parsed.cigaretteLogs) ? parsed.cigaretteLogs : [],
      alternativeLogs: Array.isArray(parsed.alternativeLogs) ? parsed.alternativeLogs : [],
      resistanceLogs: Array.isArray(parsed.resistanceLogs) ? parsed.resistanceLogs : [],
      supportItems: Array.isArray(parsed.supportItems)
        ? parsed.supportItems.map(sanitizeSupportItem)
        : [],
      supportDoseLogs: Array.isArray(parsed.supportDoseLogs) ? parsed.supportDoseLogs : [],
    };
  } catch {
    return createDefaultAppData();
  }
}

export async function saveAppData(data: AppData): Promise<void> {
  try {
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore persistence errors silently; state stays in memory
  }
}

export async function clearAppData(): Promise<void> {
  try {
    await AsyncStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore
  }
}
