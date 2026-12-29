"use client";

import { useState } from "react";
import { listTasks, statusLabels, taskStatuses, type Task, type TaskStatus } from "@/lib/api/work";
import { InkButton } from "@/ui-ux/components/notebook/reveal";
import { InkBadge, SketchCard, formatDateVN } from "@/ui-ux/components/notebook/ui";
import { ChipGroup, EmptyState, PencilLines, SectionError, SketchInput, StaffPageHeader } from "@/ui-ux/components/staff/staff-kit";
import { useApi } from "@/ui-ux/lib/use-api";
import { listOpSessions, listSessionMembers } from "@/ui-ux/lib/api/operations";
import { listSprints } from "@/ui-ux/lib/api/instructor";
import { InkLink, selectStyle } from "./live-actions";

const reviewFilters = [{ value: "ready", label: "Chờ duyệt" }, { value: "attention", label: "Đang chấm hoặc cần xử lý" }, { value: "all", label: "Tất cả nhiệm vụ" }] as const;
type ReviewFilter = (typeof reviewFilters)[number]["value"];
const evaluations: Record<string, string> = {
  awaiting_instructor: "Chờ giảng viên duyệt", queued: "Chờ chấm sơ bộ", running: "Đang chấm sơ bộ",
  failed: "Chấm gặp sự cố", inconclusive: "Chưa đủ bằng chứng", needs_changes: "Cần sửa",
};
function gradingStatus(task: Task) {
  switch (task.review?.submissionStatus) {
    case "approved": return { label: "Đã duyệt", tone: "green" } as const;
    case "ai_rework":
    case "rework": return { label: "Đã yêu cầu sửa", tone: "amber" } as const;
    case "withdrawn": return { label: "Đã rút bài", tone: "neutral" } as const;
    case "submitted": return { label: evaluations[task.review.evaluationStatus ?? ""] ?? "Chưa có kết quả chấm", tone: task.review.evaluationStatus === "failed" ? "red" : "blue" } as const;
    default: return { label: "Chưa có bài nộp", tone: "neutral" } as const;
  }
}

export function TaskList({ role, grading = false, sprintId, initialStatus = "" }: { role: "intern" | "instructor" | "admin"; grading?: boolean; sprintId?: string; initialStatus?: TaskStatus | "" }) {
  const [page, setPage] = useState(1);
  const [filter, setFilter] = useState<TaskStatus | "">(initialStatus);
  const [reviewFilter, setReviewFilter] = useState<ReviewFilter>("ready");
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
    if (grading) params.set("reviewStage", reviewFilter);
    if (filter) params.set("status", filter);
    if (query) params.set("search", query);
    return listTasks(params);
  }, [role, grading, reviewFilter, page, filter, query, sprintId, sprintChoice, sessionId, assigneeId]);

  const rows = tasks.data?.items ?? [];
  return <div className="space-y-5">
    <StaffPageHeader eyebrow={role === "intern" ? "Dự án và công việc" : "Theo dõi thực tập"} title={role === "admin" ? "Nhiệm vụ và bài nộp" : grading ? "Chấm bài" : role === "intern" ? "Công việc của tôi" : "Công việc"} sub={grading ? "Đối chiếu bài nộp, kết quả kiểm thử và lưu điểm chính thức cho sinh viên." : role === "intern" ? "Mở nhiệm vụ để xem yêu cầu, nộp bài và đọc phản hồi." : undefined} />
    {grading && <ChipGroup ariaLabel="Lọc giai đoạn chấm bài" options={reviewFilters} value={reviewFilter} onChange={value => { setReviewFilter(value); setFilter(""); setPage(1); }} />}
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
      {(!grading || reviewFilter === "all") && <label className="flex flex-col gap-2 text-sm font-semibold">Trạng thái công việc<select aria-label="Trạng thái công việc" className={selectStyle} value={filter} onChange={(e) => { setFilter(e.target.value as TaskStatus | ""); setPage(1); }}>
        <option value="">Tất cả</option>{taskStatuses.map(status => <option key={status} value={status}>{statusLabels[status]}</option>)}
      </select></label>}
      <InkButton type="submit" variant="royal" size="md">Tìm</InkButton>
    </form>
    {(sessions.error || sessionSprints.error || members.error) && <SectionError message={sessions.error ?? sessionSprints.error ?? members.error ?? ""} onRetry={() => { sessions.reload(); sessionSprints.reload(); members.reload(); }} />}
    {tasks.loading ? <PencilLines /> : tasks.error ? <SectionError message={tasks.error} onRetry={tasks.reload} /> : !rows.length ? <EmptyState title={grading && reviewFilter === "ready" ? "Chưa có bài đủ điều kiện duyệt" : grading && reviewFilter === "attention" ? "Chưa có bài đang chấm hoặc cần xử lý" : "Chưa có công việc"} note="Thử đổi bộ lọc để xem thêm kết quả." /> : <>
      {grading && <h2 className="text-sm font-bold">{tasks.data?.total} {reviewFilter === "all" ? "nhiệm vụ" : "bài nộp"}</h2>}
      <div className="grid gap-4 md:grid-cols-2">{rows.map(task => {
        const stage = grading ? gradingStatus(task) : null;
        return <SketchCard key={task.id} hover={false} className="space-y-3 p-4">
        <div className="flex flex-wrap items-center gap-2"><span className="font-mono text-xs font-semibold">{task.code}</span>{stage ? <InkBadge tone={stage.tone}>{stage.label}</InkBadge> : <InkBadge tone={task.status === "done" ? "green" : "blue"}>{statusLabels[task.status]}</InkBadge>}</div>
        <h2 className="break-words text-lg font-bold">{task.title}</h2>
        {grading ? <dl className="grid gap-1 text-sm">
          <div><dt className="inline font-bold">Sinh viên </dt><dd className="inline break-words text-[var(--ink-soft)]">{task.review?.studentName ?? "Chưa phân công"}</dd></div>
          {task.review?.sessionName && <div><dt className="inline font-bold">Phiên </dt><dd className="inline break-words text-[var(--ink-soft)]">{task.review.sessionName}</dd></div>}
          {task.sprint && <div><dt className="inline font-bold">Sprint </dt><dd className="inline break-words text-[var(--ink-soft)]">{task.sprint.name}</dd></div>}
          {task.review?.submittedAt && <div><dt className="inline font-bold">Ngày nộp </dt><dd className="inline text-[var(--ink-soft)]">{formatDateVN(task.review.submittedAt)}</dd></div>}
        </dl> : <p className="text-sm text-[var(--ink-soft)]">{task.progress}%{task.dueDate ? ` · Hạn ${formatDateVN(task.dueDate)}` : ""}</p>}
        <InkLink href={`/${role}/${role === "intern" ? "work" : "tasks"}/${task.id}`}>{grading && task.review?.submissionStatus ? "Xem bài nộp" : `Mở ${task.code}`}</InkLink>
      </SketchCard>;
      })}</div>
      <nav className="flex items-center gap-3" aria-label="Trang công việc">
        <InkButton variant="outline" size="sm" disabled={page === 1} onClick={() => setPage(page - 1)}>Trước</InkButton>
        <span>Trang {page} · {tasks.data?.total} nhiệm vụ</span>
        <InkButton variant="outline" size="sm" disabled={(tasks.data?.total ?? 0) <= page * 12} onClick={() => setPage(page + 1)}>Sau</InkButton>
      </nav>
    </>}
  </div>;
}
