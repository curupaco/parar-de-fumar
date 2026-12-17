import { HEALTH_MILESTONES, HealthMilestone } from '@/constants/health';
import {
  AlternativeLog,
  ChartDayData,
  CigaretteLog,
  FinancialStats,
  ResistanceLog,
  SmokingStatus,
  SupportDoseLog,
  SupportItem,
  SupportItemStatus,
  TriggerType,
  UserProfile,
} from '@/types/app';

const WEEKDAY_LABELS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];

export function pad2(n: number): string {
  return String(Math.floor(n)).padStart(2, '0');
}

/**
 * Returns local YYYY-MM-DD key without UTC shift.
 */
export function getLocalDateKey(input: Date | number = Date.now()): string {
  const d = typeof input === 'number' ? new Date(input) : input;
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

export function getStartOfLocalDayMs(input: Date | number = Date.now()): number {
  const d = typeof input === 'number' ? new Date(input) : new Date(input.getTime());
  return new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, 0, 0, 0).getTime();
}

export function getNextMidnightMs(now: number = Date.now()): number {
  const d = new Date(now);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1, 0, 0, 0, 0).getTime();
}

export function getIntervalMinutes(awakeHours: number, dailyLimit: number): number {
  if (dailyLimit <= 0 || awakeHours <= 0) {
    return 0;
  }
  return Math.max(1, Math.round((awakeHours * 60) / dailyLimit));
}

export function formatInterval(minutes: number): string {
  if (minutes <= 0) return '0 min';
  const hrs = Math.floor(minutes / 60);
  const mins = Math.round(minutes % 60);
  if (hrs === 0) return `${mins} min`;
  if (mins === 0) return `${hrs}h`;
  return `${hrs}h ${mins}min`;
}

export function formatCountdown(ms: number): string {
  const totalSeconds = Math.max(0, Math.ceil(ms / 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  if (hours > 0) {
    return `${pad2(hours)}:${pad2(minutes)}:${pad2(seconds)}`;
  }
  return `${pad2(minutes)}:${pad2(seconds)}`;
}

export function formatClockTime(timestamp: number): string {
  const d = new Date(timestamp);
  return `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}

export function formatCurrencyBRL(value: number): string {
  const safe = Number.isFinite(value) ? Math.max(0, value) : 0;
  const [intPart, decPart] = safe.toFixed(2).split('.');
  const withThousands = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `R$ ${withThousands},${decPart}`;
}

export function formatDateHeader(dateKey: string, now: number = Date.now()): string {
  const todayKey = getLocalDateKey(now);
  if (dateKey === todayKey) return 'Hoje';

  const yesterdayKey = getLocalDateKey(getStartOfLocalDayMs(now) - 86_400_000);
  if (dateKey === yesterdayKey) return 'Ontem';

  const [y, m, d] = dateKey.split('-');
  return `${d}/${m}/${y}`;
}

function computeIntervalStatus(
  awakeHours: number,
  rawDailyLimit: number,
  todayLogs: { timestamp: number }[],
  now: number
): SmokingStatus {
  const sorted = [...todayLogs].sort((a, b) => a.timestamp - b.timestamp);
  const smokedToday = sorted.length;
  const dailyLimit = Math.max(0, rawDailyLimit);
  const intervalMinutes = getIntervalMinutes(awakeHours, dailyLimit);
  const lastSmokeAt = smokedToday > 0 ? sorted[smokedToday - 1].timestamp : null;

  if (dailyLimit <= 0) {
    const nextMidnight = getNextMidnightMs(now);
    const remainingMs = Math.max(0, nextMidnight - now);
    const anchor = lastSmokeAt ?? getStartOfLocalDayMs(now);
    const span = Math.max(1, nextMidnight - anchor);
    const progress = Math.min(1, Math.max(0, (now - anchor) / span));
    return {
      canSmoke: false,
      reason: 'daily_limit',
      smokedToday,
      dailyLimit,
      intervalMinutes,
      remainingMs,
      remainingMinutes: Math.max(1, Math.ceil(remainingMs / 60_000)),
      nextAllowedAt: nextMidnight,
      progress,
      lastSmokeAt,
    };
  }

  if (smokedToday === 0 || lastSmokeAt === null) {
    return {
      canSmoke: true,
      reason: 'first_of_day',
      smokedToday: 0,
      dailyLimit,
      intervalMinutes,
      remainingMs: 0,
      remainingMinutes: 0,
      nextAllowedAt: now,
      progress: 1,
      lastSmokeAt: null,
    };
  }

  if (smokedToday >= dailyLimit) {
    const nextMidnight = getNextMidnightMs(now);
    const remainingMs = Math.max(0, nextMidnight - now);
    const anchor = lastSmokeAt ?? getStartOfLocalDayMs(now);
    const span = Math.max(1, nextMidnight - anchor);
    const progress = Math.min(1, Math.max(0, (now - anchor) / span));
    return {
      canSmoke: false,
      reason: 'daily_limit',
      smokedToday,
      dailyLimit,
      intervalMinutes,
      remainingMs,
      remainingMinutes: Math.max(1, Math.ceil(remainingMs / 60_000)),
      nextAllowedAt: nextMidnight,
      progress,
      lastSmokeAt,
    };
  }

  const intervalMs = intervalMinutes * 60_000;
  const nextAllowedAt = lastSmokeAt + intervalMs;

  if (now >= nextAllowedAt) {
    return {
      canSmoke: true,
      reason: 'ready',
      smokedToday,
      dailyLimit,
      intervalMinutes,
      remainingMs: 0,
      remainingMinutes: 0,
      nextAllowedAt,
      progress: 1,
      lastSmokeAt,
    };
  }

  const remainingMs = Math.max(0, nextAllowedAt - now);
  const elapsedMs = Math.max(0, now - lastSmokeAt);
  const progress = intervalMs > 0 ? Math.min(1, Math.max(0, elapsedMs / intervalMs)) : 0;

  return {
    canSmoke: false,
    reason: 'cooldown',
    smokedToday,
    dailyLimit,
    intervalMinutes,
    remainingMs,
    remainingMinutes: Math.max(1, Math.ceil(remainingMs / 60_000)),
    nextAllowedAt,
    progress,
    lastSmokeAt,
  };
}

export function getSmokingStatus(
  profile: UserProfile,
  cigaretteLogs: CigaretteLog[],
  now: number = Date.now()
): SmokingStatus {
  const todayKey = getLocalDateKey(now);
  const todayLogs = cigaretteLogs.filter((log) => log.dateKey === todayKey);
  return computeIntervalStatus(profile.awakeHours, profile.dailyLimit, todayLogs, now);
}

export function getAlternativeStatus(
  profile: UserProfile,
  alternativeLogs: AlternativeLog[],
  now: number = Date.now()
): SmokingStatus {
  const todayKey = getLocalDateKey(now);
  const todayLogs = alternativeLogs.filter((log) => log.dateKey === todayKey);
  return computeIntervalStatus(
    profile.awakeHours,
    profile.alternativeDailyLimit,
    todayLogs,
    now
  );
}

export function getAlternativeStats(
  alternativeLogs: AlternativeLog[],
  now: number = Date.now()
): { todayCount: number; last7DaysCount: number; totalCount: number } {
  const todayKey = getLocalDateKey(now);
  const sevenDaysStart = getStartOfLocalDayMs(now) - 6 * 86_400_000;
  let todayCount = 0;
  let last7DaysCount = 0;

  for (const log of alternativeLogs) {
    if (log.dateKey === todayKey) todayCount += 1;
    if (log.timestamp >= sevenDaysStart) last7DaysCount += 1;
  }

  return {
    todayCount,
    last7DaysCount,
    totalCount: alternativeLogs.length,
  };
}

export function getFinancialStats(
  profile: UserProfile,
  cigaretteLogs: CigaretteLog[],
  now: number = Date.now()
): FinancialStats {
  const startDayMs = getStartOfLocalDayMs(profile.startedAt);
  const todayDayMs = getStartOfLocalDayMs(now);
  const daysActive = Math.max(1, Math.floor((todayDayMs - startDayMs) / 86_400_000) + 1);
  const completedPastDays = Math.max(0, daysActive - 1);

  const todayStartAnchor = Math.max(todayDayMs, profile.startedAt);
  const awakeWindowMs = Math.max(1, profile.awakeHours) * 3_600_000;
  const todayFraction = Math.min(1, Math.max(0, (now - todayStartAnchor) / awakeWindowMs));

  const pricePerCigarette =
    profile.cigarettesPerPack > 0 ? profile.packPrice / profile.cigarettesPerPack : 0;

  const expectedBaseline =
    (completedPastDays + todayFraction) * Math.max(0, profile.baselineDailyCigarettes);
  const smokedSinceStart = cigaretteLogs.filter((l) => l.timestamp >= startDayMs).length;
  const cigarettesAvoided = Math.floor(Math.max(0, expectedBaseline - smokedSinceStart));
  const moneySaved = cigarettesAvoided * pricePerCigarette;

  const dailyDelta = Math.max(0, profile.baselineDailyCigarettes - profile.dailyLimit);
  const projectedMonthlySavings = dailyDelta * 30 * pricePerCigarette;

  return {
    daysActive,
    pricePerCigarette,
    cigarettesAvoided,
    moneySaved,
    projectedMonthlySavings,
  };
}

export function getStreakDays(
  profile: UserProfile,
  cigaretteLogs: CigaretteLog[],
  now: number = Date.now()
): number {
  const startDayMs = getStartOfLocalDayMs(profile.startedAt);
  const todayDayMs = getStartOfLocalDayMs(now);

  const countsByDay = new Map<string, number>();
  for (const log of cigaretteLogs) {
    countsByDay.set(log.dateKey, (countsByDay.get(log.dateKey) ?? 0) + 1);
  }

  let streak = 0;
  for (let i = 0; i < 365; i++) {
    const dayMs = todayDayMs - i * 86_400_000;
    if (dayMs < startDayMs) break;

    const key = getLocalDateKey(dayMs);
    const smoked = countsByDay.get(key) ?? 0;
    if (smoked <= profile.dailyLimit) {
      streak += 1;
    } else {
      break;
    }
  }

  return streak;
}

export function getLast7DaysChartData(
  cigaretteLogs: CigaretteLog[],
  resistanceLogs: ResistanceLog[],
  now: number = Date.now()
): ChartDayData[] {
  const todayDayMs = getStartOfLocalDayMs(now);
  const todayKey = getLocalDateKey(now);

  const days: ChartDayData[] = [];
  for (let offset = 6; offset >= 0; offset--) {
    const dayMs = todayDayMs - offset * 86_400_000;
    const dateObj = new Date(dayMs);
    const dateKey = getLocalDateKey(dayMs);

    const dayCigs = cigaretteLogs.filter((c) => c.dateKey === dateKey);
    const onTimeCount = dayCigs.filter((c) => c.kind === 'on_time').length;
    const slipCount = dayCigs.filter((c) => c.kind === 'slip').length;
    const resistanceCount = resistanceLogs.filter((r) => r.dateKey === dateKey).length;

    days.push({
      dateKey,
      label: WEEKDAY_LABELS[dateObj.getDay()],
      onTimeCount,
      slipCount,
      totalSmoked: onTimeCount + slipCount,
      resistanceCount,
      isToday: dateKey === todayKey,
    });
  }

  return days;
}

export function getSupportItemStatus(
  item: SupportItem,
  doseLogs: SupportDoseLog[],
  now: number = Date.now()
): SupportItemStatus {
  const todayKey = getLocalDateKey(now);
  const itemLogs = doseLogs
    .filter((l) => l.itemId === item.id)
    .sort((a, b) => b.timestamp - a.timestamp);

  const takenTodayCount = itemLogs.filter((l) => l.dateKey === todayKey).length;
  const lastTakenAt = itemLogs.length > 0 ? itemLogs[0].timestamp : null;

  if (item.scheduleType === 'as_needed') {
    return {
      takenTodayCount,
      lastTakenAt,
      nextDueAt: null,
      isDueNow: false,
      statusLabel:
        takenTodayCount > 0 && lastTakenAt !== null
          ? `Último às ${formatClockTime(lastTakenAt)}`
          : 'Uso livre • quando bater a fissura',
    };
  }

  if (item.scheduleType === 'interval') {
    const intervalMs = Math.max(1, item.intervalHours) * 3_600_000;
    if (lastTakenAt === null) {
      return {
        takenTodayCount,
        lastTakenAt: null,
        nextDueAt: now,
        isDueNow: true,
        statusLabel: 'Pronto para registrar a 1ª dose',
      };
    }

    const nextDueAt = lastTakenAt + intervalMs;
    const isDueNow = now >= nextDueAt;
    return {
      takenTodayCount,
      lastTakenAt,
      nextDueAt,
      isDueNow,
      statusLabel: isDueNow
        ? 'Na hora da próxima dose!'
        : `Próxima às ${formatClockTime(nextDueAt)}`,
    };
  }

  // Fixed times schedule
  const validTimes = item.fixedTimes
    .map((t) => {
      const [hStr, mStr] = t.split(':');
      return { h: Number(hStr), m: Number(mStr), raw: t };
    })
    .filter((t) => Number.isInteger(t.h) && Number.isInteger(t.m))
    .sort((a, b) => a.h * 60 + a.m - (b.h * 60 + b.m));

  if (validTimes.length === 0) {
    return {
      takenTodayCount,
      lastTakenAt,
      nextDueAt: null,
      isDueNow: false,
      statusLabel: takenTodayCount > 0 ? `Registrado ${takenTodayCount}x hoje` : 'Sem horários definidos',
    };
  }

  const nowDate = new Date(now);
  const nowMinutes = nowDate.getHours() * 60 + nowDate.getMinutes();

  const nextToday = validTimes.find((t) => t.h * 60 + t.m > nowMinutes);
  let nextDueAt: number;
  if (nextToday) {
    nextDueAt = new Date(
      nowDate.getFullYear(),
      nowDate.getMonth(),
      nowDate.getDate(),
      nextToday.h,
      nextToday.m,
      0,
      0
    ).getTime();
  } else {
    const firstTomorrow = validTimes[0];
    nextDueAt = new Date(
      nowDate.getFullYear(),
      nowDate.getMonth(),
      nowDate.getDate() + 1,
      firstTomorrow.h,
      firstTomorrow.m,
      0,
      0
    ).getTime();
  }

  const passedSlotsCount = validTimes.filter((t) => t.h * 60 + t.m <= nowMinutes).length;
  const isDueNow = takenTodayCount < passedSlotsCount;

  return {
    takenTodayCount,
    lastTakenAt,
    nextDueAt,
    isDueNow,
    statusLabel: isDueNow
      ? 'Dose pendente agora'
      : nextToday
        ? `Próximo às ${nextToday.raw}`
        : `Amanhã às ${validTimes[0].raw}`,
  };
}

export interface HealthMilestoneStatus extends HealthMilestone {
  unlocked: boolean;
  progress: number;
}

export interface HealthProgress {
  elapsedMinutes: number;
  unlockedCount: number;
  nextMilestone: HealthMilestoneStatus | null;
  nextProgress: number;
  remainingMinutesToNext: number;
  milestonesWithStatus: HealthMilestoneStatus[];
}

export function formatDurationCompact(minutes: number): string {
  const safe = Math.max(0, Math.floor(minutes));
  if (safe < 60) return `${safe} min`;
  const hours = Math.floor(safe / 60);
  if (hours < 24) {
    const mins = safe % 60;
    return mins > 0 ? `${hours}h ${mins}min` : `${hours}h`;
  }
  const days = Math.floor(hours / 24);
  const remHours = hours % 24;
  return remHours > 0 ? `${days}d ${remHours}h` : `${days}d`;
}

export function getHealthProgress(
  profile: UserProfile,
  cigaretteLogs: CigaretteLog[],
  now: number = Date.now()
): HealthProgress {
  let referenceTimestamp = profile.startedAt;
  for (const log of cigaretteLogs) {
    if (log.timestamp > referenceTimestamp) {
      referenceTimestamp = log.timestamp;
    }
  }

  const elapsedMinutes = Math.max(0, (now - referenceTimestamp) / 60_000);

  const milestonesWithStatus: HealthMilestoneStatus[] = HEALTH_MILESTONES.map((m) => {
    const unlocked = elapsedMinutes >= m.minutes;
    const progress = Math.min(1, Math.max(0, elapsedMinutes / m.minutes));
    return {
      ...m,
      unlocked,
      progress,
    };
  });

  const unlockedCount = milestonesWithStatus.filter((m) => m.unlocked).length;
  const nextMilestone = milestonesWithStatus.find((m) => !m.unlocked) ?? null;
  const nextProgress = nextMilestone ? nextMilestone.progress : 1;
  const remainingMinutesToNext = nextMilestone
    ? Math.max(1, Math.ceil(nextMilestone.minutes - elapsedMinutes))
    : 0;

  return {
    elapsedMinutes,
    unlockedCount,
    nextMilestone,
    nextProgress,
    remainingMinutesToNext,
    milestonesWithStatus,
  };
}

export interface TriggerSummaryItem {
  trigger: TriggerType;
  count: number;
  percent: number;
}

export function getTriggerBreakdown(
  cigaretteLogs: CigaretteLog[],
  alternativeLogs: AlternativeLog[] = []
): TriggerSummaryItem[] {
  const counts = new Map<TriggerType, number>();
  let total = 0;

  for (const log of cigaretteLogs) {
    if (log.trigger) {
      counts.set(log.trigger, (counts.get(log.trigger) ?? 0) + 1);
      total += 1;
    }
  }
  for (const log of alternativeLogs) {
    if (log.trigger) {
      counts.set(log.trigger, (counts.get(log.trigger) ?? 0) + 1);
      total += 1;
    }
  }

  if (total === 0) return [];

  return Array.from(counts.entries())
    .map(([trigger, count]) => ({
      trigger,
      count,
      percent: Math.round((count / total) * 100),
    }))
    .sort((a, b) => b.count - a.count);
}

export interface GreenBonusInfo {
  bonusMs: number;
  activeSkipStartedAt: number | null;
  activeSkipElapsedMs: number;
}

export function getGreenBonusMs(
  profile: UserProfile,
  status: SmokingStatus,
  resistanceLogs: ResistanceLog[],
  track: 'tobacco' | 'alternative',
  now: number = Date.now()
): GreenBonusInfo {
  if (!status.canSmoke) {
    return {
      bonusMs: 0,
      activeSkipStartedAt: null,
      activeSkipElapsedMs: 0,
    };
  }

  const todayKey = getLocalDateKey(now);
  const startAnchor = Math.max(getStartOfLocalDayMs(now), profile.startedAt);
  const bonusMs =
    status.reason === 'ready'
      ? Math.max(0, now - status.nextAllowedAt)
      : Math.max(0, now - startAnchor);

  const minSkipTs = status.lastSmokeAt ?? getStartOfLocalDayMs(now);
  const latestSkip = resistanceLogs
    .filter(
      (r) =>
        r.dateKey === todayKey &&
        r.source === 'skip_green' &&
        (r.track ?? 'tobacco') === track &&
        r.timestamp >= minSkipTs
    )
    .sort((a, b) => b.timestamp - a.timestamp)[0];

  return {
    bonusMs,
    activeSkipStartedAt: latestSkip ? latestSkip.timestamp : null,
    activeSkipElapsedMs: latestSkip ? Math.max(0, now - latestSkip.timestamp) : 0,
  };
}

export type PeriodBucket = 'dawn' | 'morning' | 'afternoon' | 'night';

export interface PeriodSummary {
  id: PeriodBucket;
  label: string;
  range: string;
  emoji: string;
  count: number;
  slipCount: number;
  percent: number;
}

export interface PeriodBreakdownResult {
  periods: PeriodSummary[];
  total: number;
  peakPeriod: PeriodSummary | null;
}

export function getPeriodBreakdown(
  cigaretteLogs: CigaretteLog[],
  alternativeLogs: AlternativeLog[] = []
): PeriodBreakdownResult {
  const buckets: Omit<PeriodSummary, 'count' | 'slipCount' | 'percent'>[] = [
    { id: 'dawn', label: 'Madrugada', range: '00h–05h', emoji: '🌙' },
    { id: 'morning', label: 'Manhã', range: '06h–11h', emoji: '☀️' },
    { id: 'afternoon', label: 'Tarde', range: '12h–17h', emoji: '🌤️' },
    { id: 'night', label: 'Noite', range: '18h–23h', emoji: '🌆' },
  ];

  const counts = { dawn: 0, morning: 0, afternoon: 0, night: 0 };
  const slips = { dawn: 0, morning: 0, afternoon: 0, night: 0 };

  const tally = (ts: number, kind: CigaretteLog['kind']) => {
    const h = new Date(ts).getHours();
    const bucket: PeriodBucket =
      h < 6 ? 'dawn' : h < 12 ? 'morning' : h < 18 ? 'afternoon' : 'night';
    counts[bucket] += 1;
    if (kind === 'slip') slips[bucket] += 1;
  };

  for (const log of cigaretteLogs) tally(log.timestamp, log.kind);
  for (const log of alternativeLogs) tally(log.timestamp, log.kind);

  const total =
    counts.dawn + counts.morning + counts.afternoon + counts.night;

  const periods: PeriodSummary[] = buckets.map((b) => ({
    ...b,
    count: counts[b.id],
    slipCount: slips[b.id],
    percent: total > 0 ? Math.round((counts[b.id] / total) * 100) : 0,
  }));

  let peakPeriod: PeriodSummary | null = null;
  if (total > 0) {
    peakPeriod = [...periods].sort((a, b) => b.count - a.count)[0] ?? null;
  }

  return { periods, total, peakPeriod };
}

export const BUPROPION_LATE_WARNING =
  'Não é recomendado tomar Bupropiona após as 18h (pode causar dificuldade para dormir).';

export function isBupropionName(name: string): boolean {
  const normalized = name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
  if (
    normalized.includes('bupropion') ||
    normalized.includes('zyban') ||
    normalized.includes('wellbutrin') ||
    normalized.includes('zetron')
  ) {
    return true;
  }
  return /\bbup\b/.test(normalized);
}

export function hasLateScheduleTime(fixedTimes: string[]): boolean {
  return fixedTimes.some((t) => {
    const [hStr] = t.split(':');
    const h = Number(hStr);
    return Number.isInteger(h) && h >= 18;
  });
}

export function isLateHour(timestamp: number = Date.now()): boolean {
  return new Date(timestamp).getHours() >= 18;
}

export function isOralMedicationName(name: string): boolean {
  if (isBupropionName(name)) return true;
  const normalized = name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
  return (
    normalized.includes('vareniclin') ||
    normalized.includes('champix') ||
    normalized.includes('nortriptilin') ||
    normalized.includes('comprimido')
  );
}
