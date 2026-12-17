import { fireEvent, render, screen, within } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';
import { InterviewVideoReview } from './interview-video-review';

const api = vi.hoisted(() => ({
  listInterviewVideos: vi.fn(), getInterviewVideoTranscript: vi.fn(), getInterviewVideo: vi.fn(),
}));
vi.mock('@/ui-ux/lib/api/interview-video', () => api);

beforeEach(() => {
  vi.clearAllMocks();
  api.listInterviewVideos.mockResolvedValue({
    sessions: [
      { id: 'latest', attemptNumber: 2, status: 'completed', roleCode: 'frontend', startedAt: null },
      { id: 'old', attemptNumber: 1, status: 'completed', roleCode: 'frontend', startedAt: null },
    ],
    segments: [{ id: 'segment-old', sessionId: 'old', createdAt: '2026-12-15T10:00:00Z' }],
  });
  api.getInterviewVideoTranscript.mockImplementation(async (_candidate, session) => [
    { role: 'assistant', content: session === 'latest' ? 'Câu hỏi mới' : 'Câu hỏi cũ' },
  ]);
});

it('loads transcript independently of retained video and keeps turns scoped to the selected attempt', async () => {
  render(<InterviewVideoReview candidate="candidate" />);
  const transcript = await screen.findByRole('region', { name: 'Bản hội thoại' });
  expect(await within(transcript).findByText('Câu hỏi mới')).toBeVisible();
  expect(screen.getByText('Lượt này không có video còn thời hạn lưu.')).toBeVisible();
  expect(api.getInterviewVideo).not.toHaveBeenCalled();
  api.getInterviewVideo.mockRejectedValueOnce(new Error('Storage unavailable'));
  fireEvent.change(screen.getByLabelText('Lượt phỏng vấn'), { target: { value: 'old' } });
  expect(await screen.findByText('Câu hỏi cũ')).toBeVisible();
  expect(within(screen.getByRole('region', { name: 'Bản hội thoại' })).queryByText('Câu hỏi mới')).not.toBeInTheDocument();
  expect(await screen.findByText('Không phát được đoạn này')).toBeVisible();
  expect(api.getInterviewVideo).toHaveBeenCalledWith('candidate', 'old', 'segment-old', expect.any(AbortSignal));
});
