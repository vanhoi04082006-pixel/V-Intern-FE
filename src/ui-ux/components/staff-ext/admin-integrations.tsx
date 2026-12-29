"use client";

import { useId, useState, type ReactNode } from 'react';
import { getGithubStatus, getRepositoryAccount } from '@/ui-ux/lib/api/github';
import type { SystemStatus } from '@/ui-ux/lib/api/system';
import { useApi } from '@/ui-ux/lib/use-api';
import { InkButton } from '@/ui-ux/components/notebook/reveal';
import { InkBadge, SketchCard } from '@/ui-ux/components/notebook/ui';
import { githubConnectionStatus, repositoryAccountStatus } from './github-status';

function IntegrationCard({ title, children }: { title: string; children: ReactNode }) {
  const titleId = useId();
  return <section aria-labelledby={titleId} className="flex min-w-0 flex-col items-start gap-3 rounded-2xl border border-[var(--ink)]/25 bg-[var(--paper)] p-4 text-sm">
    <h3 id={titleId} className="font-extrabold text-[var(--ink)]">{title}</h3>
    {children}
  </section>;
}

export function AdminIntegrations({ integrations, refreshKey, onManageGithub, onRecheck }: {
  integrations: SystemStatus['integrations']; refreshKey: number; onManageGithub: () => void; onRecheck?: () => void;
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
    unreachable: { label: 'Không kết nối được máy chấm', tone: 'red' },
    authentication_failed: { label: 'Lỗi xác thực máy chấm', tone: 'red' },
    invalid_configuration: { label: 'Địa chỉ máy chấm không hợp lệ', tone: 'red' },
  }[runner.connectivity ?? ''];
  const runnerState = !runner.configured ? { label: 'Chưa cấu hình máy chấm', tone: 'amber' }
    : !runner.suiteConfigValid ? { label: 'Lỗi cấu hình chấm', tone: 'red' }
    : runner.sealedSuites === 0 ? { label: 'Chưa có hợp đồng chấm', tone: 'amber' }
    : connectivity ?? { label: 'Chưa kiểm tra kết nối', tone: 'amber' };

  return <SketchCard as="section" hover={false} className="p-5">
    <h2 className="text-sm font-extrabold text-[var(--ink)]">Tích hợp bên ngoài</h2>
    <div className="mt-3 grid gap-3 lg:grid-cols-3">
      <IntegrationCard title="Tài khoản GitHub">
        <p className="text-sm text-[var(--ink-soft)]">{integrations.github.configured ? 'Có thể liên kết tài khoản để tạo kho mã.' : 'Máy chủ chưa sẵn sàng liên kết GitHub.'}</p>
        {integrations.github.missing.length > 0 && <details className="w-full text-xs"><summary className="cursor-pointer font-semibold">Cài đặt còn thiếu</summary><p className="mt-1 break-words">{integrations.github.missing.join(', ')}</p></details>}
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
        <InkButton variant="outline" className="mt-auto min-h-11 w-full whitespace-normal" onClick={onManageGithub}>Quản lý kết nối GitHub</InkButton>
      </IntegrationCard>
      <IntegrationCard title="Nhận cập nhật từ GitHub">
        <InkBadge tone={integrations.webhook.configured ? 'neutral' : 'amber'}>{integrations.webhook.configured ? 'Đã khai báo cấu hình' : 'Chưa thiết lập'}</InkBadge>
        <p className="text-xs leading-relaxed text-[var(--ink-soft)]">{integrations.webhook.configured
          ? 'Địa chỉ nhận và khóa xác thực đã được khai báo. Xem trạng thái thiết lập và sự kiện nhận được theo từng kho mã.'
          : 'Chưa bật nhận sự kiện GitHub tự động. Cần địa chỉ HTTPS công khai và khóa xác thực trên máy chủ. Vẫn có thể nộp URL GitHub và yêu cầu đánh giá trực tiếp.'}</p>
        <details className="w-full rounded-lg border border-[var(--ink)]/20 p-2.5"><summary className="focus-ink cursor-pointer font-semibold">Cách bật cập nhật</summary>
          <ol className="mt-2 list-decimal space-y-2 pl-6 text-sm [&>li]:list-item">
            <li>Liên kết tài khoản GitHub dùng chung cho các phiên.</li>
            <li>Khi máy chủ đã có HTTPS và khóa nhận sự kiện, kho mới đăng ký tự động. Với kho cũ, mở thẻ GitHub của phiên và thiết lập nhận cập nhật.</li>
            <li>Kiểm tra sự kiện gần nhất ở phần kho mã của phiên.</li>
          </ol>
        </details>
        <InkButton size="sm" variant="outline" className="mt-auto" onClick={onRecheck}>Cập nhật trạng thái</InkButton>
      </IntegrationCard>
      <IntegrationCard title="Máy chấm bài">
        <InkBadge tone={runnerState.tone} dot className="max-w-full whitespace-normal">{runnerState.label}</InkBadge>
        <p className="text-sm text-[var(--ink-soft)]">{runner.sealedSuites === null ? 'Chưa đọc được danh sách bộ kiểm thử.' : `${runner.sealedSuites} bộ kiểm thử được khai báo.`}</p>
        {runner.checkedAt && <p className="text-xs text-[var(--ink-soft)]">Kiểm tra lúc {new Date(runner.checkedAt).toLocaleString('vi-VN')}</p>}
        {runner.missing.length > 0 && <details className="w-full text-xs"><summary className="cursor-pointer font-semibold">Cài đặt còn thiếu</summary><p className="mt-1 break-words">{runner.missing.join(', ')}</p></details>}
        <p className="text-xs text-[var(--ink-soft)]">Kết quả chấm được xác minh riêng cho từng bài nộp.</p>
        <details className="w-full rounded-lg border border-[var(--ink)]/20 p-2.5"><summary className="focus-ink cursor-pointer font-semibold">Cách kiểm tra máy chấm</summary>
          <ol className="mt-2 list-decimal space-y-2 pl-6 text-sm [&>li]:list-item">
            <li>Chọn Kiểm tra kết nối. Khi thành công, mở Kho mã và máy chấm để xem bộ kiểm thử đã nhận.</li>
            <li>Nếu chưa kết nối, gửi tình trạng hiển thị cho người vận hành để kiểm tra dịch vụ và khóa xác thực.</li>
          </ol>
        </details>
        <InkButton size="sm" variant="outline" className="mt-auto" onClick={onRecheck}>Kiểm tra kết nối</InkButton>
      </IntegrationCard>
    </div>
  </SketchCard>;
}
