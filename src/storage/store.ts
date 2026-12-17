import { createEmptyDailyLog, DEFAULT_SETTINGS, INITIAL_APP_DATA } from '../data/defaults';
import type {
  ActiveReminder,
  AppData,
  AppSettings,
  DailyLog,
  WorkoutTemplate,
} from '../types/app';
import {
  fromDateKey,
  getISOWeekNumber,
  getWeekdayKey,
  minutesToHHMM,
  timeToMinutes,
  toDateKey,
} from '../utils/date';

const STORAGE_KEY = 'lotus_rotina_data_v1';
const SAFETY_BACKUP_KEY = 'lotus_rotina_safety_backup_v1';

export function hasLogActivity(log?: DailyLog): boolean {
  if (!log) return false;
  return (
    log.waterMl > 0 ||
    log.waterEntries.length > 0 ||
    Object.keys(log.medLogs || {}).length > 0 ||
    Object.keys(log.mealLogs || {}).length > 0 ||
    Boolean(log.workoutLog?.completed) ||
    Boolean(log.workoutLog?.cardioDone) ||
    Object.keys(log.workoutLog?.exercises || {}).length > 0
  );
}

export function mergeMissingLocalLogs(local: AppData, cloud: AppData): { merged: AppData; hadLocalAdditions: boolean } {
  const mergedLogs: Record<string, DailyLog> = { ...(cloud.logs || {}) };
  let hadLocalAdditions = false;

  for (const [dateKey, localLog] of Object.entries(local.logs || {})) {
    if (hasLogActivity(localLog) && !hasLogActivity(mergedLogs[dateKey])) {
      mergedLogs[dateKey] = localLog;
      hadLocalAdditions = true;
    }
  }

  return {
    merged: {
      ...cloud,
      logs: mergedLogs,
      updatedAt: hadLocalAdditions ? Date.now() : cloud.updatedAt,
    },
    hadLocalAdditions,
  };
}

export function loadAppData(): AppData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return INITIAL_APP_DATA;
    const parsed = JSON.parse(raw) as Partial<AppData>;
    const existingMeds = parsed.settings?.medications || [];
    const needsAnticoncepcionalMigration =
      (parsed.version ?? 1) < 2 &&
      !existingMeds.some((m) => m.id === 'med-anticoncepcional');

    const mergedMeds = needsAnticoncepcionalMigration
      ? [...DEFAULT_SETTINGS.medications, ...existingMeds]
      : existingMeds;

    return {
      version: 2,
      settings: {
        ...DEFAULT_SETTINGS,
        ...(parsed.settings || {}),
        medications: mergedMeds,
        waterReminder: {
          ...DEFAULT_SETTINGS.waterReminder,
          ...(parsed.settings?.waterReminder || {}),
        },
        workoutTemplates: {
          ...DEFAULT_SETTINGS.workoutTemplates,
          ...(parsed.settings?.workoutTemplates || {}),
        },
        weeklySchedule: {
          ...DEFAULT_SETTINGS.weeklySchedule,
          ...(parsed.settings?.weeklySchedule || {}),
        },
      },
      logs: parsed.logs || {},
    };
  } catch {
    return INITIAL_APP_DATA;
  }
}

export function saveAppData(data: AppData): void {
  try {
    const serialized = JSON.stringify(data);
    localStorage.setItem(STORAGE_KEY, serialized);
    if (Object.values(data.logs || {}).some((l) => hasLogActivity(l))) {
      localStorage.setItem(SAFETY_BACKUP_KEY, serialized);
    }
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function getOrCreateLog(data: AppData, dateKey: string): DailyLog {
  return data.logs[dateKey] || createEmptyDailyLog(dateKey);
}

export interface ResolvedDayWorkout {
  type: 'A' | 'B' | 'cardio' | 'rest';
  template?: WorkoutTemplate;
  cardio?: string;
  label: string;
  isAlternatingFriday?: boolean;
}

export function resolveWorkoutForDate(
  settings: AppSettings,
  dateKey: string
): ResolvedDayWorkout {
  const date = fromDateKey(dateKey);
  const weekday = getWeekdayKey(date);
  const plan = settings.weeklySchedule[weekday];

  if (plan.type === 'rest') {
    return { type: 'rest', label: plan.label || 'Descanso' };
  }

  if (plan.type === 'cardio') {
    return {
      type: 'cardio',
      cardio: plan.cardio,
      label: plan.label,
    };
  }

  let resolvedId: 'A' | 'B' = 'A';
  let isAlt = false;
  if (plan.type === 'AB_ALT') {
    isAlt = true;
    const weekNum = getISOWeekNumber(date);
    resolvedId = weekNum % 2 === settings.fridayAltAnchorParity ? 'A' : 'B';
  } else {
    resolvedId = plan.type;
  }

  const template = settings.workoutTemplates[resolvedId];
  return {
    type: resolvedId,
    template,
    cardio: plan.cardio,
    label: plan.cardio ? `${plan.cardio} + ${template.title}` : template.title,
    isAlternatingFriday: isAlt,
  };
}

export interface DailyProgressSummary {
  completedGoals: number;
  totalGoals: number;
  percent: number;
  waterDone: boolean;
  medsDone: boolean;
  mealsDone: boolean;
  workoutDone: boolean;
  isRestDay: boolean;
  medsCompletedCount: number;
  medsTotalCount: number;
  mealsCompletedCount: number;
  mealsTotalCount: number;
  allDone: boolean;
}

export function computeDailyProgress(
  settings: AppSettings,
  log: DailyLog,
  dateKey: string
): DailyProgressSummary {
  const waterDone = log.waterMl >= settings.waterGoalMl;

  // Medications
  const activeMeds = settings.medications.filter((m) => m.active);
  let medsTotalCount = 0;
  let medsCompletedCount = 0;
  for (const med of activeMeds) {
    for (const t of med.times) {
      medsTotalCount++;
      const entry = log.medLogs[`${med.id}__${t}`];
      if (entry?.takenAt) medsCompletedCount++;
    }
  }
  const medsDone = medsTotalCount === 0 ? true : medsCompletedCount === medsTotalCount;

  // Meals
  const enabledMeals = settings.meals.filter((m) => m.enabled);
  const mealsTotalCount = enabledMeals.length;
  let mealsCompletedCount = 0;
  for (const meal of enabledMeals) {
    if (log.mealLogs[meal.id]?.doneAt) mealsCompletedCount++;
  }
  const mealsDone = mealsTotalCount === 0 ? true : mealsCompletedCount === mealsTotalCount;

  // Workout
  const workoutPlan = resolveWorkoutForDate(settings, dateKey);
  const isRestDay = workoutPlan.type === 'rest';
  const workoutDone = isRestDay ? true : log.workoutLog.completed;

  // Count goals that actually exist today
  let totalGoals = 1; // Water is always a goal
  let completedGoals = waterDone ? 1 : 0;

  if (medsTotalCount > 0) {
    totalGoals++;
    if (medsDone) completedGoals++;
  }
  if (mealsTotalCount > 0) {
    totalGoals++;
    if (mealsDone) completedGoals++;
  }
  if (!isRestDay) {
    totalGoals++;
    if (workoutDone) completedGoals++;
  }

  const percent = totalGoals > 0 ? Math.round((completedGoals / totalGoals) * 100) : 100;
  const allDone = completedGoals === totalGoals;

  return {
    completedGoals,
    totalGoals,
    percent,
    waterDone,
    medsDone,
    mealsDone,
    workoutDone,
    isRestDay,
    medsCompletedCount,
    medsTotalCount,
    mealsCompletedCount,
    mealsTotalCount,
    allDone,
  };
}

export function computeStreak(data: AppData, todayKey: string = toDateKey()): number {
  let streak = 0;
  const todayDate = fromDateKey(todayKey);

  // Check if today is already complete; if so, start counting from today, otherwise from yesterday
  const todayLog = getOrCreateLog(data, todayKey);
  const todaySummary = computeDailyProgress(data.settings, todayLog, todayKey);
  const startOffset = todaySummary.allDone ? 0 : 1;

  for (let i = startOffset; i < 365; i++) {
    const d = new Date(todayDate);
    d.setDate(todayDate.getDate() - i);
    const key = toDateKey(d);
    const log = data.logs[key];
    if (!log) break;
    const summary = computeDailyProgress(data.settings, log, key);
    if (summary.allDone) {
      streak++;
    } else {
      break;
    }
  }
  return streak;
}

export function getNextWaterReminderTime(settings: AppSettings, now: Date = new Date()): string | null {
  const { enabled, startTime, endTime, intervalMinutes } = settings.waterReminder;
  if (!enabled || intervalMinutes <= 0) return null;

  const startMins = timeToMinutes(startTime);
  const endMins = timeToMinutes(endTime);
  const nowMins = now.getHours() * 60 + now.getMinutes();

  if (nowMins > endMins) return null;
  if (nowMins <= startMins) return startTime;

  const elapsed = nowMins - startMins;
  const nextStep = Math.ceil((elapsed + 1) / intervalMinutes) * intervalMinutes;
  const nextMins = startMins + nextStep;
  if (nextMins > endMins) return null;
  return minutesToHHMM(nextMins);
}

export function getUpcomingReminders(
  settings: AppSettings,
  log: DailyLog,
  dateKey: string,
  now: Date = new Date()
): ActiveReminder[] {
  const items: ActiveReminder[] = [];
  const nowMins = now.getHours() * 60 + now.getMinutes();

  // Medications (pending)
  for (const med of settings.medications) {
    if (!med.active) continue;
    for (const time of med.times) {
      const key = `${med.id}__${time}`;
      const entry = log.medLogs[key];
      if (entry?.takenAt) continue;

      let displayTime = time;
      if (entry?.snoozedUntil) {
        const snoozeDate = new Date(entry.snoozedUntil);
        if (snoozeDate.getTime() > now.getTime()) {
          displayTime = `${String(snoozeDate.getHours()).padStart(2, '0')}:${String(snoozeDate.getMinutes()).padStart(2, '0')}`;
        }
      }

      items.push({
        id: `med-${key}`,
        kind: 'medication',
        title: med.name,
        subtitle: med.dose ? `${med.dose}${med.notes ? ` • ${med.notes}` : ''}` : med.notes || 'Horário de medicação',
        time: displayTime,
        medId: med.id,
        medTime: time,
      });
    }
  }

  // Meals (pending)
  for (const meal of settings.meals) {
    if (!meal.enabled) continue;
    if (log.mealLogs[meal.id]?.doneAt) continue;
    items.push({
      id: `meal-${meal.id}`,
      kind: 'meal',
      title: meal.name,
      subtitle: 'Lembrete de refeição',
      time: meal.time,
      mealId: meal.id,
    });
  }

  // Water (next periodic reminder if goal not reached)
  if (log.waterMl < settings.waterGoalMl) {
    const nextWater = getNextWaterReminderTime(settings, now);
    if (nextWater) {
      const remaining = Math.max(0, settings.waterGoalMl - log.waterMl);
      items.push({
        id: `water-${nextWater}`,
        kind: 'water',
        title: 'Beber água',
        subtitle: `Faltam ${remaining} ml para a meta`,
        time: nextWater,
      });
    }
  }

  // Workout (if not rest day and not completed)
  const workoutPlan = resolveWorkoutForDate(settings, dateKey);
  if (workoutPlan.type !== 'rest' && !log.workoutLog.completed) {
    items.push({
      id: 'workout-today',
      kind: 'workout',
      title: workoutPlan.label,
      subtitle: 'Treino programado de hoje',
      time: nowMins < 18 * 60 ? '18:00' : minutesToHHMM(nowMins + 15),
    });
  }

  // Sort chronologically
  items.sort((a, b) => timeToMinutes(a.time) - timeToMinutes(b.time));
  return items;
}
