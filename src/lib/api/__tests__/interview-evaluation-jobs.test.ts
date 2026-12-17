import { expect, it } from 'vitest';
import { parseInterviewEvaluationJob, parseMeetingSignalPage } from '../interview-evaluation-jobs';

const raw = () => ({ job: { id: 'session', userId: 'candidate', roleCode: 'frontend', status: 'evaluation_failed', interviewAttemptNumber: 2,
  createdAt: '2026-12-08T10:00:00Z', submittedAt: null, startedAt: null, completedAt: null,
  errorCode: 'AI_PROVIDER_TIMEOUT', lastAiRunId: null, provider: null, model: null, legacyHistory: true },
  history: { stream: 'attempts', page: 1, pageSize: 25, total: 1, totals: { attempts: 1, agents: 0, aiRuns: 0, inferenceReceipts: 0 },
    items: [{ id: 'attempt', attemptNumber: 1, status: 'failed', errorCode: 'AI_PROVIDER_TIMEOUT', startedAt: '2026-12-08T10:00:00Z', completedAt: null, answerText: 'PRIVATE' }] }, scope: 'Observed metadata' });

it('preserves unknown model/timing and strips private history fields', () => {
  const parsed = parseInterviewEvaluationJob(raw());
  expect(parsed.job).toMatchObject({ model: null, startedAt: null, interviewAttemptNumber: 2, legacyHistory: true });
  expect(parsed.history.total).toBe(1);
  expect(JSON.stringify(parsed)).not.toContain('PRIVATE');
});
it('rejects malformed status, dates, counts and streams instead of inventing a dashboard result', () => {
  for (const value of [
    { ...raw(), job: { ...raw().job, status: 'verified_by_inference' } },
    { ...raw(), job: { ...raw().job, createdAt: 'invalid-date' } },
    { ...raw(), history: { ...raw().history, total: -1 } },
    { ...raw(), history: { ...raw().history, page: 0 } },
    { ...raw(), history: { ...raw().history, stream: 'prompts' } },
  ]) expect(() => parseInterviewEvaluationJob(value)).toThrow();
});

it('accepts finite display events while excluding raw images and source titles from the Admin view model', () => {
  const types = ['screen_share_monitor', 'screen_share_window', 'screen_share_browser', 'screen_share_unknown', 'screen_share_stopped'];
  const value = { page: 1, pageSize: 25, total: types.length, items: types.map(type => ({
    id: 'event-' + type, type, roomVersion: 4, turnGeneration: 7,
    observedAt: '2026-12-15T10:00:00Z', receivedAt: '2026-12-15T10:00:01Z', screenshot: 'PRIVATE_IMAGE', windowTitle: 'PRIVATE_TITLE',
  })) };
  const parsed = parseMeetingSignalPage(value);
  expect(parsed.items.map(item => item.type)).toEqual(types);
  expect(JSON.stringify(parsed)).not.toMatch(/PRIVATE_IMAGE|PRIVATE_TITLE/);
  expect(() => parseMeetingSignalPage({ ...value, items: [{ ...value.items[0], type: 'cheating_confirmed' }] })).toThrow();
});
