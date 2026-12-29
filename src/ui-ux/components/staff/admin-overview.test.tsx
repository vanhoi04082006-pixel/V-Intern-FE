import { beforeEach, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import AdminOverview from './admin-overview';

const api = vi.hoisted(() => ({ view: vi.fn(), activity: vi.fn(), health: vi.fn(), navigate: vi.fn(), request: vi.fn() }));
vi.mock('@/lib/api/client', () => ({ request: api.request }));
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
  api.request.mockResolvedValue(null);
});

it('does not call an AI provider ready merely because credentials are configured', async () => {
  render(<AdminOverview />);
  expect(screen.getByRole('heading', { name: 'Chi tiết vận hành toàn hệ thống' })).toBeVisible();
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

it('keeps the activity chart visible and avoids duplicate account cards or logs', async () => {
  api.view.mockResolvedValue({ ...view(), activityByDay: [{ day: '2026-11-30', total: 7 }] });
  render(<AdminOverview />);
  expect(within(await screen.findByRole('region', { name: 'Hoạt động trong 7 ngày' })).getByText('7')).toBeVisible();
  expect(screen.queryByRole('region', { name: 'Sinh viên' })).not.toBeInTheDocument();
  expect(screen.queryByText('Số liệu theo đợt thực tập')).not.toBeInTheDocument();
  expect(screen.queryByText('Người dùng mới nhất')).not.toBeInTheDocument();
});

it('opens the users card as a paginated table and links to account management', async () => {
  const user = userEvent.setup();
  api.request.mockImplementation((route: string) => {
    if (!route.includes('group=accounts')) {
      return Promise.resolve({ counts: { accounts: 4 }, accountRoles: [{ code: 'instructor', total: 1 }] });
    }
    const instructorOnly = route.includes('filter=instructor');
    return Promise.resolve({
      items: [{ id: 'user1', displayName: instructorOnly ? 'Giảng viên mẫu' : 'Minh Anh', email: 'qa@vintern.test', roles: instructorOnly ? 'Giảng viên' : 'Sinh viên', status: 'active' }],
      page: 1, pageSize: 20, total: 1,
    });
  });
  render(<AdminOverview />);
  const card = await screen.findByRole('region', { name: 'Người dùng' });
  await user.click(within(card).getByRole('button'));
  const dialog = await screen.findByRole('dialog', { name: 'Người dùng' });
  expect(await within(dialog).findByText('Minh Anh')).toBeInTheDocument();
  expect(api.request).toHaveBeenCalledWith('/dashboard/admin/training?group=accounts&page=1', expect.any(Function));
  await user.click(await within(dialog).findByRole('button', { name: 'Giảng viên 1' }));
  expect(await within(dialog).findByText('Giảng viên mẫu')).toBeInTheDocument();
  expect(within(dialog).queryByText('Minh Anh')).not.toBeInTheDocument();
  expect(api.request).toHaveBeenCalledWith('/dashboard/admin/training?group=accounts&page=1&filter=instructor', expect.any(Function));
  await user.click(within(dialog).getByRole('button', { name: 'Xem chi tiết' }));
  expect(api.navigate).toHaveBeenCalledWith('users/instructor', '/#/admin/users/instructor');
});
