import { beforeEach, expect, it, vi } from 'vitest';
import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import AdminSystem from './admin-system';
import type { SystemStatus } from '@/ui-ux/lib/api/system';

const api = vi.hoisted(() => ({ getSystemStatus: vi.fn(), getHealth: vi.fn(), getGithubStatus: vi.fn(), getRepositoryAccount: vi.fn(), navigate: vi.fn(), listSystemRepositories: vi.fn(), getGradingContracts: vi.fn() }));
vi.mock('@/ui-ux/lib/api/system', async importOriginal => ({ ...await importOriginal<object>(), getSystemStatus: api.getSystemStatus, getHealth: api.getHealth, listSystemRepositories: api.listSystemRepositories, getGradingContracts: api.getGradingContracts }));
vi.mock('@/ui-ux/lib/api/github', async importOriginal => ({ ...await importOriginal<object>(), getGithubStatus: api.getGithubStatus, getRepositoryAccount: api.getRepositoryAccount }));
vi.mock('@/ui-ux/lib/store', () => ({ useApp: (select: (s: object) => unknown) => select({ githubCallback: null, clearGithubCallback: vi.fn(), navigate: api.navigate }) }));

let status: SystemStatus;
beforeEach(() => {
  vi.clearAllMocks();
  status = {
    checkedAt: '2026-11-30T01:00:00Z', database: { status: 'reachable', latencyMs: 3 },
    counts: { users: 0, activeSessions: 0, activeQuestions: 0, activeTemplates: 0, migrations: 52, runningReviews: 0 },
    aiLast24Hours: [], learningAlerts: { enabled: false, intervalSeconds: 60, running: false, lastScanAt: null, lastResult: null, lastErrorCode: null },
    integrations: { github: { configured: true, missing: [] }, webhook: { configured: true }, runner: { configured: true, missing: [], sealedSuites: 2, suiteConfigValid: true, connectivity: 'not_probed' } },
  };
  api.getSystemStatus.mockImplementation(async () => status);
  api.getHealth.mockResolvedValue({ status: 'ok', database: 'ok', ai: 'configured' });
  api.getGithubStatus.mockResolvedValue({ configured: true, connected: false, reconnectRequired: false, canCreatePublicRepo: false, login: null });
  api.getRepositoryAccount.mockResolvedValue({ configured: false, connected: false, ready: false, login: null });
  api.getGradingContracts.mockResolvedValue({ checkedAt: status.checkedAt, source: 'QA operator', valid: true, error: null, contracts: [] });
});

it.each([
  { repository: 'ready', webhook: 'ready', repoLabel: 'Đã tạo kho', webhookLabel: 'Đã thiết lập' },
  { repository: 'failed', webhook: 'failed', repoLabel: 'Tạo kho thất bại', webhookLabel: 'Thiết lập lỗi' },
  { repository: 'provisioning', webhook: 'configuring', repoLabel: 'Đang tạo kho', webhookLabel: 'Đang thiết lập' },
])('renders actual server repository/webhook states: $repository / $webhook', async ({ repository, webhook, repoLabel, webhookLabel }) => {
  api.listSystemRepositories.mockResolvedValue({ total: 1, items: [{ sessionId: 'qa-session', sessionName: 'QA_SESSION', sessionCode: 'QA', instructorName: 'QA', ownerLogin: 'qa-owner', repoName: 'qa-repository', status: repository, webhookStatus: webhook, webhookErrorCode: null, lastEventAt: null }] });
  render(<AdminSystem initialTab="infra" />);
  const row = (await screen.findByText('QA_SESSION')).closest('tr')!;
  expect(within(row).getByText(repoLabel)).toBeVisible();
  expect(within(row).getByText(webhookLabel)).toBeVisible();
});

it('distinguishes OAuth configuration from the admin connection and shared account', async () => {
  render(<AdminSystem />);
  expect(await screen.findByText('Chưa liên kết')).toBeVisible();
  expect(screen.getByText('Chưa chọn tài khoản')).toBeVisible();
  await userEvent.setup().click(screen.getByRole('button', { name: 'Quản lý kết nối GitHub' }));
  expect(api.navigate).toHaveBeenCalledWith('github');
});

it('shows a failed account lookup as unknown instead of claiming disconnected or healthy', async () => {
  api.getGithubStatus.mockRejectedValue(new Error('QA unavailable'));
  render(<AdminSystem />);
  expect(await screen.findByText(/Không tải được trạng thái liên kết GitHub/)).toBeVisible();
  expect(screen.queryByText('Chưa liên kết')).not.toBeInTheDocument();
});

it('shows the retry in progress and then the recovered GitHub state', async () => {
  api.getGithubStatus.mockRejectedValueOnce(new Error('QA unavailable'));
  render(<AdminSystem />);
  await screen.findByText(/Không tải được trạng thái liên kết GitHub/);
  let resolve!: (value: object) => void;
  api.getGithubStatus.mockImplementationOnce(() => new Promise<object>(done => { resolve = done; }));
  await userEvent.setup().click(screen.getByRole('button', { name: 'Thử lại liên kết' }));
  expect(screen.getByText('Đang kiểm tra liên kết…')).toBeVisible();
  await act(async () => resolve({ configured: true, connected: false, reconnectRequired: false, login: null }));
  expect(await screen.findByText('Chưa liên kết')).toBeVisible();
});

it('does not claim webhook delivery or expose an untranslated runner probe status', async () => {
  render(<AdminSystem />);
  await screen.findByText('Tích hợp bên ngoài');
  expect(screen.queryByText('Nhận sự kiện đẩy từ GitHub.')).not.toBeInTheDocument();
  expect(screen.queryByText(/not_probed/)).not.toBeInTheDocument();
  expect(screen.getByText('Chưa kiểm tra kết nối')).toBeVisible();
});

it.each([
  { sealedSuites: 0, suiteConfigValid: true, label: 'Chưa có hợp đồng chấm' },
  { sealedSuites: 2, suiteConfigValid: false, label: 'Lỗi cấu hình chấm' },
])('does not mark runner credentials alone ready: $label', async ({ sealedSuites, suiteConfigValid, label }) => {
  Object.assign(status.integrations.runner, { sealedSuites, suiteConfigValid });
  render(<AdminSystem />);
  expect(await screen.findByText(label)).toBeVisible();
});

it('refreshes the personal and shared GitHub state with the system reload', async () => {
  render(<AdminSystem />);
  await screen.findByText('Chưa liên kết');
  api.getGithubStatus.mockResolvedValue({ configured: true, connected: true, reconnectRequired: false, canCreatePublicRepo: true, login: 'qa-owner' });
  api.getRepositoryAccount.mockResolvedValue({ configured: true, connected: true, ready: true, login: 'qa-owner' });
  await userEvent.setup().click(screen.getByRole('button', { name: 'Tải lại trạng thái' }));
  expect(await screen.findByText('Đã liên kết')).toBeVisible();
  expect(screen.getByText('Sẵn sàng')).toBeVisible();
});
