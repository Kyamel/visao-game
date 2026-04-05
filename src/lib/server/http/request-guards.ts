import { error } from '@sveltejs/kit';

export async function readJsonBodyWithinLimit(request: Request, maxBytes: number): Promise<unknown> {
  const contentLengthHeader = request.headers.get('content-length');
  if (contentLengthHeader) {
    const contentLength = Number.parseInt(contentLengthHeader, 10);
    if (Number.isFinite(contentLength) && contentLength > maxBytes) {
      throw error(413, 'Payload too large');
    }
  }

  const text = await request.text();
  if (new TextEncoder().encode(text).byteLength > maxBytes) {
    throw error(413, 'Payload too large');
  }

  try {
    return JSON.parse(text);
  } catch {
    throw error(400, 'Invalid JSON');
  }
}
