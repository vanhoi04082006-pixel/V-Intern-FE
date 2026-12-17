import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { TaskDetail } from './task-detail';
import type { Task } from '@/lib/api/work';
import type { TaskSubmission } from '@/lib/api/submissions';

const api = vi.hoisted(() => ({ getTask: vi.fn(), getTaskSpec: vi.fn(), listSubmissions: vi.fn(), listCodeReviews: vi.fn(), runCodeReview: vi.fn(), getComments: vi.fn(), getHistory: vi.fn() }));
vi.mock('@/lib/api/work', async (original) => ({ ...(await original<typeof import('@/lib/api/work')>()), getTask: api.getTask, getComments: api.getComments, getHistory: api.getHistory }));
vi.mock('@/lib/api/submissions', async (original) => ({ ...(await original<typeof import('@/lib/api/submissions')>()), listSubmissions: api.listSubmissions, listCodeReviews: api.listCodeReviews, runCodeReview: api.runCodeReview }));
vi.mock('@/lib/api/templates', async (original) => ({ ...(await original<typeof import('@/lib/api/templates')>()), getTaskSpec: api.getTaskSpec }));

const task: Task = { id: 'task', code: 'TASK-1', title: 'Lưu ghi chú', description: 'Lưu và khôi phục ghi chú.', status: 'review', version: 2, progress: 50, projectId: 'project', sprintId: 'sprint', priority: 'medium', assigneeId: 'student', dueDate: null, storyPoints: 3 };
const submission: TaskSubmission = { id: 'submission', taskId: task.id, internId: 'student', prUrl: 'https://github.com/owner/repo/pull/1', summary: 'Đã cài đặt lưu ghi chú.', status: 'submitted', score: null, feedback: null, headSha: 'a'.repeat(40), submittedAt: '2026-11-29T00:00:00Z' };
const review = (status: string) => ({ id: 'review', headSha: submission.headSha, status, errorCode: null, result: { rubric: { functional: 40, quality: 40, testing: 40, errors: 40, security: 40, dod: 40 }, summary: 'Cần chặn tiêu đề trống.', score: 40, findings: [], limitations: [] }, evidence: { tests: { status: 'completed', passed: 1, failed: 1, summary: 'Một tiêu chí chưa đạt.', checks: [{ name: 'Chặn tiêu đề trống', passed: false, log: 'Tiêu đề trống vẫn được lưu.' }] } } });

beforeEach(() => {
  vi.useFakeTimers();
  vi.clearAllMocks();
  api.getTask.mockResolvedValue(task);
  api.getTaskSpec.mockResolvedValue(null);
  api.listSubmissions.mockResolvedValue([submission]);
  api.getComments.mockResolvedValue({ items: [], total: 0 });
  api.getHistory.mockResolvedValue({ items: [], total: 0 });
});
afterEach(() => vi.useRealTimers());

it('polls AI and refreshes an automatically returned task without losing a comment draft', async () => {
  api.listCodeReviews.mockResolvedValueOnce([review('running')]).mockImplementation(async () => {
    api.getTask.mockResolvedValue({ ...task, status: 'doing', version: 3 });
    api.listSubmissions.mockResolvedValue([{ ...submission, status: 'ai_rework' }]);
    return [review('needs_changes')];
  });
  await act(async () => { render(<TaskDetail id={task.id} role="intern" canReview={false} />); });
  fireEvent.change(screen.getByLabelText('Nội dung'), { target: { value: 'Bản nháp trao đổi cần giữ.' } });
  await act(async () => { await vi.advanceTimersByTimeAsync(2100); });
  expect(screen.getByRole('heading', { name: 'Nộp bài qua GitHub' })).toBeVisible();
  expect(screen.getByText('Đánh giá tự động yêu cầu sửa bài')).toBeVisible();
  expect(screen.getByText('Tiêu đề trống vẫn được lưu.')).toBeVisible();
  expect(screen.getByLabelText('Nội dung')).toHaveValue('Bản nháp trao đổi cần giữ.');
  const requests = api.listCodeReviews.mock.calls.length;
  await act(async () => { await vi.advanceTimersByTimeAsync(10000); });
  expect(api.listCodeReviews).toHaveBeenCalledTimes(requests);
});

it('continues polling when automatic review has not been reserved yet', async () => {
  api.listCodeReviews.mockResolvedValueOnce([]).mockResolvedValue([review('awaiting_instructor')]);
  await act(async () => { render(<TaskDetail id={task.id} role="intern" canReview={false} />); });
  await act(async () => { await vi.advanceTimersByTimeAsync(2100); });
  expect(screen.getByText('Đánh giá tự động đề xuất đạt · Chờ giảng viên xác nhận')).toBeVisible();
  expect(screen.queryByRole('heading', { name: 'Nộp bài qua GitHub' })).toBeNull();
});
it.each(['queued','waiting_ai'])('keeps polling the persisted %s review until a real terminal status arrives',async status=>{
 api.listCodeReviews.mockResolvedValueOnce([review(status)]).mockResolvedValue([review('awaiting_instructor')]);
 await act(async()=>{render(<TaskDetail id={task.id} role="intern" canReview={false}/>);});
 expect(screen.getByText(status==='queued'?'Đang chờ worker đánh giá bài nộp':'Đang chờ AI khả dụng để đánh giá bài nộp')).toBeVisible();
 await act(async()=>{await vi.advanceTimersByTimeAsync(2100);});
 expect(screen.getByText('Đánh giá tự động đề xuất đạt · Chờ giảng viên xác nhận')).toBeVisible();
});

it.each(['failed', 'inconclusive'])('distinguishes %s from a rejected implementation and stops polling', async (status) => {
  api.listCodeReviews.mockResolvedValue([review(status)]);
  await act(async () => { render(<TaskDetail id={task.id} role="intern" canReview={false} />); });
  expect(screen.getByText(status === 'failed' ? 'Đánh giá tự động gặp lỗi kỹ thuật' : 'Chưa đủ bằng chứng để kết luận')).toBeVisible();
  expect(screen.queryByText('Đánh giá tự động yêu cầu sửa bài')).toBeNull();
  await act(async () => { await vi.advanceTimersByTimeAsync(10000); });
  expect(api.listCodeReviews).toHaveBeenCalledTimes(1);
});

it('refreshes task and submission after staff manually runs an AI review', async () => {
  api.listCodeReviews.mockResolvedValue([]);
  api.runCodeReview.mockImplementation(async () => {
    api.getTask.mockResolvedValue({ ...task, status: 'doing', version: 3 });
    api.listSubmissions.mockResolvedValue([{ ...submission, status: 'ai_rework', feedback: 'Cần chặn tiêu đề trống.' }]);
    api.listCodeReviews.mockResolvedValue([review('needs_changes')]);
    return [review('needs_changes')];
  });
  await act(async () => { render(<TaskDetail id={task.id} role="instructor" canReview />); });
  await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Chạy đánh giá mã' })); });
  expect(api.getTask).toHaveBeenCalledTimes(2);
  expect(screen.getByText('Đánh giá tự động yêu cầu chỉnh sửa')).toBeVisible();
  expect(screen.getByText('Cần chặn tiêu đề trống.')).toBeVisible();
});
