import { beforeEach, expect, it, vi } from 'vitest';
import { confirmMeetingTurn, getMeetingSnapshot, parseMeetingSnapshot, requestQuestionAudio, uploadMeetingAudio } from './interview-meeting';
const api = vi.hoisted(() => ({ request: vi.fn() })); vi.mock('@/lib/api/client', () => api);
const id = '00000000-0000-4000-8000-000000000001', hash = 'a'.repeat(64), time = '2026-12-09T02:00:00.000Z';
const fixture = () => ({ enabled: true, meeting: null, currentTurn: null, speechJob: null, serverNow: time, effectiveStatus: 'not_joined',
  interview: { id, status: 'in_progress', attemptNumber: 2, startedAt: time, expiresAt: '2026-12-09T02:30:00.000Z', submittedAt: null },
  policy: { version: 'interview-meeting-v2', consentVersion: 'interview-media-v2', recordingEnabled: false, retainedRecordingEnabled: false,
    audioProcessing: 'transient_server_processing', rawAudioRetentionSeconds: 0, textFallbackAllowed: true, supervision: 'client_reported_events_only' } });
beforeEach(() => vi.resetAllMocks());
it('preserves missing current media and the real interview attempt without inventing model/progress data', () => {
  const result = parseMeetingSnapshot(fixture()); expect(result.meeting).toBeNull(); expect(result.currentTurn).toBeNull(); expect(result.speechJob).toBeNull();
  expect(result.interview.attemptNumber).toBe(2); expect(result.policy.rawAudioRetentionSeconds).toBe(0);
  expect(result).not.toHaveProperty('progressPercent');
});
it('rejects unknown states, invalid timing, forged counters and unsafe policy values', () => {
  for (const patch of [{ effectiveStatus: 'passed' }, { serverNow: 'yesterday' }, { interview: { ...fixture().interview, attemptNumber: 0 } },
    { policy: { ...fixture().policy, rawAudioRetentionSeconds: -1 } }]) expect(() => parseMeetingSnapshot({ ...fixture(), ...patch })).toThrow();
});
it('loads a real owner snapshot through the shared authenticated transport', async () => {
  api.request.mockImplementation(async (_path, parse) => parse(fixture())); const signal = new AbortController().signal;
  await getMeetingSnapshot(id, signal); expect(api.request).toHaveBeenCalledWith('/recruitment/me/interviews/' + id + '/meeting', expect.any(Function), { signal });
});
it('sends stable multipart intent and audio without accepting a userId/model/score field', async () => {
  const turn = { id, questionId: id, kind: 'main', generation: 1, roomVersion: 1, promptHash: hash, transcriptHash: hash, createdAt: time };
  api.request.mockImplementation(async (_path, parse) => parse({ jobId: id, turn, provider: 'whispercpp', model: null }));
  // FormData/File are from jsdom; fetch's Blob is Node-backed in vitest.setup.
  await uploadMeetingAudio(id, { requestId: id, questionId: id, kind: 'main', expectedVersion: 1 }, new File(['fixture'], 'answer.wav', { type: 'audio/wav' }));
  const options = api.request.mock.calls[0][2], form = options.formData as FormData;
  expect(options.method).toBe('POST'); expect(form.get('requestId')).toBe(id); expect(form.get('expectedVersion')).toBe('1');
  expect(form.get('audio')).toBeInstanceOf(File); expect(form.get('userId')).toBeNull(); expect(form.get('model')).toBeNull(); expect(form.get('score')).toBeNull();
});
it('confirms the exact saved transcript hash and validates a successful acknowledgement', async () => {
  api.request.mockImplementation(async (_path, parse) => parse({ saved: true, turnId: id, questionId: id, kind: 'main', transcriptHash: hash, answer: { saved: true } }));
  await confirmMeetingTurn(id, id, { expectedVersion: 1, transcriptHash: hash });
  expect(api.request).toHaveBeenCalledWith('/recruitment/me/interviews/' + id + '/meeting/turns/' + id + '/confirm', expect.any(Function),
    { method: 'POST', body: { expectedVersion: 1, transcriptHash: hash } });
});
it('requests binary question audio using identity only and preserves generation zero', async () => {
  api.request.mockImplementation(async (_path, parse) => parse({ audio: new Blob([new Uint8Array(44)], { type: 'audio/wav' }), jobId: id, promptHash: hash, generation: 0, roomVersion: 1 }));
  const intent = { requestId: id, questionId: id, kind: 'main' as const, expectedVersion: 1 };
  const result = await requestQuestionAudio(id, intent); expect(result.generation).toBe(0);
  expect(api.request).toHaveBeenCalledWith('/recruitment/me/interviews/' + id + '/meeting/question-speech', expect.any(Function), { method: 'POST', body: intent, responseType: 'speech', signal: undefined });
});
