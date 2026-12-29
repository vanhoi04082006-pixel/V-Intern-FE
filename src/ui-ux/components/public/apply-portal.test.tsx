import { beforeEach, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import ApplyPortal from './apply-portal';
import { ApiError } from '@/ui-ux/lib/api/api-client';

const api = vi.hoisted(() => ({ listPublicRounds: vi.fn(), getMyApplication: vi.fn(), submitApplication: vi.fn(), requestApplicationAccess: vi.fn() }));
vi.mock('@/ui-ux/lib/api/applications', async () => ({ ...(await vi.importActual('@/ui-ux/lib/api/applications')), ...api }));
vi.mock('@/ui-ux/lib/store', () => ({ useApp: (select: (state: object) => unknown) => select({ user: null, goLanding: vi.fn(), enterAuth: vi.fn(), goVerify: vi.fn() }) }));
beforeEach(() => {
  vi.clearAllMocks(); window.history.replaceState(null, '', '/apply');
  api.listPublicRounds.mockResolvedValue([{ id: 'round', name: 'QA Round', opensAt: '2020-01-01', closesAt: '2099-01-01' }]);
  api.getMyApplication.mockRejectedValue(new ApiError(401, 'UNAUTHENTICATED', 'No session'));
  api.submitApplication.mockResolvedValue(true);
});
async function form() {
  render(<ApplyPortal />);
  fireEvent.click(await screen.findByRole('button', { name: 'Chọn đợt QA Round' }));
  fireEvent.change(screen.getByLabelText('Họ và tên'), { target: { value: 'QA Candidate' } });
  fireEvent.change(document.getElementById('apply-cv')!, { target: { files: [new File(['test PDF'], 'cv.pdf', { type: 'application/pdf' })] } });
  fireEvent.click(screen.getByRole('checkbox'));
}
it('submits the full institutional address and repeats Outlook guidance during verification', async () => {
  await form();
  fireEvent.change(screen.getByRole('textbox', { name: 'Mã sinh viên' }), { target: { value: '00124001276' } });
  fireEvent.submit(screen.getByRole('button', { name: 'Nộp hồ sơ' }).closest('form')!);
  await waitFor(() => expect(api.submitApplication).toHaveBeenCalledWith(expect.objectContaining({ email: '00124001276@lachong.edu.vn' })));
  await screen.findByRole('heading', { name: 'Xác thực email' });
  expect(screen.getByRole('link', { name: 'Mở Outlook' })).toHaveAttribute('href', 'https://outlook.office.com/mail/');
});
it('does not submit a pasted Gmail address even if browser validation is bypassed', async () => {
  await form();
  fireEvent.change(screen.getByRole('textbox', { name: 'Mã sinh viên' }), { target: { value: '124@gmail.com' } });
  fireEvent.submit(screen.getByRole('button', { name: 'Nộp hồ sơ' }).closest('form')!);
  expect(api.submitApplication).not.toHaveBeenCalled();
});
it('retains the original email field for legacy applicant recovery', async () => {
  render(<ApplyPortal />);
  fireEvent.click(await screen.findByRole('button', { name: 'Xác thực email để xem trạng thái' }));
  fireEvent.click(screen.getByRole('button', { name: 'Chưa nhận được email?' }));
  fireEvent.change(screen.getByLabelText('Đợt tuyển'), { target: { value: 'round' } });
  fireEvent.change(screen.getByLabelText('Email đã nộp hồ sơ'), { target: { value: 'legacy@gmail.com' } });
  fireEvent.click(screen.getByRole('button', { name: 'Gửi lại' }));
  await waitFor(() => expect(api.requestApplicationAccess).toHaveBeenCalledWith('round', 'legacy@gmail.com'));
});

it('shows that a waitlisted CV is waiting for a slot when it has no suggested role', async () => {
  api.getMyApplication.mockResolvedValue({
    fullName: 'QA Candidate', roundName: 'QA Round', status: 'waitlisted',
    matchedRole: null, booking: null, timeline: [],
  });
  render(<ApplyPortal />);
  expect(await screen.findByText('Hồ sơ đang chờ khung phỏng vấn phù hợp')).toBeInTheDocument();
  expect(screen.queryByText('Chưa có vị trí phù hợp')).not.toBeInTheDocument();
});

it('shows the real analysis state and presents saved timeline messages without internal event keys', async () => {
  api.getMyApplication.mockResolvedValue({
    id: 'app', fullName: 'QA Candidate', roundName: 'QA Round', status: 'analyzing',
    matchedRole: null, booking: null, timeline: [{ kind: 'verified', message: 'Email đã xác minh. CV đang chờ phân tích.', createdAt: '2026-12-21T04:00:00Z' }],
  });
  render(<ApplyPortal />);
  expect(await screen.findByText('Đang phân tích CV…')).toBeVisible();
  expect(screen.getByText('Email đã xác minh. CV đang chờ phân tích.')).toBeVisible();
  expect(screen.queryByText(/· verified/)).not.toBeInTheDocument();
});

it('refreshes an in-progress CV and stops polling when the status reaches a result', async () => {
  const app = { id: 'app', fullName: 'QA Candidate', roundName: 'QA Round', matchedRole: null, booking: null, timeline: [] };
  api.getMyApplication.mockResolvedValueOnce({ ...app, status: 'analyzing' })
    .mockResolvedValue({ ...app, status: 'failed' });
  vi.useFakeTimers();
  vi.spyOn(document, 'hidden', 'get').mockReturnValue(false);
  try {
    render(<ApplyPortal />);
    await act(async () => { await Promise.resolve(); });
    expect(screen.getByText('Đang phân tích CV…')).toBeVisible();
    await act(async () => { await vi.advanceTimersByTimeAsync(6000); });
    expect(screen.getByText('Cần người phụ trách kiểm tra')).toBeVisible();
    await act(async () => { await vi.advanceTimersByTimeAsync(12000); });
    expect(api.getMyApplication).toHaveBeenCalledTimes(2);
  } finally {
    vi.restoreAllMocks();
    vi.useRealTimers();
  }
});
