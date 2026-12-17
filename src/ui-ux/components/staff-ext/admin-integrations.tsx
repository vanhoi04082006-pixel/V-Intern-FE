"use client";

import { useState, type ReactNode } from 'react';
import { getGithubStatus, getRepositoryAccount } from '@/ui-ux/lib/api/github';
import type { SystemStatus } from '@/ui-ux/lib/api/system';
import { useApi } from '@/ui-ux/lib/use-api';
import { InkButton } from '@/ui-ux/components/notebook/reveal';
import { InkBadge, SketchCard } from '@/ui-ux/components/notebook/ui';
import { githubConnectionStatus, repositoryAccountStatus } from './github-status';

function IntegrationCard({ title, children }: { title: string; children: ReactNode }) {
  return <section aria-label={title} className="min-w-0 space-y-3 rounded-xl border-2 border-[var(--ink)] bg-[var(--paper)] p-3.5 text-sm">
    <h3 className="font-extrabold text-[var(--ink)]">{title}</h3>
    {children}
  </section>;
}

export function AdminIntegrations({ integrations, refreshKey, onManageGithub }: {
  integrations: SystemStatus['integrations']; refreshKey: number; onManageGithub: () => void;
}) {
  const [personalRetry, setPersonalRetry] = useState(0);
  const [sharedRetry, setSharedRetry] = useState(0);
  const personal = useApi(getGithubStatus, [refreshKey, personalRetry]);
  const shared = useApi(getRepositoryAccount, [refreshKey, sharedRetry]);
  const linkState = personal.data ? githubConnectionStatus(personal.data) : null;
  const sharedState = shared.data ? repositoryAccountStatus(shared.data) : null;
  const runner = integrations.runner;
  const connectivity = {
    reachable: { label: 'Kết nối và xác thực thành công', tone: 'green' },
    unreachable: { label: 'Không kết nối được runner', tone: 'red' },
    authentication_failed: { label: 'Lỗi xác thực runner', tone: 'red' },
    invalid_configuration: { label: 'Địa chỉ runner không hợp lệ', tone: 'red' },
  }[runner.connectivity ?? ''];
  const runnerState = !runner.configured ? { label: 'Chưa cấu hình runner', tone: 'amber' }
    : !runner.suiteConfigValid ? { label: 'Lỗi cấu hình chấm', tone: 'red' }
    : runner.sealedSuites === 0 ? { label: 'Chưa có hợp đồng chấm', tone: 'amber' }
    : connectivity ?? { label: 'Chưa kiểm tra kết nối', tone: 'amber' };

  return <SketchCard as="section" hover={false} className="p-5">
    <h2 className="text-sm font-extrabold text-[var(--ink)]">Tích hợp bên ngoài</h2>
    <div className="mt-3 grid gap-3 lg:grid-cols-3">
      <IntegrationCard title="GitHub">
        <p className="text-xs text-[var(--ink-soft)]">Cấu hình ứng dụng: {integrations.github.configured ? 'Đã khai báo OAuth' : 'Chưa khai báo đủ OAuth'}.</p>
        {integrations.github.missing.length > 0 && <p className="break-words text-xs text-[var(--danger)]">Thiếu: {integrations.github.missing.join(', ')}</p>}
        <p className="font-semibold">Tài khoản của bạn</p>
        {personal.loading ? <p role="status">Đang kiểm tra liên kết…</p>
          : personal.error ? <div role="alert">
            <p>Không tải được trạng thái liên kết GitHub.</p>
            <InkButton variant="outline" className="mt-2 min-h-11" onClick={() => setPersonalRetry(v => v + 1)}>Thử lại liên kết</InkButton>
          </div>
          : linkState && <div className="flex flex-wrap items-center gap-2">
            <InkBadge tone={linkState.tone} dot>{linkState.label}</InkBadge>
            {personal.data?.login && <span className="min-w-0 break-all">@{personal.data.login}</span>}
          </div>}
        <p className="font-semibold">Tài khoản tạo repo chung</p>
        {shared.loading ? <p role="status">Đang kiểm tra tài khoản chung…</p>
          : shared.error ? <div role="alert">
            <p>Không tải được tài khoản tạo repo chung.</p>
            <InkButton variant="outline" className="mt-2 min-h-11" onClick={() => setSharedRetry(v => v + 1)}>Thử lại tài khoản chung</InkButton>
          </div>
          : sharedState && <div className="flex flex-wrap items-center gap-2">
            <InkBadge tone={sharedState.tone} dot>{sharedState.label}</InkBadge>
            {shared.data?.login && <span className="min-w-0 break-all">@{shared.data.login}</span>}
          </div>}
        <InkButton variant="outline" className="min-h-11 w-full whitespace-normal" onClick={onManageGithub}>Quản lý kết nối GitHub</InkButton>
      </IntegrationCard>
      <IntegrationCard title="Webhook">
        <InkBadge tone={integrations.webhook.configured ? 'neutral' : 'amber'}>{integrations.webhook.configured ? 'Đã khai báo cấu hình' : 'Chưa thiết lập'}</InkBadge>
        <p className="text-xs leading-relaxed text-[var(--ink-soft)]">{integrations.webhook.configured
          ? 'Địa chỉ nhận và khóa xác thực đã được khai báo. Xem trạng thái thiết lập và sự kiện nhận được theo từng kho mã.'
          : 'Chưa bật nhận sự kiện GitHub tự động. Cần địa chỉ HTTPS công khai và khóa xác thực trên máy chủ. Vẫn có thể nộp URL GitHub và yêu cầu đánh giá trực tiếp.'}</p>
      </IntegrationCard>
      <IntegrationCard title="Runner chấm bài">
        <InkBadge tone={runnerState.tone} dot className="max-w-full whitespace-normal">{runnerState.label}</InkBadge>
        <p className="text-xs text-[var(--ink-soft)]">{runner.sealedSuites === null ? 'Chưa đọc được số hợp đồng chấm.' : `${runner.sealedSuites} hợp đồng chấm đã niêm phong.`}</p>
        <p className="text-xs leading-relaxed text-[var(--ink-soft)]">Trang này kiểm tra kết nối và xác thực với runner, không chạy code sinh viên. Kết quả chấm được xác minh riêng theo hợp đồng và commit của từng bài nộp.</p>
        {runner.checkedAt && <p className="text-xs text-[var(--ink-soft)]">Kiểm tra lúc {new Date(runner.checkedAt).toLocaleString('vi-VN')}</p>}
        {runner.missing.length > 0 && <p className="break-words text-xs text-[var(--danger)]">Thiếu: {runner.missing.join(', ')}</p>}
      </IntegrationCard>
    </div>
  </SketchCard>;
}
