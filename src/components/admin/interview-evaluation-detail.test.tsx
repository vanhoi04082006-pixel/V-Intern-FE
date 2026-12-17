import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { getInterviewEvaluationJob, getInterviewMeetingTimeline } from '@/lib/api/interview-evaluation-jobs';
import { InterviewEvaluationDetail } from './interview-evaluation-detail';
vi.mock('@/lib/api/interview-evaluation-jobs', () => ({ EVALUATION_STREAMS: ['attempts', 'agents', 'aiRuns', 'inferenceReceipts'],
  getInterviewEvaluationJob: vi.fn(), getInterviewMeetingTimeline: vi.fn() }));
const getJob = vi.mocked(getInterviewEvaluationJob);
const getTimeline = vi.mocked(getInterviewMeetingTimeline);
beforeEach(() => {
  getJob.mockReset();
  getTimeline.mockReset();
  getJob.mockImplementation(async (id, stream, page) => ({
    job: { id, userId: 'candidate', roleCode: 'frontend', status: 'evaluation_failed', interviewAttemptNumber: 2, createdAt: '2026-12-08T10:00:00Z',
      submittedAt: null, startedAt: null, completedAt: null, errorCode: 'AI_PROVIDER_TIMEOUT', lastAiRunId: null, provider: null, model: null, legacyHistory: true },
    history: { stream, page, pageSize: 25, total: stream === 'attempts' ? 55 : 1, totals: { attempts: 55, agents: 0, aiRuns: 1, inferenceReceipts: 0 },
      items: [{ id: 'observed-' + page, status: 'failed', errorCode: 'AI_PROVIDER_TIMEOUT' }] }, scope: 'Observed metadata',
  }));
});
afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); });

it('pages beyond50 using backend totals and keeps unknown timing/model distinct from a rejection', async () => {
  render(<InterviewEvaluationDetail id="session" onClose={() => {}} />);
  expect(await screen.findByText(/55 bản ghi/)).toBeInTheDocument();
  expect(screen.getByText(/Chấm chưa hoàn tất/)).toBeInTheDocument();
  expect(screen.getByText(/Lịch sử cũ chưa được ghi nhận/)).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Lịch sử chấm tiếp' }));
  await screen.findByText(/Trang 2/);
  fireEvent.click(screen.getByRole('button', { name: 'Lịch sử chấm tiếp' }));
  await screen.findByText(/Trang 3/);
  expect(getJob).toHaveBeenLastCalledWith('session', 'attempts', 3, expect.any(AbortSignal));
  expect(screen.getByRole('button', { name: 'Lịch sử chấm tiếp' })).toBeDisabled();
  expect(screen.queryByText(/\d+%/)).not.toBeInTheDocument();
});

it('opens the actual AI-run stream and closes the detail through its supplied action', async () => {
  const close = vi.fn(); render(<InterviewEvaluationDetail id="session" onClose={close} />);
  fireEvent.click(await screen.findByRole('button', { name: 'AI Run (1)' }));
  await screen.findByText(/1 bản ghi/);
  expect(getJob).toHaveBeenLastCalledWith('session', 'aiRuns', 1, expect.any(AbortSignal));
  fireEvent.click(screen.getByRole('button', { name: 'Đóng lịch sử chấm phỏng vấn' }));
  expect(close).toHaveBeenCalledTimes(1);
});

it('loads the separate audited timeline on demand and pages its backend results', async () => {
  const observedAt = '2026-12-15T10:00:00Z', receivedAt = '2026-12-15T10:00:01Z';
  getTimeline.mockImplementation(async (_, page) => ({ page, pageSize: 25, total: 26, items: [{ id: 'signal-' + page,
    type: page === 1 ? 'tab_hidden' : 'reconnected', observedAt, receivedAt, roomVersion: 4, turnGeneration: 7 }] }));
  render(<InterviewEvaluationDetail id="session" onClose={() => {}} />);
  const open = await screen.findByRole('button', { name: 'Xem lịch sử tín hiệu trình duyệt' });
  expect(getTimeline).not.toHaveBeenCalled();
  fireEvent.click(open);
  await screen.findByText('Tab phỏng vấn bị ẩn');
  expect(screen.getByText(/không ảnh hưởng điểm/)).toBeInTheDocument();
  expect(screen.getByText('Máy chủ nhận')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Tín hiệu trang tiếp' }));
  await screen.findByText('Trình duyệt báo đã kết nối lại');
  expect(getTimeline).toHaveBeenLastCalledWith('session', 2, expect.any(AbortSignal));
  expect(screen.getByRole('button', { name: 'Tín hiệu trang tiếp' })).toBeDisabled();
  fireEvent.click(screen.getByRole('button', { name: 'Ẩn lịch sử tín hiệu trình duyệt' }));
  expect(screen.queryByRole('region', { name: 'Lịch sử tín hiệu trình duyệt' })).not.toBeInTheDocument();
});

it('shows a retryable read failure instead of a fabricated empty history', async () => {
  getJob.mockRejectedValue(new Error('READ_UNAVAILABLE'));
  render(<InterviewEvaluationDetail id="session" onClose={() => {}} />);
  expect(await screen.findByText('Không tải được lịch sử chấm phỏng vấn')).toBeInTheDocument();
  expect(screen.queryByText(/0 bản ghi/)).not.toBeInTheDocument();
});

it('describes display events as browser reports and retains the score-separation explanation', async () => {
  const types = ['screen_share_monitor', 'screen_share_window', 'screen_share_browser', 'screen_share_unknown', 'screen_share_stopped'] as const;
  getTimeline.mockResolvedValue({ page: 1, pageSize: 25, total: types.length, items: types.map(type => ({
    id: type, type, roomVersion: 4, turnGeneration: 7, observedAt: '2026-12-15T10:00:00Z', receivedAt: '2026-12-15T10:00:01Z',
  })) });
  render(<InterviewEvaluationDetail id="session" onClose={() => {}} />);
  fireEvent.click(await screen.findByRole('button', { name: 'Xem lịch sử tín hiệu trình duyệt' }));
  await screen.findByText('Trình duyệt báo mở nguồn toàn màn hình');
  for (const text of ['Trình duyệt báo mở nguồn một cửa sổ', 'Trình duyệt báo mở nguồn một tab',
    'Trình duyệt báo mở nguồn chưa rõ loại', 'Trình duyệt báo đã dừng chia sẻ màn hình']) expect(screen.getByText(text)).toBeInTheDocument();
  expect(screen.getByText(/không ảnh hưởng điểm/)).toBeInTheDocument();
});

it('polls only while visible and releases the timer on unmount', async () => {
  vi.useFakeTimers(); const visibility = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('visible');
  let view: ReturnType<typeof render>;
  await act(async () => { view = render(<InterviewEvaluationDetail id="session" onClose={() => {}} />); });
  expect(getJob).toHaveBeenCalledTimes(1);
  await act(async () => { await vi.advanceTimersByTimeAsync(10000); });
  expect(getJob).toHaveBeenCalledTimes(2);
  visibility.mockReturnValue('hidden');
  await act(async () => { await vi.advanceTimersByTimeAsync(10000); });
  expect(getJob).toHaveBeenCalledTimes(2);
  view!.unmount(); visibility.mockReturnValue('visible');
  await act(async () => { await vi.advanceTimersByTimeAsync(10000); });
  expect(getJob).toHaveBeenCalledTimes(2);
});
