import { expect, it, vi } from 'vitest';
import { listNotifications } from './outcomes';
const request = vi.hoisted(() => vi.fn());
vi.mock('./client', () => ({ request }));
it('preserves the server invitation link so the inbox can open the specific session', async () => {
  const linkUrl = '/github/invitation?session=34172AB8-2C10-4BFE-B221-0B566CEFE8B1';
  request.mockImplementationOnce((_route, parse) => parse({ data: [{ id: 'notice', type: 'session', title: 'Lời mời GitHub', body: 'Kiểm tra tài khoản được mời.', linkUrl, createdAt: '2026-11-29T00:00:00Z' }] }));
  expect((await listNotifications())[0]).toMatchObject({ linkUrl });
});
