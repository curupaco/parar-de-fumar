import { AppData, SmokingStatus, SupportDoseLog, SupportItem, SupportType } from '@/types/app';
import {
  BUPROPION_LATE_WARNING,
  formatClockTime,
  getLocalDateKey,
  getSupportItemStatus,
  isBupropionName,
  isLateHour,
} from '@/utils/calculations';
import {
  cancelAllWebPushJobs,
  ensureWebPushSubscription,
  hasScheduledWebPushForSlot,
  sendWebPushTestNotification,
  syncWebPushCigarette,
  syncWebPushMedications,
} from './webPush';

let webSwRegistered = false;
const firedWebKeys = new Set<string>();

function isWebNotificationSupported(): boolean {
  return typeof window !== 'undefined' && 'Notification' in window;
}

async function registerWebServiceWorker(): Promise<void> {
  if (
    webSwRegistered ||
    typeof navigator === 'undefined' ||
    !('serviceWorker' in navigator)
  ) {
    return;
  }
  try {
    const reg = await navigator.serviceWorker.register('/sw.js', {
      updateViaCache: 'none',
    });
    void reg.update().catch(() => undefined);
    webSwRegistered = true;
  } catch {
    // Ignore on unsupported contexts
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
      const readyReg = await Promise.race([
        navigator.serviceWorker.ready,
        new Promise<null>((resolve) => setTimeout(() => resolve(null), 1500)),
      ]);
      const reg = readyReg || (await navigator.serviceWorker.getRegistration());
      if (reg && 'showNotification' in reg) {
        const options = {
          body,
          icon: '/icon-192.png?v=2',
          badge: '/icon-192.png?v=2',
          tag,
          renotify: true,
          vibrate: [200, 100, 200],
        } as NotificationOptions;
        await reg.showNotification(title, options);
        return true;
      }
    }
  } catch {
    // Fallback to direct Notification constructor
  }

  try {
    new Notification(title, {
      body,
      icon: '/icon-192.png?v=2',
      tag,
    });
    return true;
  } catch {
    return false;
  }
}

export async function configureNotificationHandler(): Promise<void> {
  await registerWebServiceWorker();
}

export async function getNotificationPermissionStatus(): Promise<
  'granted' | 'denied' | 'undetermined' | 'web'
> {
  if (!isWebNotificationSupported()) return 'web';
  const perm = Notification.permission;
  if (perm === 'granted') return 'granted';
  if (perm === 'denied') return 'denied';
  return 'undetermined';
}

export async function requestNotificationPermissions(): Promise<boolean> {
  if (!isWebNotificationSupported()) return false;
  try {
    await registerWebServiceWorker();
    const result = await Notification.requestPermission();
    if (result === 'granted') {
      void ensureWebPushSubscription();
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

export function clearFiredWebNotifications(): void {
  firedWebKeys.clear();
}

export async function cancelAllAppNotifications(): Promise<void> {
  clearFiredWebNotifications();
  await cancelAllWebPushJobs();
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
  await syncWebPushMedications(items, doseLogs);
}

export async function syncCigaretteNotification(
  enabled: boolean,
  status: SmokingStatus
): Promise<void> {
  await syncWebPushCigarette(enabled, status);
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
    if (
      !hasScheduledWebPushForSlot('cigarette_ready', smokingStatus.nextAllowedAt) &&
      now - smokingStatus.nextAllowedAt < 900_000 &&
      !firedWebKeys.has(key)
    ) {
      firedWebKeys.add(key);
      void showWebNotification(
        'Botão verde liberado! 💚',
        'Seu intervalo acabou. Se quiser pular este cigarro, seu corpo agradece!',
        key
      );
    }
  }
}

export async function sendTestNotification(): Promise<boolean> {
  const granted = await requestNotificationPermissions();
  if (!granted) return false;
  const pushResult = await sendWebPushTestNotification();
  if (pushResult.status === 'scheduled') {
    return true;
  }
  await new Promise((resolve) => setTimeout(resolve, 800));
  return showWebNotification(
    'Lembretes ativados! 💚',
    'Você receberá seus avisos de remédios, patches e metas por aqui.',
    'test_notif'
  );
}
