import type { AppData, AppSettings, DailyLog } from '../types/app';

export const DEFAULT_SETTINGS: AppSettings = {
  theme: 'light',
  soundEnabled: true,
  notificationsEnabled: false,
  waterGoalMl: 2500,
  waterReminder: {
    enabled: true,
    startTime: '08:00',
    endTime: '22:00',
    intervalMinutes: 90,
  },
  medications: [
    {
      id: 'med-anticoncepcional',
      name: 'Anticoncepcional',
      dose: '1 comprimido',
      notes: 'Todos os dias no mesmo horário',
      times: ['20:00'],
      active: true,
    },
  ],
  meals: [
    { id: 'meal-cafe', name: 'Café da manhã', time: '08:00', enabled: true },
    { id: 'meal-almoco', name: 'Almoço', time: '12:30', enabled: true },
    { id: 'meal-lanche', name: 'Lanche', time: '16:00', enabled: true },
    { id: 'meal-jantar', name: 'Jantar', time: '20:00', enabled: true },
  ],
  workoutTemplates: {
    A: {
      id: 'A',
      title: 'Treino A',
      subtitle: '3x 12–15 • Descanso 60s',
      exercises: [
        {
          id: 'a-1',
          name: 'Agachamento Isométrico na Parede',
          sets: 3,
          repsOrDuration: '20–30s',
          restSeconds: 60,
        },
        {
          id: 'a-2',
          name: 'Cadeira Extensora',
          sets: 3,
          repsOrDuration: '12–15',
          restSeconds: 60,
        },
        {
          id: 'a-3',
          name: 'Supino Sentado',
          sets: 3,
          repsOrDuration: '12–15',
          restSeconds: 60,
        },
        {
          id: 'a-4',
          name: 'Puxada Alta Aberta',
          sets: 3,
          repsOrDuration: '12–15',
          restSeconds: 60,
        },
        {
          id: 'a-5',
          name: 'Tríceps Pulley',
          sets: 3,
          repsOrDuration: '12–15',
          restSeconds: 60,
        },
        {
          id: 'a-6',
          name: 'Prancha Inclinada',
          sets: 3,
          repsOrDuration: '20–30s',
          restSeconds: 60,
        },
      ],
    },
    B: {
      id: 'B',
      title: 'Treino B',
      subtitle: '3x 12–15 • Descanso 60s',
      exercises: [
        {
          id: 'b-1',
          name: 'Ponte de Glúteo no chão',
          sets: 3,
          repsOrDuration: '12–15',
          restSeconds: 60,
        },
        {
          id: 'b-2',
          name: 'Sentar e levantar da cadeira/banco',
          sets: 3,
          repsOrDuration: '12–15',
          restSeconds: 60,
        },
        {
          id: 'b-3',
          name: 'Remada Baixa',
          sets: 3,
          repsOrDuration: '12–15',
          restSeconds: 60,
        },
        {
          id: 'b-4',
          name: 'Peck Deck / Voador',
          sets: 3,
          repsOrDuration: '12–15',
          restSeconds: 60,
        },
        {
          id: 'b-5',
          name: 'Rosca Bíceps',
          sets: 3,
          repsOrDuration: '12–15',
          restSeconds: 60,
        },
        {
          id: 'b-6',
          name: 'Marcha Deitada',
          sets: 3,
          repsOrDuration: '10–12 cada lado',
          restSeconds: 60,
        },
      ],
    },
  },
  weeklySchedule: {
    mon: { type: 'A', cardio: '5 min Elíptico', label: '5 min Elíptico + Treino A' },
    tue: { type: 'cardio', cardio: 'Elíptico (20–30 min moderado)', label: 'Elíptico (20–30 min moderado)' },
    wed: { type: 'B', cardio: '5 min Elíptico', label: '5 min Elíptico + Treino B' },
    thu: { type: 'cardio', cardio: 'Elíptico (20–30 min moderado)', label: 'Elíptico (20–30 min moderado)' },
    fri: { type: 'AB_ALT', cardio: '5 min Elíptico', label: '5 min Elíptico + Treino A/B' },
    sat: { type: 'rest', label: 'Descanso' },
    sun: { type: 'rest', label: 'Descanso' },
  },
  fridayAltAnchorParity: 0,
};

export function createEmptyDailyLog(dateKey: string): DailyLog {
  return {
    date: dateKey,
    waterMl: 0,
    waterEntries: [],
    medLogs: {},
    mealLogs: {},
    workoutLog: {
      completed: false,
      cardioDone: false,
      exercises: {},
    },
    celebrated: false,
  };
}

export const INITIAL_APP_DATA: AppData = {
  version: 2,
  settings: DEFAULT_SETTINGS,
  logs: {},
};
