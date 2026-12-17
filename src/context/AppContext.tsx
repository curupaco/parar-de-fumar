import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { AppState, AppStateStatus, Platform } from 'react-native';
import {
  clearAppData,
  createDefaultAppData,
  loadAppData,
  sanitizeSupportItem,
  saveAppData,
} from '@/services/storage';
import {
  cancelAllAppNotifications,
  checkWebDueNotifications,
  configureNotificationHandler,
  syncCigaretteNotification,
  syncMedicationNotifications,
} from '@/services/notifications';
import {
  AlternativeLog,
  AppData,
  CigaretteLog,
  CigaretteLogKind,
  ResistanceLog,
  ResistanceReason,
  SmokingStatus,
  SupportDoseLog,
  SupportItem,
  TriggerType,
  UserProfile,
} from '@/types/app';
import {
  getAlternativeStatus,
  getIntervalMinutes,
  getLocalDateKey,
  getSmokingStatus,
} from '@/utils/calculations';

function makeId(prefix: string): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

export interface SaveSupportItemInput {
  id?: string;
  name: string;
  type: SupportItem['type'];
  dosage: string;
  scheduleType: SupportItem['scheduleType'];
  fixedTimes: string[];
  intervalHours: number;
  reminderEnabled: boolean;
  notes?: string;
}

interface AppContextValue {
  isLoaded: boolean;
  data: AppData;
  now: number;
  smokingStatus: SmokingStatus;
  alternativeStatus: SmokingStatus;
  completeOnboarding: (updates: Partial<UserProfile>) => void;
  updateProfile: (updates: Partial<UserProfile>) => void;
  logCigarette: (
    kind: CigaretteLogKind,
    minutesEarly?: number,
    customTimestamp?: number
  ) => string;
  deleteCigaretteLog: (id: string) => void;
  logAlternative: (
    kind: CigaretteLogKind,
    minutesEarly?: number,
    customTimestamp?: number
  ) => string;
  deleteAlternativeLog: (id: string) => void;
  logResistance: (
    remainingMinutes: number,
    reason: ResistanceReason,
    track?: 'tobacco' | 'alternative',
    source?: 'craving' | 'breathing' | 'skip_green',
    bonusMinutes?: number
  ) => string;
  setLogTrigger: (
    track: 'tobacco' | 'alternative',
    id: string,
    trigger: TriggerType
  ) => void;
  acceptStepDown: () => void;
  dismissStepDown: () => void;
  deleteResistanceLog: (id: string) => void;
  saveSupportItem: (input: SaveSupportItemInput) => void;
  deleteSupportItem: (id: string) => void;
  toggleSupportReminder: (id: string) => void;
  logSupportDose: (item: SupportItem) => string;
  deleteSupportDoseLog: (id: string) => void;
  restoreBackupData: (imported: AppData) => void;
  resetAllData: () => Promise<void>;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [isLoaded, setIsLoaded] = useState(false);
  const [data, setData] = useState<AppData>(() => createDefaultAppData());
  const [now, setNow] = useState(() => Date.now());

  // Initial load
  useEffect(() => {
    let active = true;
    (async () => {
      await configureNotificationHandler();
      const loaded = await loadAppData();
      if (active) {
        setData(loaded);
        setNow(Date.now());
        setIsLoaded(true);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  // Persist on changes
  useEffect(() => {
    if (!isLoaded) return;
    void saveAppData(data);
  }, [data, isLoaded]);

  // 1-second timer + immediate refresh when returning from background
  useEffect(() => {
    const interval = setInterval(() => {
      setNow(Date.now());
    }, 1000);

    const sub = AppState.addEventListener('change', (state: AppStateStatus) => {
      if (state === 'active') {
        setNow(Date.now());
      }
    });

    return () => {
      clearInterval(interval);
      sub.remove();
    };
  }, []);

  // Sync medication/patch/gum notifications when items or doses change
  useEffect(() => {
    if (!isLoaded) return;
    void syncMedicationNotifications(data.supportItems, data.supportDoseLogs);
  }, [isLoaded, data.supportItems, data.supportDoseLogs]);

  // Sync cigarette-ready notification when logs or profile change
  useEffect(() => {
    if (!isLoaded) return;
    const status = getSmokingStatus(data.profile, data.cigaretteLogs, Date.now());
    void syncCigaretteNotification(data.profile.notifyOnCigaretteReady, status);
  }, [isLoaded, data.profile, data.cigaretteLogs]);

  const smokingStatus = useMemo(
    () => getSmokingStatus(data.profile, data.cigaretteLogs, now),
    [data.profile, data.cigaretteLogs, now]
  );

  const alternativeStatus = useMemo(
    () => getAlternativeStatus(data.profile, data.alternativeLogs, now),
    [data.profile, data.alternativeLogs, now]
  );

  // Trigger due web/PWA notifications while active
  useEffect(() => {
    if (!isLoaded || Platform.OS !== 'web') return;
    checkWebDueNotifications(data, smokingStatus, now);
  }, [isLoaded, data, smokingStatus, now]);

  const completeOnboarding = useCallback((updates: Partial<UserProfile>) => {
    const timestamp = Date.now();
    setData((prev) => ({
      ...prev,
      profile: {
        ...prev.profile,
        ...updates,
        onboardingCompleted: true,
        startedAt: prev.profile.onboardingCompleted ? prev.profile.startedAt : timestamp,
      },
    }));
    setNow(timestamp);
  }, []);

  const updateProfile = useCallback((updates: Partial<UserProfile>) => {
    setData((prev) => ({
      ...prev,
      profile: {
        ...prev.profile,
        ...updates,
      },
    }));
  }, []);

  const logCigarette = useCallback(
    (
      kind: CigaretteLogKind,
      minutesEarly?: number,
      customTimestamp?: number
    ): string => {
      const timestamp = customTimestamp ?? Date.now();
      const id = makeId('cig');
      setData((prev) => {
        const entry: CigaretteLog = {
          id,
          timestamp,
          dateKey: getLocalDateKey(timestamp),
          kind,
          minutesEarly: kind === 'slip' ? minutesEarly : undefined,
          intervalMinutesAtTime: getIntervalMinutes(
            prev.profile.awakeHours,
            prev.profile.dailyLimit
          ),
          dailyLimitAtTime: prev.profile.dailyLimit,
        };
        const nextLogs = [entry, ...prev.cigaretteLogs].sort(
          (a, b) => b.timestamp - a.timestamp
        );
        return {
          ...prev,
          cigaretteLogs: nextLogs,
        };
      });
      setNow(Date.now());
      return id;
    },
    []
  );

  const deleteCigaretteLog = useCallback((id: string) => {
    setData((prev) => ({
      ...prev,
      cigaretteLogs: prev.cigaretteLogs.filter((l) => l.id !== id),
    }));
  }, []);

  const logAlternative = useCallback(
    (
      kind: CigaretteLogKind,
      minutesEarly?: number,
      customTimestamp?: number
    ): string => {
      const timestamp = customTimestamp ?? Date.now();
      const id = makeId('alt');
      setData((prev) => {
        const entry: AlternativeLog = {
          id,
          timestamp,
          dateKey: getLocalDateKey(timestamp),
          kind,
          minutesEarly: kind === 'slip' ? minutesEarly : undefined,
          label: prev.profile.alternativeLabel || 'Alternativo',
          intervalMinutesAtTime: getIntervalMinutes(
            prev.profile.awakeHours,
            prev.profile.alternativeDailyLimit
          ),
          dailyLimitAtTime: prev.profile.alternativeDailyLimit,
        };
        const nextLogs = [entry, ...prev.alternativeLogs].sort(
          (a, b) => b.timestamp - a.timestamp
        );
        return {
          ...prev,
          alternativeLogs: nextLogs,
        };
      });
      setNow(Date.now());
      return id;
    },
    []
  );

  const deleteAlternativeLog = useCallback((id: string) => {
    setData((prev) => ({
      ...prev,
      alternativeLogs: prev.alternativeLogs.filter((l) => l.id !== id),
    }));
  }, []);

  const logResistance = useCallback(
    (
      remainingMinutes: number,
      reason: ResistanceReason,
      track: 'tobacco' | 'alternative' = 'tobacco',
      source: 'craving' | 'breathing' | 'skip_green' = 'craving',
      bonusMinutes?: number
    ): string => {
      const timestamp = Date.now();
      const id = makeId('res');
      const entry: ResistanceLog = {
        id,
        timestamp,
        dateKey: getLocalDateKey(timestamp),
        remainingMinutes,
        reason,
        track,
        source,
        bonusMinutes,
      };
      setData((prev) => ({
        ...prev,
        resistanceLogs: [entry, ...prev.resistanceLogs],
      }));
      return id;
    },
    []
  );

  const setLogTrigger = useCallback(
    (track: 'tobacco' | 'alternative', id: string, trigger: TriggerType) => {
      setData((prev) => {
        if (track === 'alternative') {
          return {
            ...prev,
            alternativeLogs: prev.alternativeLogs.map((l) =>
              l.id === id ? { ...l, trigger } : l
            ),
          };
        }
        return {
          ...prev,
          cigaretteLogs: prev.cigaretteLogs.map((l) =>
            l.id === id ? { ...l, trigger } : l
          ),
        };
      });
    },
    []
  );

  const acceptStepDown = useCallback(() => {
    setData((prev) => ({
      ...prev,
      profile: {
        ...prev.profile,
        dailyLimit: Math.max(0, prev.profile.dailyLimit - 1),
        stepDownDismissedUntil: undefined,
      },
    }));
  }, []);

  const dismissStepDown = useCallback(() => {
    setData((prev) => ({
      ...prev,
      profile: {
        ...prev.profile,
        stepDownDismissedUntil: Date.now() + 3 * 86_400_000,
      },
    }));
  }, []);

  const deleteResistanceLog = useCallback((id: string) => {
    setData((prev) => ({
      ...prev,
      resistanceLogs: prev.resistanceLogs.filter((l) => l.id !== id),
    }));
  }, []);

  const saveSupportItem = useCallback((input: SaveSupportItemInput) => {
    const timestamp = Date.now();
    setData((prev) => {
      if (input.id) {
        return {
          ...prev,
          supportItems: prev.supportItems.map((item) =>
            item.id === input.id
              ? sanitizeSupportItem({
                  ...item,
                  name: input.name.trim(),
                  type: input.type,
                  dosage: input.dosage.trim(),
                  scheduleType: input.scheduleType,
                  fixedTimes: input.fixedTimes,
                  intervalHours: input.intervalHours,
                  reminderEnabled: input.reminderEnabled,
                  notes: input.notes?.trim() || undefined,
                })
              : item
          ),
        };
      }

      const newItem: SupportItem = sanitizeSupportItem({
        id: makeId('sup'),
        name: input.name.trim(),
        type: input.type,
        dosage: input.dosage.trim(),
        scheduleType: input.scheduleType,
        fixedTimes: input.fixedTimes,
        intervalHours: input.intervalHours,
        reminderEnabled: input.reminderEnabled,
        notes: input.notes?.trim() || undefined,
        createdAt: timestamp,
      });

      return {
        ...prev,
        supportItems: [newItem, ...prev.supportItems],
      };
    });
  }, []);

  const deleteSupportItem = useCallback((id: string) => {
    setData((prev) => ({
      ...prev,
      supportItems: prev.supportItems.filter((item) => item.id !== id),
    }));
  }, []);

  const toggleSupportReminder = useCallback((id: string) => {
    setData((prev) => ({
      ...prev,
      supportItems: prev.supportItems.map((item) =>
        item.id === id ? { ...item, reminderEnabled: !item.reminderEnabled } : item
      ),
    }));
  }, []);

  const logSupportDose = useCallback((item: SupportItem): string => {
    const timestamp = Date.now();
    const id = makeId('dose');
    const entry: SupportDoseLog = {
      id,
      itemId: item.id,
      itemName: item.name,
      itemType: item.type,
      dosage: item.dosage,
      timestamp,
      dateKey: getLocalDateKey(timestamp),
    };
    setData((prev) => ({
      ...prev,
      supportDoseLogs: [entry, ...prev.supportDoseLogs],
    }));
    setNow(timestamp);
    return id;
  }, []);

  const deleteSupportDoseLog = useCallback((id: string) => {
    setData((prev) => ({
      ...prev,
      supportDoseLogs: prev.supportDoseLogs.filter((l) => l.id !== id),
    }));
  }, []);

  const restoreBackupData = useCallback((imported: AppData) => {
    setData(imported);
    setNow(Date.now());
  }, []);

  const resetAllData = useCallback(async () => {
    await cancelAllAppNotifications();
    await clearAppData();
    const fresh = createDefaultAppData();
    setData(fresh);
    setNow(Date.now());
  }, []);

  const value = useMemo<AppContextValue>(
    () => ({
      isLoaded,
      data,
      now,
      smokingStatus,
      alternativeStatus,
      completeOnboarding,
      updateProfile,
      logCigarette,
      deleteCigaretteLog,
      logAlternative,
      deleteAlternativeLog,
      logResistance,
      setLogTrigger,
      acceptStepDown,
      dismissStepDown,
      deleteResistanceLog,
      saveSupportItem,
      deleteSupportItem,
      toggleSupportReminder,
      logSupportDose,
      deleteSupportDoseLog,
      restoreBackupData,
      resetAllData,
    }),
    [
      isLoaded,
      data,
      now,
      smokingStatus,
      alternativeStatus,
      completeOnboarding,
      updateProfile,
      logCigarette,
      deleteCigaretteLog,
      logAlternative,
      deleteAlternativeLog,
      logResistance,
      setLogTrigger,
      acceptStepDown,
      dismissStepDown,
      deleteResistanceLog,
      saveSupportItem,
      deleteSupportItem,
      toggleSupportReminder,
      logSupportDose,
      deleteSupportDoseLog,
      restoreBackupData,
      resetAllData,
    ]
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error('useApp must be used within AppProvider');
  }
  return ctx;
}
