import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { apiFetch } from '../api-client';

const id = '00000000-0000-4000-8000-000000000001', hash = 'a'.repeat(64);
const headers = () => ({ 'content-type': 'audio/wav', 'x-speech-job-id': id, 'x-speech-prompt-hash': hash, 'x-speech-generation': '0', 'x-speech-room-version': '1' });
function wave() { const bytes = new Uint8Array(44), view = new DataView(bytes.buffer); bytes.set(new TextEncoder().encode('RIFF'), 0); view.setUint32(4, 36, true); bytes.set(new TextEncoder().encode('WAVE'), 8); return bytes; }
beforeEach(() => vi.stubEnv('NEXT_PUBLIC_API_BASE_URL', 'http://localhost:3005/api/v1'));
afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });
it('returns a binary audio Blob with the authoritative job/hash/generation without losing zero', async () => {
  vi.stubGlobal('fetch', vi.fn(async () => new Response(wave(), { headers: headers() })));
  const result = await apiFetch('/meeting/question-speech', { responseType: 'speech' });
  expect(result).toMatchObject({ jobId: id, promptHash: hash, generation: 0, roomVersion: 1, audio: { type: 'audio/wav', size: 44 } });
});
it('rejects missing CORS metadata, incorrect media type and unsafe versions', async () => {
  for (const patch of [{ 'x-speech-job-id': '' }, { 'x-speech-prompt-hash': 'not-a-hash' }, { 'x-speech-generation': '-1' }, { 'x-speech-room-version': '0' }, { 'content-type': 'application/json' }]) {
    vi.stubGlobal('fetch', vi.fn(async () => new Response(wave(), { headers: { ...headers(), ...patch } })));
    await expect(apiFetch('/meeting/question-speech', { responseType: 'speech' })).rejects.toMatchObject({ code: 'INVALID_RESPONSE' });
  }
});
it('bounds actual chunked audio bytes without trusting Content-Length', async () => {
  let cancelled = false;
  const stream = new ReadableStream<Uint8Array>({ start(controller) { controller.enqueue(new Uint8Array(18 * 1024 * 1024)); controller.enqueue(new Uint8Array(1)); }, cancel() { cancelled = true; } });
  vi.stubGlobal('fetch', vi.fn(async () => new Response(stream, { headers: headers() })));
  await expect(apiFetch('/meeting/question-speech', { responseType: 'speech' })).rejects.toMatchObject({ code: 'INVALID_RESPONSE' }); expect(cancelled).toBe(true);
});
it('rejects truncated, non-WAV and falsely declared successful audio', async () => {
  for (const response of [new Response('not-wave', { headers: headers() }), new Response(wave(), { headers: { ...headers(), 'content-length': '100' } }),
    new Response(wave(), { headers: { ...headers(), 'content-length': String(19 * 1024 * 1024) } })]) {
    vi.stubGlobal('fetch', vi.fn(async () => response)); await expect(apiFetch('/meeting/question-speech', { responseType: 'speech' })).rejects.toMatchObject({ code: 'INVALID_RESPONSE' });
  }
});
it('keeps an ended binary request as a typed API error rather than automatically replaying synthesis', async () => {
  const fetcher = vi.fn(async () => new Response(JSON.stringify({ code: 'SPEECH_AUDIO_NOT_RETAINED', message: 'Listen again explicitly.' }), { status: 410, headers: { 'content-type': 'application/json' } })); vi.stubGlobal('fetch', fetcher);
  await expect(apiFetch('/meeting/question-speech', { responseType: 'speech' })).rejects.toMatchObject({ code: 'SPEECH_AUDIO_NOT_RETAINED', statusCode: 410 }); expect(fetcher).toHaveBeenCalledTimes(1);
});
it('checks decoded bytes when a proxy reports a compressed wire length', async () => {
  vi.stubGlobal('fetch', vi.fn(async () => new Response(wave(), { headers: { ...headers(), 'content-encoding': 'gzip', 'content-length': '20' } })));
  expect(await apiFetch('/meeting/question-speech', { responseType: 'speech' })).toMatchObject({ audio: { size: 44 }, generation: 0 });
});
it('cancels the returned body when its caller has already left', async () => {
  let cancelled = false; const controller = new AbortController(); controller.abort();
  const stream = new ReadableStream<Uint8Array>({ cancel() { cancelled = true; } });
  vi.stubGlobal('fetch', vi.fn(async () => new Response(stream, { headers: headers() })));
  await expect(apiFetch('/meeting/question-speech', { responseType: 'speech', signal: controller.signal })).rejects.toMatchObject({ name: 'AbortError' }); expect(cancelled).toBe(true);
});
