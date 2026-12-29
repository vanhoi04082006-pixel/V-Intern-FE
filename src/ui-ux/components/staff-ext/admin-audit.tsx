"use client";

import { useState } from "react";
import { VHistory } from "@/ui-ux/components/icons/v-icons";
import { InkButton } from "@/ui-ux/components/notebook/reveal";
import { SketchCard, formatDateTimeVN } from "@/ui-ux/components/notebook/ui";
import { listActivityEvents, listAuditLogs } from "@/ui-ux/lib/api/system";
import { useApi } from "@/ui-ux/lib/use-api";
import { ChipGroup, SectionError, SketchInput, StaffPageHeader } from "../staff/staff-kit";

const actions: Record<string, string> = {
  "auth.login": "Đăng nhập",
  "auth.logout": "Đăng xuất",
  "user.created": "Thêm người dùng",
  "user.updated": "Cập nhật người dùng",
  "user.locked": "Khóa tài khoản",
  "user.unlocked": "Mở khóa tài khoản",
  "settings.updated": "Cập nhật cấu hình",
  "settings.created": "Thêm cấu hình",
  "orientation.published": "Công bố nội quy và bài kiểm tra",
  "ai.source.saved": "Lưu lựa chọn dịch vụ AI",
  "submission.create": "Nộp bài",
  "submission.withdraw": "Rút bài để chỉnh sửa",
  "task.status_changed": "Đổi trạng thái công việc",
  "task.progress_updated": "Cập nhật tiến độ công việc",
  "interview.submitted": "Nộp bài phỏng vấn",
  "interview.meeting.answer_confirmed": "Gửi câu trả lời phỏng vấn",
};

const areas: Record<string, string> = {
  auth: "Đăng nhập và tài khoản", user: "Người dùng", users: "Người dùng", group: "Nhóm người dùng",
  settings: "Cấu hình hệ thống", system: "Hệ thống", project: "Dự án", session: "Phiên thực tập",
  task: "Công việc", submission: "Bài nộp", recruitment: "Tuyển dụng", interview: "Phỏng vấn",
  ai: "Dịch vụ AI", certificate: "Chứng nhận", assignment: "Phân công", kpi: "KPI", github: "GitHub",
  orientation: "Nội quy và bài kiểm tra",
};

const searchKey = (value: string) => value.toLowerCase().normalize("NFD").replace(/\p{M}+/gu, "").replace(/đ/g, "d").trim();

function toSearchQuery(text: string) {
  const key = searchKey(text);
  return Object.entries(actions).find(([, label]) => searchKey(label) === key)?.[0]
    ?? Object.entries(areas).find(([, label]) => searchKey(label) === key)?.[0]
    ?? text.trim();
}

const actionFallback = (action: string) => {
  const [area] = action.split(".");
  return areas[area] ? `Cập nhật · ${areas[area]}` : "Hoạt động hệ thống";
};

export default function AdminAudit({ initialTab = "logs" }: { initialTab?: "logs" | "activity" } = {}) {
  const [tab, setTab] = useState(initialTab);
  const [page, setPage] = useState(1);
  const [input, setInput] = useState("");
  const [search, setSearch] = useState("");
  const audit = useApi(() => tab === "logs" ? listAuditLogs({ page, search }) : Promise.resolve(null), [tab, page, search]);
  const activity = useApi(() => tab === "activity" ? listActivityEvents({ page, search }) : Promise.resolve(null), [tab, page, search]);
  const chosen = tab === "logs" ? audit : activity;
  const entries = tab === "logs" ? audit.data?.items.map(item => ({
    ...item, who: item.actorName, context: null, area: item.action.split(".")[0],
  })) : activity.data?.items.map(item => ({
    ...item, who: item.displayName, context: item.summary, area: item.module,
    ip: null, userAgent: null, detail: null,
  }));

  return <div className="space-y-4">
    <StaffPageHeader eyebrow="Quản trị · vận hành" title="Nhật ký hệ thống" icon={VHistory}
      sub="Tra cứu ai đã thực hiện thao tác nào và vào lúc nào." />
    <SketchCard hover={false} className="space-y-4 p-4">
      <ChipGroup ariaLabel="Loại nhật ký" value={tab} onChange={value => { setTab(value); setPage(1); }}
        options={[{ value: "logs", label: "Thao tác đã ghi nhận" }, { value: "activity", label: "Hoạt động gần đây" }]} />
      <form className="flex flex-wrap items-end gap-2" onSubmit={event => { event.preventDefault(); setPage(1); setSearch(toSearchQuery(input)); }}>
        <label className="grid min-w-0 flex-1 gap-1 text-sm font-semibold">Tìm trong nhật ký
          <SketchInput value={input} onChange={event => setInput(event.target.value)} maxLength={120}
            placeholder="Ví dụ: Đăng nhập, Người dùng" />
        </label>
        <InkButton size="sm" type="submit">Tìm kiếm</InkButton>
        <InkButton size="sm" variant="outline" type="button" onClick={chosen.reload}>Tải lại</InkButton>
      </form>
    </SketchCard>
    {chosen.loading ? <p role="status">Đang tải nhật ký…</p> : chosen.error ? <SectionError message={chosen.error} onRetry={chosen.reload} /> :
      <SketchCard hover={false} className="p-4">
        {!entries?.length ? <p>Không tìm thấy bản ghi phù hợp.</p> : <ul className="divide-y divide-[var(--ink)]/20">
          {entries.map(entry => <li key={entry.id} className="space-y-2 py-3">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <p className="font-bold">{entry.context || actions[entry.action] || actionFallback(entry.action)}</p>
              {entry.createdAt && <time dateTime={entry.createdAt} className="text-xs text-[var(--ink-soft)]">{formatDateTimeVN(entry.createdAt)}</time>}
            </div>
            <p className="text-sm text-[var(--ink-soft)]">{entry.who ?? (entry.actorId ? "Tài khoản được ghi nhận" : "Hệ thống")}
              {areas[entry.area] && ` · ${areas[entry.area]}`}</p>
            <details className="text-sm">
              <summary className="focus-ink w-fit cursor-pointer rounded font-semibold">Thông tin kỹ thuật</summary>
              <dl className="mt-2 space-y-1 rounded-lg bg-[var(--paper)] p-3">
                {[
                  ["Mã thao tác", entry.action], ["Mã tài khoản", entry.actorId],
                  ["Loại đối tượng", entry.targetType], ["Mã đối tượng", entry.targetId],
                  ["Địa chỉ mạng", entry.ip], ["Trình duyệt", entry.userAgent], ["Dữ liệu kèm theo", entry.detail],
                ].filter(([, value]) => value).map(([label, value]) => <div key={label}>
                  <dt className="font-semibold">{label}</dt><dd className="wrap-anywhere text-xs">{value}</dd>
                </div>)}
              </dl>
            </details>
          </li>)}
        </ul>}
        {chosen.data && chosen.data.totalPages > 1 && <nav aria-label="Trang nhật ký" className="mt-3 flex items-center gap-2 border-t border-[var(--ink)]/20 pt-3">
          <InkButton size="sm" variant="outline" disabled={page === 1} onClick={() => setPage(page - 1)}>Trang trước</InkButton>
          <span className="text-sm">Trang {page}/{chosen.data.totalPages}</span>
          <InkButton size="sm" variant="outline" disabled={page >= chosen.data.totalPages} onClick={() => setPage(page + 1)}>Trang sau</InkButton>
        </nav>}
      </SketchCard>}
  </div>;
}
