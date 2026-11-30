import { beforeEach, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import AdminOverview from './admin-overview';

const api = vi.hoisted(() => ({ view: vi.fn(), activity: vi.fn(), health: vi.fn(), navigate: vi.fn() }));
vi.mock('@/ui-ux/lib/api/admin', () => ({ getAdminDashboardView: api.view, listActivity: api.activity }));
vi.mock('@/ui-ux/lib/api/system', () => ({ getHealth: api.health }));
vi.mock('@/ui-ux/lib/store', () => ({ useApp: (select: (state: object) => unknown) => select({ user: { name: 'QA Admin' }, navigate: api.navigate }) }));

function view() {
  return { stats: { users: 4, interns: 2, instructors: 1, admins: 1, pendingAccounts: 1, lockedAccounts: 0, activeSessions: 0, certificatesIssued: 0, questions: 0, templates: 0, aiCallsToday: 0, uptime: 100 }, roles: [], statuses: [], recentLogins: [], generatedAt: '2026-11-30T01:00:00Z' };
}
beforeEach(() => {
  vi.clearAllMocks();
  api.view.mockResolvedValue(view());
  api.activity.mockResolvedValue([]);
  api.health.mockResolvedValue({ status: 'ok', database: 'ok', ai: 'configured', aiModel: 'qa-model' });
});

it('does not call an AI provider ready merely because credentials are configured', async () => {
  render(<AdminOverview />);
  const row = (await screen.findByText('Cấu hình AI')).closest('li')!;
  expect(within(row).queryByText('Sẵn sàng')).not.toBeInTheDocument();
  expect(within(row).getByText('Đã cấu hình')).toBeVisible();
});

it('does not infer every user is active when grouped status data is absent', async () => {
  render(<AdminOverview />);
  expect(await screen.findByText('Chưa có thống kê trạng thái')).toBeVisible();
});

it('renders unavailable counts as unknown and provides a complete refresh action', async () => {
  const data = view();
  api.view.mockResolvedValue({ ...data, stats: { ...data.stats, questions: null, templates: null, certificatesIssued: null } });
  render(<AdminOverview />);
  const questions = await screen.findByRole('region', { name: 'Ngân hàng câu hỏi' });
  expect(within(questions).getByText('—')).toBeVisible();
  expect(within(questions).getByText('Chưa tải số liệu')).toBeVisible();
  expect(within(screen.getByRole('region', { name: 'Chứng nhận đã cấp' })).getByText('—')).toBeVisible();
  expect(screen.getByRole('button', { name: /Mẫu dự án.*Chưa tải số liệu/ })).toBeVisible();
  await userEvent.setup().click(screen.getByRole('button', { name: 'Tải lại tổng quan' }));
  await screen.findByText('Cấu hình AI');
  expect(api.view).toHaveBeenCalledTimes(2);
  expect(api.health).toHaveBeenCalledTimes(2);
});

it('does not present deleted accounts as active in recent logins', async () => {
  api.view.mockResolvedValue({ ...view(), recentLogins: [{ id: 'qa-deleted', name: 'QA Deleted', email: 'qa-deleted@vintern.test', role: null, status: 'deleted', createdAt: '2026-11-30T00:00:00Z', lastActive: '2026-11-30T01:00:00Z' }] });
  render(<AdminOverview />);
  const row = (await screen.findByText('qa-deleted@vintern.test')).closest('tr')!;
  expect(within(row).getByText('Đã xóa')).toBeVisible();
});
