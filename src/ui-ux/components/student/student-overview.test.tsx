import { act, render, screen, within } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';
import StudentOverview from './student-overview';
import { parseKpi } from '@/lib/api/outcomes';
import type { InternOverview } from '@/ui-ux/lib/types';
import { useApp } from '@/ui-ux/lib/store';

const api = vi.hoisted(() => ({ overview: vi.fn(), kpis: vi.fn(), salary: vi.fn(), certificates: vi.fn() }));
vi.mock('@/ui-ux/lib/api/work', async original => ({ ...await original<typeof import('@/ui-ux/lib/api/work')>(), getInternOverview: api.overview }));
vi.mock('@/lib/api/outcomes', async original => ({ ...await original<typeof import('@/lib/api/outcomes')>(), getKpis: api.kpis, getSalary: api.salary }));
vi.mock('@/ui-ux/lib/api/outcomes', async original => ({ ...await original<typeof import('@/ui-ux/lib/api/outcomes')>(), listMyCertificates: api.certificates }));
vi.mock('./student-shared', async original => ({ ...await original<typeof import('./student-shared')>(), CountUpNumber: ({ value, suffix = '' }: { value: number; suffix?: string }) => <span>{value}{suffix}</span> }));

const overview: InternOverview = { greeting: '', userName: 'Sinh viên QA', internState: 'finished', placement: null, taskSummary: { total: 0, todo: 0, doing: 0, review: 0, done: 0 }, nextTasks: [], focusedTask: null, recentActivity: [] };
function result(periodStatus: string | null, score: number | null, status = 'calculated') {
  return parseKpi({ id: `${periodStatus}-${score}`, ruleVersion: 'kpi-v1', status, finalScore: score, calculatedAt: '2026-12-03T00:00:00Z', ...(periodStatus ? { period: { name: periodStatus === 'open' ? 'Kỳ đang mở' : 'Kỳ đã chốt', status: periodStatus } } : {}) });
}
beforeEach(() => {
  vi.resetAllMocks();
  useApp.setState({ user: null });
  api.overview.mockResolvedValue(overview);
  api.kpis.mockResolvedValue([]);
  api.salary.mockResolvedValue({ balance: 0 });
  api.certificates.mockResolvedValue([]);
});
async function card() {
  await act(async () => { render(<StudentOverview />); });
  return within(screen.getByText('Điểm KPI cuối kỳ').parentElement!);
}
it('shows the finalized result even when a newer open-period result appears first', async () => {
  api.kpis.mockResolvedValue([result('open', 99), result('finalized', 80)]);
  const tile = await card();
  expect(tile.getByText('80/100')).toBeVisible();
  expect(tile.queryByText('99/100')).not.toBeInTheDocument();
  expect(tile.getByText('Kỳ đã chốt')).toBeVisible();
});
it.each(['draft', 'open', 'calculating', null])('does not call an unfinalized or unverified KPI a final score: %s', async status => {
  api.kpis.mockResolvedValue([result(status, 99)]);
  const tile = await card();
  expect(tile.getByText('—')).toBeVisible();
  expect(tile.getByText('Chưa có kỳ KPI đã chốt')).toBeVisible();
  expect(tile.queryByText('99/100')).not.toBeInTheDocument();
});
it('keeps a genuine zero score in a closed period', async () => {
  api.kpis.mockResolvedValue([result('closed', 0)]);
  expect((await card()).getByText('0/100')).toBeVisible();
});
it('does not treat an insufficient-data result as a finalized score', async () => {
  api.kpis.mockResolvedValue([result('finalized', 99, 'insufficient_data')]);
  expect((await card()).getByText('Chưa có kỳ KPI đã chốt')).toBeVisible();
});
it('explains a load failure instead of displaying a made-up score', async () => {
  api.kpis.mockRejectedValue(new Error('KPI unavailable'));
  const tile = await card();
  expect(tile.getByText('Chưa tải được KPI')).toBeVisible();
  expect(tile.getByText('—')).toBeVisible();
});
it('explains that no finalized period is available for an empty result list', async () => {
  expect((await card()).getByText('Chưa có kỳ KPI đã chốt')).toBeVisible();
});
