import type { AppData } from '../types/app';

const API_URL = '/api/state';

export async function fetchCloudState(): Promise<{ ok: boolean; data: AppData | null }> {
  try {
    const res = await fetch(API_URL, {
      method: 'GET',
      cache: 'no-store',
    });
    if (!res.ok) return { ok: false, data: null };
    const json = (await res.json()) as { ok?: boolean; data?: AppData | null };
    if (!json.ok) return { ok: false, data: null };
    return { ok: true, data: json.data ?? null };
  } catch {
    return { ok: false, data: null };
  }
}

export async function pushCloudState(data: AppData): Promise<{ ok: boolean; updatedAt?: number }> {
  try {
    const res = await fetch(API_URL, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    if (!res.ok) return { ok: false };
    const json = (await res.json()) as { ok?: boolean; updatedAt?: number };
    return { ok: Boolean(json.ok), updatedAt: json.updatedAt };
  } catch {
    return { ok: false };
  }
}
