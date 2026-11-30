import { beforeEach, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import StaffGithub from './staff-github';

const api = vi.hoisted(() => ({ getGithubStatus: vi.fn(), getRepositoryAccount: vi.fn(), connectGithub: vi.fn(), disconnectGithub: vi.fn(), selectRepositoryAccount: vi.fn(), callback: null as 'connected' | null, clearCallback: vi.fn(), successToast: vi.fn(), infoToast: vi.fn() }));
vi.mock('@/ui-ux/lib/api/github', () => api);
vi.mock('sonner', () => ({ toast: { success: api.successToast, info: api.infoToast, error: vi.fn() } }));
vi.mock('@/ui-ux/lib/store', () => ({ useApp: (selector: (state: object) => unknown) => selector({ githubCallback: api.callback, clearGithubCallback: api.clearCallback }) }));
const linked = { configured: true, connected: true, login: 'qa-owner', githubUserId: '123', canCreatePublicRepo: true, reconnectRequired: false };

beforeEach(() => {
  vi.clearAllMocks();
  api.callback = null;
  api.clearCallback.mockImplementation(() => { api.callback = null; });
  api.getGithubStatus.mockResolvedValue(linked);
  api.getRepositoryAccount.mockResolvedValue({ configured: true, connected: true, login: 'qa-owner', ready: true });
  api.disconnectGithub.mockResolvedValue(null);
});

it('does not announce successful linkage based only on the callback query flag', async () => {
  api.callback = 'connected';
  api.getGithubStatus.mockResolvedValue({ ...linked, connected: false, canCreatePublicRepo: false, login: null });
  render(<StaffGithub repositoryAdmin />);
  await screen.findByText('Chưa liên kết GitHub');
  expect(api.successToast).not.toHaveBeenCalled();
  expect(api.infoToast).toHaveBeenCalledWith('Đang kiểm tra trạng thái liên kết GitHub…');
});

it('does not mark an expired GitHub connection healthy', async () => {
  api.getGithubStatus.mockResolvedValue({ ...linked, reconnectRequired: true, canCreatePublicRepo: false });
  render(<StaffGithub repositoryAdmin />);
  await screen.findByRole('button', { name: /Kết nối lại/ });
  expect(screen.queryByText('Kết nối tốt')).not.toBeInTheDocument();
  expect(screen.queryByText(/Tài khoản GitHub hiện tại chưa có quyền/)).not.toBeInTheDocument();
});

it('requires server readiness before declaring the shared repository account ready', async () => {
  api.getRepositoryAccount.mockResolvedValue({ configured: true, connected: true, login: 'qa-owner', ready: false });
  render(<StaffGithub repositoryAdmin />);
  await screen.findByText(/Đã chọn:/);
  expect(screen.queryByText('Sẵn sàng')).not.toBeInTheDocument();
});

it('keeps unknown shared-account data distinct from an unselected account', async () => {
  api.getRepositoryAccount.mockResolvedValue({ configured: null, connected: null, ready: null, login: null });
  render(<StaffGithub repositoryAdmin />);
  expect(await screen.findByText('Chưa xác định tài khoản chung')).toBeVisible();
  expect(screen.queryByText('Chưa chọn tài khoản')).not.toBeInTheDocument();
});

it('disables OAuth connection and explains missing configuration', async () => {
  api.getGithubStatus.mockResolvedValue({ ...linked, configured: false, connected: false, canCreatePublicRepo: false });
  render(<StaffGithub repositoryAdmin />);
  expect(await screen.findByRole('button', { name: 'Kết nối GitHub' })).toBeDisabled();
  expect(screen.queryByText(/Tài khoản GitHub hiện tại chưa có quyền/)).not.toBeInTheDocument();
});

it('reloads the shared account after disconnect instead of leaving a stale ready badge', async () => {
  let disconnected = false;
  api.getGithubStatus.mockImplementation(async () => disconnected ? { ...linked, connected: false, canCreatePublicRepo: false, login: null } : linked);
  api.getRepositoryAccount.mockImplementation(async () => ({ configured: true, connected: !disconnected, ready: !disconnected, login: 'qa-owner' }));
  api.disconnectGithub.mockImplementation(async () => { disconnected = true; });
  render(<StaffGithub repositoryAdmin />);
  await screen.findByText('Sẵn sàng');
  const user = userEvent.setup();
  await user.click(screen.getByRole('button', { name: 'Ngắt liên kết' }));
  await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Ngắt kết nối' }));
  await waitFor(() => expect(api.getRepositoryAccount).toHaveBeenCalledTimes(2));
  await waitFor(() => expect(screen.queryByText('Sẵn sàng')).not.toBeInTheDocument());
});
