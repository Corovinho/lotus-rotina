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

    const payload = {
      ...body,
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
