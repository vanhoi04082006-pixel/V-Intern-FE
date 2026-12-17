import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { startAnswerCapture } from './meeting-capture';
const stopTrack = vi.fn(), close = vi.fn(async () => {}), disconnect = vi.fn(), closePort = vi.fn(), getUserMedia = vi.fn();
let port: { onmessage: ((e: MessageEvent) => void) | null; postMessage: ReturnType<typeof vi.fn>; close: typeof closePort };
const stream = { getTracks: () => [{ stop: stopTrack, addEventListener: vi.fn(), removeEventListener: vi.fn() }] } as unknown as MediaStream;
beforeEach(() => {
  vi.clearAllMocks(); getUserMedia.mockResolvedValue(stream);
  vi.stubGlobal('isSecureContext', true); vi.stubGlobal('navigator', { mediaDevices: { getUserMedia } });
  vi.stubGlobal('AudioContext', class {
    sampleRate = 16000; state = 'running'; destination = {}; close = close; resume = vi.fn(async () => {});
    audioWorklet = { addModule: vi.fn(async () => {}) };
    createMediaStreamSource = () => ({ connect: vi.fn(), disconnect });
    createGain = () => ({ gain: { value: 1 }, connect: vi.fn(), disconnect });
  });
  vi.stubGlobal('AudioWorkletNode', class {
    port = port = { onmessage: null, close: closePort, postMessage: vi.fn(() => {
      port.onmessage?.({ data: { type: 'pcm', samples: new Int16Array([5, 6]) } } as MessageEvent);
      port.onmessage?.({ data: { type: 'end', limit: false } } as MessageEvent);
    }) }; connect = vi.fn(); disconnect = disconnect;
  });
});
afterEach(() => vi.unstubAllGlobals());
it('does not ask for microphone permission in an insecure context', async () => {
  vi.stubGlobal('isSecureContext', false);
  await expect(startAnswerCapture({ signal: new AbortController().signal, onSamples: vi.fn(), onLimit: vi.fn(), onError: vi.fn() })).rejects.toThrow(/HTTPS/);
  expect(getUserMedia).not.toHaveBeenCalled();
});
it('flushes before producing WAV, stops all owned tracks and returns the same stop result', async () => {
  const samples = vi.fn(), handle = await startAnswerCapture({ signal: new AbortController().signal, onSamples: samples, onLimit: vi.fn(), onError: vi.fn() });
  const first = handle.stop(), second = handle.stop();
  expect(first).toBe(second); expect((await first).size).toBe(48); expect(samples).toHaveBeenCalledWith(2);
  expect(stopTrack).toHaveBeenCalledOnce(); expect(close).toHaveBeenCalledOnce(); expect(closePort).toHaveBeenCalledOnce();
  expect(getUserMedia).toHaveBeenCalledWith({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true }, video: false });
});
it('releases a late permission result after leaving instead of starting a hidden microphone', async () => {
  let resolve!: (s: MediaStream) => void; getUserMedia.mockReturnValue(new Promise<MediaStream>(r => { resolve = r; }));
  const controller = new AbortController(), pending = startAnswerCapture({ signal: controller.signal, onSamples: vi.fn(), onLimit: vi.fn(), onError: vi.fn() });
  controller.abort(); resolve(stream); await expect(pending).rejects.toMatchObject({ name: 'AbortError' });
  expect(stopTrack).toHaveBeenCalledOnce(); expect(close).toHaveBeenCalledOnce();
});
it('cancels and discards microphone audio without invoking STT or yielding an answer', async () => {
  const controller = new AbortController(), handle = await startAnswerCapture({ signal: controller.signal, onSamples: vi.fn(), onLimit: vi.fn(), onError: vi.fn() });
  controller.abort(); await expect(handle.stop()).rejects.toMatchObject({ name: 'AbortError' }); expect(stopTrack).toHaveBeenCalledOnce();
});
