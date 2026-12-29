import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { getAdminDashboardView } from './admin';

const dashboard = { metrics: { userCount: 4, internCount: 2, instructorCount: 1, activeSessions: 0, activeProjects: 2, openRounds: 0, cvApplications: 7, aiRunsToday: 0 }, roles: [], users: [], activity: [], statuses: [], generatedAt: '2026-11-30T01:00:00Z' };
let failingPath: string | undefined;
let malformedPath: string | undefined;
beforeEach(() => {
  vi.stubEnv('NEXT_PUBLIC_API_BASE_URL', 'http://qa.vintern.test/api/v1');
  failingPath = malformedPath = undefined;
  vi.stubGlobal('fetch', vi.fn(async (url: string) => {
    const route = new URL(url).pathname.replace('/api/v1', '');
    if (route === '/dashboard/admin') return Response.json(dashboard);
    if (route === '/dashboard/access') return Response.json({ roles: [] });
    if (route === failingPath) return Response.json({ message: 'QA unavailable' }, { status: 503 });
    if (route === malformedPath) return Response.json({ items: [{ id: 'qa-one-page-only' }] });
    return Response.json({ total: 0, items: [], data: [] });
  }));
});
afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

it.each([
  { route: '/admin/question-bank', field: 'questions' },
  { route: '/project-templates', field: 'templates' },
  { route: '/certificates', field: 'certificatesIssued' },
] as const)('keeps $field unknown when its endpoint fails', async ({ route, field }) => {
  failingPath = route;
  const result = await getAdminDashboardView();
  expect(result.stats[field]).toBeNull();
  expect(result.stats.users).toBe(4);
});

it('does not infer a collection total from a single paginated result', async () => {
  malformedPath = '/admin/question-bank';
  expect((await getAdminDashboardView()).stats.questions).toBeNull();
});

it('preserves a real zero returned by a healthy count endpoint', async () => {
  expect((await getAdminDashboardView()).stats).toMatchObject({ questions: 0, templates: 0, certificatesIssued: 0, activeProjects: 2, openRounds: 0, cvApplications: 7 });
});
