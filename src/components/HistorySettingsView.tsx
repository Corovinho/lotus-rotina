import React, { useRef } from 'react';
import {
  Bell,
  Check,
  Download,
  Droplets,
  Dumbbell,
  Moon,
  Pill,
  Sun,
  Upload,
  Utensils,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { AppData, AppSettings } from '../types/app';
import { computeDailyProgress, computeStreak } from '../storage/store';
import { fromDateKey, toDateKey } from '../utils/date';
import {
  getNotificationPermission,
  requestNotificationPermission,
  sendBrowserNotification,
} from '../utils/notifications';
import { playGentleChime } from '../utils/sound';

interface HistorySettingsViewProps {
  data: AppData;
  onUpdateSettings: (updater: (prev: AppSettings) => AppSettings) => void;
  onCompletePastDay: (dateKey: string) => void;
  onImportData: (newData: AppData) => void;
}

export const HistorySettingsView: React.FC<HistorySettingsViewProps> = ({
  data,
  onUpdateSettings,
  onCompletePastDay,
  onImportData,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const todayKey = toDateKey();
  const streak = computeStreak(data, todayKey);
  const perm = getNotificationPermission();

  // Last 14 days history (including today)
  const historyDays = Array.from({ length: 14 }, (_, idx) => {
    const d = new Date();
    d.setDate(d.getDate() - idx);
    const key = toDateKey(d);
    const log = data.logs[key];
    return {
      dateKey: key,
      date: fromDateKey(key),
      log,
      summary: log ? computeDailyProgress(data.settings, log, key) : null,
    };
  });

  const handleEnableNotifications = async () => {
    const result = await requestNotificationPermission();
    onUpdateSettings((prev) => ({
      ...prev,
      notificationsEnabled: result === 'granted',
    }));
    if (result === 'granted') {
      await sendBrowserNotification('Lótus', 'Notificações ativadas com sucesso!');
    }
  };

  const handleTestReminder = async () => {
    if (data.settings.soundEnabled) playGentleChime('reminder');
    await sendBrowserNotification('Lótus — Teste de lembrete', 'Tudo funcionando para lembrar sua rotina!');
  };

  const handleExport = () => {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `lotus-backup-${todayKey}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as AppData;
        if (parsed && parsed.settings && parsed.logs) {
          onImportData(parsed);
        }
      } catch {
        // ignore invalid json
      }
    };
    reader.readAsText(file);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* Configurações rápidas */}
      <section className="card">
        <h2 className="font-serif" style={{ margin: '0 0 12px', fontSize: 22, fontWeight: 700 }}>
          Preferências e notificações
        </h2>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {/* Tema */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '10px 12px',
              borderRadius: 12,
              background: 'var(--bg-soft)',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              {data.settings.theme === 'dark' ? <Moon size={18} color="var(--gold)" /> : <Sun size={18} color="var(--gold)" />}
              <div>
                <div style={{ fontSize: 14, fontWeight: 700 }}>Aparência</div>
                <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                  {data.settings.theme === 'dark' ? 'Noite em Nova Orleans (Escuro)' : 'Manhã no Bayou (Claro)'}
                </div>
              </div>
            </div>
            <button
              type="button"
              className="btn btn-soft btn-sm"
              onClick={() =>
                onUpdateSettings((prev) => ({
                  ...prev,
                  theme: prev.theme === 'light' ? 'dark' : 'light',
                }))
              }
            >
              Alternar
            </button>
          </div>

          {/* Som */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '10px 12px',
              borderRadius: 12,
              background: 'var(--bg-soft)',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              {data.settings.soundEnabled ? <Volume2 size={18} color="var(--emerald)" /> : <VolumeX size={18} color="var(--text-muted)" />}
              <div>
                <div style={{ fontSize: 14, fontWeight: 700 }}>Avisos sonoros</div>
                <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                  Toque suave para cronômetro e lembretes
                </div>
              </div>
            </div>
            <input
              type="checkbox"
              checked={data.settings.soundEnabled}
              onChange={(e) =>
                onUpdateSettings((prev) => ({ ...prev, soundEnabled: e.target.checked }))
              }
              style={{ width: 20, height: 20, accentColor: 'var(--emerald)' }}
            />
          </div>

          {/* Notificações */}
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
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <Bell size={18} color="var(--gold)" />
              <div>
                <div style={{ fontSize: 14, fontWeight: 700 }}>Notificações</div>
                <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                  {perm === 'granted'
                    ? 'Ativadas no dispositivo'
                    : perm === 'denied'
                      ? 'Bloqueadas no navegador'
                      : perm === 'unsupported'
                        ? 'Avisos internos ativos'
                        : 'Permita para receber alertas'}
                </div>
              </div>
            </div>
            <div style={{ display: 'flex', gap: 6 }}>
              {perm !== 'granted' && perm !== 'unsupported' && (
                <button type="button" className="btn btn-primary btn-sm" onClick={handleEnableNotifications}>
                  Ativar
                </button>
              )}
              <button type="button" className="btn btn-soft btn-sm" onClick={handleTestReminder}>
                Testar
              </button>
            </div>
          </div>

          {/* Backup */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginTop: 4 }}>
            <button type="button" className="btn btn-soft btn-sm" onClick={handleExport}>
              <Download size={14} />
              Exportar backup
            </button>
            <button
              type="button"
              className="btn btn-soft btn-sm"
              onClick={() => fileInputRef.current?.click()}
            >
              <Upload size={14} />
              Restaurar backup
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json"
              style={{ display: 'none' }}
              onChange={handleImport}
            />
          </div>
        </div>
      </section>

      {/* Histórico simples dos últimos dias */}
      <section className="card">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
          <h3 style={{ margin: 0, fontSize: 16, fontWeight: 700 }}>Histórico recente</h3>
          <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--gold)' }}>
            Ofensiva: {streak} {streak === 1 ? 'dia' : 'dias'}
          </span>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {historyDays.map(({ dateKey, date, log, summary }) => {
            const label =
              dateKey === todayKey
                ? 'Hoje'
                : date.toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit' });

            return (
              <div
                key={dateKey}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 10,
                  padding: '10px 12px',
                  borderRadius: 12,
                  border: '1px solid var(--border)',
                  background: summary?.allDone ? 'var(--emerald-soft)' : 'var(--bg)',
                }}
              >
                <div>
                  <div style={{ fontSize: 13, fontWeight: 700, textTransform: 'capitalize' }}>
                    {label}
                  </div>
                  <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                    {!log
                      ? 'Sem registros'
                      : `${summary?.completedGoals}/${summary?.totalGoals} metas`}
                  </div>
                </div>

                {log && summary ? (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12 }} className="tabular-nums">
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3, color: summary.waterDone ? 'var(--emerald)' : 'var(--text-muted)' }}>
                        <Droplets size={13} />
                        {log.waterMl}ml
                      </span>
                      {summary.medsTotalCount > 0 && (
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3, color: summary.medsDone ? 'var(--emerald)' : 'var(--text-muted)' }}>
                          <Pill size={13} />
                          {summary.medsCompletedCount}/{summary.medsTotalCount}
                        </span>
                      )}
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3, color: summary.mealsDone ? 'var(--emerald)' : 'var(--text-muted)' }}>
                        <Utensils size={13} />
                        {summary.mealsCompletedCount}/{summary.mealsTotalCount}
                      </span>
                      {!summary.isRestDay && (
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3, color: summary.workoutDone ? 'var(--emerald)' : 'var(--text-muted)' }}>
                          <Dumbbell size={13} />
                          {summary.workoutDone ? <Check size={13} /> : '—'}
                        </span>
                      )}
                    </div>
                    {!summary.allDone && dateKey !== todayKey && (
                      <button
                        type="button"
                        className="btn btn-soft btn-sm"
                        onClick={() => onCompletePastDay(dateKey)}
                      >
                        Concluir
                      </button>
                    )}
                  </div>
                ) : dateKey !== todayKey ? (
                  <button
                    type="button"
                    className="btn btn-soft btn-sm"
                    onClick={() => onCompletePastDay(dateKey)}
                  >
                    Marcar dia
                  </button>
                ) : (
                  <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>—</span>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};
