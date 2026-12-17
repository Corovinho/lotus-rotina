import { useEffect, useRef, useState } from 'react';
import {
  Check,
  Bell,
  CalendarDays,
  Dumbbell,
  HeartPulse,
  Home,
  Moon,
  RefreshCw,
  Sun,
  X,
} from 'lucide-react';
import type {
  ActiveReminder,
  AppData,
  AppSettings,
  DailyLog,
} from './types/app';
import {
  computeDailyProgress,
  getOrCreateLog,
  loadAppData,
  mergeMissingLocalLogs,
  resolveWorkoutForDate,
  saveAppData,
} from './storage/store';
import { fetchCloudState, pushCloudState } from './storage/cloudSync';
import { formatDateHeaderPt, timeToMinutes, toDateKey } from './utils/date';
import { playGentleChime } from './utils/sound';
import { sendBrowserNotification } from './utils/notifications';
import { LotusEmblem } from './components/LotusEmblem';
import { HomeView } from './components/HomeView';
import { HealthView } from './components/HealthView';
import { WorkoutView } from './components/WorkoutView';
import { HistorySettingsView } from './components/HistorySettingsView';

type MainTab = 'home' | 'health' | 'workout' | 'history';

export function App() {
  const [data, setData] = useState<AppData>(() => loadAppData());
  const [activeTab, setActiveTab] = useState<MainTab>('home');
  const [healthSubTab, setHealthSubTab] = useState<'water' | 'meds' | 'meals'>('water');
  const [liveAlert, setLiveAlert] = useState<ActiveReminder | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [syncStatus, setSyncStatus] = useState<'syncing' | 'synced' | 'offline'>('syncing');

  const firedAlertsRef = useRef<Set<string>>(new Set());
  const lastLocalWriteRef = useRef<number>(0);
  const pushTimeoutRef = useRef<number | null>(null);
  const dataRef = useRef<AppData>(data);
  dataRef.current = data;

  const todayKey = toDateKey();
  const todayLog = getOrCreateLog(data, todayKey);
  const progress = computeDailyProgress(data.settings, todayLog, todayKey);

  // Persist data locally
  useEffect(() => {
    saveAppData(data);
  }, [data]);

  const scheduleCloudPush = (nextData: AppData) => {
    lastLocalWriteRef.current = Date.now();
    setSyncStatus('syncing');
    if (pushTimeoutRef.current) window.clearTimeout(pushTimeoutRef.current);
    pushTimeoutRef.current = window.setTimeout(async () => {
      const res = await pushCloudState(nextData);
      setSyncStatus(res.ok ? 'synced' : 'offline');
    }, 250);
  };

  const applyLocalChange = (updater: (prev: AppData) => AppData) => {
    setData((prev) => {
      const next = {
        ...updater(prev),
        updatedAt: Date.now(),
      };
      scheduleCloudPush(next);
      return next;
    });
  };

  const pullFromCloud = async (isInitial = false) => {
    const res = await fetchCloudState();
    if (!res.ok) {
      setSyncStatus('offline');
      return;
    }

    if (!res.data) {
      if (isInitial) {
        const seeded = { ...dataRef.current, updatedAt: Date.now() };
        const pushRes = await pushCloudState(seeded);
        setSyncStatus(pushRes.ok ? 'synced' : 'offline');
      } else {
        setSyncStatus('synced');
      }
      return;
    }

    // Do not overwrite recent in-flight local edits
    if (!isInitial && Date.now() - lastLocalWriteRef.current < 1500) {
      setSyncStatus('synced');
      return;
    }

    const cloudUpdated = res.data.updatedAt ?? 0;
    const localUpdated = dataRef.current.updatedAt ?? 0;

    if (isInitial || cloudUpdated > localUpdated) {
      const { merged, hadLocalAdditions } = mergeMissingLocalLogs(dataRef.current, res.data);
      setData(merged);
      if (hadLocalAdditions) {
        const pushRes = await pushCloudState(merged);
        setSyncStatus(pushRes.ok ? 'synced' : 'offline');
        return;
      }
    }
    setSyncStatus('synced');
  };

  // Initial cloud sync + 5s polling + focus refresh
  useEffect(() => {
    pullFromCloud(true);

    const interval = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        pullFromCloud(false);
      }
    }, 5000);

    const handleFocus = () => pullFromCloud(false);
    window.addEventListener('focus', handleFocus);
    document.addEventListener('visibilitychange', handleFocus);

    return () => {
      window.clearInterval(interval);
      window.removeEventListener('focus', handleFocus);
      document.removeEventListener('visibilitychange', handleFocus);
    };
  }, []);

  // Apply theme attribute
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', data.settings.theme);
  }, [data.settings.theme]);

  // Celebrate when completing all daily goals
  useEffect(() => {
    if (progress.allDone && !todayLog.celebrated && progress.totalGoals > 0) {
      if (data.settings.soundEnabled) playGentleChime('celebrate');
      setToastMsg('Todas as metas de hoje concluídas! Parabéns pela constância.');
      setData((prev) => {
        const current = getOrCreateLog(prev, todayKey);
        return {
          ...prev,
          logs: {
            ...prev.logs,
            [todayKey]: { ...current, celebrated: true },
          },
        };
      });
    }
  }, [progress.allDone, progress.totalGoals, todayLog.celebrated, data.settings.soundEnabled, todayKey]);

  // Auto-hide toast
  useEffect(() => {
    if (!toastMsg) return;
    const t = window.setTimeout(() => setToastMsg(null), 3500);
    return () => window.clearTimeout(t);
  }, [toastMsg]);

  // Reminder scheduler (checks every 20s)
  useEffect(() => {
    const checkReminders = () => {
      const now = new Date();
      const dateKey = toDateKey(now);
      const log = getOrCreateLog(data, dateKey);
      const hhmm = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
      const nowMins = now.getHours() * 60 + now.getMinutes();

      const triggerAlert = (alert: ActiveReminder, dedupeKey: string) => {
        if (firedAlertsRef.current.has(dedupeKey)) return;
        firedAlertsRef.current.add(dedupeKey);
        setLiveAlert(alert);
        if (data.settings.soundEnabled) playGentleChime('reminder');
        sendBrowserNotification(alert.title, alert.subtitle, dedupeKey);
      };

      // 1. Medications (exact time or snoozed time)
      for (const med of data.settings.medications) {
        if (!med.active) continue;
        for (const time of med.times) {
          const entry = log.medLogs[`${med.id}__${time}`];
          if (entry?.takenAt) continue;

          if (entry?.snoozedUntil) {
            const snoozeDate = new Date(entry.snoozedUntil);
            const snoozeHHMM = `${String(snoozeDate.getHours()).padStart(2, '0')}:${String(snoozeDate.getMinutes()).padStart(2, '0')}`;
            if (snoozeHHMM === hhmm) {
              triggerAlert(
                {
                  id: `med-${med.id}-${time}`,
                  kind: 'medication',
                  title: `Remédio: ${med.name}`,
                  subtitle: med.dose || 'Lembrete adiado',
                  time: hhmm,
                  medId: med.id,
                  medTime: time,
                },
                `med-snooze-${dateKey}-${med.id}-${time}-${hhmm}`
              );
            }
          } else if (time === hhmm) {
            triggerAlert(
              {
                id: `med-${med.id}-${time}`,
                kind: 'medication',
                title: `Remédio: ${med.name}`,
                subtitle: med.dose || 'Horário programado',
                time: hhmm,
                medId: med.id,
                medTime: time,
              },
              `med-${dateKey}-${med.id}-${time}`
            );
          }
        }
      }

      // 2. Meals
      for (const meal of data.settings.meals) {
        if (!meal.enabled) continue;
        if (log.mealLogs[meal.id]?.doneAt) continue;
        if (meal.time === hhmm) {
          triggerAlert(
            {
              id: `meal-${meal.id}`,
              kind: 'meal',
              title: `Hora de: ${meal.name}`,
              subtitle: 'Lembrete gentil para não pular sua refeição',
              time: hhmm,
              mealId: meal.id,
            },
            `meal-${dateKey}-${meal.id}-${hhmm}`
          );
        }
      }

      // 3. Water periodic reminders
      const wr = data.settings.waterReminder;
      if (wr.enabled && log.waterMl < data.settings.waterGoalMl && wr.intervalMinutes > 0) {
        const startMins = timeToMinutes(wr.startTime);
        const endMins = timeToMinutes(wr.endTime);
        if (nowMins >= startMins && nowMins <= endMins) {
          const elapsed = nowMins - startMins;
          if (elapsed > 0 && elapsed % wr.intervalMinutes === 0) {
            triggerAlert(
              {
                id: `water-${hhmm}`,
                kind: 'water',
                title: 'Hora de beber água',
                subtitle: `Você já bebeu ${log.waterMl} ml de ${data.settings.waterGoalMl} ml hoje.`,
                time: hhmm,
              },
              `water-${dateKey}-${hhmm}`
            );
          }
        }
      }
    };

    checkReminders();
    const id = window.setInterval(checkReminders, 20000);
    return () => window.clearInterval(id);
  }, [data]);

  const updateTodayLog = (updater: (prev: DailyLog) => DailyLog) => {
    applyLocalChange((prev) => {
      const current = getOrCreateLog(prev, todayKey);
      return {
        ...prev,
        logs: {
          ...prev.logs,
          [todayKey]: updater(current),
        },
      };
    });
  };

  const updateSettings = (updater: (prev: AppSettings) => AppSettings) => {
    applyLocalChange((prev) => ({
      ...prev,
      settings: updater(prev.settings),
    }));
  };

  const handleAddWater = (ml: number) => {
    updateTodayLog((log) => ({
      ...log,
      waterMl: log.waterMl + ml,
      waterEntries: [
        ...log.waterEntries,
        { id: `w-${Date.now()}`, amountMl: ml, timestamp: new Date().toISOString() },
      ],
    }));
    setToastMsg(`+${ml} ml registrados`);
  };

  const handleUndoLastWater = () => {
    updateTodayLog((log) => {
      if (log.waterEntries.length === 0) return log;
      const last = log.waterEntries[log.waterEntries.length - 1];
      return {
        ...log,
        waterMl: Math.max(0, log.waterMl - last.amountMl),
        waterEntries: log.waterEntries.slice(0, -1),
      };
    });
  };

  const handleTakeMed = (medId: string, time: string) => {
    const key = `${medId}__${time}`;
    updateTodayLog((log) => ({
      ...log,
      medLogs: {
        ...log.medLogs,
        [key]: { takenAt: new Date().toISOString() },
      },
    }));
    setLiveAlert(null);
    setToastMsg('Remédio marcado como tomado');
  };

  const handleSnoozeMed = (medId: string, time: string) => {
    const key = `${medId}__${time}`;
    const until = new Date(Date.now() + 10 * 60 * 1000).toISOString();
    updateTodayLog((log) => ({
      ...log,
      medLogs: {
        ...log.medLogs,
        [key]: { ...log.medLogs[key], snoozedUntil: until },
      },
    }));
    setLiveAlert(null);
    setToastMsg('Lembrete adiado em 10 minutos');
  };

  const handleUndoMed = (medId: string, time: string) => {
    const key = `${medId}__${time}`;
    updateTodayLog((log) => {
      const next = { ...log.medLogs };
      delete next[key];
      return { ...log, medLogs: next };
    });
  };

  const handleToggleMeal = (mealId: string) => {
    updateTodayLog((log) => {
      const exists = Boolean(log.mealLogs[mealId]?.doneAt);
      const next = { ...log.mealLogs };
      if (exists) {
        delete next[mealId];
      } else {
        next[mealId] = { doneAt: new Date().toISOString() };
      }
      return { ...log, mealLogs: next };
    });
    setLiveAlert(null);
  };

  const handleCompletePastDay = (dateKey: string) => {
    const plan = resolveWorkoutForDate(data.settings, dateKey);
    const nowIso = new Date().toISOString();

    applyLocalChange((prev) => {
      const current = getOrCreateLog(prev, dateKey);

      const nextMedLogs = { ...current.medLogs };
      for (const med of prev.settings.medications) {
        if (!med.active) continue;
        for (const t of med.times) {
          const k = `${med.id}__${t}`;
          if (!nextMedLogs[k]?.takenAt) {
            nextMedLogs[k] = { takenAt: nowIso };
          }
        }
      }

      const nextMealLogs = { ...current.mealLogs };
      for (const meal of prev.settings.meals) {
        if (!meal.enabled) continue;
        if (!nextMealLogs[meal.id]?.doneAt) {
          nextMealLogs[meal.id] = { doneAt: nowIso };
        }
      }

      const nextExercises = { ...current.workoutLog.exercises };
      if (plan.template) {
        for (const ex of plan.template.exercises) {
          nextExercises[ex.id] = {
            setsDone: Array.from({ length: ex.sets }, () => true),
            completed: true,
            load: nextExercises[ex.id]?.load ?? ex.lastLoad ?? '',
          };
        }
      }

      return {
        ...prev,
        logs: {
          ...prev.logs,
          [dateKey]: {
            ...current,
            waterMl: Math.max(current.waterMl, prev.settings.waterGoalMl),
            waterEntries:
              current.waterMl >= prev.settings.waterGoalMl
                ? current.waterEntries
                : [
                    ...current.waterEntries,
                    {
                      id: `w-retro-${dateKey}`,
                      amountMl: Math.max(0, prev.settings.waterGoalMl - current.waterMl),
                      timestamp: nowIso,
                    },
                  ],
            medLogs: nextMedLogs,
            mealLogs: nextMealLogs,
            workoutLog: {
              ...current.workoutLog,
              cardioDone: Boolean(plan.cardio),
              completed: true,
              completedAt: nowIso,
              exercises: nextExercises,
            },
            celebrated: true,
          },
        },
      };
    });

    setToastMsg('Dia marcado como concluído!');
  };

  const handleNavigate = (tab: MainTab, sub?: 'water' | 'meds' | 'meals') => {
    setActiveTab(tab);
    if (sub) setHealthSubTab(sub);
  };

  return (
    <div className="app-shell">
      {/* Header */}
      <header
        style={{
          padding: '16px 16px 8px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 12,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <LotusEmblem progress={progress.percent} size={36} />
          <div>
            <h1 className="font-serif" style={{ margin: 0, fontSize: 22, fontWeight: 700, lineHeight: 1.05 }}>
              Lótus
            </h1>
            <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
              {formatDateHeaderPt()}
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <button
            type="button"
            onClick={() => pullFromCloud(false)}
            title="Sincronizar agora"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 5,
              padding: '6px 10px',
              borderRadius: 999,
              border: '1px solid var(--border)',
              background: 'var(--bg-elevated)',
              color: 'var(--text-muted)',
              fontSize: 11,
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            <span
              style={{
                width: 7,
                height: 7,
                borderRadius: '50%',
                background:
                  syncStatus === 'synced'
                    ? 'var(--emerald)'
                    : syncStatus === 'syncing'
                      ? 'var(--gold)'
                      : 'var(--danger)',
              }}
            />
            {syncStatus === 'synced' ? 'Sincronizado' : syncStatus === 'syncing' ? 'Salvando...' : 'Offline'}
            <RefreshCw size={11} />
          </button>

          <button
            type="button"
            className="icon-btn"
            aria-label={data.settings.theme === 'light' ? 'Ativar modo escuro' : 'Ativar modo claro'}
            onClick={() =>
              updateSettings((prev) => ({
                ...prev,
                theme: prev.theme === 'light' ? 'dark' : 'light',
              }))
            }
          >
            {data.settings.theme === 'light' ? <Moon size={18} /> : <Sun size={18} color="var(--gold)" />}
          </button>
        </div>
      </header>

      {/* In-app active reminder banner */}
      {liveAlert && (
        <div
          style={{
            margin: '4px 16px 0',
            padding: '12px 14px',
            borderRadius: 16,
            background: 'var(--bg-elevated)',
            border: '1.5px solid var(--gold)',
            boxShadow: 'var(--shadow-md)',
            display: 'flex',
            flexDirection: 'column',
            gap: 10,
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Bell size={16} color="var(--gold)" />
              <div>
                <div style={{ fontSize: 14, fontWeight: 700 }}>{liveAlert.title}</div>
                <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{liveAlert.subtitle}</div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setLiveAlert(null)}
              style={{ border: 'none', background: 'transparent', color: 'var(--text-muted)', cursor: 'pointer', padding: 4 }}
              aria-label="Fechar lembrete"
            >
              <X size={16} />
            </button>
          </div>

          <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
            {liveAlert.kind === 'water' && (
              <button
                type="button"
                className="btn btn-water btn-sm"
                onClick={() => {
                  handleAddWater(200);
                  setLiveAlert(null);
                }}
              >
                +200 ml
              </button>
            )}
            {liveAlert.kind === 'medication' && liveAlert.medId && liveAlert.medTime && (
              <>
                <button
                  type="button"
                  className="btn btn-soft btn-sm"
                  onClick={() => handleSnoozeMed(liveAlert.medId!, liveAlert.medTime!)}
                >
                  Adiar 10 min
                </button>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => handleTakeMed(liveAlert.medId!, liveAlert.medTime!)}
                >
                  <Check size={14} />
                  Tomado
                </button>
              </>
            )}
            {liveAlert.kind === 'meal' && liveAlert.mealId && (
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => handleToggleMeal(liveAlert.mealId!)}
              >
                <Check size={14} />
                Feito
              </button>
            )}
          </div>
        </div>
      )}

      {/* Toast feedback */}
      {toastMsg && (
        <div
          style={{
            position: 'fixed',
            bottom: 'calc(78px + env(safe-area-inset-bottom))',
            left: '50%',
            transform: 'translateX(-50%)',
            zIndex: 60,
            padding: '8px 14px',
            borderRadius: 999,
            background: 'var(--emerald)',
            color: 'var(--text-inverse)',
            fontSize: 13,
            fontWeight: 600,
            boxShadow: 'var(--shadow-md)',
            whiteSpace: 'nowrap',
          }}
        >
          {toastMsg}
        </div>
      )}

      {/* Main Content */}
      <main className="app-main">
        {activeTab === 'home' && (
          <HomeView
            data={data}
            todayKey={todayKey}
            todayLog={todayLog}
            onAddWater={handleAddWater}
            onTakeMed={handleTakeMed}
            onSnoozeMed={handleSnoozeMed}
            onToggleMeal={handleToggleMeal}
            onNavigateTab={handleNavigate}
          />
        )}

        {activeTab === 'health' && (
          <HealthView
            subTab={healthSubTab}
            onChangeSubTab={setHealthSubTab}
            settings={data.settings}
            todayLog={todayLog}
            onAddWater={handleAddWater}
            onUndoLastWater={handleUndoLastWater}
            onUpdateSettings={updateSettings}
            onTakeMed={handleTakeMed}
            onSnoozeMed={handleSnoozeMed}
            onUndoMed={handleUndoMed}
            onToggleMeal={handleToggleMeal}
          />
        )}

        {activeTab === 'workout' && (
          <WorkoutView
            settings={data.settings}
            todayKey={todayKey}
            todayLog={todayLog}
            onUpdateWorkoutLog={(updater) =>
              updateTodayLog((log) => ({
                ...log,
                workoutLog: updater(log.workoutLog),
              }))
            }
            onUpdateSettings={updateSettings}
          />
        )}

        {activeTab === 'history' && (
          <HistorySettingsView
            data={data}
            onUpdateSettings={updateSettings}
            onCompletePastDay={handleCompletePastDay}
            onImportData={(imported) => {
              applyLocalChange(() => imported);
              setToastMsg('Backup restaurado e sincronizado');
            }}
          />
        )}
      </main>

      {/* Bottom Navigation */}
      <nav className="bottom-nav" aria-label="Navegação principal">
        <button
          type="button"
          className={`nav-item ${activeTab === 'home' ? 'active' : ''}`}
          onClick={() => setActiveTab('home')}
        >
          <Home size={20} />
          <span>Hoje</span>
        </button>
        <button
          type="button"
          className={`nav-item ${activeTab === 'health' ? 'active' : ''}`}
          onClick={() => setActiveTab('health')}
        >
          <HeartPulse size={20} />
          <span>Saúde</span>
        </button>
        <button
          type="button"
          className={`nav-item ${activeTab === 'workout' ? 'active' : ''}`}
          onClick={() => setActiveTab('workout')}
        >
          <Dumbbell size={20} />
          <span>Treino</span>
        </button>
        <button
          type="button"
          className={`nav-item ${activeTab === 'history' ? 'active' : ''}`}
          onClick={() => setActiveTab('history')}
        >
          <CalendarDays size={20} />
          <span>Histórico</span>
        </button>
      </nav>
    </div>
  );
}

export default App;
