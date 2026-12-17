import { Platform } from 'react-native';
import { SmokingStatus, SupportDoseLog, SupportItem, SupportType } from '@/types/app';
import {
  BUPROPION_LATE_WARNING,
  getSupportItemStatus,
  isBupropionName,
  isLateHour,
} from '@/utils/calculations';

const JOBS_STORAGE_KEY = 'parar_de_fumar_web_push_jobs_v1';
const SLOT_CIGARETTE = 'cigarette_ready';

export type WebPushServerConfig = {
  enabled: boolean;
  publicKey: string | null;
};

export type WebPushStatus =
  | 'ready'
  | 'needs_permission'
  | 'server_unconfigured'
  | 'unsupported';

export type WebPushTestResult =
  | { status: 'scheduled' }
  | { status: 'unconfigured' }
  | { status: 'failed'; reason: string };

interface StoredPushJob {
  messageId: string;
  deliverAt: number;
  signature: string;
}

type StoredJobsMap = Record<string, StoredPushJob>;

let cachedConfig: WebPushServerConfig | null = null;

function arraysEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i += 1) {
    if (a[i] !== b[i]) return false;
  }
  return true;
}

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const buffer = new ArrayBuffer(rawData.length);
  const outputArray = new Uint8Array(buffer);
  for (let i = 0; i < rawData.length; i += 1) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export function isWebPushCapable(): boolean {
  return (
    Platform.OS === 'web' &&
    typeof window !== 'undefined' &&
    typeof navigator !== 'undefined' &&
    'serviceWorker' in navigator &&
    'PushManager' in window &&
    'Notification' in window
  );
}

export async function getWebPushServerConfig(
  forceRefresh = false
): Promise<WebPushServerConfig> {
  if (Platform.OS !== 'web') {
    return { enabled: false, publicKey: null };
  }
  if (cachedConfig && !forceRefresh) {
    return cachedConfig;
  }
  try {
    const res = await fetch('/api/push/config', { cache: 'no-store' });
    if (!res.ok) {
      return { enabled: false, publicKey: null };
    }
    const contentType = res.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) {
      return { enabled: false, publicKey: null };
    }
    const json = (await res.json()) as Partial<WebPushServerConfig>;
    cachedConfig = {
      enabled: Boolean(json.enabled && json.publicKey),
      publicKey: typeof json.publicKey === 'string' ? json.publicKey : null,
    };
    return cachedConfig;
  } catch {
    return { enabled: false, publicKey: null };
  }
}

export async function getWebPushStatus(forceRefresh = false): Promise<WebPushStatus> {
  if (!isWebPushCapable()) {
    return 'unsupported';
  }
  const config = await getWebPushServerConfig(forceRefresh);
  if (!config.enabled || !config.publicKey) {
    return 'server_unconfigured';
  }
  if (Notification.permission !== 'granted') {
    return 'needs_permission';
  }
  return 'ready';
}

async function ensureWebPushSubscriptionDetailed(): Promise<{
  subscription: PushSubscriptionJSON | null;
  error?: string;
}> {
  if (!isWebPushCapable()) {
    return { subscription: null, error: 'Navegador não suporta PushManager/ServiceWorker' };
  }
  if (Notification.permission !== 'granted') {
    return { subscription: null, error: 'Permissão de notificação não concedida' };
  }
  const config = await getWebPushServerConfig(true);
  if (!config.enabled || !config.publicKey) {
    return { subscription: null, error: 'Servidor Web Push não configurado' };
  }

  try {
    const registered = await navigator.serviceWorker.register('/sw.js', {
      updateViaCache: 'none',
    });
    await registered.update().catch(() => undefined);

    const readyReg = await Promise.race([
      navigator.serviceWorker.ready,
      new Promise<null>((resolve) => setTimeout(() => resolve(null), 5000)),
    ]);
    const reg = readyReg || (await navigator.serviceWorker.getRegistration());
    if (!reg || !('pushManager' in reg)) {
      return { subscription: null, error: 'Service Worker não ficou ativo' };
    }

    const appServerKey = urlBase64ToUint8Array(config.publicKey);
    let sub = await reg.pushManager.getSubscription();
    if (sub && sub.options?.applicationServerKey) {
      const existingKey = new Uint8Array(sub.options.applicationServerKey);
      if (!arraysEqual(existingKey, appServerKey)) {
        await sub.unsubscribe().catch(() => undefined);
        sub = null;
      }
    }

    if (!sub) {
      try {
        sub = await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: appServerKey,
        });
      } catch (err) {
        if (err instanceof DOMException && err.name === 'InvalidStateError') {
          const existing = await reg.pushManager.getSubscription();
          if (existing) {
            await existing.unsubscribe();
          }
          sub = await reg.pushManager.subscribe({
            userVisibleOnly: true,
            applicationServerKey: appServerKey,
          });
        } else {
          return {
            subscription: null,
            error: err instanceof Error ? err.message : 'Falha ao assinar PushManager',
          };
        }
      }
    }

    return { subscription: sub.toJSON() };
  } catch (err) {
    return {
      subscription: null,
      error: err instanceof Error ? err.message : 'Erro ao configurar Service Worker',
    };
  }
}

export async function ensureWebPushSubscription(): Promise<PushSubscriptionJSON | null> {
  const res = await ensureWebPushSubscriptionDetailed();
  return res.subscription;
}

function loadStoredJobs(): StoredJobsMap {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(JOBS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as StoredJobsMap) : {};
  } catch {
    return {};
  }
}

function saveStoredJobs(jobs: StoredJobsMap): void {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(JOBS_STORAGE_KEY, JSON.stringify(jobs));
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

export function hasScheduledWebPushForSlot(slot: string, deliverAt: number): boolean {
  if (Platform.OS !== 'web') return false;
  const jobs = loadStoredJobs();
  const job = jobs[slot];
  if (!job) return false;
  return Math.abs(job.deliverAt - deliverAt) < 2000;
}

async function scheduleSlotPush(
  slot: string,
  params: {
    deliverAt: number;
    title: string;
    body: string;
    tag: string;
    url: string;
    signature: string;
  }
): Promise<boolean> {
  const jobs = loadStoredJobs();
  const existing = jobs[slot];
  if (
    existing &&
    existing.signature === params.signature &&
    existing.deliverAt > Date.now() - 5000
  ) {
    return true;
  }

  const subscription = await ensureWebPushSubscription();
  if (!subscription) {
    return false;
  }

  try {
    const res = await fetch('/api/push/schedule', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        subscription,
        deliverAt: params.deliverAt,
        title: params.title,
        body: params.body,
        tag: params.tag,
        url: params.url,
        cancelMessageId: existing?.messageId,
      }),
    });
    if (!res.ok) return false;
    const json = (await res.json()) as { ok?: boolean; messageId?: string };
    if (!json.ok || !json.messageId) return false;

    const latestJobs = loadStoredJobs();
    latestJobs[slot] = {
      messageId: json.messageId,
      deliverAt: params.deliverAt,
      signature: params.signature,
    };
    saveStoredJobs(latestJobs);
    return true;
  } catch {
    return false;
  }
}

async function cancelSlotPush(slot: string): Promise<void> {
  const jobs = loadStoredJobs();
  const existing = jobs[slot];
  if (!existing) return;

  delete jobs[slot];
  saveStoredJobs(jobs);

  try {
    await fetch('/api/push/schedule', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        cancelMessageId: existing.messageId,
        cancelOnly: true,
      }),
    });
  } catch {
    // Ignore network error during cancellation
  }
}

export async function syncWebPushCigarette(
  enabled: boolean,
  status: SmokingStatus
): Promise<void> {
  if (!isWebPushCapable()) return;

  if (
    !enabled ||
    status.canSmoke ||
    status.reason !== 'cooldown' ||
    status.remainingMs <= 5000
  ) {
    await cancelSlotPush(SLOT_CIGARETTE);
    return;
  }

  await scheduleSlotPush(SLOT_CIGARETTE, {
    deliverAt: status.nextAllowedAt,
    signature: `${status.nextAllowedAt}|${status.lastSmokeAt ?? 0}`,
    title: 'Botão verde liberado! 💚',
    body: 'Seu intervalo acabou. Se conseguir pular este cigarro, seu corpo agradece!',
    tag: 'cigarette_ready',
    url: '/',
  });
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

function getNextFixedTimeMs(fixedTimes: string[], now: number): number | null {
  let earliest: number | null = null;
  const baseDate = new Date(now);

  for (const timeStr of fixedTimes) {
    const [hStr, mStr] = timeStr.split(':');
    const hour = Number(hStr);
    const minute = Number(mStr);
    if (!Number.isInteger(hour) || !Number.isInteger(minute)) continue;
    if (hour < 0 || hour > 23 || minute < 0 || minute > 59) continue;

    const candidate = new Date(
      baseDate.getFullYear(),
      baseDate.getMonth(),
      baseDate.getDate(),
      hour,
      minute,
      0,
      0
    );
    if (candidate.getTime() <= now + 5000) {
      candidate.setDate(candidate.getDate() + 1);
    }
    const ts = candidate.getTime();
    if (earliest === null || ts < earliest) {
      earliest = ts;
    }
  }

  return earliest;
}

export async function syncWebPushMedications(
  items: SupportItem[],
  doseLogs: SupportDoseLog[]
): Promise<void> {
  if (!isWebPushCapable()) return;

  const now = Date.now();
  const activeSlots = new Set<string>();

  for (const item of items) {
    if (!item.reminderEnabled || item.scheduleType === 'as_needed') continue;

    let nextTs: number | null = null;
    if (item.scheduleType === 'fixed_times') {
      nextTs = getNextFixedTimeMs(item.fixedTimes, now);
    } else {
      const status = getSupportItemStatus(item, doseLogs, now);
      if (status.nextDueAt && status.nextDueAt > now + 5000) {
        nextTs = status.nextDueAt;
      }
    }

    if (!nextTs) continue;

    const slot = `med:${item.id}`;
    activeSlots.add(slot);

    const title = `${getSupportActionVerb(item.type)}: ${item.name}`;
    const baseBody = item.dosage
      ? `Dosagem: ${item.dosage}. Abra o app para registrar quando usar.`
      : 'Abra o app para registrar quando usar.';
    const body =
      isBupropionName(item.name) && isLateHour(nextTs)
        ? `⚠️ ${BUPROPION_LATE_WARNING}`
        : baseBody;

    await scheduleSlotPush(slot, {
      deliverAt: nextTs,
      signature: `${nextTs}|${title}|${body}`,
      title,
      body,
      tag: `support_${item.id}`,
      url: '/support',
    });
  }

  const storedJobs = loadStoredJobs();
  for (const slot of Object.keys(storedJobs)) {
    if (slot.startsWith('med:') && !activeSlots.has(slot)) {
      await cancelSlotPush(slot);
    }
  }
}

export async function cancelAllWebPushJobs(): Promise<void> {
  if (Platform.OS !== 'web') return;
  const jobs = loadStoredJobs();
  const slots = Object.keys(jobs);
  await Promise.all(slots.map((slot) => cancelSlotPush(slot)));
  saveStoredJobs({});
}

export async function sendWebPushTestNotification(): Promise<WebPushTestResult> {
  if (!isWebPushCapable()) {
    return { status: 'failed', reason: 'Navegador sem suporte a Web Push' };
  }

  const config = await getWebPushServerConfig(true);
  if (!config.enabled || !config.publicKey) {
    return { status: 'unconfigured' };
  }

  const { subscription, error } = await ensureWebPushSubscriptionDetailed();
  if (!subscription) {
    return {
      status: 'failed',
      reason: error || 'Não foi possível criar assinatura push',
    };
  }

  try {
    const res = await fetch('/api/push/schedule', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        subscription,
        delaySeconds: 6,
        title: 'Push em segundo plano ativo! 💚',
        body: 'Mesmo com a tela apagada, vamos te avisar quando ficar verde.',
        tag: 'test_push',
        url: '/',
      }),
    });
    const json = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      error?: string;
    };
    if (!res.ok || !json.ok) {
      return {
        status: 'failed',
        reason: json.error || `HTTP ${res.status}`,
      };
    }
    return { status: 'scheduled' };
  } catch (err) {
    return {
      status: 'failed',
      reason: err instanceof Error ? err.message : 'Erro de rede ao agendar teste',
    };
  }
}
