import { request } from '@/lib/api/client';
import { array, boolean, invalid, nullable, number, oneOf, record, string } from '@/lib/api/parse';

const parseObservationPolicy = (value: Record<string, unknown>) => ({
  requireVisibleHands: value.requireVisibleHands === undefined ? false : boolean(value.requireVisibleHands),
});

export function getInterviewVideoPolicy(signal?: AbortSignal) {
  return request('/recruitment/me/interview-video-policy', raw => {
    const value = record(raw);
    return { enabled: boolean(value.enabled), retentionDays: number(value.retentionDays), ...parseObservationPolicy(value) };
  }, { signal });
}

export function getMeetingObservationPolicy(signal?: AbortSignal) {
  return request('/recruitment/meeting-observation-policy', raw => parseObservationPolicy(record(raw)), { signal });
}

export function updateMeetingObservationPolicy(requireVisibleHands: boolean) {
  return request('/recruitment/meeting-observation-policy', raw => parseObservationPolicy(record(raw)), {
    method: 'PATCH',
    body: { requireVisibleHands },
  });
}

export function uploadInterviewVideo(sessionId: string, segmentId: string, bytes: Blob, signal: AbortSignal) {
  const payload = new FormData();
  payload.append('video', bytes, 'segment.webm');
  const route = '/recruitment/me/interviews/' + encodeURIComponent(sessionId) + '/video/' + encodeURIComponent(segmentId);
  return request(route, raw => { if (record(raw).saved !== true) invalid(); }, { method: 'POST', formData: payload, signal });
}

const candidatePath = (candidate: string) => '/recruitment/candidates/' + encodeURIComponent(candidate) + '/interview-videos';
export function listInterviewVideos(candidate: string, signal: AbortSignal) {
  return request(candidatePath(candidate), raw => {
    const value = record(raw);
    return {
      sessions: array(value.sessions, item => {
        const row = record(item);
        return {
          id: string(row.id), attemptNumber: number(row.attemptNumber), status: string(row.status),
          roleCode: string(row.roleCode), startedAt: nullable(row.startedAt, string), submittedAt: nullable(row.submittedAt, string),
        };
      }),
      segments: array(value.items, item => {
        const row = record(item);
        return { id: string(row.id), sessionId: string(row.sessionId), createdAt: string(row.createdAt) };
      }),
    };
  }, { signal });
}

export function getInterviewVideo(candidate: string, session: string, id: string, signal: AbortSignal) {
  return request(candidatePath(candidate) + '/' + encodeURIComponent(session) + '/' + encodeURIComponent(id), raw => {
    if (!(raw instanceof Blob) || raw.size === 0 || raw.size > 1024 * 1024) return invalid();
    return new Blob([raw], { type: 'video/webm' });
  }, { responseType: 'cv', signal });
}

export function getInterviewVideoTranscript(candidate: string, session: string, signal: AbortSignal) {
  return request(candidatePath(candidate) + '/' + encodeURIComponent(session) + '/transcript', raw =>
    array(record(raw).messages, rawMessage => {
      const message = record(rawMessage);
      return { role: oneOf(message.role, ['assistant', 'user'] as const), content: string(message.content) };
    }), { signal });
}
