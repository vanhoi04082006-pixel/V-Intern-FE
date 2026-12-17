import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { useMeetingMedia } from './meeting-media';
import type { MeetingSnapshot } from '@/ui-ux/lib/api/interview-meeting';
const api = vi.hoisted(() => ({ uploadMeetingAudio: vi.fn(), requestQuestionAudio: vi.fn(), startAnswerCapture: vi.fn() }));
vi.mock('@/ui-ux/lib/api/interview-meeting', () => api);
vi.mock('./meeting-capture', () => ({ startAnswerCapture: api.startAnswerCapture }));
const id = '00000000-0000-4000-8000-000000000001', hash = 'a'.repeat(64);
const waveform = new Blob([new Uint8Array(46)], { type: 'audio/wav' }), stop = vi.fn(async () => waveform), cancel = vi.fn(), refresh = vi.fn(), onError = vi.fn();
const play = vi.fn(async () => {}), pause = vi.fn(), revoke = vi.fn(), create = vi.fn(() => 'blob:owned-audio');
const props = () => ({ sessionId: id, active: true, question: { id, kind: 'main' as const, text: 'Question' }, roomVersion: 3,
  generation: 2, canTranscribe: true, canSpeak: true, refresh, onError });
beforeEach(() => {
  vi.clearAllMocks(); api.startAnswerCapture.mockResolvedValue({ stop, cancel }); api.uploadMeetingAudio.mockResolvedValue({ jobId: id });
  refresh.mockResolvedValue({ effectiveStatus: 'active', meeting: { version: 3, turnGeneration: 2 } } as MeetingSnapshot);
  api.requestQuestionAudio.mockResolvedValue({ audio: waveform, jobId: id, promptHash: hash, generation: 2, roomVersion: 3 });
  vi.stubGlobal('Audio', class { play = play; pause = pause; src = ''; onended = null; onerror = null; });
  vi.stubGlobal('URL', { createObjectURL: create, revokeObjectURL: revoke });
});
afterEach(() => vi.unstubAllGlobals());
it('waits for explicit Record then Stop and sends the measured audio with a single question intent', async () => {
  const { result } = renderHook(() => useMeetingMedia(props())); expect(api.startAnswerCapture).not.toHaveBeenCalled();
  await act(async () => { await result.current.record(); }); expect(result.current.phase).toBe('recording');
  act(() => api.startAnswerCapture.mock.calls[0][0].onSamples(32000)); expect(result.current.recordedSeconds).toBe(2);
  await act(async () => { await result.current.finish(); });
  expect(api.uploadMeetingAudio).toHaveBeenCalledOnce(); expect(api.uploadMeetingAudio.mock.calls[0]).toMatchObject([id,
    { questionId: id, kind: 'main', expectedVersion: 3 }, waveform, expect.any(AbortSignal)]); expect(refresh).toHaveBeenCalled(); expect(result.current.phase).toBe('idle');
});
it('keeps microphone denial as a technical error without generating an answer or rejection', async () => {
  api.startAnswerCapture.mockRejectedValue(new DOMException('Microphone denied', 'NotAllowedError'));
  const { result } = renderHook(() => useMeetingMedia(props())); await act(async () => { await result.current.record(); });
  expect(onError).toHaveBeenCalled(); expect(api.uploadMeetingAudio).not.toHaveBeenCalled(); expect(result.current.phase).toBe('idle');
});
it('cancels a late permission result after unmount without uploading it', async () => {
  let resolve!: (v: unknown) => void; api.startAnswerCapture.mockReturnValue(new Promise(r => { resolve = r; }));
  const { result, unmount } = renderHook(() => useMeetingMedia(props())); let pending!: Promise<void>;
  act(() => { pending = result.current.record(); }); const signal = api.startAnswerCapture.mock.calls[0][0].signal;
  unmount(); expect(signal.aborted).toBe(true);
  await act(async () => { resolve({ stop, cancel }); await pending; }); expect(cancel).toHaveBeenCalled(); expect(api.uploadMeetingAudio).not.toHaveBeenCalled();
});
it('never plays TTS after SQL reports a newer room generation', async () => {
  refresh.mockResolvedValue({ effectiveStatus: 'active', meeting: { version: 3, turnGeneration: 4 } } as MeetingSnapshot);
  const { result } = renderHook(() => useMeetingMedia(props())); await act(async () => { await result.current.listen(); });
  expect(api.requestQuestionAudio).toHaveBeenCalledOnce(); expect(create).not.toHaveBeenCalled(); expect(play).not.toHaveBeenCalled(); expect(onError).toHaveBeenCalled();
});
it('stops and releases playback already in progress when the room advances to another generation', async () => {
  const { result, rerender } = renderHook(useMeetingMedia, { initialProps: props() });
  await act(async () => { await result.current.listen(); });
  expect(result.current.phase).toBe('playing');

  rerender({ ...props(), generation: 3 });

  expect(pause).toHaveBeenCalledOnce();
  expect(revoke).toHaveBeenCalledWith('blob:owned-audio');
  expect(result.current.phase).toBe('idle');
});
it('blocks overlapping speech/recording and revokes downloaded audio on Stop', async () => {
  const { result } = renderHook(() => useMeetingMedia(props()));
  await act(async () => { await Promise.all([result.current.listen(), result.current.listen()]); });
  expect(api.requestQuestionAudio).toHaveBeenCalledOnce(); expect(play).toHaveBeenCalledOnce(); expect(result.current.phase).toBe('playing');
  await act(async () => { await result.current.record(); }); expect(api.startAnswerCapture).not.toHaveBeenCalled();
  act(() => result.current.cancel()); expect(pause).toHaveBeenCalled(); expect(revoke).toHaveBeenCalledWith('blob:owned-audio');
  await waitFor(() => expect(result.current.phase).toBe('idle'));
});
