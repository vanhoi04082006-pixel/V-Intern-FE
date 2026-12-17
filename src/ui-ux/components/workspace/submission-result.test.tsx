import { act, render, screen, within } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { SubmissionAiReview } from './submission-ai-review';
import { SubmissionFeedback } from '@/components/product/code-review-result';
import type { TaskSubmission } from '@/lib/api/submissions';
const api = vi.hoisted(() => ({ list: vi.fn() }));
vi.mock('@/lib/api/submissions', async original => ({ ...await original<typeof import('@/lib/api/submissions')>(), listCodeReviews: api.list }));
const entry: TaskSubmission = { id: 'submission', taskId: 'task', internId: 'student', prUrl: 'https://github.com/org/repo/pull/1', summary: 'Bài làm', status: 'ai_rework', score: null, feedback: null, headSha: 'a'.repeat(40), submittedAt: '2026-12-08T00:00:00Z' };
const result = { score: 45, rubric: { functional: 45, quality: 45, testing: 45, errors: 45, security: 45, dod: 45 }, summary: 'Chưa kiểm tra quyền sở hữu trước khi cập nhật.', limitations: [], findings: [{ file: 'src/tasks.ts', line: 12, severity: 'major', message: 'Kiểm tra chủ sở hữu trước khi ghi dữ liệu.' }] };
it('separates the official instructor score, feedback and next step after approval', () => {
  render(<SubmissionFeedback entry={{ ...entry, status: 'approved', score: 85, feedback: 'Đã đối chiếu code với yêu cầu.\nTiếp tục nhiệm vụ tiếp theo.' }} />);
  const region = screen.getByRole('region', { name: 'Kết quả giảng viên' });
  expect(region).toHaveAttribute('data-outcome', 'approved');
  expect(within(region).getByRole('heading', { name: 'Giảng viên đã duyệt bài' })).toBeVisible();
  expect(within(region).getByText('85/100')).toBeVisible();
  expect(within(region).getByText(/Đã đối chiếu code/)).toHaveClass('whitespace-pre-wrap');
  expect(within(region).getByRole('heading', { name: 'Bước tiếp theo' })).toBeVisible();
});
it('shows a red rejection with score, evidence, severity and a clear next step', async () => {
  api.list.mockResolvedValue([{ id: 'review', headSha: entry.headSha, status: 'needs_changes', result, evidence: { tests: { status: 'completed', passed: 2, failed: 1, summary: 'Một kiểm thử phân quyền chưa đạt.', checks: [{ name: 'Quyền sở hữu', passed: false, log: 'Expected 403, received 200' }] } } }]);
  await act(async () => { render(<SubmissionAiReview entry={entry} onSettled={vi.fn()} />); });
  expect(screen.getByRole('alert')).toHaveAttribute('data-outcome', 'needs_changes');
  expect(screen.getByRole('alert')).toHaveClass('border-[var(--danger)]');
  for (const title of ['Nhận xét tổng quan', 'Vấn đề cần sửa', 'Kết quả kiểm thử', 'Bước tiếp theo']) expect(screen.getByRole('heading', { name: title })).toBeVisible();
  expect(screen.getByText('45/100')).toBeVisible();
  expect(screen.getByText('Nghiêm trọng')).toBeVisible();
  expect(screen.getByText('src/tasks.ts:12')).toBeVisible();
  expect(screen.getByText('Expected 403, received 200')).toBeInTheDocument();
});
it.each(['failed', 'inconclusive', 'waiting_ai'])('does not present %s as a rejected task', async status => {
  api.list.mockResolvedValue([{ id: 'review', headSha: entry.headSha, status, result: null, evidence: null }]);
  const view = render(<SubmissionAiReview entry={{ ...entry, status: 'submitted' }} onSettled={vi.fn()} />);
  const region = screen.getByRole('region', { name: 'Đánh giá tự động bài nộp' });
  await within(region).findByText(status === 'failed' ? 'Đánh giá tự động gặp lỗi kỹ thuật' : status === 'inconclusive' ? 'Chưa đủ bằng chứng để kết luận' : 'Đang chờ AI khả dụng để đánh giá bài nộp');
  expect(region.querySelector('[data-outcome="needs_changes"]')).toBeNull();
  view.unmount();
});
