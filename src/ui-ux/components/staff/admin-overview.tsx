"use client";

import { useMemo, useState, type CSSProperties } from "react";
import { useReducedMotion } from "framer-motion";
import {
  Area,
  AreaChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  VAward,
  VArrowRight,
  VAlert,
  VApi,
  VBot,
  VBell,
  VBook,
  VCertificate,
  VChartColumn,
  VCheckCheck,
  VCode,
  VFolderKanban,
  VGithub,
  VGraduation,
  VInfo,
  VNotebookPen,
  VShapes,
  VUsers,
  VX,
  type VIconComponent,
} from "@/ui-ux/components/icons/v-icons";
import { relativeTimeVN } from "@/ui-ux/components/shared/bell-utils";
import { InkButton } from "@/ui-ux/components/notebook/reveal";
import {
  InkBadge,
  MarginNote,
  NoteCard,
  SketchCard,
  formatDateTimeVN,
} from "@/ui-ux/components/notebook/ui";
import { accountStatus, aiConfigurationLabel } from '../staff-ext/admin-status';
import { useApp } from "@/ui-ux/lib/store";
import { useApi } from "@/ui-ux/lib/use-api";
import { getHealth } from "@/ui-ux/lib/api/system";
import { getAdminDashboardView, listActivity } from "@/ui-ux/lib/api/admin";
import type { AdminDashboardView } from "@/ui-ux/lib/api/admin";
import type { ActivityItem, AdminUserRow } from "@/ui-ux/lib/types";
import { cn } from "@/ui-ux/lib/utils";
import {
  CountUpNumber,
  PencilLines,
  ROLE_META,
  SectionError,
  StaffPageHeader,
  initialsOf,
  relativeVN,
} from "./staff-kit";

/* =====================================================================
 * TRANG QUẢN TRỊ — bảng điều khiển vận hành hệ thống V-Intern.
 * Ít trang trí, nhiều số liệu, mọi hành động rõ ràng.
 * ===================================================================== */

/* Interface AdminStats giờ đến từ adapter @/ui-ux/lib/api/admin (compose BE thật). */

interface OverviewPayload {
  view: AdminDashboardView;
  activity: ActivityItem[];
}

type CounterKey =
  | "users"
  | "interns"
  | "activeSessions"
  | "certificatesIssued"
  | "questions"
  | "aiCallsToday";

const COUNTERS: { key: CounterKey; label: string; icon: VIconComponent; hint: string }[] = [
  { key: "users", label: "Người dùng", icon: VUsers, hint: "tổng tài khoản" },
  { key: "interns", label: "Sinh viên", icon: VGraduation, hint: "tài khoản sinh viên" },
  { key: "activeSessions", label: "Phiên đang chạy", icon: VFolderKanban, hint: "phiên thực tập" },
  { key: "certificatesIssued", label: "Chứng nhận đã cấp", icon: VAward, hint: "toàn hệ thống" },
  { key: "questions", label: "Ngân hàng câu hỏi", icon: VNotebookPen, hint: "câu phỏng vấn" },
  { key: "aiCallsToday", label: "Lượt gọi AI hôm nay", icon: VBot, hint: "trong hạn mức" },
];

/** Icon theo dòng hoạt động — khớp bằng chuỗi con cho an toàn dữ liệu mới. */
const ACTIVITY_MODULE_ICON: Record<string, VIconComponent> = {
  "Người dùng": VUsers,
  "Ngân hàng câu hỏi": VBook,
  "Mẫu dự án": VShapes,
  "Phiên thực tập": VFolderKanban,
  KPI: VChartColumn,
  "Chứng nhận": VCertificate,
  "Cấu hình AI": VBot,
  AI: VBot,
  GitHub: VGithub,
};

function moduleIconFor(module: string): VIconComponent {
  const lower = module.toLowerCase();
  const key = Object.keys(ACTIVITY_MODULE_ICON).find((k) => lower.includes(k.toLowerCase()));
  return key ? ACTIVITY_MODULE_ICON[key] : VInfo;
}

/** Chip chú giải màu cho biểu đồ. */
function ChartLegend({
  items,
}: {
  items: { label: string; color: string }[];
}) {
  return (
    <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5">
      {items.map((item) => (
        <li key={item.label} className="flex items-center gap-1.5 text-xs font-bold text-[var(--ink-soft)]">
          <span
            className="h-2.5 w-2.5 rounded-[3px] border border-[color-mix(in_srgb,var(--ink)_40%,transparent)]"
            style={{ background: item.color }}
            aria-hidden="true"
          />
          {item.label}
        </li>
      ))}
    </ul>
  );
}

/** Trạng thái thu gọn cho bảng "Người dùng mới nhất". */
function UserStatusMini({ status }: { status: AdminUserRow["status"] }) {
  const state = accountStatus(status);
  if (status !== 'active') return <InkBadge tone={state.tone}>{state.label}</InkBadge>;
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--success)]">
      <span
        className="ws-dot"
        style={{ background: "var(--success)", borderColor: "transparent" }}
        aria-hidden="true"
      />
      Hoạt động
    </span>
  );
}

export default function AdminOverview() {
  const user = useApp((s) => s.user);
  const navigate = useApp((s) => s.navigate);
  const reduced = useReducedMotion();
  const [version, setVersion] = useState(0);
  const viewApi = useApi<AdminDashboardView>(getAdminDashboardView, [version]);
  const activityApi = useApi<ActivityItem[]>(listActivity, [version]);
  const health = useApi(getHealth, [version]);
  const serviceRows = health.data ? [
    { name: "API", detail: health.data.status, ok: health.data.status === "ok", label: health.data.status === 'ok' ? 'Đang hoạt động' : 'Cần kiểm tra', icon: VApi },
    { name: "Cơ sở dữ liệu", detail: health.data.database ?? "Chưa có trạng thái", ok: health.data.database === "ok", label: health.data.database === 'ok' ? 'Truy cập được' : 'Cần kiểm tra', icon: VFolderKanban },
    { name: "Cấu hình AI", detail: `${health.data.aiModel ?? 'Chưa có mô hình'} · Chưa kiểm chứng kết nối`, ok: false, label: aiConfigurationLabel(health.data.ai), icon: VBot },
  ] : [];
  /* Payload tổng quan — dashboard BE thật (metrics + roles + statuses +
   * đăng nhập gần nhất) + dòng thời gian hoạt động. */
  const data = useMemo<OverviewPayload | null>(() => {
    if (!viewApi.data || !activityApi.data) return null;
    return { view: viewApi.data, activity: activityApi.data };
  }, [viewApi.data, activityApi.data]);
  const loading = viewApi.loading || activityApi.loading;
  const error = viewApi.error ?? activityApi.error;
  const reload = () => setVersion(v => v + 1);
  const nowLabel = data?.view.generatedAt ? formatDateTimeVN(data.view.generatedAt) : 'chưa có thời điểm dữ liệu';

  const usageSeries = useMemo(() => {
    const byDay = new Map<string, { successful: number; failed: number }>();
    for (const event of activityApi.data ?? []) {
      const day = event.at.slice(0, 10);
      if (!day) continue;
      const counts = byDay.get(day) ?? { successful: 0, failed: 0 };
      counts[event.ok ? "successful" : "failed"] += 1;
      byDay.set(day, counts);
    }
    return [...byDay].sort(([a], [b]) => a.localeCompare(b)).map(([day, counts]) => ({
      day: day.slice(5).split("-").reverse().join("/"),
      ...counts,
    }));
  }, [activityApi.data]);

  /* ---- Trạng thái chờ ---- */
  if (loading && !data) {
    return (
      <div>
        <StaffPageHeader eyebrow="Vận hành hệ thống" title="Trang quản trị" />
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6" aria-busy="true">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="skeleton-pencil h-[86px] rounded-[10px]" />
          ))}
        </div>
        <div className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
          <div className="skeleton-pencil h-[260px] rounded-[10px]" />
          <div className="skeleton-pencil h-[260px] rounded-[10px]" />
        </div>
        <div className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
          <SketchCard hover={false} className="p-5">
            <PencilLines rows={6} />
          </SketchCard>
          <SketchCard hover={false} className="p-5">
            <PencilLines rows={5} />
          </SketchCard>
        </div>
      </div>
    );
  }

  if (error || !data) {
    return <SectionError message={error ?? "Chưa có dữ liệu tổng quan."} onRetry={reload} />;
  }

  const { view, activity } = data;
  const stats = view.stats;
  const recentUsers = view.recentLogins.slice(0, 5);

  /* ---- Vòng tròn cơ cấu vai trò — số thật từ GET /dashboard/access ---- */
  const ROLE_SLICE_COLORS = ["var(--royal)", "var(--gold)", "var(--danger)", "var(--success)"];
  const roleSlices =
    view.roles.length > 0
      ? view.roles
          .filter((r) => r.userCount > 0)
          .map((r, i) => ({
            key: r.code,
            label: r.name,
            value: r.userCount,
            color: ROLE_SLICE_COLORS[i % ROLE_SLICE_COLORS.length]!,
          }))
      : [
          { key: "interns", label: "Sinh viên", value: stats.interns, color: "var(--royal)" },
          { key: "instructors", label: "Giảng viên", value: stats.instructors, color: "var(--gold)" },
          { key: "admins", label: "Quản trị", value: stats.admins, color: "var(--danger)" },
        ];
  const roleTotal = roleSlices.reduce((sum, s) => sum + s.value, 0);

  const quickLinks: { route: string; label: string; icon: VIconComponent; hint: string }[] = [
    { route: "users", label: "Người dùng", icon: VUsers, hint: `${stats.users} tài khoản` },
    {
      route: "questions",
      label: "Ngân hàng câu hỏi",
      icon: VNotebookPen,
      hint: stats.questions === null ? 'Chưa tải số liệu' : `${stats.questions} câu hỏi`,
    },
    { route: "templates", label: "Mẫu dự án", icon: VCode, hint: stats.templates === null ? 'Chưa tải số liệu' : `${stats.templates} mẫu` },
    { route: "notifications", label: "Thông báo", icon: VBell, hint: "Hộp thư hệ thống" },
  ];

  return (
    <div>
      {/* Tiêu đề + dải meta đơn sắc */}
      <StaffPageHeader
        eyebrow="Vận hành hệ thống"
        title="Trang quản trị"
        icon={VChartColumn}
        meta={`Quản trị viên · ${user?.name ?? "—"} · cập nhật ${nowLabel}`}
        actions={<InkButton variant="outline" className="min-h-11" onClick={reload}>Tải lại tổng quan</InkButton>}
      />

      {/* Hàng số liệu đếm chạy — ô AI mang hào quang vàng */}
      <div
        className="nb-stagger grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6"
        style={{ "--glow-tone": "var(--gold)" } as CSSProperties}
      >
        {COUNTERS.map(({ key, label, icon: Icon, hint }) => (
          <SketchCard
            key={key}
            as="section"
            aria-label={label}
            hover={false}
            className={cn(
              "p-4",
              key === "aiCallsToday" && "badge-glow",
            )}
          >
            <div className="flex items-center gap-2 text-[var(--ink-soft)]">
              <Icon size={16} className="shrink-0 text-[var(--royal)]" />
              <span className="text-[0.68rem] font-bold uppercase leading-tight tracking-wide">
                {label}
              </span>
            </div>
            {stats[key] === null ? <span className="mt-2 block text-[1.65rem] font-extrabold leading-none text-[var(--ink)]">—</span> : <CountUpNumber
              value={stats[key]}
              className="mt-2 block text-[1.65rem] font-extrabold leading-none text-[var(--ink)]"
            />}
            <p className="mt-1.5 text-[0.68rem] text-[var(--ink-soft)]">{stats[key] === null ? 'Chưa tải số liệu' : hint}</p>
          </SketchCard>
        ))}
      </div>

      {/* Hàng biểu đồ: hoạt động 14 ngày | cơ cấu vai trò */}
      <div className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        {/* Hoạt động nền tảng · 14 ngày */}
        <SketchCard hover={false} className="p-5">
          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5">
            <h2 className="text-base font-extrabold">Hoạt động theo ngày</h2>
            <InkBadge tone="neutral" className="tabular !text-[0.62rem]">
              bản ghi gần đây
            </InkBadge>
          </div>
          <div className="chart-ink mt-3 h-[196px]">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={usageSeries} margin={{ top: 8, right: 6, bottom: 0, left: -14 }}>
                <defs>
                  <linearGradient id="ovUsageLogins" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="var(--royal)" stopOpacity={0.4} />
                    <stop offset="100%" stopColor="var(--royal)" stopOpacity={0.05} />
                  </linearGradient>
                  <linearGradient id="ovUsageAi" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="var(--gold)" stopOpacity={0.4} />
                    <stop offset="100%" stopColor="var(--gold)" stopOpacity={0.05} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="4 4" vertical={false} />
                <XAxis
                  dataKey="day"
                  tickLine={false}
                  axisLine={{ stroke: "var(--ink-soft)" }}
                  interval={1}
                  tick={{ fill: "var(--ink-soft)", fontSize: 10 }}
                />
                <YAxis
                  tickLine={false}
                  axisLine={false}
                  width={36}
                  tick={{ fill: "var(--ink-soft)", fontSize: 10 }}
                />
                <Tooltip />
                <Area
                  type="monotone"
                  dataKey="successful"
                  name="Thành công"
                  stroke="var(--royal)"
                  strokeWidth={2.5}
                  fill="url(#ovUsageLogins)"
                  dot={false}
                  isAnimationActive={!reduced}
                />
                <Area
                  type="monotone"
                  dataKey="failed"
                  name="Cần kiểm tra"
                  stroke="var(--gold)"
                  strokeWidth={2.5}
                  fill="url(#ovUsageAi)"
                  dot={false}
                  isAnimationActive={!reduced}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
          <ChartLegend
            items={[
              { label: "Thành công", color: "var(--royal)" },
              { label: "Cần kiểm tra", color: "var(--gold)" },
            ]}
          />
          <MarginNote className="mt-2.5 !text-[0.85rem]">
            Tổng hợp từ các bản ghi hoạt động vừa tải.
          </MarginNote>
        </SketchCard>

        {/* Cơ cấu vai trò — donut */}
        <SketchCard hover={false} className="p-5">
          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5">
            <h2 className="text-base font-extrabold">Cơ cấu người dùng</h2>
            <InkBadge tone="blue" className="tabular !text-[0.62rem]">
              {stats.pendingAccounts} chờ duyệt
            </InkBadge>
          </div>
          <div
            className="relative mt-3 h-[196px]"
            role="img"
            aria-label={`Biểu đồ cơ cấu người dùng: ${roleSlices.map((s) => `${s.value} ${s.label}`).join(", ")}`}
          >
            <div className="chart-ink h-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Tooltip />
                  <Pie
                    data={roleSlices}
                    dataKey="value"
                    nameKey="label"
                    innerRadius="62%"
                    outerRadius="88%"
                    paddingAngle={2}
                    startAngle={90}
                    endAngle={-270}
                    stroke="var(--paper-raised)"
                    strokeWidth={2}
                    isAnimationActive={!reduced}
                  >
                    {roleSlices.map((slice) => (
                      <Cell key={slice.key} fill={slice.color} />
                    ))}
                  </Pie>
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div className="pointer-events-none absolute inset-0 grid place-items-center text-center">
              <div>
                <CountUpNumber
                  value={roleTotal}
                  className="block text-[1.7rem] font-extrabold leading-none text-[var(--ink)]"
                />
                <span className="mt-1 block text-[0.62rem] font-bold uppercase tracking-wide text-[var(--ink-soft)]">
                  người dùng
                </span>
              </div>
            </div>
          </div>
          <ChartLegend items={roleSlices.map((s) => ({ label: s.label, color: s.color }))} />
        </SketchCard>
      </div>

      {/* Hai cột: hoạt động + thao tác | ghi chú vận hành */}
      <div className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <div className="min-w-0 space-y-5">
          {/* Hoạt động gần đây — dòng thời gian cuộn được */}
          <SketchCard hover={false} className="flex flex-col p-5">
            <div className="mb-3 flex items-center justify-between gap-3">
              <h2 className="text-base font-extrabold">Hoạt động gần đây</h2>
              <InkBadge tone="neutral" className="tabular !text-[0.65rem]">
                {activity.length} ghi chú
              </InkBadge>
            </div>
            <ul
              className="max-h-96 list-none space-y-0 overflow-y-auto pr-1 [scrollbar-width:thin] [scrollbar-color:var(--ink-soft)_transparent] [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-[color-mix(in_srgb,var(--ink)_30%,transparent)]"
              aria-label="Dòng thời gian hoạt động hệ thống"
            >
              {activity.map((item) => {
                const ModuleIcon = moduleIconFor(item.module);
                return (
                  <li
                    key={item.id}
                    className={cn(
                      "relative flex gap-3 pb-4 last:pb-0",
                      !item.ok &&
                        "rounded-[10px] bg-[color-mix(in_srgb,var(--danger)_7%,transparent)]",
                    )}
                  >
                    <span
                      aria-hidden="true"
                      className="absolute bottom-0 left-[13px] top-8 border-l-2 border-dashed border-[color-mix(in_srgb,var(--ink)_25%,transparent)]"
                    />
                    <span
                      className="relative z-10 mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-full border-2 border-[var(--ink)] bg-[var(--paper-raised)]"
                    >
                      <ModuleIcon
                        size={14}
                        className={cn(item.ok ? "text-[var(--royal)]" : "text-[var(--danger)]")}
                      />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                        <InkBadge tone="neutral" className="!px-2 !text-[0.62rem]">
                          {item.module}
                        </InkBadge>
                        {!item.ok && (
                          <VAlert size={13} className="text-[var(--danger)]" aria-label="Có lỗi" />
                        )}
                        <span className="tabular text-[0.68rem] text-[var(--ink-soft)]">
                          {relativeTimeVN(item.at)}
                        </span>
                        <span
                          className="ml-auto inline-flex shrink-0 items-center"
                          aria-label={item.ok ? "Thành công" : "Thất bại"}
                        >
                          {item.ok ? (
                            <VCheckCheck size={13} className="text-[var(--success)]" />
                          ) : (
                            <VX size={13} className="text-[var(--danger)]" />
                          )}
                        </span>
                      </div>
                      <p className="mt-1 text-sm font-medium leading-snug text-[var(--ink)]">
                        {item.label}
                      </p>
                    </div>
                  </li>
                );
              })}
            </ul>
          </SketchCard>

          {/* Thao tác quản trị — lối tắt */}
          <SketchCard hover={false} className="p-5">
            <h2 className="mb-3 text-base font-extrabold">Thao tác quản trị</h2>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {quickLinks.map(({ route, label, icon: Icon, hint }) => (
                <button
                  key={route}
                  type="button"
                  onClick={() => navigate(route)}
                  className="focus-ink sketch-border-thin group flex items-center gap-3 bg-[var(--paper-raised)] px-3.5 py-3 text-left transition-all hover:-translate-y-0.5 hover:shadow-ink-2"
                >
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-[9px] border-2 border-[var(--ink)] bg-[var(--blue-mist)] text-[var(--royal)]">
                    <Icon size={17} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-bold text-[var(--ink)]">
                      {label}
                    </span>
                    <span className="block truncate text-[0.68rem] text-[var(--ink-soft)]">
                      {hint}
                    </span>
                  </span>
                  <VArrowRight
                    size={16}
                    className="shrink-0 text-[var(--ink-soft)] transition-transform group-hover:translate-x-0.5"
                  />
                </button>
              ))}
            </div>
          </SketchCard>
        </div>

        {/* Cột phải — ghi chú vận hành */}
        <div className="min-w-0 space-y-5">
          <NoteCard tone="mint" title="Vận hành an toàn" tapeVariant="mint">
            Mọi thao tác nhạy cảm đều ghi <b>audit log</b>. Tài khoản bị khóa hiện mộc đỏ trên
            danh sách người dùng.
          </NoteCard>

          {/* Tài khoản chờ duyệt — viền kiến đang đi vòng */}
          <button
            type="button"
            onClick={() => navigate("users")}
            className="ants-border focus-ink flex w-full items-center gap-3.5 bg-[color-mix(in_srgb,var(--warning)_10%,transparent)] px-4 py-3.5 text-left transition-all hover:-translate-y-0.5 hover:shadow-ink-2"
            style={{ "--ants-color": "var(--warning)" } as CSSProperties}
          >
            <span className="tabular grid h-11 w-11 shrink-0 place-items-center rounded-full border-2 border-[var(--warning)] text-lg font-extrabold text-[var(--warning)]">
              {stats.pendingAccounts}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-extrabold text-[var(--ink)]">
                Tài khoản chờ duyệt
              </span>
              <span className="block text-xs text-[var(--ink-soft)]">
                Xem trong trang Người dùng
              </span>
            </span>
            <VArrowRight size={17} className="shrink-0 text-[var(--warning)]" />
          </button>

          {/* Trạng thái dịch vụ */}
          <SketchCard hover={false} className="p-5">
            <div className="flex items-baseline justify-between gap-3">
              <h2 className="text-base font-extrabold">Trạng thái tài khoản</h2>
              <span className="tabular text-[0.68rem] font-bold text-[var(--ink-soft)]">
                cập nhật{" "}
                {view.generatedAt
                  ? new Date(view.generatedAt).toLocaleTimeString("vi-VN", {
                      hour: "2-digit",
                      minute: "2-digit",
                    })
                  : nowLabel}
              </span>
            </div>
            <div className="mt-3 flex flex-wrap gap-2" aria-label="Phân bố trạng thái tài khoản">
              {view.statuses.length > 0 ? (
                view.statuses.map((s) => (
                  <InkBadge
                    key={s.status}
                    tone={
                      accountStatus(s.status).tone
                    }
                    className="tabular !text-[0.62rem]"
                  >
                    {accountStatus(s.status).label}{" "}
                    · {s.count}
                  </InkBadge>
                ))
              ) : (
                <InkBadge tone="neutral" className="tabular !text-[0.62rem]">
                  Chưa có thống kê trạng thái
                </InkBadge>
              )}
            </div>
            <ul className="mt-3 space-y-2.5">
              {health.loading && <li role="status">Đang kiểm tra dịch vụ…</li>}
              {health.error && <li role="status">Chưa đọc được trạng thái dịch vụ.</li>}
              {serviceRows.map(({ name, detail, ok, label, icon: Icon }) => (
                <li key={name} className="flex items-center justify-between gap-3">
                  <span className="flex min-w-0 items-center gap-2.5">
                    <span className="grid h-7 w-7 shrink-0 place-items-center rounded-[8px] border-2 border-[color-mix(in_srgb,var(--ink)_35%,transparent)] text-[var(--ink-soft)]">
                      <Icon size={14} />
                    </span>
                    <span className="min-w-0">
                      <span className="block truncate text-xs font-bold text-[var(--ink)]">
                        {name}
                      </span>
                      <span className="block truncate font-mono text-[0.62rem] text-[var(--ink-soft)]">
                        {detail}
                      </span>
                    </span>
                  </span>
                  <span
                    className={cn(
                      "inline-flex shrink-0 items-center gap-1.5 text-[0.7rem] font-bold",
                      ok ? "text-[var(--success)]" : "text-[var(--warning)]",
                    )}
                  >
                    {ok ? (
                      <span className="ws-dot-live" aria-hidden="true" />
                    ) : (
                      <span
                        className="ws-dot"
                        style={{ background: "var(--warning)", borderColor: "transparent" }}
                        aria-hidden="true"
                      />
                    )}
                    {label}
                  </span>
                </li>
              ))}
            </ul>
          </SketchCard>
        </div>
      </div>

      {/* Người dùng mới nhất */}
      <SketchCard hover={false} className="mt-5 overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b-2 border-[var(--ink)] px-5 py-4">
          <h2 className="text-base font-extrabold">Người dùng mới nhất</h2>
          <InkButton variant="ghost" size="sm" onClick={() => navigate("users")}>
            Xem tất cả <VArrowRight size={14} />
          </InkButton>
        </div>
        <div className="overflow-x-auto">
          <table className="ink-table min-w-[720px]">
            <thead>
              <tr>
                <th>Người dùng</th>
                <th>Vai trò</th>
                <th>Trạng thái</th>
                <th>Hoạt động cuối</th>
              </tr>
            </thead>
            <tbody>
              {recentUsers.map((row) => (
                <tr key={row.id} className="sticker-pop">
                  <td>
                    <div className="flex items-center gap-3">
                      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full border-2 border-[var(--ink)] bg-[var(--blue-mist)] text-[0.65rem] font-extrabold text-[var(--royal)]">
                        {initialsOf(row.name)}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-bold leading-tight text-[var(--ink)]">
                          {row.name}
                        </p>
                        <p className="truncate font-mono text-[0.68rem] text-[var(--ink-soft)]">
                          {row.email}
                        </p>
                      </div>
                    </div>
                  </td>
                  <td>
                    {row.role ? (
                      <InkBadge tone={ROLE_META[row.role].tone} className="!text-[0.65rem]">
                        {ROLE_META[row.role].label}
                      </InkBadge>
                    ) : (
                      <span className="font-mono text-[0.68rem] text-[var(--ink-soft)]">—</span>
                    )}
                  </td>
                  <td>
                    <UserStatusMini status={row.status} />
                  </td>
                  <td
                    className={cn(
                      "whitespace-nowrap text-[0.8rem] tabular text-[var(--ink-soft)]",
                    )}
                  >
                    {relativeVN(row.lastActive)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </SketchCard>
    </div>
  );
}
