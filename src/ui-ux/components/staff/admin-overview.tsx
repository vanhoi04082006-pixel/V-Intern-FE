"use client";

import { useState } from "react";
import { VArrowRight, VChartColumn } from "@/ui-ux/components/icons/v-icons";
import { InkBadge, SketchCard } from "@/ui-ux/components/notebook/ui";
import { InkButton } from "@/ui-ux/components/notebook/reveal";
import { relativeTimeVN } from "@/ui-ux/components/shared/bell-utils";
import { getAdminDashboardView, listActivity, type AdminDashboardView } from "@/ui-ux/lib/api/admin";
import { getHealth } from "@/ui-ux/lib/api/system";
import { useApp } from "@/ui-ux/lib/store";
import { useApi } from "@/ui-ux/lib/use-api";
import { aiConfigurationLabel } from "../staff-ext/admin-status";
import { TrainingDetailDialog } from "./admin-training-summary";
import { SectionError, StaffPageHeader } from "./staff-kit";
import { SystemIcon } from "@/ui-ux/components/icons/system-icons";

const cards = [
  { key: "users", label: "Người dùng", hint: "Tổng số tài khoản", group: "accounts", route: "users", icon: "users" },
  { key: "activeProjects", label: "Dự án đang chạy", hint: "Đang triển khai", group: "projects", route: "projects", icon: "projects" },
  { key: "activeSessions", label: "Phiên đang chạy", hint: "Đang thực tập", group: "cohorts", route: "operations/active", filter: "active", icon: "sessions" },
  { key: "openRounds", label: "Vòng tuyển đang mở", hint: "Đang nhận hồ sơ", group: "recruitment", route: "recruitment", icon: "recruitment" },
  { key: "cvApplications", label: "Hồ sơ CV", hint: "Toàn bộ hồ sơ đã nộp", group: "cv", route: "cv-monitor", icon: "cv" },
  { key: "questions", label: "Ngân hàng câu hỏi", hint: "Câu hỏi phỏng vấn", group: "questions", route: "questions", icon: "questions" },
  { key: "templates", label: "Mẫu dự án", hint: "Trong thư viện dự án", group: "templates", route: "templates", icon: "templates" },
  { key: "certificatesIssued", label: "Chứng nhận đã cấp", hint: "Toàn hệ thống", group: "certificates", route: "certificates", icon: "certificate" },
] as const;

const format = (value: number) => value.toLocaleString("vi-VN");
const activityLabel = (text: string) => text === "template.started" ? "Khởi tạo dự án từ mẫu"
  : text.replace(/giảng viên review/gi, "giảng viên duyệt").replace(/đã review/gi, "đã duyệt");

function ActivityChart({ series }: { series: NonNullable<AdminDashboardView["activityByDay"]> }) {
  const max = Math.max(1, ...series.map(day => day.total));
  return <section className="sketch-card min-w-0 p-4 sm:p-5" aria-label="Hoạt động trong 7 ngày">
    <h3 className="font-extrabold">Hoạt động trong 7 ngày</h3>
    <p className="mb-3 text-sm text-[var(--ink-soft)]">Số hoạt động đã ghi nhận mỗi ngày · Giờ Việt Nam</p>
    {series.length ? <ul className="grid grid-cols-7 gap-1 rounded-xl border border-[var(--ink)]/15 bg-[var(--paper)] p-2 text-center sm:gap-3 sm:p-4">
      {series.map(day => <li key={day.day} className="flex min-w-0 flex-col gap-1 text-xs">
        <strong className="tabular-nums">{format(day.total)}</strong>
        <div className="flex h-24 items-end justify-center border-b border-[var(--ink)]/15" aria-hidden="true">
          <div className="w-1/2 rounded-t-md bg-[var(--royal)]" style={{ height: `${100 * day.total / max}%` }} />
        </div>
        <time dateTime={day.day}>{day.day.slice(8)}/{day.day.slice(5, 7)}</time>
      </li>)}
    </ul> : <p className="rounded-xl bg-[var(--paper)] p-3 text-sm">Chưa có thống kê hoạt động theo ngày.</p>}
  </section>;
}

function AccountChart({ view }: { view: AdminDashboardView }) {
  const parts = [
    { label: "Sinh viên", value: view.stats.interns, color: "var(--royal)" },
    { label: "Giảng viên", value: view.stats.instructors, color: "var(--gold)" },
    { label: "Quản trị viên", value: view.stats.admins, color: "var(--success)" },
  ];
  const total = parts.reduce((sum, part) => sum + part.value, 0);
  let start = 0;
  const segments = parts.map(part => {
    const left = start;
    start += total ? 100 * part.value / total : 0;
    return `${part.color} ${left}% ${start}%`;
  });
  return <section className="sketch-card min-w-0 p-4 sm:p-5" aria-label="Cơ cấu người dùng">
    <h3 className="font-extrabold">Cơ cấu người dùng</h3>
    <div className="mt-4 flex flex-wrap items-center gap-4">
      <div className="grid size-28 shrink-0 place-items-center rounded-full border-4 border-[var(--paper-raised)] shadow-md ring-1 ring-[var(--ink)]/20"
        style={{ background: total ? `conic-gradient(${segments.join(",")})` : "var(--paper)" }}>
        <div className="grid size-20 place-content-center rounded-full bg-[var(--paper-raised)] text-center shadow-sm">
          <strong className="text-xl tabular-nums">{format(view.stats.users)}</strong>
          <span className="text-xs">tài khoản</span>
        </div>
      </div>
      <ul className="min-w-0 flex-1 space-y-2 text-sm">{parts.map(part => <li key={part.label} className="flex items-center gap-2">
        <span className="size-3 shrink-0 rounded-full border border-[var(--ink)]/15" style={{ background: part.color }} aria-hidden="true" />
        <span className="flex-1">{part.label}</span><strong className="tabular-nums">{format(part.value)}</strong>
      </li>)}</ul>
    </div>
    <p className="mt-3 text-xs text-[var(--ink-soft)]">Biểu đồ đếm theo vai trò. Một tài khoản có thể có nhiều vai trò.</p>
  </section>;
}

export default function AdminOverview() {
  const navigate = useApp(state => state.navigate);
  const [version, setVersion] = useState(0);
  const [selection, setSelection] = useState<(typeof cards)[number] | null>(null);
  const view = useApi(getAdminDashboardView, [version]);
  const activity = useApi(listActivity, [version]);
  const health = useApi(getHealth, [version]);
  const open = (route: string) => navigate(route, route === "users" ? "/admin/users" : `/#/admin/${route}`);
  const services = health.data && [
    ["Ứng dụng", health.data.status === "ok" ? "Đang hoạt động" : "Cần kiểm tra"],
    ["Cơ sở dữ liệu", health.data.database === "ok" ? "Truy cập được" : "Cần kiểm tra"],
    ["Cấu hình AI", aiConfigurationLabel(health.data.ai)],
  ];
  return <div className="space-y-5">
    <StaffPageHeader eyebrow="Quản trị" title="Tổng quan" icon={VChartColumn}
      actions={<InkButton variant="outline" onClick={() => setVersion(current => current + 1)}>Tải lại tổng quan</InkButton>} />
    {view.error ? <SectionError message={view.error} onRetry={view.reload} /> : !view.data ? <p role="status">Đang tải tổng quan…</p> :
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4" aria-label="Chỉ số tổng quan">
        {cards.map(card => {
          const value = view.data!.stats[card.key];
          return <section key={card.key} aria-label={card.label}>
            <button type="button" data-guide={card.key === "users" ? "admin-overview-users" : undefined} onClick={() => setSelection(card)}
              className="sketch-card sketch-card-hover focus-ink group flex h-full w-full cursor-pointer flex-col gap-2 p-3 text-left !shadow-[4px_4px_0_var(--hard-shadow)] hover:!shadow-[6px_6px_0_var(--hard-shadow)] motion-reduce:transform-none sm:p-4">
              <span className="flex w-full items-center justify-between gap-2">
                <span className="grid size-10 place-items-center rounded-[12px_14px_11px_13px] border-2 border-[var(--ink)] bg-[var(--blue-mist)] text-[var(--royal)]"><SystemIcon name={card.icon} size={22} /></span>
                <VArrowRight size={16} aria-hidden="true" className="text-[var(--ink-soft)] group-hover:text-[var(--royal)]" />
              </span>
              <span className="text-sm font-bold">{card.label}</span>
              <strong className="text-2xl tabular-nums">{value == null ? "—" : format(value)}</strong>
              <span className="text-xs text-[var(--ink-soft)]">{value == null ? "Chưa tải số liệu" : card.hint}</span>
            </button>
          </section>;
        })}
      </div>}
    {selection && <TrainingDetailDialog detail={{
      group: selection.group, label: selection.label, filter: "filter" in selection ? selection.filter : undefined,
      onOpen: filter => { open(selection.group === "accounts" && filter ? `users/${filter}` : selection.route); setSelection(null); },
    }} onClose={() => setSelection(null)} />}
    <section className="space-y-4" aria-labelledby="admin-operations-summary">
      <h2 id="admin-operations-summary" className="text-lg font-extrabold">Chi tiết vận hành toàn hệ thống</h2>
      {view.data && <div className="grid gap-4 lg:grid-cols-[1.35fr_1fr]">
        <ActivityChart series={view.data.activityByDay ?? []} />
        <AccountChart view={view.data} />
      </div>}
      <div className="grid gap-4 lg:grid-cols-[1.35fr_1fr]">
        <SketchCard as="section" hover={false} className="space-y-3 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-extrabold">Hoạt động gần đây</h3>
            <InkButton variant="outline" size="sm" onClick={() => open("activity")}>Xem nhật ký</InkButton>
          </div>
          {activity.error ? <SectionError message={activity.error} onRetry={activity.reload} /> :
            activity.loading ? <p role="status">Đang tải hoạt động…</p> :
            activity.data?.length ? <ul className="divide-y divide-[var(--ink)]/15">
              {activity.data.slice(0, 5).map(item => <li key={item.id} className="flex flex-wrap items-baseline justify-between gap-1 py-2 text-sm">
                <span>{activityLabel(item.label)}</span><time dateTime={item.at} className="text-xs text-[var(--ink-soft)]">{relativeTimeVN(item.at)}</time>
              </li>)}
            </ul> : <p className="text-sm">Chưa có hoạt động.</p>}
        </SketchCard>
        <SketchCard as="section" hover={false} className="space-y-3 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-extrabold">Tình trạng dịch vụ</h3>
            <InkButton variant="outline" size="sm" onClick={() => open("system")}>Mở vận hành</InkButton>
          </div>
          {services ? <ul className="space-y-2">{services.map(([name, status]) => (
            <li key={name} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--ink)]/15 p-2 text-sm">
              <span>{name}</span><InkBadge tone="neutral">{status}</InkBadge>
            </li>
          ))}</ul> : <p className="text-sm">{health.loading ? "Đang kiểm tra…" : "Chưa đọc được trạng thái dịch vụ."}</p>}
          {view.data && (view.data.statuses.length ? <p className="text-sm text-[var(--ink-soft)]">
            {format(view.data.stats.pendingAccounts)} tài khoản chờ duyệt · {format(view.data.stats.lockedAccounts)} tài khoản bị khóa
          </p> : <p className="text-sm text-[var(--ink-soft)]">Chưa có thống kê trạng thái</p>)}
        </SketchCard>
      </div>
    </section>
  </div>;
}
