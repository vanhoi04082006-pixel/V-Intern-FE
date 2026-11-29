import { render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { GithubInvitation } from './github-invitation';
const api = vi.hoisted(() => ({ githubStatus: vi.fn(), sessionRepository: vi.fn() }));
vi.mock('@/lib/api/github', () => api);
const user = { id: 'd0b8f598-3f2b-4b7a-ad30-b9c681dde975', email: 'qa@vintern.test', name: 'QA', role: 'intern' as const, title: 'QA', initials: 'QA' };
afterEach(() => window.history.replaceState(null, '', '/'));
it('opens the repository instead of an obsolete invitation once access is accepted, including mixed-case SQL IDs', async () => {
  window.history.replaceState(null, '', '/github/invitation?session=34172ab8-2c10-4bfe-b221-0b566cefe8b1');
  api.githubStatus.mockResolvedValue({ connected: true, reconnectRequired: false, login: 'qa-student' });
  api.sessionRepository.mockResolvedValue({ repository: { owner: 'qa-owner', name: 'qa-repo', status: 'ready' }, members: [{ userId: user.id.toUpperCase(), status: 'accepted' }] });
  render(<GithubInvitation user={user} />);
  expect(await screen.findByText('Đã xác nhận quyền truy cập')).toBeVisible();
  expect(screen.getByRole('link', { name: 'Mở kho mã' })).toHaveAttribute('href', 'https://github.com/qa-owner/qa-repo');
  expect(screen.queryByRole('link', { name: 'Mở lời mời GitHub' })).toBeNull();
});
