import React from 'react';
import {
  Check,
  Clock,
  Droplets,
  Dumbbell,
  Flame,
  Pill,
  Sparkles,
  Utensils,
  ChevronRight,
} from 'lucide-react';
import type { AppData, DailyLog } from '../types/app';
import {
  computeDailyProgress,
  computeStreak,
  getOrCreateLog,
  getUpcomingReminders,
  resolveWorkoutForDate,
} from '../storage/store';
import { getWeekDates, WEEKDAY_LABELS_SHORT } from '../utils/date';
import { LotusEmblem } from './LotusEmblem';

interface HomeViewProps {
  data: AppData;
  todayKey: string;
  todayLog: DailyLog;
  onAddWater: (ml: number) => void;
  onTakeMed: (medId: string, time: string) => void;
  onSnoozeMed: (medId: string, time: string) => void;
  onToggleMeal: (mealId: string) => void;
  onNavigateTab: (tab: 'home' | 'health' | 'workout' | 'history', sub?: 'water' | 'meds' | 'meals') => void;
}

export const HomeView: React.FC<HomeViewProps> = ({
  data,
  todayKey,
  todayLog,
  onAddWater,
  onTakeMed,
  onSnoozeMed,
  onToggleMeal,
  onNavigateTab,
}) => {
  const progress = computeDailyProgress(data.settings, todayLog, todayKey);
  const streak = computeStreak(data, todayKey);
  const weekDates = getWeekDates(new Date());
  const reminders = getUpcomingReminders(data.settings, todayLog, todayKey);
  const workoutPlan = resolveWorkoutForDate(data.settings, todayKey);

  const nextMed = reminders.find((r) => r.kind === 'medication');
  const nextMeal = reminders.find((r) => r.kind === 'meal');

  const waterPct = Math.min(100, Math.round((todayLog.waterMl / data.settings.waterGoalMl) * 100));

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      {/* Calendário Semanal & Ofensiva */}
      <section className="card" aria-label="Calendário semanal">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
          <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-muted)' }}>
            Constância da semana
          </span>
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 5,
              padding: '4px 10px',
              borderRadius: 999,
              background: 'var(--gold-soft)',
              color: 'var(--gold)',
              fontSize: 12,
              fontWeight: 700,
            }}
          >
            <Flame size={14} />
            {streak} {streak === 1 ? 'dia seguido' : 'dias seguidos'}
          </span>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 6 }}>
          {weekDates.map(({ key, dateKey, date }) => {
            const log = getOrCreateLog(data, dateKey);
            const summary = computeDailyProgress(data.settings, log, dateKey);
            const isToday = dateKey === todayKey;
            const isFuture = dateKey > todayKey;
            const hasActivity =
              log.waterMl > 0 ||
              Object.keys(log.medLogs).length > 0 ||
              Object.keys(log.mealLogs).length > 0 ||
              log.workoutLog.completed;

            return (
              <div
                key={dateKey}
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  gap: 6,
                  padding: '6px 2px',
                  borderRadius: 12,
                  background: isToday ? 'var(--emerald-soft)' : 'transparent',
                  border: isToday ? '1px solid var(--border-gold)' : '1px solid transparent',
                }}
              >
                <span
                  style={{
                    fontSize: 11,
                    fontWeight: isToday ? 700 : 500,
                    color: isToday ? 'var(--emerald)' : 'var(--text-muted)',
                  }}
                >
                  {WEEKDAY_LABELS_SHORT[key]}
                </span>
                <div
                  style={{
                    width: 30,
                    height: 30,
                    borderRadius: '50%',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: 12,
                    fontWeight: 700,
                    background: summary.allDone && !isFuture
                      ? 'var(--emerald)'
                      : hasActivity && !isFuture
                        ? 'var(--gold-soft)'
                        : 'var(--bg-soft)',
                    color: summary.allDone && !isFuture
                      ? 'var(--text-inverse)'
                      : hasActivity && !isFuture
                        ? 'var(--gold)'
                        : 'var(--text-muted)',
                    border: isToday && !summary.allDone ? '1.5px dashed var(--emerald)' : 'none',
                  }}
                  title={summary.allDone ? 'Dia concluído' : `${date.getDate()}`}
                >
                  {summary.allDone && !isFuture ? <Check size={15} strokeWidth={2.6} /> : date.getDate()}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Barra de Progresso Geral do Dia */}
      <section className="card-lily">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
          <div style={{ flex: 1 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 4 }}>
              <span style={{ fontSize: 12, fontWeight: 700, letterSpacing: '0.06em', textTransform: 'uppercase', color: 'var(--gold)' }}>
                Resumo do dia
              </span>
            </div>
            <h2 className="font-serif" style={{ margin: 0, fontSize: 24, fontWeight: 700, lineHeight: 1.15 }}>
              {progress.allDone
                ? 'Dia completo!'
                : `${progress.completedGoals} de ${progress.totalGoals} metas concluídas`}
            </h2>
            <p style={{ margin: '4px 0 0', fontSize: 13, color: 'var(--text-muted)' }}>
              {progress.allDone
                ? 'Cada pequeno passo constrói a sua constância.'
                : 'Um toque de cada vez, sem pressa.'}
            </p>
          </div>
          <LotusEmblem progress={progress.percent} size={52} blooming={progress.allDone} />
        </div>

        {/* Barra de progresso */}
        <div
          style={{
            marginTop: 14,
            height: 10,
            borderRadius: 999,
            background: 'var(--bg-elevated)',
            border: '1px solid var(--border)',
            overflow: 'hidden',
          }}
          role="progressbar"
          aria-valuenow={progress.percent}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <div
            style={{
              height: '100%',
              width: `${progress.percent}%`,
              background: progress.allDone
                ? 'linear-gradient(90deg, var(--emerald) 0%, var(--gold) 100%)'
                : 'var(--emerald)',
              borderRadius: 999,
              transition: 'width 0.35s ease',
            }}
          />
        </div>

        {/* Mini status dos 4 pilares */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(4, 1fr)',
            gap: 8,
            marginTop: 14,
          }}
        >
          <button
            type="button"
            onClick={() => onNavigateTab('health', 'water')}
            style={{
              border: '1px solid var(--border)',
              background: 'var(--bg-elevated)',
              borderRadius: 12,
              padding: '8px 6px',
              textAlign: 'center',
              cursor: 'pointer',
              color: 'var(--text)',
            }}
          >
            <Droplets size={16} color={progress.waterDone ? 'var(--emerald)' : 'var(--water)'} style={{ marginBottom: 2 }} />
            <div style={{ fontSize: 11, fontWeight: 700 }} className="tabular-nums">
              {waterPct}%
            </div>
            <div style={{ fontSize: 10, color: 'var(--text-muted)' }}>Água</div>
          </button>

          <button
            type="button"
            onClick={() => onNavigateTab('health', 'meds')}
            style={{
              border: '1px solid var(--border)',
              background: 'var(--bg-elevated)',
              borderRadius: 12,
              padding: '8px 6px',
              textAlign: 'center',
              cursor: 'pointer',
              color: 'var(--text)',
            }}
          >
            <Pill size={16} color={progress.medsDone ? 'var(--emerald)' : 'var(--gold)'} style={{ marginBottom: 2 }} />
            <div style={{ fontSize: 11, fontWeight: 700 }} className="tabular-nums">
              {progress.medsTotalCount === 0
                ? '—'
                : `${progress.medsCompletedCount}/${progress.medsTotalCount}`}
            </div>
            <div style={{ fontSize: 10, color: 'var(--text-muted)' }}>Remédios</div>
          </button>

          <button
            type="button"
            onClick={() => onNavigateTab('health', 'meals')}
            style={{
              border: '1px solid var(--border)',
              background: 'var(--bg-elevated)',
              borderRadius: 12,
              padding: '8px 6px',
              textAlign: 'center',
              cursor: 'pointer',
              color: 'var(--text)',
            }}
          >
            <Utensils size={16} color={progress.mealsDone ? 'var(--emerald)' : 'var(--gold)'} style={{ marginBottom: 2 }} />
            <div style={{ fontSize: 11, fontWeight: 700 }} className="tabular-nums">
              {`${progress.mealsCompletedCount}/${progress.mealsTotalCount}`}
            </div>
            <div style={{ fontSize: 10, color: 'var(--text-muted)' }}>Refeições</div>
          </button>

          <button
            type="button"
            onClick={() => onNavigateTab('workout')}
            style={{
              border: '1px solid var(--border)',
              background: 'var(--bg-elevated)',
              borderRadius: 12,
              padding: '8px 6px',
              textAlign: 'center',
              cursor: 'pointer',
              color: 'var(--text)',
            }}
          >
            <Dumbbell size={16} color={progress.workoutDone ? 'var(--emerald)' : 'var(--text-muted)'} style={{ marginBottom: 2 }} />
            <div style={{ fontSize: 11, fontWeight: 700 }}>
              {progress.isRestDay ? 'Livre' : progress.workoutDone ? 'Feito' : 'Hoje'}
            </div>
            <div style={{ fontSize: 10, color: 'var(--text-muted)' }}>Treino</div>
          </button>
        </div>

        {progress.allDone && (
          <div
            style={{
              marginTop: 12,
              padding: '10px 12px',
              borderRadius: 12,
              background: 'var(--gold-soft)',
              border: '1px solid var(--border-gold)',
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              fontSize: 13,
              fontWeight: 600,
              color: 'var(--text)',
            }}
          >
            <Sparkles size={16} color="var(--gold)" />
            <span>Todas as metas de hoje foram concluídas. Bom descanso!</span>
          </div>
        )}
      </section>

      {/* Ações Rápidas (1 toque) */}
      <section className="card">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
          <h3 style={{ margin: 0, fontSize: 15, fontWeight: 700 }}>Ações rápidas</h3>
          <span style={{ fontSize: 12, color: 'var(--text-muted)' }} className="tabular-nums">
            {todayLog.waterMl} / {data.settings.waterGoalMl} ml
          </span>
        </div>

        {/* Água +200 / +300 / +500 */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
          {[200, 300, 500].map((ml) => (
            <button
              key={ml}
              type="button"
              className="btn btn-water"
              onClick={() => onAddWater(ml)}
              style={{ padding: '10px 8px' }}
            >
              <Droplets size={15} />
              <span className="tabular-nums">+{ml} ml</span>
            </button>
          ))}
        </div>

        {/* Próximo remédio ou refeição com 1 clique */}
        {(nextMed || nextMeal) && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 10 }}>
            {nextMed && nextMed.medId && nextMed.medTime && (
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 8,
                  padding: '10px 12px',
                  borderRadius: 12,
                  background: 'var(--bg-soft)',
                }}
              >
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontSize: 13, fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {nextMed.title}
                  </div>
                  <div style={{ fontSize: 12, color: 'var(--text-muted)' }} className="tabular-nums">
                    {nextMed.time} • {nextMed.subtitle}
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
                  <button
                    type="button"
                    className="btn btn-soft btn-sm"
                    onClick={() => onSnoozeMed(nextMed.medId!, nextMed.medTime!)}
                  >
                    +10m
                  </button>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={() => onTakeMed(nextMed.medId!, nextMed.medTime!)}
                  >
                    Tomado
                  </button>
                </div>
              </div>
            )}

            {nextMeal && nextMeal.mealId && (
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 8,
                  padding: '10px 12px',
                  borderRadius: 12,
                  background: 'var(--bg-soft)',
                }}
              >
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontSize: 13, fontWeight: 700 }}>{nextMeal.title}</div>
                  <div style={{ fontSize: 12, color: 'var(--text-muted)' }} className="tabular-nums">
                    Horário: {nextMeal.time}
                  </div>
                </div>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => onToggleMeal(nextMeal.mealId!)}
                >
                  <Check size={14} />
                  Feito
                </button>
              </div>
            )}
          </div>
        )}

        {/* Atalho treino de hoje */}
        <button
          type="button"
          onClick={() => onNavigateTab('workout')}
          style={{
            marginTop: 10,
            width: '100%',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '11px 12px',
            borderRadius: 12,
            border: '1px solid var(--border)',
            background: progress.workoutDone ? 'var(--emerald-soft)' : 'var(--bg)',
            color: 'var(--text)',
            cursor: 'pointer',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, textAlign: 'left' }}>
            <Dumbbell size={18} color="var(--emerald)" />
            <div>
              <div style={{ fontSize: 13, fontWeight: 700 }}>{workoutPlan.label}</div>
              <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                {progress.isRestDay
                  ? 'Hoje é dia de descanso'
                  : progress.workoutDone
                    ? 'Treino concluído hoje'
                    : 'Abrir checklist e cronômetro'}
              </div>
            </div>
          </div>
          <ChevronRight size={18} color="var(--text-muted)" />
        </button>
      </section>

      {/* Próximos Lembretes em Ordem Cronológica */}
      <section className="card">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
          <h3 style={{ margin: 0, fontSize: 15, fontWeight: 700 }}>Próximos lembretes</h3>
          <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>Ordem cronológica</span>
        </div>

        {reminders.length === 0 ? (
          <div
            style={{
              padding: '16px 12px',
              textAlign: 'center',
              color: 'var(--text-muted)',
              fontSize: 13,
              background: 'var(--bg-soft)',
              borderRadius: 12,
            }}
          >
            Tudo em dia por hoje! Nenhum lembrete pendente.
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {reminders.map((item) => (
              <div
                key={item.id}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 10,
                  padding: '10px 12px',
                  borderRadius: 12,
                  border: '1px solid var(--border)',
                  background: 'var(--bg)',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
                  <div
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 4,
                      padding: '4px 8px',
                      borderRadius: 8,
                      background: 'var(--bg-soft)',
                      fontSize: 12,
                      fontWeight: 700,
                      color: 'var(--emerald)',
                      flexShrink: 0,
                    }}
                    className="tabular-nums"
                  >
                    <Clock size={12} />
                    {item.time}
                  </div>
                  <div style={{ minWidth: 0 }}>
                    <div
                      style={{
                        fontSize: 13,
                        fontWeight: 700,
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                      }}
                    >
                      {item.title}
                    </div>
                    <div
                      style={{
                        fontSize: 12,
                        color: 'var(--text-muted)',
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                      }}
                    >
                      {item.subtitle}
                    </div>
                  </div>
                </div>

                {item.kind === 'water' && (
                  <button
                    type="button"
                    className="btn btn-water btn-sm"
                    onClick={() => onAddWater(200)}
                  >
                    +200 ml
                  </button>
                )}
                {item.kind === 'medication' && item.medId && item.medTime && (
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={() => onTakeMed(item.medId!, item.medTime!)}
                  >
                    Tomado
                  </button>
                )}
                {item.kind === 'meal' && item.mealId && (
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={() => onToggleMeal(item.mealId!)}
                  >
                    Feito
                  </button>
                )}
                {item.kind === 'workout' && (
                  <button
                    type="button"
                    className="btn btn-gold btn-sm"
                    onClick={() => onNavigateTab('workout')}
                  >
                    Abrir
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
