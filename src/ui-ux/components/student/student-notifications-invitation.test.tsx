import { render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import StudentNotifications from './student-notifications';
import { githubInvitationHref } from '@/ui-ux/components/shared/bell-utils';
const notices = vi.hoisted(() => ({ items: [] as Array<Record<string, unknown>> }));
vi.mock('@/ui-ux/lib/api/outcomes', () => ({ listNotifications: async () => notices.items, markNotificationsRead: vi.fn(), markNotificationsUnread: vi.fn() }));
it('offers a keyboard-accessible link to the invitation rather than leaving a session notice inert', async () => {
  const href = '/github/invitation?session=34172AB8-2C10-4BFE-B221-0B566CEFE8B1';
  notices.items = [{ id: 'invite', role: 'intern', category: 'Phiên thực tập', title: 'Lời mời GitHub', body: 'Kiểm tra tài khoản.', at: new Date().toISOString(), read: false, linkUrl: href }];
  render(<StudentNotifications />);
  expect(await screen.findByRole('link', { name: 'Xem lời mời GitHub' })).toHaveAttribute('href', href.toLowerCase());
});
it('keeps an AI rejection red even after the notification has been read', async () => {
  notices.items = [{ id: 'rejection', role: 'intern', type: 'task.ai_review.needs_changes', category: 'Nhiệm vụ', title: 'AI chấm chưa đạt', body: 'Nhận xét:\nSửa quyền truy cập.\nBước tiếp theo:\nKiểm thử và nộp lại.', at: new Date().toISOString(), read: true }];
  render(<StudentNotifications />);
  const badge = await screen.findByText('Cần sửa và nộp lại');
  expect(badge.closest('[data-outcome]')).toHaveClass('text-[var(--danger)]');
  expect(badge.closest('article')?.style.borderInlineStart).toBe('4px solid var(--danger)');
  expect(screen.getByText(/Sửa quyền truy cập/)).toHaveClass('whitespace-pre-wrap');
});
it.each([undefined, null, '', 'https://evil.test/github/invitation?session=34172ab8-2c10-4bfe-b221-0b566cefe8b1', '//evil.test', 'javascript:alert(1)', '/github/invitation?session=bad', '/github/invitation?session=34172ab8-2c10-4bfe-b221-0b566cefe8b1&next=https://evil.test'])('does not turn an unsafe notification target into a link (%s)', value => {
  expect(githubInvitationHref(value)).toBeNull();
});
