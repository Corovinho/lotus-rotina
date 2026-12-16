import React, { useEffect, useRef, useState } from 'react';
import {
  Calendar,
  Check,
  Edit3,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Sparkles,
  Timer,
  Trash2,
} from 'lucide-react';
import type {
  AppSettings,
  DailyLog,
  ExerciseItem,
  WeekdayKey,
  WorkoutDayType,
} from '../types/app';
import { resolveWorkoutForDate } from '../storage/store';
import { WEEKDAY_LABELS_SHORT, WEEKDAY_ORDER } from '../utils/date';
import { playGentleChime } from '../utils/sound';

interface WorkoutViewProps {
  settings: AppSettings;
  todayKey: string;
  todayLog: DailyLog;
  onUpdateWorkoutLog: (updater: (prev: DailyLog['workoutLog']) => DailyLog['workoutLog']) => void;
  onUpdateSettings: (updater: (prev: AppSettings) => AppSettings) => void;
}

export const WorkoutView: React.FC<WorkoutViewProps> = ({
  settings,
  todayKey,
  todayLog,
  onUpdateWorkoutLog,
  onUpdateSettings,
}) => {
  const [mode, setMode] = useState<'today' | 'edit'>('today');
  const [editTemplateId, setEditTemplateId] = useState<'A' | 'B'>('A');
  const [newExName, setNewExName] = useState('');
  const [newExSets, setNewExSets] = useState(3);
  const [newExReps, setNewExReps] = useState('12–15');

  // 60s Rest Timer
  const [restRemaining, setRestRemaining] = useState<number>(60);
  const [timerRunning, setTimerRunning] = useState<boolean>(false);
  const [timerFinishedFlash, setTimerFinishedFlash] = useState<boolean>(false);
  const intervalRef = useRef<number | null>(null);

  useEffect(() => {
    if (!timerRunning) {
      if (intervalRef.current) window.clearInterval(intervalRef.current);
      return;
    }

    intervalRef.current = window.setInterval(() => {
      setRestRemaining((prev) => {
        if (prev <= 1) {
          setTimerRunning(false);
          setTimerFinishedFlash(true);
          if (settings.soundEnabled) playGentleChime('timer');
          if ('vibrate' in navigator) {
            try {
              navigator.vibrate([180, 100, 180]);
            } catch {
              // ignore
            }
          }
          window.setTimeout(() => setTimerFinishedFlash(false), 4000);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => {
      if (intervalRef.current) window.clearInterval(intervalRef.current);
    };
  }, [timerRunning, settings.soundEnabled]);

  const startRestTimer = (seconds = 60) => {
    setTimerFinishedFlash(false);
    setRestRemaining(seconds);
    setTimerRunning(true);
  };

  const resolved = resolveWorkoutForDate(settings, todayKey);
  const exercises = resolved.template?.exercises || [];

  const getExerciseState = (ex: ExerciseItem) => {
    const saved = todayLog.workoutLog.exercises[ex.id];
    const setsDone = saved?.setsDone?.length === ex.sets
      ? saved.setsDone
      : Array.from({ length: ex.sets }, () => false);
    return {
      setsDone,
      completed: Boolean(saved?.completed),
      load: saved?.load ?? ex.lastLoad ?? '',
    };
  };

  const checkAllCompleted = (
    cardioDone: boolean,
    exMap: DailyLog['workoutLog']['exercises']
  ): boolean => {
    const cardioOk = resolved.cardio ? cardioDone : true;
    if (resolved.type === 'cardio') return cardioDone;
    if (resolved.type === 'rest') return true;
    const allExDone = exercises.every((ex) => exMap[ex.id]?.completed);
    return cardioOk && allExDone && exercises.length > 0;
  };

  const handleToggleSet = (ex: ExerciseItem, setIndex: number) => {
    const current = getExerciseState(ex);
    const nextSets = [...current.setsDone];
    const becomingDone = !nextSets[setIndex];
    nextSets[setIndex] = becomingDone;
    const exCompleted = nextSets.every(Boolean);

    onUpdateWorkoutLog((prev) => {
      const nextExercises = {
        ...prev.exercises,
        [ex.id]: {
          ...current,
          setsDone: nextSets,
          completed: exCompleted,
        },
      };
      const allDone = checkAllCompleted(prev.cardioDone, nextExercises);
      return {
        ...prev,
        exercises: nextExercises,
        completed: allDone,
        completedAt: allDone ? new Date().toISOString() : undefined,
      };
    });

    if (becomingDone && !exCompleted) {
      startRestTimer(ex.restSeconds || 60);
    }
  };

  const handleToggleExerciseComplete = (ex: ExerciseItem) => {
    const current = getExerciseState(ex);
    const nextCompleted = !current.completed;
    const nextSets = Array.from({ length: ex.sets }, () => nextCompleted);

    onUpdateWorkoutLog((prev) => {
      const nextExercises = {
        ...prev.exercises,
        [ex.id]: {
          ...current,
          setsDone: nextSets,
          completed: nextCompleted,
        },
      };
      const allDone = checkAllCompleted(prev.cardioDone, nextExercises);
      return {
        ...prev,
        exercises: nextExercises,
        completed: allDone,
        completedAt: allDone ? new Date().toISOString() : undefined,
      };
    });
  };

  const handleLoadChange = (ex: ExerciseItem, value: string) => {
    const current = getExerciseState(ex);
    onUpdateWorkoutLog((prev) => ({
      ...prev,
      exercises: {
        ...prev.exercises,
        [ex.id]: {
          ...current,
          load: value,
        },
      },
    }));

    if (resolved.template) {
      const templateId = resolved.template.id;
      onUpdateSettings((prev) => ({
        ...prev,
        workoutTemplates: {
          ...prev.workoutTemplates,
          [templateId]: {
            ...prev.workoutTemplates[templateId],
            exercises: prev.workoutTemplates[templateId].exercises.map((item) =>
              item.id === ex.id ? { ...item, lastLoad: value } : item
            ),
          },
        },
      }));
    }
  };

  const handleToggleCardio = () => {
    onUpdateWorkoutLog((prev) => {
      const nextCardio = !prev.cardioDone;
      const allDone = checkAllCompleted(nextCardio, prev.exercises);
      return {
        ...prev,
        cardioDone: nextCardio,
        completed: allDone,
        completedAt: allDone ? new Date().toISOString() : undefined,
      };
    });
  };

  const handleAddExercise = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newExName.trim()) return;
    const item: ExerciseItem = {
      id: `ex-${Date.now()}`,
      name: newExName.trim(),
      sets: Math.max(1, newExSets),
      repsOrDuration: newExReps.trim() || '12–15',
      restSeconds: 60,
    };
    onUpdateSettings((prev) => ({
      ...prev,
      workoutTemplates: {
        ...prev.workoutTemplates,
        [editTemplateId]: {
          ...prev.workoutTemplates[editTemplateId],
          exercises: [...prev.workoutTemplates[editTemplateId].exercises, item],
        },
      },
    }));
    setNewExName('');
  };

  const handleRemoveExercise = (exId: string) => {
    onUpdateSettings((prev) => ({
      ...prev,
      workoutTemplates: {
        ...prev.workoutTemplates,
        [editTemplateId]: {
          ...prev.workoutTemplates[editTemplateId],
          exercises: prev.workoutTemplates[editTemplateId].exercises.filter((x) => x.id !== exId),
        },
      },
    }));
  };

  const handleScheduleTypeChange = (day: WeekdayKey, type: WorkoutDayType) => {
    const labelMap: Record<WorkoutDayType, { cardio?: string; label: string }> = {
      A: { cardio: '5 min Elíptico', label: '5 min Elíptico + Treino A' },
      B: { cardio: '5 min Elíptico', label: '5 min Elíptico + Treino B' },
      AB_ALT: { cardio: '5 min Elíptico', label: '5 min Elíptico + Treino A/B' },
      cardio: { cardio: 'Elíptico (20–30 min moderado)', label: 'Elíptico (20–30 min moderado)' },
      rest: { label: 'Descanso' },
    };

    onUpdateSettings((prev) => ({
      ...prev,
      weeklySchedule: {
        ...prev.weeklySchedule,
        [day]: {
          type,
          ...labelMap[type],
        },
      },
    }));
  };

  const timerPct = Math.round((restRemaining / 60) * 100);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* Toggle Treino de Hoje / Editar */}
      <div style={{ display: 'flex', gap: 8 }}>
        <button
          type="button"
          className={`btn btn-sm ${mode === 'today' ? 'btn-primary' : 'btn-soft'}`}
          style={{ flex: 1 }}
          onClick={() => setMode('today')}
        >
          Treino de hoje
        </button>
        <button
          type="button"
          className={`btn btn-sm ${mode === 'edit' ? 'btn-primary' : 'btn-soft'}`}
          style={{ flex: 1 }}
          onClick={() => setMode('edit')}
        >
          <Edit3 size={14} />
          Editar fichas e semana
        </button>
      </div>

      {mode === 'today' ? (
        <>
          {/* Header do treino */}
          <section className="card-lily">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 }}>
              <div>
                <span style={{ fontSize: 11, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.08em', color: 'var(--gold)' }}>
                  {resolved.isAlternatingFriday ? 'Sexta-feira alternada' : 'Programação de hoje'}
                </span>
                <h2 className="font-serif" style={{ margin: '2px 0 0', fontSize: 24, fontWeight: 700 }}>
                  {resolved.label}
                </h2>
                {resolved.template && (
                  <p style={{ margin: '4px 0 0', fontSize: 13, color: 'var(--text-muted)' }}>
                    {resolved.template.subtitle}
                  </p>
                )}
              </div>
              {todayLog.workoutLog.completed && resolved.type !== 'rest' && (
                <span
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 4,
                    padding: '5px 10px',
                    borderRadius: 999,
                    background: 'var(--emerald)',
                    color: 'var(--text-inverse)',
                    fontSize: 12,
                    fontWeight: 700,
                  }}
                >
                  <Sparkles size={13} />
                  Concluído
                </span>
              )}
            </div>

            {resolved.isAlternatingFriday && (
              <div style={{ marginTop: 10, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                  Esta sexta está no <strong>Treino {resolved.type}</strong>.
                </span>
                <button
                  type="button"
                  className="btn btn-soft btn-sm"
                  onClick={() =>
                    onUpdateSettings((prev) => ({
                      ...prev,
                      fridayAltAnchorParity: prev.fridayAltAnchorParity === 0 ? 1 : 0,
                    }))
                  }
                >
                  Trocar para {resolved.type === 'A' ? 'B' : 'A'}
                </button>
              </div>
            )}
          </section>

          {/* Dia de Descanso */}
          {resolved.type === 'rest' ? (
            <section className="card" style={{ textAlign: 'center', padding: '28px 18px' }}>
              <Calendar size={28} color="var(--gold)" style={{ marginBottom: 8 }} />
              <h3 className="font-serif" style={{ margin: 0, fontSize: 22 }}>
                Dia de descanso
              </h3>
              <p style={{ margin: '6px 0 0', fontSize: 13, color: 'var(--text-muted)' }}>
                O descanso faz parte da constância. Aproveite para hidratar-se bem e recuperar as energias.
              </p>
            </section>
          ) : (
            <>
              {/* Cronômetro Integrado de 60s (para treinos com exercícios) */}
              {resolved.template && (
                <section
                  className="card"
                  style={{
                    borderColor: timerFinishedFlash ? 'var(--gold)' : timerRunning ? 'var(--emerald)' : 'var(--border)',
                    background: timerFinishedFlash ? 'var(--gold-soft)' : 'var(--bg-elevated)',
                    transition: 'all 0.25s ease',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <div
                        style={{
                          width: 44,
                          height: 44,
                          borderRadius: '50%',
                          background: timerRunning ? 'var(--emerald-soft)' : 'var(--bg-soft)',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          color: timerFinishedFlash ? 'var(--gold)' : 'var(--emerald)',
                        }}
                      >
                        <Timer size={22} />
                      </div>
                      <div>
                        <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-muted)' }}>
                          {timerFinishedFlash ? 'Descanso finalizado!' : 'Descanso entre séries'}
                        </div>
                        <div className="tabular-nums" style={{ fontSize: 24, fontWeight: 700, lineHeight: 1.1 }}>
                          {String(Math.floor(restRemaining / 60)).padStart(2, '0')}:
                          {String(restRemaining % 60).padStart(2, '0')}
                        </div>
                      </div>
                    </div>

                    <div style={{ display: 'flex', gap: 6 }}>
                      {timerRunning ? (
                        <button
                          type="button"
                          className="btn btn-soft btn-sm"
                          onClick={() => setTimerRunning(false)}
                        >
                          <Pause size={15} />
                          Pausar
                        </button>
                      ) : (
                        <button
                          type="button"
                          className="btn btn-primary btn-sm"
                          onClick={() => {
                            if (restRemaining === 0) setRestRemaining(60);
                            setTimerFinishedFlash(false);
                            setTimerRunning(true);
                          }}
                        >
                          <Play size={15} />
                          {restRemaining === 60 || restRemaining === 0 ? 'Iniciar 60s' : 'Retomar'}
                        </button>
                      )}
                      <button
                        type="button"
                        className="icon-btn"
                        aria-label="Reiniciar 60 segundos"
                        onClick={() => {
                          setTimerRunning(false);
                          setTimerFinishedFlash(false);
                          setRestRemaining(60);
                        }}
                        style={{ width: 36, height: 36 }}
                      >
                        <RotateCcw size={15} />
                      </button>
                    </div>
                  </div>

                  {/* Barra visual do cronômetro */}
                  <div
                    style={{
                      marginTop: 10,
                      height: 5,
                      borderRadius: 999,
                      background: 'var(--bg-soft)',
                      overflow: 'hidden',
                    }}
                  >
                    <div
                      style={{
                        height: '100%',
                        width: `${Math.min(100, timerPct)}%`,
                        background: timerFinishedFlash ? 'var(--gold)' : 'var(--emerald)',
                        transition: 'width 0.35s linear',
                      }}
                    />
                  </div>
                </section>
              )}

              {/* Cardio / Aquecimento */}
              {resolved.cardio && (
                <section className="card">
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
                    <div>
                      <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--gold)', textTransform: 'uppercase' }}>
                        {resolved.type === 'cardio' ? 'Cardio principal' : 'Aquecimento'}
                      </div>
                      <div style={{ fontSize: 15, fontWeight: 700, marginTop: 2 }}>{resolved.cardio}</div>
                    </div>
                    <button
                      type="button"
                      className={`btn btn-sm ${todayLog.workoutLog.cardioDone ? 'btn-soft' : 'btn-primary'}`}
                      onClick={handleToggleCardio}
                    >
                      <Check size={15} />
                      {todayLog.workoutLog.cardioDone ? 'Feito' : 'Concluir'}
                    </button>
                  </div>
                </section>
              )}

              {/* Lista de Exercícios */}
              {resolved.template && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  {exercises.map((ex, idx) => {
                    const state = getExerciseState(ex);
                    return (
                      <div
                        key={ex.id}
                        className="card"
                        style={{
                          borderColor: state.completed ? 'var(--emerald)' : 'var(--border)',
                          background: state.completed ? 'var(--emerald-soft)' : 'var(--bg-elevated)',
                        }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 }}>
                          <div>
                            <div style={{ fontSize: 15, fontWeight: 700 }}>
                              {idx + 1}. {ex.name}
                            </div>
                            <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }} className="tabular-nums">
                              {ex.sets} séries × {ex.repsOrDuration} • {ex.restSeconds}s descanso
                            </div>
                          </div>
                          <button
                            type="button"
                            className={`btn btn-sm ${state.completed ? 'btn-primary' : 'btn-soft'}`}
                            onClick={() => handleToggleExerciseComplete(ex)}
                            aria-label={`Marcar ${ex.name} como concluído`}
                          >
                            <Check size={15} />
                          </button>
                        </div>

                        {/* Séries + Carga opcional */}
                        <div
                          style={{
                            marginTop: 12,
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: 10,
                            flexWrap: 'wrap',
                          }}
                        >
                          <div style={{ display: 'flex', gap: 6 }}>
                            {state.setsDone.map((done, sIdx) => (
                              <button
                                key={sIdx}
                                type="button"
                                onClick={() => handleToggleSet(ex, sIdx)}
                                style={{
                                  minWidth: 44,
                                  height: 36,
                                  borderRadius: 10,
                                  border: '1px solid',
                                  borderColor: done ? 'var(--emerald)' : 'var(--border)',
                                  background: done ? 'var(--emerald)' : 'var(--bg)',
                                  color: done ? 'var(--text-inverse)' : 'var(--text)',
                                  fontSize: 12,
                                  fontWeight: 700,
                                  cursor: 'pointer',
                                }}
                              >
                                S{sIdx + 1}
                              </button>
                            ))}
                          </div>

                          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                            <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>Carga:</span>
                            <input
                              type="text"
                              placeholder="ex: 15 kg"
                              value={state.load}
                              onChange={(e) => handleLoadChange(ex, e.target.value)}
                              style={{
                                width: 86,
                                height: 34,
                                padding: '4px 8px',
                                borderRadius: 8,
                                border: '1px solid var(--border)',
                                background: 'var(--bg)',
                                color: 'var(--text)',
                                fontSize: 12,
                              }}
                            />
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          )}
        </>
      ) : (
        /* MODO EDIÇÃO DE FICHAS E CRONOGRAMA */
        <>
          <section className="card">
            <h3 style={{ margin: '0 0 10px', fontSize: 15, fontWeight: 700 }}>
              Editar exercícios (Treino {editTemplateId})
            </h3>
            <div style={{ display: 'flex', gap: 8, marginBottom: 12 }}>
              {(['A', 'B'] as const).map((id) => (
                <button
                  key={id}
                  type="button"
                  className={`btn btn-sm ${editTemplateId === id ? 'btn-primary' : 'btn-soft'}`}
                  style={{ flex: 1 }}
                  onClick={() => setEditTemplateId(id)}
                >
                  Treino {id}
                </button>
              ))}
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 14 }}>
              {settings.workoutTemplates[editTemplateId].exercises.map((ex) => (
                <div
                  key={ex.id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 8,
                    padding: '8px 10px',
                    borderRadius: 10,
                    border: '1px solid var(--border)',
                    background: 'var(--bg)',
                  }}
                >
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <input
                      type="text"
                      value={ex.name}
                      onChange={(e) => {
                        const val = e.target.value;
                        onUpdateSettings((prev) => ({
                          ...prev,
                          workoutTemplates: {
                            ...prev.workoutTemplates,
                            [editTemplateId]: {
                              ...prev.workoutTemplates[editTemplateId],
                              exercises: prev.workoutTemplates[editTemplateId].exercises.map((item) =>
                                item.id === ex.id ? { ...item, name: val } : item
                              ),
                            },
                          },
                        }));
                      }}
                      style={{
                        width: '100%',
                        border: 'none',
                        background: 'transparent',
                        color: 'var(--text)',
                        fontWeight: 600,
                        fontSize: 13,
                        outline: 'none',
                      }}
                    />
                    <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                      {ex.sets}x {ex.repsOrDuration}
                    </div>
                  </div>
                  <button
                    type="button"
                    className="icon-btn"
                    style={{ width: 32, height: 32, color: 'var(--danger)' }}
                    onClick={() => handleRemoveExercise(ex.id)}
                    aria-label={`Remover ${ex.name}`}
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              ))}
            </div>

            <form
              onSubmit={handleAddExercise}
              style={{
                padding: 12,
                borderRadius: 12,
                background: 'var(--bg-soft)',
                display: 'flex',
                flexDirection: 'column',
                gap: 8,
              }}
            >
              <div style={{ fontSize: 12, fontWeight: 700 }}>Adicionar novo exercício</div>
              <input
                type="text"
                placeholder="Nome do exercício"
                className="input"
                value={newExName}
                onChange={(e) => setNewExName(e.target.value)}
                required
              />
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                <input
                  type="number"
                  min={1}
                  max={8}
                  className="input tabular-nums"
                  value={newExSets}
                  onChange={(e) => setNewExSets(Number(e.target.value) || 3)}
                  placeholder="Séries"
                />
                <input
                  type="text"
                  className="input"
                  value={newExReps}
                  onChange={(e) => setNewExReps(e.target.value)}
                  placeholder="Reps (ex: 12–15)"
                />
              </div>
              <button type="submit" className="btn btn-primary btn-sm">
                <Plus size={15} />
                Adicionar ao Treino {editTemplateId}
              </button>
            </form>
          </section>

          {/* Cronograma semanal configurável */}
          <section className="card">
            <h3 style={{ margin: '0 0 10px', fontSize: 15, fontWeight: 700 }}>
              Cronograma semanal
            </h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {WEEKDAY_ORDER.map((day) => (
                <div
                  key={day}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 10,
                  }}
                >
                  <span style={{ fontSize: 13, fontWeight: 700, width: 42 }}>
                    {WEEKDAY_LABELS_SHORT[day]}
                  </span>
                  <select
                    className="select"
                    value={settings.weeklySchedule[day].type}
                    onChange={(e) => handleScheduleTypeChange(day, e.target.value as WorkoutDayType)}
                  >
                    <option value="A">5 min Elíptico + Treino A</option>
                    <option value="B">5 min Elíptico + Treino B</option>
                    <option value="AB_ALT">5 min Elíptico + Alternado A/B</option>
                    <option value="cardio">Elíptico (20–30 min moderado)</option>
                    <option value="rest">Descanso</option>
                  </select>
                </div>
              ))}
            </div>
          </section>
        </>
      )}
    </div>
  );
};
