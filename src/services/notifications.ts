import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { AppData, SmokingStatus, SupportDoseLog, SupportItem, SupportType } from '@/types/app';
import {
  BUPROPION_LATE_WARNING,
  formatClockTime,
  getLocalDateKey,
  getSupportItemStatus,
  isBupropionName,
  isLateHour,
} from '@/utils/calculations';

const CHANNEL_ID = 'reminders';
const TAG_SUPPORT = 'support_reminders';
const TAG_CIGARETTE = 'cigarette_ready';

let handlerConfigured = false;
let webSwRegistered = false;
const firedWebKeys = new Set<string>();

function isWebNotificationSupported(): boolean {
  return (
    Platform.OS === 'web' &&
    typeof window !== 'undefined' &&
    'Notification' in window
  );
}

async function registerWebServiceWorker(): Promise<void> {
  if (
    Platform.OS !== 'web' ||
    webSwRegistered ||
    typeof navigator === 'undefined' ||
    !('serviceWorker' in navigator)
  ) {
    return;
  }
  try {
    await navigator.serviceWorker.register('/sw.js');
    webSwRegistered = true;
  } catch {
    // Ignore on unsupported contexts (e.g. non-HTTPS localhost variants)
  }
}

async function showWebNotification(
  title: string,
  body: string,
  tag?: string
): Promise<boolean> {
  if (!isWebNotificationSupported() || Notification.permission !== 'granted') {
    return false;
  }

  try {
    if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
      await registerWebServiceWorker();
      const reg = await Promise.race([
        navigator.serviceWorker.ready,
        new Promise<null>((resolve) => setTimeout(() => resolve(null), 1500)),
      ]);
      if (reg && 'showNotification' in reg) {
        await reg.showNotification(title, {
          body,
          icon: '/icon-192.png',
          badge: '/icon-192.png',
          tag,
        });
        return true;
      }
    }
  } catch {
    // Fallback to direct Notification constructor
  }

  try {
    new Notification(title, {
      body,
      icon: '/icon-192.png',
      tag,
    });
    return true;
  } catch {
    return false;
  }
}

export async function configureNotificationHandler(): Promise<void> {
  if (Platform.OS === 'web') {
    await registerWebServiceWorker();
    return;
  }

  if (!handlerConfigured) {
    Notifications.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowBanner: true,
        shouldShowList: true,
        shouldPlaySound: true,
        shouldSetBadge: false,
      }),
    });
    handlerConfigured = true;
  }

  if (Platform.OS === 'android') {
    try {
      await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
        name: 'Lembretes e Apoio',
        importance: 4, // AndroidImportance.HIGH
        vibrationPattern: [0, 250, 150, 250],
        lightColor: '#10B981',
      });
    } catch {
      // Ignore on unsupported environments
    }
  }
}

export async function getNotificationPermissionStatus(): Promise<
  'granted' | 'denied' | 'undetermined' | 'web'
> {
  if (Platform.OS === 'web') {
    if (!isWebNotificationSupported()) return 'web';
    const perm = Notification.permission;
    if (perm === 'granted') return 'granted';
    if (perm === 'denied') return 'denied';
    return 'undetermined';
  }
  try {
    const perms = await Notifications.getPermissionsAsync();
    if (perms.granted) return 'granted';
    if (perms.canAskAgain === false) return 'denied';
    return 'undetermined';
  } catch {
    return 'undetermined';
  }
}

export async function requestNotificationPermissions(): Promise<boolean> {
  if (Platform.OS === 'web') {
    if (!isWebNotificationSupported()) return false;
    try {
      await registerWebServiceWorker();
      const result = await Notification.requestPermission();
      return result === 'granted';
    } catch {
      return false;
    }
  }
  try {
    await configureNotificationHandler();
    const existing = await Notifications.getPermissionsAsync();
    if (existing.granted) return true;
    const requested = await Notifications.requestPermissionsAsync();
    return requested.granted;
  } catch {
    return false;
  }
}

async function cancelByTag(tag: string): Promise<void> {
  if (Platform.OS === 'web') return;
  try {
    const scheduled = await Notifications.getAllScheduledNotificationsAsync();
    const targets = scheduled.filter((item) => item.content.data?.tag === tag);
    await Promise.all(
      targets.map((item) => Notifications.cancelScheduledNotificationAsync(item.identifier))
    );
  } catch {
    // Ignore
  }
}

export function clearFiredWebNotifications(): void {
  firedWebKeys.clear();
}

export async function cancelAllAppNotifications(): Promise<void> {
  clearFiredWebNotifications();
  await Promise.all([cancelByTag(TAG_SUPPORT), cancelByTag(TAG_CIGARETTE)]);
}

function getSupportActionVerb(type: SupportType): string {
  switch (type) {
    case 'medication':
      return 'Hora do remédio';
    case 'patch':
      return 'Hora do adesivo (patch)';
    case 'gum':
      return 'Hora do chiclete de nicotina';
  }
}

export async function syncMedicationNotifications(
  items: SupportItem[],
  doseLogs: SupportDoseLog[]
): Promise<void> {
  if (Platform.OS === 'web') return;

  try {
    const perm = await Notifications.getPermissionsAsync();
    if (!perm.granted) return;

    await configureNotificationHandler();
    await cancelByTag(TAG_SUPPORT);

    const now = Date.now();

    for (const item of items) {
      if (!item.reminderEnabled || item.scheduleType === 'as_needed') continue;

      const title = `${getSupportActionVerb(item.type)}: ${item.name}`;
      const baseBody = item.dosage
        ? `Dosagem: ${item.dosage}. Abra o app para registrar quando usar.`
        : 'Abra o app para registrar quando usar.';
      const isBup = isBupropionName(item.name);

      if (item.scheduleType === 'fixed_times') {
        for (const timeStr of item.fixedTimes) {
          const [hStr, mStr] = timeStr.split(':');
          const hour = Number(hStr);
          const minute = Number(mStr);
          if (!Number.isInteger(hour) || !Number.isInteger(minute)) continue;
          if (hour < 0 || hour > 23 || minute < 0 || minute > 59) continue;

          const body =
            isBup && hour >= 18
              ? `⚠️ ${BUPROPION_LATE_WARNING}`
              : baseBody;

          await Notifications.scheduleNotificationAsync({
            content: {
              title,
              body,
              data: { tag: TAG_SUPPORT, itemId: item.id },
            },
            trigger: {
              type: Notifications.SchedulableTriggerInputTypes.DAILY,
              hour,
              minute,
              channelId: CHANNEL_ID,
            },
          });
        }
      } else {
        const status = getSupportItemStatus(item, doseLogs, now);
        if (status.nextDueAt && status.nextDueAt > now + 5000) {
          const body =
            isBup && isLateHour(status.nextDueAt)
              ? `⚠️ ${BUPROPION_LATE_WARNING}`
              : baseBody;

          await Notifications.scheduleNotificationAsync({
            content: {
              title,
              body,
              data: { tag: TAG_SUPPORT, itemId: item.id },
            },
            trigger: {
              type: Notifications.SchedulableTriggerInputTypes.DATE,
              date: status.nextDueAt,
              channelId: CHANNEL_ID,
            },
          });
        }
      }
    }
  } catch {
    // Ignore scheduling errors on unsupported runtimes
  }
}

export async function syncCigaretteNotification(
  enabled: boolean,
  status: SmokingStatus
): Promise<void> {
  if (Platform.OS === 'web') return;

  try {
    await cancelByTag(TAG_CIGARETTE);

    if (!enabled || status.canSmoke || status.reason !== 'cooldown' || status.remainingMs <= 5000) {
      return;
    }

    const perm = await Notifications.getPermissionsAsync();
    if (!perm.granted) return;

    await configureNotificationHandler();

    await Notifications.scheduleNotificationAsync({
      content: {
        title: 'Intervalo concluído',
        body: 'Seu botão ficou verde. Se quiser pular este cigarro, seu corpo agradece!',
        data: { tag: TAG_CIGARETTE },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: status.nextAllowedAt,
        channelId: CHANNEL_ID,
      },
    });
  } catch {
    // Ignore
  }
}

export function checkWebDueNotifications(
  data: AppData,
  smokingStatus: SmokingStatus,
  now: number
): void {
  if (!isWebNotificationSupported() || Notification.permission !== 'granted') {
    return;
  }

  const dateKey = getLocalDateKey(now);
  const currentHHMM = formatClockTime(now);
  const currentHour = new Date(now).getHours();

  for (const item of data.supportItems) {
    if (!item.reminderEnabled || item.scheduleType === 'as_needed') continue;

    const title = `${getSupportActionVerb(item.type)}: ${item.name}`;
    const baseBody = item.dosage
      ? `Dosagem: ${item.dosage}. Abra o app para registrar quando usar.`
      : 'Abra o app para registrar quando usar.';
    const isBup = isBupropionName(item.name);

    if (item.scheduleType === 'fixed_times') {
      if (item.fixedTimes.includes(currentHHMM)) {
        const key = `med:${item.id}:${dateKey}:${currentHHMM}`;
        if (!firedWebKeys.has(key)) {
          firedWebKeys.add(key);
          const body =
            isBup && currentHour >= 18
              ? `⚠️ ${BUPROPION_LATE_WARNING}`
              : baseBody;
          void showWebNotification(title, body, key);
        }
      }
    } else {
      const status = getSupportItemStatus(item, data.supportDoseLogs, now);
      if (
        status.nextDueAt &&
        now >= status.nextDueAt &&
        now - status.nextDueAt < 120_000
      ) {
        const key = `med:${item.id}:int:${status.nextDueAt}`;
        if (!firedWebKeys.has(key)) {
          firedWebKeys.add(key);
          const body =
            isBup && isLateHour(status.nextDueAt)
              ? `⚠️ ${BUPROPION_LATE_WARNING}`
              : baseBody;
          void showWebNotification(title, body, key);
        }
      }
    }
  }

  if (
    data.profile.notifyOnCigaretteReady &&
    smokingStatus.canSmoke &&
    smokingStatus.reason === 'ready' &&
    smokingStatus.lastSmokeAt &&
    now - smokingStatus.nextAllowedAt >= 0 &&
    now - smokingStatus.nextAllowedAt < 120_000
  ) {
    const key = `cig:${smokingStatus.lastSmokeAt}`;
    if (!firedWebKeys.has(key)) {
      firedWebKeys.add(key);
      void showWebNotification(
        'Intervalo concluído',
        'Seu botão ficou verde. Se quiser pular este cigarro, seu corpo agradece!',
        key
      );
    }
  }
}

export async function sendTestNotification(): Promise<boolean> {
  if (Platform.OS === 'web') {
    const granted = await requestNotificationPermissions();
    if (!granted) return false;
    await new Promise((resolve) => setTimeout(resolve, 800));
    return showWebNotification(
      'Lembretes ativados! 💚',
      'Você receberá seus avisos de remédios, patches e metas por aqui.',
      'test_notif'
    );
  }

  try {
    const granted = await requestNotificationPermissions();
    if (!granted) return false;

    await Notifications.scheduleNotificationAsync({
      content: {
        title: 'Lembretes ativados! 💚',
        body: 'Você receberá seus avisos de remédios, patches e chicletes por aqui.',
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
        seconds: 2,
        repeats: false,
        channelId: CHANNEL_ID,
      },
    });
    return true;
  } catch {
    return false;
  }
}
