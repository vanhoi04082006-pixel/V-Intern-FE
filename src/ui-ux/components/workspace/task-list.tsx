"use client";

import { useState } from "react";
import { listTasks, statusLabels, taskStatuses, type TaskStatus } from "@/lib/api/work";
import { InkButton } from "@/ui-ux/components/notebook/reveal";
import { InkBadge, SketchCard, formatDateVN } from "@/ui-ux/components/notebook/ui";
import { EmptyState, PencilLines, SectionError, SketchInput, StaffPageHeader } from "@/ui-ux/components/staff/staff-kit";
import { useApi } from "@/ui-ux/lib/use-api";
import { InkLink, selectStyle } from "./live-actions";

export function TaskList({ role, grading = false, sprintId }: { role: "intern" | "instructor" | "admin"; grading?: boolean; sprintId?: string }) {
  const [page, setPage] = useState(1);
  const [filter, setFilter] = useState<TaskStatus | "">(grading ? "review" : "");
  const [draft, setDraft] = useState("");
  const [query, setQuery] = useState("");
  const tasks = useApi(() => {
    const params = new URLSearchParams({ page: String(page), pageSize: "12" });
    if (role === "intern") params.set("mine", "true");
    if (sprintId) params.set("sprintId", sprintId);
    if (filter) params.set("status", filter);
    if (query) params.set("search", query);
    return listTasks(params);
  }, [role, page, filter, query, sprintId]);

  const rows = tasks.data?.items ?? [];
  return <div className="space-y-5">
    <StaffPageHeader eyebrow={role === "intern" ? "Không gian làm việc" : "Theo dõi thực tập"} title={grading ? "Chấm bài" : "Công việc"} sub={grading ? "Mở nhiệm vụ để đối chiếu bài nộp và xác nhận điểm." : undefined} />
    <form className="flex flex-wrap items-end gap-3" onSubmit={(e) => { e.preventDefault(); setQuery(draft.trim()); setPage(1); }}>
      <label className="flex min-w-48 flex-1 flex-col gap-2 text-sm font-semibold">Tìm công việc<SketchInput value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="Tên hoặc mã nhiệm vụ" /></label>
      <label className="flex flex-col gap-2 text-sm font-semibold">Trạng thái<select className={selectStyle} value={filter} onChange={(e) => { setFilter(e.target.value as TaskStatus | ""); setPage(1); }}>
        <option value="">Tất cả</option>{taskStatuses.map(status => <option key={status} value={status}>{statusLabels[status]}</option>)}
      </select></label>
      <InkButton type="submit" variant="royal" size="md">Tìm</InkButton>
    </form>
    {tasks.loading ? <PencilLines /> : tasks.error ? <SectionError message={tasks.error} onRetry={tasks.reload} /> : !rows.length ? <EmptyState title="Chưa có công việc" note="Thử đổi bộ lọc hoặc quay lại sau khi có phân công." /> : <>
      <div className="grid gap-4 md:grid-cols-2">{rows.map(task => <SketchCard key={task.id} hover={false} className="space-y-3 p-4">
        <div className="flex flex-wrap items-center gap-2"><span className="font-mono text-xs font-semibold">{task.code}</span><InkBadge tone={task.status === "done" ? "green" : "blue"}>{statusLabels[task.status]}</InkBadge></div>
        <h2 className="break-words text-lg font-bold">{task.title}</h2>
        <p className="text-sm text-[var(--ink-soft)]">{task.progress}%{task.dueDate ? ` · Hạn ${formatDateVN(task.dueDate)}` : ""}</p>
        <InkLink href={`/${role}/${role === "intern" ? "work" : "tasks"}/${task.id}`}>Mở {task.code}</InkLink>
      </SketchCard>)}</div>
      <nav className="flex items-center gap-3" aria-label="Trang công việc">
        <InkButton variant="outline" size="sm" disabled={page === 1} onClick={() => setPage(page - 1)}>Trước</InkButton>
        <span>Trang {page} · {tasks.data?.total} nhiệm vụ</span>
        <InkButton variant="outline" size="sm" disabled={(tasks.data?.total ?? 0) <= page * 12} onClick={() => setPage(page + 1)}>Sau</InkButton>
      </nav>
    </>}
  </div>;
}
