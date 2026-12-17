import { get, put } from '@vercel/blob';

const BLOB_PATH = 'lotus-state.json';

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store, no-cache, must-revalidate',
    },
  });
}

function hasAnyActivity(log: Record<string, unknown> | undefined): boolean {
  if (!log || typeof log !== 'object') return false;
  const waterMl = typeof log.waterMl === 'number' ? log.waterMl : 0;
  const medLogs = (log.medLogs as Record<string, unknown> | undefined) || {};
  const mealLogs = (log.mealLogs as Record<string, unknown> | undefined) || {};
  const workoutLog = (log.workoutLog as Record<string, unknown> | undefined) || {};
  return (
    waterMl > 0 ||
    Object.keys(medLogs).length > 0 ||
    Object.keys(mealLogs).length > 0 ||
    Boolean(workoutLog.completed) ||
    Boolean(workoutLog.cardioDone)
  );
}

export async function GET(): Promise<Response> {
  try {
    const result = await get(BLOB_PATH, {
      access: 'private',
      useCache: false,
    });

    if (!result) {
      return jsonResponse({ ok: true, data: null });
    }

    const data = await new Response(result.stream).json();
    return jsonResponse({ ok: true, data });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to read state';
    return jsonResponse({ ok: false, error: message }, 500);
  }
}

export async function PUT(request: Request): Promise<Response> {
  try {
    const body = await request.json();
    if (!body || typeof body !== 'object' || !body.settings || !body.logs) {
      return jsonResponse({ ok: false, error: 'Invalid AppData payload' }, 400);
    }

    // Preserve any existing historical logs on the server that are missing in the incoming payload
    const mergedLogs: Record<string, Record<string, unknown>> = { ...body.logs };
    try {
      const existingResult = await get(BLOB_PATH, { access: 'private', useCache: false });
      if (existingResult) {
        const existingData = (await new Response(existingResult.stream).json()) as {
          logs?: Record<string, Record<string, unknown>>;
        };
        if (existingData?.logs) {
          for (const [dateKey, existingLog] of Object.entries(existingData.logs)) {
            if (hasAnyActivity(existingLog) && !hasAnyActivity(mergedLogs[dateKey])) {
              mergedLogs[dateKey] = existingLog;
            }
          }
        }
      }
    } catch {
      // Proceed with incoming payload if reading existing blob fails
    }

    const payload = {
      ...body,
      logs: mergedLogs,
      updatedAt: typeof body.updatedAt === 'number' ? body.updatedAt : Date.now(),
    };

    await put(BLOB_PATH, JSON.stringify(payload), {
      access: 'private',
      allowOverwrite: true,
      addRandomSuffix: false,
      contentType: 'application/json',
    });

    return jsonResponse({ ok: true, updatedAt: payload.updatedAt });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to save state';
    return jsonResponse({ ok: false, error: message }, 500);
  }
}
