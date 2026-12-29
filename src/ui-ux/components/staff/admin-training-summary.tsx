"use client";

import { useState, type FormEvent } from "react";
import { request } from "@/lib/api/client";
import { applicationLabels } from "@/lib/api/applications";
import { InkButton } from "@/ui-ux/components/notebook/reveal";
import { SketchCard, formatDateTimeVN } from "@/ui-ux/components/notebook/ui";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/ui-ux/components/ui/dialog";
import { useApi } from "@/ui-ux/lib/use-api";
import { ReportSuggestionButton } from "./report-suggestions";

type Group = "accounts" | "students" | "internships" | "certificates" | "attention" | "activity" | "cohorts" | "questions"
  | "projects" | "templates" | "recruitment" | "cv";
export type TrainingDetail = { group: Group; label: string; filter?: string; onOpen?: (filter?: string) => void };
type Detail = TrainingDetail;
type Metric = Detail & { count: number };
type Summary = {
  counts: Record<string, number>;
  cohorts: { id: string; name: string }[];
  accountRoles: { code: string; total: number }[];
  activity: { day: string; total: number }[];
  inactiveDays: number;
};
type Row = { id: string } & Record<string, string | number | null>;
type Page = { items: Row[]; total: number; page: number; pageSize: number };
type Column = [key: string, title: string];
const stageLabels: Record<string, string> = {
  preparing: "Chuẩn bị", active: "Đang thực tập", completed: "Đã hoàn thành", locked: "Đã khóa",
  passed: "Đạt chuẩn chứng nhận", failed: "Chưa đạt chuẩn chứng nhận", pending: "Chưa đủ căn cứ",
  draft: "Bản nháp", upcoming: "Sắp diễn ra", ending: "Sắp kết thúc", closed: "Đã kết thúc",
};
const stageKeys = ["preparing", "active", "completed"] as const;
const people: Column = ["displayName", "Họ tên"];
const cohort: Column = ["cohort", "Đợt"];
const studentCode: Column = ["username", "Mã tài khoản"];
const columns: Record<Group, Column[]> = {
  accounts: [people, ["email", "Email"], ["roles", "Vai trò"], ["status", "Trạng thái"]],
  students: [people, studentCode, cohort, ["stage", "Giai đoạn"], ["progress", "Tiến độ"]],
  internships: [people, cohort, ["assignedAt", "Ngày bắt đầu"], ["stage", "Trạng thái"], ["outcome", "Kết quả"]],
  certificates: [people, ["certificateNumber", "Số chứng nhận"], ["certificateType", "Loại"], cohort, ["issuedAt", "Ngày cấp"]],
  cohorts: [["displayName", "Tên đợt"], ["startDate", "Bắt đầu"], ["endDate", "Kết thúc"], ["status", "Trạng thái"]],
  attention: [people, ["reason", "Lý do"], ["lastActivity", "Lần hoạt động cuối"]],
  activity: [people, studentCode, cohort],
  questions: [["displayName", "Câu hỏi"], ["roleCode", "Vị trí"], ["category", "Nhóm câu hỏi"], ["difficulty", "Mức độ"]],
  projects: [["displayName", "Dự án"], ["code", "Mã"], ["status", "Tình trạng"]],
  templates: [["displayName", "Mẫu dự án"], ["code", "Mã"], ["status", "Tình trạng"]],
  recruitment: [["displayName", "Vòng tuyển dụng"], ["opensAt", "Mở đăng ký"], ["closesAt", "Đóng đăng ký"]],
  cv: [["displayName", "Ứng viên"], cohort, ["status", "Tình trạng"], ["submittedAt", "Ngày nộp"]],
};
const formatDay = (day: string) => day.slice(5).split("-").reverse().join("/");

function displayCell(group: Group, field: string, value: Row[string]) {
  if (value === null || value === undefined || value === "") return "—";
  if (["assignedAt", "issuedAt", "lastActivity", "startDate", "endDate", "opensAt", "closesAt", "submittedAt"].includes(field)) return formatDateTimeVN(String(value));
  if (field === "progress") return `${value}%`;
  if (group === "cv" && field === "status") return applicationLabels[String(value)] ?? "Cần kiểm tra";
  if (group === "projects" && field === "status" && value === "active") return "Đang triển khai";
  if (group === "cohorts" && field === "status" && value === "active") return "Đang thực tập";
  if (field === "status" && value === "active") return "Hoạt động";
  if (field === "difficulty") return ({ easy: "Cơ bản", medium: "Vận dụng", hard: "Nâng cao" } as Record<string, string>)[String(value)] ?? value;
  if (field === "category") return ({ technical: "Chuyên môn", soft: "Giao tiếp" } as Record<string, string>)[String(value)] ?? value;
  return stageLabels[String(value)] ?? value;
}

export function TrainingDetailDialog({ detail, cohortId = "", onClose }: { detail: Detail; cohortId?: string; onClose: () => void }) {
  const [filter, setFilter] = useState(detail.filter ?? "");
  const [input, setInput] = useState("");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const args = new URLSearchParams({ group: detail.group, page: String(page) });
  if (filter) args.set("filter", filter);
  if (cohortId) args.set("cohortId", cohortId);
  if (query) args.set("q", query);
  const result = useApi(() => request(`/dashboard/admin/training?${args}`, value => value as Page), [args.toString()]);
  const total = result.data?.total ?? 0;
  const activePage = result.data?.page ?? page;
  const accounts = detail.group === "accounts";
  const counts = useApi(() => accounts ? request("/dashboard/admin/training", value => value as Summary) : Promise.resolve(null), [accounts]);
  const roles = [{ code: "", label: "Tất cả" }, { code: "admin", label: "Quản trị viên" },
    { code: "instructor", label: "Giảng viên" }, { code: "intern", label: "Sinh viên" }];
  function search(event: FormEvent) {
    event.preventDefault();
    setPage(1);
    setQuery(input.trim());
  }
  return <Dialog open onOpenChange={open => { if (!open) onClose(); }}>
    <DialogContent className="max-h-[90dvh] max-w-[calc(100%-1rem)] overflow-auto bg-[var(--paper-raised)] sm:max-w-3xl">
      <DialogTitle>{detail.label}</DialogTitle>
      <DialogDescription>{result.data ? `${total} kết quả` : "Danh sách theo bộ lọc tổng quan"}</DialogDescription>
      {accounts && <div className="grid grid-cols-2 gap-2 sm:grid-cols-4" aria-label="Lọc theo vai trò">
        {roles.map(role => <button type="button" key={role.code} aria-pressed={filter === role.code}
          className="focus-ink cursor-pointer rounded-xl border border-[var(--ink)]/25 px-3 py-2 text-left hover:bg-[var(--blue-mist)] aria-pressed:border-[var(--royal)] aria-pressed:bg-[var(--blue-mist)]"
          onClick={() => { setFilter(role.code); setPage(1); }}>
          <span className="block text-xs font-semibold">{role.label}</span>
          <strong className="text-lg tabular-nums">{counts.data ? (role.code
            ? counts.data.accountRoles.find(entry => entry.code === role.code)?.total ?? 0
            : counts.data.counts.accounts) : "—"}</strong>
        </button>)}
      </div>}
      <form onSubmit={search} className="flex flex-wrap gap-2">
        <input aria-label="Tìm trong danh sách" maxLength={120} className="min-w-0 flex-1 rounded-lg border border-current px-3 py-2" value={input} onChange={event => setInput(event.target.value)} />
        <InkButton type="submit" size="sm">Tìm kiếm</InkButton>
      </form>
      {result.loading ? <p role="status">Đang tải danh sách…</p> : result.error
        ? <p role="alert">{result.error} <InkButton onClick={result.reload}>Thử lại</InkButton></p> : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead><tr>{columns[detail.group].map(([field, title]) => <th key={field} scope="col" className="min-w-28 px-2 py-2">{title}</th>)}</tr></thead>
              <tbody>{result.data?.items.map(row => <tr key={row.id} className="border-t border-current/20">
                {columns[detail.group].map(([field]) => <td key={field} className="px-2 py-2">{displayCell(detail.group, field, row[field])}</td>)}
              </tr>)}</tbody>
            </table>
            {total === 0 && <p className="p-2">Chưa có dữ liệu phù hợp.</p>}
          </div>
        )}
      {result.data && total > result.data.pageSize && <nav aria-label="Trang kết quả" className="flex items-center gap-3">
        <InkButton size="sm" disabled={activePage <= 1} onClick={() => setPage(activePage - 1)}>Trang trước</InkButton>
        <span>Trang {activePage}/{Math.ceil(total / result.data.pageSize)}</span>
        <InkButton size="sm" disabled={activePage * result.data.pageSize >= total} onClick={() => setPage(activePage + 1)}>Trang sau</InkButton>
      </nav>}
      {detail.onOpen && <div className="flex justify-end border-t border-current/20 pt-3">
        <InkButton variant="royal" onClick={() => detail.onOpen?.(filter || undefined)}>Xem chi tiết</InkButton>
      </div>}
    </DialogContent>
  </Dialog>;
}

export function AdminTrainingSummary({ version }: { version: number }) {
  const [cohortId, setCohortId] = useState("");
  const [detail, setDetail] = useState<Detail | null>(null);
  const summary = useApi(() => request(`/dashboard/admin/training${cohortId ? `?cohortId=${encodeURIComponent(cohortId)}` : ""}`, value => value as Summary), [cohortId, version]);
  const data = summary.data;
  if (!data && summary.loading) return <p role="status">Đang tải số liệu thực tập…</p>;
  if (summary.error) return <p role="alert">Chưa tải được số liệu thực tập. <InkButton onClick={summary.reload}>Thử lại</InkButton></p>;
  if (!data) return null;
  const stageMetrics = (group: "students" | "internships", prefix: string): Metric[] => stageKeys.map(stage => ({
    group, label: stageLabels[stage], filter: stage, count: data.counts[prefix + stage[0].toUpperCase() + stage.slice(1)],
  }));
  const students = stageMetrics("students", "student");
  const internships = stageMetrics("internships", "internship");
  const cards: { title: string; metric: Metric; breakdown?: Metric[]; note?: string }[] = [
    { title: "Tài khoản", note: "Toàn hệ thống", metric: { group: "accounts", label: "Tất cả tài khoản", count: data.counts.accounts },
      breakdown: [["intern", "Sinh viên"], ["instructor", "Giảng viên"], ["admin", "Quản trị viên"]].map(([code, label]) => ({
        group: "accounts", filter: code, label, count: data.accountRoles.find(role => role.code === code)?.total ?? 0,
      })) },
    { title: "Sinh viên", metric: { group: "students", label: "Sinh viên trong phạm vi", count: students.reduce((sum, item) => sum + item.count, 0) }, breakdown: students },
    { title: "Phiên thực tập",
      metric: { group: "internships", label: "Phiên thực tập trong phạm vi", count: internships.reduce((sum, item) => sum + item.count, 0) },
      breakdown: [...internships, { group:"cohorts", label:"Đợt thực tập", count:cohortId ? 1 : data.cohorts.length }, ...(["passed", "failed", "pending"] as const).map(filter => ({
        group: "internships" as const, filter, label: stageLabels[filter],
        count: data.counts["internship" + filter[0].toUpperCase() + filter.slice(1)],
      }))] },
    { title: "Chứng nhận đã cấp", metric: { group: "certificates", label: "Chứng nhận đã cấp", count: data.counts.certificates } },
  ];
  const maximumActivity = Math.max(0, ...data.activity.map(point => point.total));
  const step = Math.max(1, Math.ceil(maximumActivity / 4));
  const chartMax = Math.max(step, Math.ceil(maximumActivity / step) * step);
  const ticks = Array.from({ length: chartMax / step + 1 }, (_, index) => chartMax - index * step);
  return <section className="mb-6 space-y-4" aria-label="Số liệu thực tập" aria-busy={summary.loading}>
    <label className="flex flex-wrap items-center gap-2 text-sm font-bold">Đợt thực tập
      <select className="max-w-full rounded-lg border border-current bg-[var(--paper-raised)] px-3 py-2"
        value={cohortId} onChange={event => { setDetail(null); setCohortId(event.target.value); }}>
        <option value="">Tất cả</option>
        {data.cohorts.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
      </select>
    </label>
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      {cards.map(card => <SketchCard key={card.title} hover={false} className="space-y-2 p-4">
        <h2 className="font-bold">{card.title}</h2>
        <button type="button" className="focus-ink text-2xl font-extrabold text-[var(--royal)] hover:underline"
          aria-label={`${card.metric.label}: ${card.metric.count}`} onClick={() => setDetail(card.metric)}>{card.metric.count}</button>
        {card.note && <p className="text-xs">{card.note}</p>}
        {card.breakdown?.map(item => <button key={item.label} type="button"
          className="focus-ink flex w-full justify-between gap-2 text-left text-sm hover:underline"
          onClick={() => setDetail(item)}>{item.label} <strong>{item.count}</strong></button>)}
      </SketchCard>)}
    </div>
    <SketchCard hover={false} className="flex flex-wrap items-center justify-between gap-2 p-4">
      <div><h2 className="font-bold">Cần chú ý</h2><p className="text-sm">Chưa đạt trắc nghiệm nội quy hoặc vắng hoạt động hơn {data.inactiveDays} ngày.</p></div>
      <InkButton size="sm" onClick={() => setDetail({ group: "attention", label: "Sinh viên cần chú ý" })}>Xem {data.counts.attention} sinh viên</InkButton>
    </SketchCard>
    <SketchCard hover={false} className="p-4">
      <h2 className="font-bold">Số sinh viên hoạt động theo ngày</h2>
      <p className="mt-1 text-xs font-semibold text-[var(--ink-soft)]">Số sinh viên</p>
      <div className="mt-3 overflow-x-auto">
        <div className="grid min-w-[40rem] grid-cols-[2rem_1fr]">
          <div aria-hidden="true" className="relative mt-5 h-24 text-right text-xs text-[var(--ink-soft)]">
            {ticks.map(tick => <span key={tick} className="absolute right-1 translate-y-1/2 tabular-nums"
              style={{ bottom: `${100*tick/chartMax}%` }}>{tick}</span>)}
          </div>
          <div className="relative flex items-end gap-1">
            <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-5 h-24">
              {ticks.map(tick => <span key={tick} className="absolute inset-x-0 border-t border-current/20"
                style={{ bottom: `${100*tick/chartMax}%` }} />)}
            </div>
            {data.activity.map(point => <button key={point.day} type="button"
            className="focus-ink flex min-w-0 flex-1 flex-col items-center rounded px-1 text-xs hover:bg-[var(--blue-mist)]"
            aria-label={`${formatDay(point.day)} có ${point.total} sinh viên hoạt động`}
            title={`${formatDay(point.day)} · ${point.total} sinh viên`}
            onClick={() => setDetail({ group: "activity", filter: point.day, label: `Sinh viên hoạt động ngày ${formatDay(point.day)}` })}>
              <strong className="h-5">{point.total}</strong>
              <span aria-hidden="true" className="flex h-24 w-full items-end justify-center">
                <span className="relative w-2/3 rounded-t bg-[var(--royal)]" style={{ height: `${100*point.total/chartMax}%` }} />
              </span>
              <span className="my-1">{formatDay(point.day)}</span>
            </button>)}
          </div>
        </div>
      </div>
      <p className="mt-2 text-center text-xs text-[var(--ink-soft)]">Ngày theo giờ Việt Nam · Số sinh viên có hoạt động</p>
    </SketchCard>
    <ReportSuggestionButton />
    {detail && <TrainingDetailDialog key={`${detail.group}:${detail.filter ?? ""}`} detail={detail} cohortId={cohortId} onClose={() => setDetail(null)} />}
  </section>;
}
