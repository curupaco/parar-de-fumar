import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { SmokingStatus, SupportDoseLog, SupportItem, SupportType } from '@/types/app';
import {
  BUPROPION_LATE_WARNING,
  getSupportItemStatus,
  isBupropionName,
  isLateHour,
} from '@/utils/calculations';

const CHANNEL_ID = 'reminders';
const TAG_SUPPORT = 'support_reminders';
const TAG_CIGARETTE = 'cigarette_ready';

let handlerConfigured = false;

export async function configureNotificationHandler(): Promise<void> {
  if (Platform.OS === 'web') return;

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

export async function getNotificationPermissionStatus(): Promise<'granted' | 'denied' | 'undetermined' | 'web'> {
  if (Platform.OS === 'web') return 'web';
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
  if (Platform.OS === 'web') return false;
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

export async function cancelAllAppNotifications(): Promise<void> {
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

export async function sendTestNotification(): Promise<boolean> {
  if (Platform.OS === 'web') return false;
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
