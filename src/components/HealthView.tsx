import React, { useState } from 'react';
import {
  Bell,
  Check,
  Clock,
  Droplets,
  Pill,
  Plus,
  RotateCcw,
  Trash2,
  Utensils,
} from 'lucide-react';
import type { AppSettings, DailyLog, MealConfig, Medication } from '../types/app';
import { formatTimeHHMM } from '../utils/date';
import { getNextWaterReminderTime } from '../storage/store';

interface HealthViewProps {
  subTab: 'water' | 'meds' | 'meals';
  onChangeSubTab: (sub: 'water' | 'meds' | 'meals') => void;
  settings: AppSettings;
  todayLog: DailyLog;
  onAddWater: (ml: number) => void;
  onUndoLastWater: () => void;
  onUpdateSettings: (updater: (prev: AppSettings) => AppSettings) => void;
  onTakeMed: (medId: string, time: string) => void;
  onSnoozeMed: (medId: string, time: string) => void;
  onUndoMed: (medId: string, time: string) => void;
  onToggleMeal: (mealId: string) => void;
}

export const HealthView: React.FC<HealthViewProps> = ({
  subTab,
  onChangeSubTab,
  settings,
  todayLog,
  onAddWater,
  onUndoLastWater,
  onUpdateSettings,
  onTakeMed,
  onSnoozeMed,
  onUndoMed,
  onToggleMeal,
}) => {
  // Medication form state
  const [showMedForm, setShowMedForm] = useState(false);
  const [medName, setMedName] = useState('');
  const [medDose, setMedDose] = useState('');
  const [medNotes, setMedNotes] = useState('');
  const [medTimesInput, setMedTimesInput] = useState('08:00');

  // Meal form state
  const [newMealName, setNewMealName] = useState('');
  const [newMealTime, setNewMealTime] = useState('10:00');
  const [showMealAdd, setShowMealAdd] = useState(false);

  const waterPct = Math.min(100, Math.round((todayLog.waterMl / settings.waterGoalMl) * 100));
  const nextWaterTime = getNextWaterReminderTime(settings);

  const handleSaveMedication = (e: React.FormEvent) => {
    e.preventDefault();
    if (!medName.trim()) return;
    const times = medTimesInput
      .split(',')
      .map((t) => t.trim())
      .filter((t) => /^\d{2}:\d{2}$/.test(t));
    if (times.length === 0) return;

    const newMed: Medication = {
      id: `med-${Date.now()}`,
      name: medName.trim(),
      dose: medDose.trim(),
      notes: medNotes.trim() || undefined,
      times: Array.from(new Set(times)).sort(),
      active: true,
    };

    onUpdateSettings((prev) => ({
      ...prev,
      medications: [...prev.medications, newMed],
    }));

    setMedName('');
    setMedDose('');
    setMedNotes('');
    setMedTimesInput('08:00');
    setShowMedForm(false);
  };

  const handleDeleteMed = (id: string) => {
    onUpdateSettings((prev) => ({
      ...prev,
      medications: prev.medications.filter((m) => m.id !== id),
    }));
  };

  const handleAddMeal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMealName.trim()) return;
    const meal: MealConfig = {
      id: `meal-${Date.now()}`,
      name: newMealName.trim(),
      time: newMealTime,
      enabled: true,
    };
    onUpdateSettings((prev) => ({
      ...prev,
      meals: [...prev.meals, meal].sort((a, b) => a.time.localeCompare(b.time)),
    }));
    setNewMealName('');
    setShowMealAdd(false);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* Sub-tabs */}
      <div className="segmented" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={subTab === 'water'}
          className={`segmented-btn ${subTab === 'water' ? 'active' : ''}`}
          onClick={() => onChangeSubTab('water')}
        >
          Água
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={subTab === 'meds'}
          className={`segmented-btn ${subTab === 'meds' ? 'active' : ''}`}
          onClick={() => onChangeSubTab('meds')}
        >
          Remédios
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={subTab === 'meals'}
          className={`segmented-btn ${subTab === 'meals' ? 'active' : ''}`}
          onClick={() => onChangeSubTab('meals')}
        >
          Refeições
        </button>
      </div>

      {/* ÁGUA */}
      {subTab === 'water' && (
        <>
          <section className="card-lily" style={{ textAlign: 'center' }}>
            <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 12 }}>
              {/* Indicador visual de preenchimento */}
              <div
                style={{
                  position: 'relative',
                  width: 112,
                  height: 138,
                  borderRadius: '18px 18px 32px 32px',
                  border: '2px solid var(--water)',
                  background: 'var(--bg-elevated)',
                  overflow: 'hidden',
                  boxShadow: 'inset 0 0 12px rgba(43, 122, 120, 0.1)',
                }}
              >
                <div
                  style={{
                    position: 'absolute',
                    bottom: 0,
                    left: 0,
                    right: 0,
                    height: `${waterPct}%`,
                    background: 'linear-gradient(180deg, rgba(86, 180, 176, 0.72) 0%, var(--water) 100%)',
                    transition: 'height 0.45s cubic-bezier(0.22, 1, 0.36, 1)',
                  }}
                />
                <div
                  style={{
                    position: 'relative',
                    zIndex: 2,
                    height: '100%',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: waterPct > 52 ? '#FFFFFF' : 'var(--text)',
                    textShadow: waterPct > 52 ? '0 1px 4px rgba(0,0,0,0.25)' : 'none',
                  }}
                >
                  <span className="tabular-nums" style={{ fontSize: 24, fontWeight: 700 }}>
                    {waterPct}%
                  </span>
                  <span className="tabular-nums" style={{ fontSize: 12, fontWeight: 600 }}>
                    {todayLog.waterMl} ml
                  </span>
                </div>
              </div>
            </div>

            <h2 className="font-serif" style={{ margin: 0, fontSize: 22, fontWeight: 700 }}>
              {todayLog.waterMl >= settings.waterGoalMl
                ? 'Meta de hidratação atingida!'
                : `Faltam ${Math.max(0, settings.waterGoalMl - todayLog.waterMl)} ml`}
            </h2>
            <p style={{ margin: '4px 0 14px', fontSize: 13, color: 'var(--text-muted)' }} className="tabular-nums">
              Meta diária: {settings.waterGoalMl} ml
              {nextWaterTime && todayLog.waterMl < settings.waterGoalMl
                ? ` • Próximo lembrete às ${nextWaterTime}`
                : ''}
            </p>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
              {[200, 300, 500].map((ml) => (
                <button
                  key={ml}
                  type="button"
                  className="btn btn-water"
                  onClick={() => onAddWater(ml)}
                >
                  <Droplets size={16} />
                  <span className="tabular-nums">+{ml} ml</span>
                </button>
              ))}
            </div>

            {todayLog.waterEntries.length > 0 && (
              <button
                type="button"
                className="btn btn-soft btn-sm"
                onClick={onUndoLastWater}
                style={{ marginTop: 10 }}
              >
                <RotateCcw size={14} />
                Desfazer último (+{todayLog.waterEntries[todayLog.waterEntries.length - 1].amountMl} ml)
              </button>
            )}
          </section>

          {/* Configurações de Água */}
          <section className="card">
            <h3 style={{ margin: '0 0 12px', fontSize: 15, fontWeight: 700 }}>
              Configurar meta e lembretes
            </h3>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div>
                <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: 'var(--text-muted)', marginBottom: 4 }}>
                  Meta diária (ml)
                </label>
                <input
                  type="number"
                  min={500}
                  max={6000}
                  step={100}
                  className="input tabular-nums"
                  value={settings.waterGoalMl}
                  onChange={(e) => {
                    const val = Math.max(500, Number(e.target.value) || 2500);
                    onUpdateSettings((prev) => ({ ...prev, waterGoalMl: val }));
                  }}
                />
              </div>

              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <span style={{ fontSize: 14, fontWeight: 600 }}>Lembretes periódicos</span>
                <input
                  type="checkbox"
                  checked={settings.waterReminder.enabled}
                  onChange={(e) =>
                    onUpdateSettings((prev) => ({
                      ...prev,
                      waterReminder: { ...prev.waterReminder, enabled: e.target.checked },
                    }))
                  }
                  style={{ width: 20, height: 20, accentColor: 'var(--emerald)' }}
                />
              </div>

              {settings.waterReminder.enabled && (
                <>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                    <div>
                      <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: 'var(--text-muted)', marginBottom: 4 }}>
                        Início
                      </label>
                      <input
                        type="time"
                        className="input tabular-nums"
                        value={settings.waterReminder.startTime}
                        onChange={(e) =>
                          onUpdateSettings((prev) => ({
                            ...prev,
                            waterReminder: { ...prev.waterReminder, startTime: e.target.value },
                          }))
                        }
                      />
                    </div>
                    <div>
                      <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: 'var(--text-muted)', marginBottom: 4 }}>
                        Fim (pausa à noite)
                      </label>
                      <input
                        type="time"
                        className="input tabular-nums"
                        value={settings.waterReminder.endTime}
                        onChange={(e) =>
                          onUpdateSettings((prev) => ({
                            ...prev,
                            waterReminder: { ...prev.waterReminder, endTime: e.target.value },
                          }))
                        }
                      />
                    </div>
                  </div>

                  <div>
                    <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: 'var(--text-muted)', marginBottom: 4 }}>
                      Intervalo dos lembretes
                    </label>
                    <select
                      className="select"
                      value={settings.waterReminder.intervalMinutes}
                      onChange={(e) =>
                        onUpdateSettings((prev) => ({
                          ...prev,
                          waterReminder: {
                            ...prev.waterReminder,
                            intervalMinutes: Number(e.target.value),
                          },
                        }))
                      }
                    >
                      <option value={45}>A cada 45 minutos</option>
                      <option value={60}>A cada 1 hora</option>
                      <option value={90}>A cada 1h30</option>
                      <option value={120}>A cada 2 horas</option>
                    </select>
                  </div>
                </>
              )}
            </div>
          </section>
        </>
      )}

      {/* REMÉDIOS */}
      {subTab === 'meds' && (
        <>
          <section className="card">
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
              <div>
                <h2 className="font-serif" style={{ margin: 0, fontSize: 22, fontWeight: 700 }}>
                  Remédios de hoje
                </h2>
                <p style={{ margin: 0, fontSize: 12, color: 'var(--text-muted)' }}>
                  Marque ao tomar para registrar o horário exato.
                </p>
              </div>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => setShowMedForm((v) => !v)}
              >
                <Plus size={16} />
                Novo
              </button>
            </div>

            {showMedForm && (
              <form
                onSubmit={handleSaveMedication}
                style={{
                  padding: 14,
                  borderRadius: 14,
                  background: 'var(--bg-soft)',
                  border: '1px solid var(--border)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 10,
                  marginBottom: 14,
                }}
              >
                <input
                  type="text"
                  placeholder="Nome do medicamento (ex.: Vitamina D)"
                  className="input"
                  value={medName}
                  onChange={(e) => setMedName(e.target.value)}
                  required
                />
                <input
                  type="text"
                  placeholder="Dose / observação (ex.: 1 cápsula após o café)"
                  className="input"
                  value={medDose}
                  onChange={(e) => setMedDose(e.target.value)}
                />
                <div>
                  <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: 'var(--text-muted)', marginBottom: 4 }}>
                    Horários (separe por vírgula se for mais de um)
                  </label>
                  <input
                    type="text"
                    placeholder="08:00, 20:00"
                    className="input tabular-nums"
                    value={medTimesInput}
                    onChange={(e) => setMedTimesInput(e.target.value)}
                    required
                  />
                </div>
                <input
                  type="text"
                  placeholder="Observação extra (opcional)"
                  className="input"
                  value={medNotes}
                  onChange={(e) => setMedNotes(e.target.value)}
                />
                <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
                  <button type="button" className="btn btn-soft btn-sm" onClick={() => setShowMedForm(false)}>
                    Cancelar
                  </button>
                  <button type="submit" className="btn btn-primary btn-sm">
                    Salvar remédio
                  </button>
                </div>
              </form>
            )}

            {settings.medications.length === 0 ? (
              <div
                style={{
                  padding: '22px 14px',
                  textAlign: 'center',
                  borderRadius: 14,
                  background: 'var(--bg-soft)',
                  color: 'var(--text-muted)',
                  fontSize: 13,
                }}
              >
                <Pill size={24} style={{ marginBottom: 6, opacity: 0.7 }} />
                <div>Nenhum remédio cadastrado ainda.</div>
                <div style={{ fontSize: 12, marginTop: 4 }}>
                  Toque em <strong>Novo</strong> para adicionar seus horários.
                </div>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {settings.medications.map((med) => (
                  <div
                    key={med.id}
                    style={{
                      padding: 12,
                      borderRadius: 14,
                      border: '1px solid var(--border)',
                      background: 'var(--bg)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 10,
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
                      <div>
                        <div style={{ fontSize: 15, fontWeight: 700 }}>{med.name}</div>
                        {(med.dose || med.notes) && (
                          <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                            {[med.dose, med.notes].filter(Boolean).join(' • ')}
                          </div>
                        )}
                      </div>
                      <button
                        type="button"
                        className="icon-btn"
                        aria-label={`Remover ${med.name}`}
                        onClick={() => handleDeleteMed(med.id)}
                        style={{ width: 32, height: 32, color: 'var(--danger)' }}
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>

                    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                      {med.times.map((time) => {
                        const logEntry = todayLog.medLogs[`${med.id}__${time}`];
                        const isTaken = Boolean(logEntry?.takenAt);
                        const snoozeText =
                          logEntry?.snoozedUntil && new Date(logEntry.snoozedUntil).getTime() > Date.now()
                            ? `Adiado para ${formatTimeHHMM(logEntry.snoozedUntil)}`
                            : null;

                        return (
                          <div
                            key={time}
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                              gap: 8,
                              padding: '8px 10px',
                              borderRadius: 10,
                              background: isTaken ? 'var(--emerald-soft)' : 'var(--bg-soft)',
                            }}
                          >
                            <div>
                              <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, fontWeight: 700 }} className="tabular-nums">
                                <Clock size={13} color="var(--emerald)" />
                                {time}
                                {isTaken && logEntry.takenAt && (
                                  <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--emerald)' }}>
                                    • Tomado às {formatTimeHHMM(logEntry.takenAt)}
                                  </span>
                                )}
                              </div>
                              {!isTaken && snoozeText && (
                                <div style={{ fontSize: 11, color: 'var(--gold)', fontWeight: 600 }}>
                                  {snoozeText}
                                </div>
                              )}
                            </div>

                            {isTaken ? (
                              <button
                                type="button"
                                className="btn btn-soft btn-sm"
                                onClick={() => onUndoMed(med.id, time)}
                              >
                                Desfazer
                              </button>
                            ) : (
                              <div style={{ display: 'flex', gap: 6 }}>
                                <button
                                  type="button"
                                  className="btn btn-soft btn-sm"
                                  onClick={() => onSnoozeMed(med.id, time)}
                                >
                                  Adiar 10m
                                </button>
                                <button
                                  type="button"
                                  className="btn btn-primary btn-sm"
                                  onClick={() => onTakeMed(med.id, time)}
                                >
                                  <Check size={14} />
                                  Tomado
                                </button>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </>
      )}

      {/* REFEIÇÕES (SEM DIETA) */}
      {subTab === 'meals' && (
        <section className="card">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
            <div>
              <h2 className="font-serif" style={{ margin: 0, fontSize: 22, fontWeight: 700 }}>
                Lembrete de refeições
              </h2>
              <p style={{ margin: 0, fontSize: 12, color: 'var(--text-muted)' }}>
                Apenas horários para não pular refeições. Sem contagem ou restrições.
              </p>
            </div>
            <button
              type="button"
              className="btn btn-soft btn-sm"
              onClick={() => setShowMealAdd((v) => !v)}
            >
              <Plus size={15} />
              Adicionar
            </button>
          </div>

          {showMealAdd && (
            <form
              onSubmit={handleAddMeal}
              style={{
                padding: 12,
                borderRadius: 12,
                background: 'var(--bg-soft)',
                marginBottom: 12,
                display: 'flex',
                gap: 8,
                alignItems: 'center',
              }}
            >
              <input
                type="text"
                placeholder="Nome (ex.: Ceia)"
                className="input"
                value={newMealName}
                onChange={(e) => setNewMealName(e.target.value)}
                required
              />
              <input
                type="time"
                className="input tabular-nums"
                style={{ width: 110 }}
                value={newMealTime}
                onChange={(e) => setNewMealTime(e.target.value)}
                required
              />
              <button type="submit" className="btn btn-primary btn-sm">
                Salvar
              </button>
            </form>
          )}

          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {settings.meals.map((meal) => {
              const mealDone = Boolean(todayLog.mealLogs[meal.id]?.doneAt);
              return (
                <div
                  key={meal.id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 10,
                    padding: '12px',
                    borderRadius: 14,
                    border: '1px solid var(--border)',
                    background: mealDone ? 'var(--emerald-soft)' : 'var(--bg)',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0, flex: 1 }}>
                    <Utensils size={18} color={mealDone ? 'var(--emerald)' : 'var(--gold)'} />
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <div style={{ fontSize: 14, fontWeight: 700 }}>{meal.name}</div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 2 }}>
                        <input
                          type="time"
                          aria-label={`Horário de ${meal.name}`}
                          value={meal.time}
                          onChange={(e) => {
                            const newTime = e.target.value;
                            onUpdateSettings((prev) => ({
                              ...prev,
                              meals: prev.meals.map((m) =>
                                m.id === meal.id ? { ...m, time: newTime } : m
                              ),
                            }));
                          }}
                          style={{
                            border: '1px solid var(--border)',
                            borderRadius: 8,
                            padding: '2px 6px',
                            fontSize: 12,
                            background: 'var(--bg-elevated)',
                            color: 'var(--text)',
                          }}
                          className="tabular-nums"
                        />
                        {mealDone && todayLog.mealLogs[meal.id]?.doneAt && (
                          <span style={{ fontSize: 11, color: 'var(--emerald)', fontWeight: 600 }}>
                            Feito às {formatTimeHHMM(todayLog.mealLogs[meal.id].doneAt!)}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <button
                      type="button"
                      className={`btn btn-sm ${mealDone ? 'btn-soft' : 'btn-primary'}`}
                      onClick={() => onToggleMeal(meal.id)}
                    >
                      <Check size={14} />
                      {mealDone ? 'Feito' : 'Marcar'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          <div
            style={{
              marginTop: 12,
              padding: '10px 12px',
              borderRadius: 12,
              background: 'var(--bg-soft)',
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              fontSize: 12,
              color: 'var(--text-muted)',
            }}
          >
            <Bell size={14} color="var(--gold)" />
            <span>Os horários acima são editáveis diretamente no campo de hora.</span>
          </div>
        </section>
      )}
    </div>
  );
};
