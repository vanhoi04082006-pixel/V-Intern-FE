import { request } from '@/lib/api/client';
import { boolean, invalid, nullable, number, oneOf, record, string } from '@/lib/api/parse';
import type { SpeechAudioResponse } from '@/lib/auth/api-client';

const states = ['created', 'in_progress', 'submitted', 'evaluating', 'completed', 'evaluation_failed', 'expired', 'cancelled'] as const;
const kinds = ['main', 'follow_up'] as const;
export type MeetingQuestionKind = typeof kinds[number];
const integer = (raw: unknown, min = 0) => { const value = number(raw); return Number.isSafeInteger(value) && value >= min && value <= 2147483647 ? value : invalid(); };
const uuid = (raw: unknown) => { const value = string(raw); return /^[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}$/i.test(value) ? value.toLowerCase() : invalid(); };
const hash = (raw: unknown) => { const value = string(raw); return /^[a-f\d]{64}$/.test(value) ? value : invalid(); };
const date = (raw: unknown) => { const value = string(raw); return /^\d{4}-\d{2}-\d{2}T.*Z$/.test(value) && Number.isFinite(Date.parse(value)) ? value : invalid(); };
const metric = (raw: unknown) => { const value = number(raw); return value >= 0 ? value : invalid(); };
function createdTurn(raw: unknown) {
  const row = record(raw); return { id: uuid(row.id), questionId: uuid(row.questionId), kind: oneOf(row.kind, kinds), generation: integer(row.generation, 1),
    roomVersion: integer(row.roomVersion, 1), promptHash: hash(row.promptHash), transcriptHash: hash(row.transcriptHash), createdAt: date(row.createdAt) };
}
export function parseMeetingSnapshot(raw: unknown) {
  const row = record(raw), session = record(row.interview), policy = record(row.policy);
  return { enabled: boolean(row.enabled), serverNow: date(row.serverNow), effectiveStatus: oneOf(row.effectiveStatus, [...states, 'not_joined', 'active', 'paused', 'left'] as const),
    interview: { id: uuid(session.id), status: oneOf(session.status, states), attemptNumber: integer(session.attemptNumber, 1),
      startedAt: nullable(session.startedAt, date), expiresAt: nullable(session.expiresAt, date), submittedAt: nullable(session.submittedAt, date) },
    policy: { version: string(policy.version), consentVersion: string(policy.consentVersion), recordingEnabled: boolean(policy.recordingEnabled),
      retainedRecordingEnabled: boolean(policy.retainedRecordingEnabled), audioProcessing: string(policy.audioProcessing), rawAudioRetentionSeconds: integer(policy.rawAudioRetentionSeconds),
      textFallbackAllowed: boolean(policy.textFallbackAllowed), supervision: string(policy.supervision),
      ...(policy.browserSignalsEnabled === undefined ? {} : { browserSignalsEnabled: boolean(policy.browserSignalsEnabled) }) },
    meeting: nullable(row.meeting, rawMeeting => { const m = record(rawMeeting); return { id: uuid(m.id), sessionId: uuid(m.sessionId), status: oneOf(m.status, ['active', 'paused', 'left'] as const),
      version: integer(m.version, 1), turnGeneration: integer(m.turnGeneration), policyVersion: string(m.policyVersion), consentVersion: string(m.consentVersion),
      consentedAt: date(m.consentedAt), createdAt: date(m.createdAt), updatedAt: date(m.updatedAt), leftAt: nullable(m.leftAt, date) }; }),
    currentTurn: nullable(row.currentTurn, rawTurn => { const t = record(rawTurn), transcript = string(t.transcript);
      if (!transcript.trim() || transcript.length > 5000) invalid();
      return { ...createdTurn(t), status: oneOf(t.status, ['ready', 'confirmed', 'cancelled', 'failed'] as const), transcript,
        confirmedAt: nullable(t.confirmedAt, date), errorCode: nullable(t.errorCode, string) }; }),
    speechJob: nullable(row.speechJob, rawJob => { const j = record(rawJob); return { id: uuid(j.id), questionId: uuid(j.questionId), questionKind: oneOf(j.questionKind, kinds),
      operation: oneOf(j.operation, ['stt', 'tts'] as const), status: oneOf(j.status, ['running', 'completed', 'failed', 'cancelled', 'interrupted'] as const),
      roomVersion: integer(j.roomVersion, 1), generation: integer(j.generation), workerId: uuid(j.workerId), createdAt: date(j.createdAt), startedAt: date(j.startedAt),
      completedAt: nullable(j.completedAt, date), leaseUntil: date(j.leaseUntil), heartbeatAt: date(j.heartbeatAt), provider: string(j.provider),
      configuredModel: nullable(j.configuredModel, string), observedModel: nullable(j.observedModel, string), audioDurationMs: nullable(j.audioDurationMs, metric),
      executionMs: nullable(j.executionMs, metric), turnId: nullable(j.turnId, uuid), errorCode: nullable(j.errorCode, string) }; }),
  };
}
export type MeetingSnapshot = ReturnType<typeof parseMeetingSnapshot>;
const route = (id: string) => '/recruitment/me/interviews/' + uuid(id) + '/meeting';
export const getMeetingSnapshot = (id: string, signal?: AbortSignal) => request(route(id), parseMeetingSnapshot, { signal });
function parseFullscreenDepartures(raw: unknown) {
  const value = record(raw);
  return { count: integer(value.count), limit: integer(value.limit, 1), ended: boolean(value.ended) };
}
export type FullscreenDepartures = ReturnType<typeof parseFullscreenDepartures>;
export const getFullscreenDepartures = (id: string) => request(route(id) + '/fullscreen-departures', parseFullscreenDepartures);
export const recordFullscreenDeparture = (id: string, incidentId: string) => request(
  route(id) + '/fullscreen-departures', parseFullscreenDepartures, { method: 'POST', body: { incidentId } },
);
function meetingSignalState(raw: unknown) {
  const row = record(raw);
  return { enabled: boolean(row.enabled), policyVersion: oneOf(row.policyVersion, ['browser-signals-v2'] as const),
    retentionDays: integer(row.retentionDays, 1), granted: boolean(row.granted), roomVersion: integer(row.roomVersion),
    consentVersion: integer(row.consentVersion) };
}
export type MeetingSignalState = ReturnType<typeof meetingSignalState>;
export type MeetingSignalType = 'tab_hidden' | 'tab_visible' | 'window_blurred' | 'window_focused' | 'reconnected'
  | 'screen_share_monitor' | 'screen_share_window' | 'screen_share_browser' | 'screen_share_unknown' | 'screen_share_stopped';
type ConsentScope = Pick<MeetingSignalState, 'roomVersion' | 'consentVersion'>;
export const getMeetingSignalState = (id: string, signal?: AbortSignal) => request(route(id) + '/signals', meetingSignalState, { signal });
export const changeMeetingSignalConsent = (id: string, body: ConsentScope & Pick<MeetingSignalState, 'granted' | 'policyVersion'>,
  signal: AbortSignal) => request(route(id) + '/signals/consent', meetingSignalState, { method: 'POST', body, signal });
export const recordMeetingSignal = (id: string, body: ConsentScope & { id: string; type: MeetingSignalType; observedAt: string },
  signal: AbortSignal) => request(route(id) + '/signals', raw => { const row = record(raw); return { id: uuid(row.id), receivedAt: date(row.receivedAt) }; },
  { method: 'POST', body, signal });
function capabilities(raw: unknown) {
  const row = record(raw), capability = (raw: unknown) => { const c = record(raw); return { configured: boolean(c.configured), available: boolean(c.available), errorCode: c.errorCode === undefined ? null : nullable(c.errorCode, string) }; };
  return { enabled: boolean(row.enabled), stt: capability(row.stt), tts: capability(row.tts) };
}
export type SpeechCapabilities = ReturnType<typeof capabilities>;
export const getSpeechCapabilities = (id: string, signal?: AbortSignal) => request(route(id) + '/speech-capabilities', capabilities, { signal });
export type MeetingCommand = { requestId: string; expectedVersion: number } & ({ action: 'join'; consentVersion: string } | { action: 'pause' | 'resume' | 'leave' });
export const commandMeeting = (id: string, body: MeetingCommand) => request(route(id) + '/commands', raw => { const r = record(raw); return { requestId: uuid(r.requestId), sessionId: uuid(r.sessionId), meetingId: uuid(r.meetingId),
  status: oneOf(r.status, ['active', 'paused', 'left'] as const), version: integer(r.version, 1), appliedAt: date(r.appliedAt) }; }, { method: 'POST', body });
export interface MeetingTurnIntent { requestId: string; questionId: string; kind: MeetingQuestionKind; expectedVersion: number }
export const saveMeetingDraft = (id: string, body: MeetingTurnIntent & { text: string }) => request(route(id) + '/turns', createdTurn, { method: 'POST', body });
export const confirmMeetingTurn = (id: string, turnId: string, body: { expectedVersion: number; transcriptHash: string }) => request(route(id) + '/turns/' + uuid(turnId) + '/confirm', raw => {
  const row = record(raw); if (row.saved !== true) invalid(); return { saved: true, turnId: uuid(row.turnId), questionId: uuid(row.questionId), kind: oneOf(row.kind, kinds), transcriptHash: hash(row.transcriptHash) };
}, { method: 'POST', body });
export function uploadMeetingAudio(id: string, body: MeetingTurnIntent, audio: Blob, signal?: AbortSignal) {
  if (audio.type !== 'audio/wav' || !audio.size || audio.size > 6 * 1024 * 1024) invalid();
  const formData = new FormData(); formData.append('requestId', body.requestId); formData.append('questionId', body.questionId); formData.append('kind', body.kind);
  formData.append('expectedVersion', String(body.expectedVersion)); formData.append('audio', audio, 'answer.wav');
  return request(route(id) + '/transcriptions', raw => { const r = record(raw); return { jobId: uuid(r.jobId), turn: createdTurn(r.turn), provider: string(r.provider), model: nullable(r.model, string) }; },
    { method: 'POST', formData, signal });
}
export const requestQuestionAudio = (id: string, body: MeetingTurnIntent, signal?: AbortSignal) => request(route(id) + '/question-speech', (raw): SpeechAudioResponse => {
  const row = record(raw); if (!(row.audio instanceof Blob) || row.audio.type !== 'audio/wav' || row.audio.size < 44 || row.audio.size > 18 * 1024 * 1024) invalid();
  return { audio: row.audio as Blob, jobId: uuid(row.jobId), promptHash: hash(row.promptHash), generation: integer(row.generation), roomVersion: integer(row.roomVersion, 1) };
}, { method: 'POST', body, responseType: 'speech', signal });
