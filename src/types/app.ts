export type ThemeMode = 'light' | 'dark';

export type WeekdayKey = 'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat' | 'sun';

export type WorkoutDayType = 'A' | 'B' | 'AB_ALT' | 'cardio' | 'rest';

export interface WaterReminderConfig {
  enabled: boolean;
  startTime: string; // HH:mm
  endTime: string;   // HH:mm
  intervalMinutes: number;
}

export interface Medication {
  id: string;
  name: string;
  dose: string;
  notes?: string;
  times: string[]; // HH:mm[]
  active: boolean;
}

export interface MealConfig {
  id: string;
  name: string;
  time: string; // HH:mm
  enabled: boolean;
}

export interface ExerciseItem {
  id: string;
  name: string;
  sets: number;
  repsOrDuration: string;
  restSeconds: number;
  notes?: string;
  lastLoad?: string;
}

export interface WorkoutTemplate {
  id: 'A' | 'B';
  title: string;
  subtitle: string;
  exercises: ExerciseItem[];
}

export interface DayWorkoutPlan {
  type: WorkoutDayType;
  cardio?: string;
  label: string;
}

export interface AppSettings {
  theme: ThemeMode;
  soundEnabled: boolean;
  notificationsEnabled: boolean;
  waterGoalMl: number;
  waterReminder: WaterReminderConfig;
  medications: Medication[];
  meals: MealConfig[];
  workoutTemplates: Record<'A' | 'B', WorkoutTemplate>;
  weeklySchedule: Record<WeekdayKey, DayWorkoutPlan>;
  fridayAltAnchorParity: 0 | 1; // Controls which week starts with A vs B
}

export interface WaterEntry {
  id: string;
  amountMl: number;
  timestamp: string; // ISO
}

export interface MedicationDoseLog {
  takenAt?: string;     // ISO
  snoozedUntil?: string; // ISO
}

export interface MealLog {
  doneAt?: string; // ISO
}

export interface ExerciseLog {
  setsDone: boolean[];
  completed: boolean;
  load?: string;
}

export interface WorkoutDayLog {
  completed: boolean;
  completedAt?: string;
  cardioDone: boolean;
  exercises: Record<string, ExerciseLog>;
}

export interface DailyLog {
  date: string; // YYYY-MM-DD
  waterMl: number;
  waterEntries: WaterEntry[];
  medLogs: Record<string, MedicationDoseLog>; // key: `${medId}__${time}`
  mealLogs: Record<string, MealLog>;          // key: mealId
  workoutLog: WorkoutDayLog;
  celebrated?: boolean;
}

export interface AppData {
  version: number;
  updatedAt?: number;
  settings: AppSettings;
  logs: Record<string, DailyLog>; // keyed by YYYY-MM-DD
}

export interface ActiveReminder {
  id: string;
  kind: 'water' | 'medication' | 'meal' | 'workout';
  title: string;
  subtitle: string;
  time: string; // HH:mm
  medId?: string;
  medTime?: string;
  mealId?: string;
}
