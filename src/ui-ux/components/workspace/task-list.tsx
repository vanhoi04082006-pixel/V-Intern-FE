"use client";

import { useState } from "react";
import { listTasks, statusLabels, taskStatuses, type TaskStatus } from "@/lib/api/work";
import { InkButton } from "@/ui-ux/components/notebook/reveal";
import { InkBadge, SketchCard, formatDateVN } from "@/ui-ux/components/notebook/ui";
import { EmptyState, PencilLines, SectionError, SketchInput, StaffPageHeader } from "@/ui-ux/components/staff/staff-kit";
import { useApi } from "@/ui-ux/lib/use-api";
import { listOpSessions, listSessionMembers } from "@/ui-ux/lib/api/operations";
import { listSprints } from "@/ui-ux/lib/api/instructor";
import { InkLink, selectStyle } from "./live-actions";

export function TaskList({ role, grading = false, sprintId }: { role: "intern" | "instructor" | "admin"; grading?: boolean; sprintId?: string }) {
  const [page, setPage] = useState(1);
  const [filter, setFilter] = useState<TaskStatus | "">(grading ? "review" : "");
  const [draft, setDraft] = useState("");
  const [query, setQuery] = useState("");
  const [sessionId, setSessionId] = useState("");
  const [sprintChoice, setSprintChoice] = useState("");
  const [assigneeId, setAssigneeId] = useState("");
  const sessions = useApi(() => grading ? listOpSessions({ pageSize: 100 }).then(response => response.items) : Promise.resolve([]), [grading]);
  const sessionSprints = useApi(() => grading && sessionId ? listSprints(sessionId) : Promise.resolve([]), [grading, sessionId]);
  const members = useApi(() => grading && sessionId ? listSessionMembers(sessionId) : Promise.resolve([]), [grading, sessionId]);
  const tasks = useApi(() => {
    const params = new URLSearchParams({ page: String(page), pageSize: "12" });
    if (role === "intern") params.set("mine", "true");
    if (sprintId || sprintChoice) params.set("sprintId", sprintId ?? sprintChoice);
    if (sessionId) params.set("sessionId", sessionId);
    if (assigneeId) params.set("assigneeId", assigneeId);
    if (filter) params.set("status", filter);
    if (query) params.set("search", query);
    return listTasks(params);
  }, [role, page, filter, query, sprintId, sprintChoice, sessionId, assigneeId]);

  const rows = tasks.data?.items ?? [];
  return <div className="space-y-5">
    <StaffPageHeader eyebrow={role === "intern" ? "Không gian làm việc" : "Theo dõi thực tập"} title={role === "admin" ? "Nhiệm vụ và bài nộp" : grading ? "Chấm bài" : "Công việc"} sub={grading ? "Mở nhiệm vụ để đối chiếu bài nộp và xác nhận điểm." : undefined} />
    <form data-slot="collection-toolbar" className="flex flex-wrap items-end gap-3" onSubmit={(e) => { e.preventDefault(); setQuery(draft.trim()); setPage(1); }}>
      <label className="flex min-w-48 flex-1 flex-col gap-2 text-sm font-semibold">Tìm công việc<SketchInput value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="Tên hoặc mã nhiệm vụ" /></label>
      {grading && <>
        <label className="grid min-w-0 gap-2 text-sm font-semibold">Phiên<select className={selectStyle} value={sessionId} onChange={event => { setSessionId(event.target.value); setSprintChoice(""); setAssigneeId(""); setPage(1); }}>
          <option value="">Tất cả phiên</option>{sessions.data?.map(session => <option value={session.id} key={session.id}>{session.name}</option>)}
        </select></label>
        <label className="grid min-w-0 gap-2 text-sm font-semibold">Sprint<select className={selectStyle} value={sprintChoice} disabled={!sessionId} onChange={event => { setSprintChoice(event.target.value); setPage(1); }}>
          <option value="">Tất cả sprint</option>{sessionSprints.data?.map(sprint => <option value={sprint.id} key={sprint.id}>{sprint.name}</option>)}
        </select></label>
        <label className="grid min-w-0 gap-2 text-sm font-semibold">Sinh viên<select className={selectStyle} value={assigneeId} disabled={!sessionId} onChange={event => { setAssigneeId(event.target.value); setPage(1); }}>
          <option value="">Tất cả sinh viên</option>{members.data?.map(member => <option key={member.userId} value={member.userId}>{member.displayName}</option>)}
        </select></label>
      </>}
      <label className="flex flex-col gap-2 text-sm font-semibold">Trạng thái<select className={selectStyle} value={filter} onChange={(e) => { setFilter(e.target.value as TaskStatus | ""); setPage(1); }}>
        <option value="">Tất cả</option>{taskStatuses.map(status => <option key={status} value={status}>{statusLabels[status]}</option>)}
      </select></label>
      <InkButton type="submit" variant="royal" size="md">Tìm</InkButton>
    </form>
    {(sessions.error || sessionSprints.error || members.error) && <SectionError message={sessions.error ?? sessionSprints.error ?? members.error ?? ""} onRetry={() => { sessions.reload(); sessionSprints.reload(); members.reload(); }} />}
    {tasks.loading ? <PencilLines /> : tasks.error ? <SectionError message={tasks.error} onRetry={tasks.reload} /> : !rows.length ? <EmptyState title="Chưa có công việc" note="Thử đổi bộ lọc hoặc quay lại sau khi có phân công." /> : <>
      <div className="grid gap-4 md:grid-cols-2">{rows.map(task => <SketchCard key={task.id} hover={false} className="space-y-3 p-4">
        <div className="flex flex-wrap items-center gap-2"><span className="font-mono text-xs font-semibold">{task.code}</span><InkBadge tone={task.status === "done" ? "green" : "blue"}>{statusLabels[task.status]}</InkBadge></div>
        <h2 className="break-words text-lg font-bold">{task.title}</h2>
        <p className="text-sm text-[var(--ink-soft)]">{task.progress}%{task.dueDate ? ` · Hạn ${formatDateVN(task.dueDate)}` : ""}</p>
        <InkLink href={`/${role}/${role === "intern" ? "work" : "tasks"}/${task.id}`}>{grading ? "Xem bài nộp" : `Mở ${task.code}`}</InkLink>
      </SketchCard>)}</div>
      <nav className="flex items-center gap-3" aria-label="Trang công việc">
        <InkButton variant="outline" size="sm" disabled={page === 1} onClick={() => setPage(page - 1)}>Trước</InkButton>
        <span>Trang {page} · {tasks.data?.total} nhiệm vụ</span>
        <InkButton variant="outline" size="sm" disabled={(tasks.data?.total ?? 0) <= page * 12} onClick={() => setPage(page + 1)}>Sau</InkButton>
      </nav>
    </>}
  </div>;
}
