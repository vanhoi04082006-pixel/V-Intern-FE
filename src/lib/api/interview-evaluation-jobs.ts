import { request } from './client';
import { array, boolean, invalid, nullable, number, oneOf, record, string } from './parse';

export const EVALUATION_STREAMS = ['attempts', 'agents', 'aiRuns', 'inferenceReceipts'] as const;
export type EvaluationStream = typeof EVALUATION_STREAMS[number];
const integer = (raw: unknown) => { const n = number(raw); return Number.isSafeInteger(n) && n >= 0 ? n : invalid(); };
const positive = (raw: unknown) => { const n = integer(raw); return n > 0 ? n : invalid(); };
const date = (raw: unknown) => { const text = string(raw); return Number.isFinite(Date.parse(text)) ? text : invalid(); };

export function parseInterviewEvaluationJob(raw: unknown) {
  const value = record(raw), job = record(value.job), history = record(value.history), totals = record(history.totals);
  return {
    job: {
      id: string(job.id), userId: string(job.userId), roleCode: string(job.roleCode),
      status: oneOf(job.status, ['created', 'in_progress', 'submitted', 'evaluating', 'completed', 'evaluation_failed', 'expired', 'cancelled'] as const),
      interviewAttemptNumber: positive(job.interviewAttemptNumber), createdAt: date(job.createdAt),
      submittedAt: nullable(job.submittedAt, date), startedAt: nullable(job.startedAt, date), completedAt: nullable(job.completedAt, date),
      errorCode: nullable(job.errorCode, string), lastAiRunId: nullable(job.lastAiRunId, string),
      provider: nullable(job.provider, string), model: nullable(job.model, string), legacyHistory: boolean(job.legacyHistory),
    },
    history: {
      stream: oneOf(history.stream, EVALUATION_STREAMS), page: positive(history.page), pageSize: positive(history.pageSize), total: integer(history.total),
      totals: Object.fromEntries(EVALUATION_STREAMS.map(key => [key, integer(totals[key])])) as Record<EvaluationStream, number>,
      items: array(history.items, raw => {
        const item = record(raw);
        return Object.fromEntries(['id', 'attemptId', 'attemptNumber', 'status', 'generation', 'startedAt', 'deadlineAt', 'completedAt', 'errorCode',
          'agentId', 'attempts', 'createdAt', 'updatedAt', 'executionId', 'feature', 'provider', 'model', 'requestId', 'aiRunId']
          .filter(key => Object.hasOwn(item, key)).map(key => {
            const field = item[key];
            if (field !== null && typeof field !== 'string' && typeof field !== 'number') invalid();
            return [key, field];
          })) as Record<string, string | number | null>;
      }),
    },
    scope: string(value.scope),
  };
}

export const getInterviewEvaluationJob = (id: string, stream: EvaluationStream, page: number, signal?: AbortSignal) =>
  request('/admin/interview-evaluation-jobs/' + encodeURIComponent(id) + '?stream=' + stream + '&page=' + page + '&pageSize=25', parseInterviewEvaluationJob, { signal });

const signalTypes = ['tab_hidden', 'tab_visible', 'window_blurred', 'window_focused', 'reconnected',
  'screen_share_monitor', 'screen_share_window', 'screen_share_browser', 'screen_share_unknown', 'screen_share_stopped'] as const;

export function parseMeetingSignalPage(raw: unknown) {
  const row = record(raw);
  return { page: positive(row.page), pageSize: positive(row.pageSize), total: integer(row.total), items: array(row.items, rawItem => {
    const item = record(rawItem);
    return { id: string(item.id), type: oneOf(item.type, signalTypes), roomVersion: positive(item.roomVersion),
      turnGeneration: integer(item.turnGeneration), observedAt: date(item.observedAt), receivedAt: date(item.receivedAt) };
  }) };
}

export const getInterviewMeetingTimeline = (id: string, page: number, signal: AbortSignal) =>
  request('/admin/interview-evaluation-jobs/' + encodeURIComponent(id) + '/meeting-signals?page=' + page, parseMeetingSignalPage, { signal });
