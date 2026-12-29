"use client";

import { useRef, useState } from "react";
import { listTasks, type Task } from "@/lib/api/work";
import { SystemIcon, type SystemIconName } from "@/ui-ux/components/icons/system-icons";
import { InkBadge, formatDateVN, formatDateTimeVN } from "@/ui-ux/components/notebook/ui";
import { InkButton } from "@/ui-ux/components/notebook/reveal";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/ui-ux/components/ui/dialog";
import { InkLink, selectStyle } from "@/ui-ux/components/workspace/live-actions";
import { getSprintBoard, listSprints } from "@/ui-ux/lib/api/instructor";
import { getSessionWorkPage, listOpSessions, listSessionMembers, type SessionListItem, type SessionWorkTask } from "@/ui-ux/lib/api/operations";
import { useApi } from "@/ui-ux/lib/use-api";
import { PencilLines, SectionError, StaffPageHeader } from "./staff-kit";

const statusLabels: Record<string, string> = {
  active: "Đang chạy", upcoming: "Sắp diễn ra", ending: "Đang tổng kết", completed: "Hoàn thành", cancelled: "Đã hủy",
  todo: "Cần làm", doing: "Đang làm", review: "Chờ duyệt", done: "Hoàn thành",
  submitted: "Đã nộp", approved: "Đã duyệt", rework: "Cần sửa", ai_rework: "Cần sửa", withdrawn: "Đã rút",
};
const reviewStatus: Record<string, string> = {
  awaiting_instructor: "Chờ giảng viên duyệt", needs_changes: "Cần sửa", inconclusive: "Chưa đủ bằng chứng",
  queued: "Chờ chấm", running: "Đang chấm", failed: "Chấm gặp lỗi",
};
const formatTime = (date: string | null) => date ? formatDateTimeVN(date) : "—";
const formatDate = (date: string | null) => date ? formatDateVN(date) : "—";
const workColumns = ["todo", "doing", "review", "done"] as const;

async function teachingSessions() {
  const sessions: SessionListItem[] = [];
  for (let page = 1; ; page++) {
    const result = await listOpSessions({ page, pageSize: 50 });
    sessions.push(...result.items);
    if (page >= result.totalPages) return sessions;
  }
}

async function sessionWork(sessionId: string, filters: Parameters<typeof getSessionWorkPage>[2]) {
  const items: SessionWorkTask[] = [];
  for (let page = 1; ; page++) {
    const result = await getSessionWorkPage(sessionId, page, filters);
    items.push(...result.items);
    if (page >= result.totalPages) return items;
  }
}

function scoreFor(task: SessionWorkTask): number | null {
  if (!task.headSha || !task.submissionStatus || task.submissionStatus === "withdrawn" ||
      !["awaiting_instructor", "needs_changes"].includes(task.aiStatus ?? "")) return null;
  return task.aiScore !== null && task.aiScore >= 0 && task.aiScore <= 100 ? task.aiScore : null;
}

async function teachingQueue() {
  const tasks: Task[] = [];
  for (let page = 1; ; page++) {
    const result = await listTasks(new URLSearchParams({ reviewStage: "ready", page: String(page), pageSize: "50" }));
    tasks.push(...result.items);
    if (tasks.length >= result.total || !result.items.length) break;
  }
  return tasks.sort((a, b) => (a.review?.submittedAt ?? "").localeCompare(b.review?.submittedAt ?? ""));
}

const tiles = [
  ["sessions", "Phiên đang diễn ra", "sessions"], ["people", "Sinh viên đang hướng dẫn", "users"],
  ["progress", "Tiến độ sprint", "performance"], ["scores", "Điểm chấm sơ bộ trung bình", "ai"], ["review", "Bài chờ duyệt", "tasks"],
] as const satisfies readonly (readonly [string, string, SystemIconName])[];
type Tile = (typeof tiles)[number][0];

function DetailTable({ columns, rows }: { columns: string[]; rows: { key: string; cells: React.ReactNode[] }[] }) {
  return rows.length ? <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Danh sách chi tiết">
    <table className="ink-table min-w-[560px]">
      <thead><tr>{columns.map(column => <th scope="col" key={column}>{column}</th>)}</tr></thead>
      <tbody>{rows.map(row => <tr key={row.key}>{row.cells.map((cell, index) => <td key={index}>{cell}</td>)}</tr>)}</tbody>
    </table>
  </div> : <p className="py-4 text-sm">Chưa có dữ liệu trong phạm vi này.</p>;
}

export default function InstructorOverview({ initialSessionId, initialSprintId }: { initialSessionId?: string; initialSprintId?: string } = {}) {
  const [opened, setOpened] = useState<Tile | null>(null);
  const tileTrigger = useRef<HTMLButtonElement | null>(null);
  const [sessionChoice, setSessionChoice] = useState<string | null>(initialSessionId ?? null);
  const [sprintChoice, setSprintChoice] = useState<string | null>(initialSprintId ?? null);
  const sessions = useApi(teachingSessions);
  const rows = sessions.data ?? [];
  const live = rows.filter(row => row.status === "active");
  const active = rows.find(item => item.id.toLowerCase() === sessionChoice?.toLowerCase()) ?? (sessionChoice !== "" ? live[0] : undefined);
  const sprints = useApi(() => active ? listSprints(active.id) : Promise.resolve([]), [active?.id]);
  const sprintRows = sprints.data ?? [];
  const sprint = sprintRows.find(item => item.id.toLowerCase() === sprintChoice?.toLowerCase()) ?? (sprintChoice !== "" && sprintRows.length === 1 ? sprintRows[0] : undefined);
  const board = useApi(() => sprint ? getSprintBoard(sprint.id) : Promise.resolve(null), [sprint?.id]);
  const scoped = useApi(() => active && sprint ? sessionWork(active.id, { sprintId: sprint.id }) : Promise.resolve([]), [active?.id, sprint?.id]);
  const showScopeMembers = opened === "scores" || opened === "progress";
  const scopeMembers = useApi(() => active && showScopeMembers ? listSessionMembers(active.id) : Promise.resolve([]), [active?.id, showScopeMembers]);
  const people = useApi(async () => {
    const result = [];
    for (const session of live) {
      const members = await listSessionMembers(session.id);
      result.push(...members.filter(person => person.assignmentStatus === "active").map(person => ({ ...person, session })));
    }
    return result;
  }, [sessions.data]);
  const queue = useApi(teachingQueue);
  const taskCount = board.data?.columns.reduce((sum, column) => sum + column.count, 0) ?? 0;
  const doneCount = board.data?.columns.find(column => column.key === "done")?.count ?? 0;
  const columnCounts = new Map(board.data?.columns.map(column => [column.key, column.count]));
  const scopeNames = new Map(scopeMembers.data?.map(member => [member.userId.toLowerCase(), member.displayName]));
  const studentName = (id: string | null) => id ? scopeNames.get(id.toLowerCase()) ?? (scopeMembers.loading ? "Đang tải…" : "—") : "Chưa phân công";
  const percent = taskCount ? Math.round(doneCount / taskCount * 100) : 0;
  const scored = (scoped.data ?? []).flatMap(item => { const score = scoreFor(item); return score === null ? [] : [score]; });
  const average = scored.length ? new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 1 }).format(scored.reduce((sum, score) => sum + score, 0) / scored.length) : null;
  const scopeLabel = active && sprint ? `${active.code} · ${sprint.name}` : "Chọn phiên và sprint";
  const heading = tiles.find(tile => tile[0] === opened)?.[1];
  const values: Record<Tile, [string | number, string]> = {
    sessions: [sessions.data ? `${live.length}/${rows.length}` : "—", "Đang chạy / tổng phiên phụ trách"],
    people: [people.data && sessions.data ? new Set(people.data.map(item => item.userId.toLowerCase())).size : "—", "Trong các phiên đang chạy"],
    progress: [board.data && taskCount ? `${doneCount}/${taskCount}` : "—", board.data && taskCount ? `${scopeLabel} · ${percent}% hoàn thành` : sprint ? `${scopeLabel} · ${board.loading ? "Đang tải" : board.error ? "Không tải được tiến độ" : "Chưa có nhiệm vụ"}` : scopeLabel],
    scores: [average === null ? "—" : `${average}/100`, sprint ? `${scopeLabel} · ${average !== null ? `${scored.length} bài có điểm` : scoped.loading ? "Đang tải" : scoped.error ? "Không tải được điểm" : "Chưa có dữ liệu"}` : scopeLabel],
    review: [queue.data?.length ?? "—", "Đủ điều kiện chờ giảng viên duyệt"],
  };
  const renderScope = (idPrefix: string) => <div className="instructor-scope-fields">
    <label htmlFor={`${idPrefix}-session`} className="grid gap-1 text-sm font-bold">Chọn phiên
      <select id={`${idPrefix}-session`} aria-label="Chọn phiên" className={selectStyle} disabled={!rows.length} value={active?.id ?? ""} onChange={event => { setSessionChoice(event.target.value); setSprintChoice(null); }}>
        <option value="">Chọn phiên</option>{rows.map(item => <option value={item.id} key={item.id}>{item.code} · {item.name}</option>)}
      </select>
    </label>
    <label htmlFor={`${idPrefix}-sprint`} className="grid gap-1 text-sm font-bold">Chọn sprint
      <select id={`${idPrefix}-sprint`} aria-label="Chọn sprint" className={selectStyle} disabled={!sprintRows.length} value={sprint?.id ?? ""} onChange={event => setSprintChoice(event.target.value)}>
        <option value="">{active && sprints.loading ? "Đang tải sprint…" : active && sprints.error ? "Không tải được sprint" : active && !sprintRows.length ? "Phiên chưa có sprint" : "Chọn sprint"}</option>
        {sprintRows.map(item => <option value={item.id} key={item.id}>{item.name}</option>)}
      </select>
    </label>
  </div>;
  return <div className="instructor-overview space-y-6">
    <StaffPageHeader eyebrow="Giảng viên" title="Tổng quan giảng dạy"
      sub="Theo dõi các phiên phụ trách, tiến độ công việc và bài nộp cần duyệt."
      actions={<InkButton variant="outline" onClick={() => { sessions.reload(); sprints.reload(); board.reload(); scoped.reload(); scopeMembers.reload(); queue.reload(); }}>Làm mới</InkButton>} />
    {sessions.error && <SectionError message={sessions.error} onRetry={sessions.reload} />}
    <section aria-label="Chỉ số giảng dạy" className="instructor-metrics">
      {tiles.map(([id, label, icon]) => <button type="button" key={id} aria-haspopup="dialog" onClick={event => { tileTrigger.current = event.currentTarget; setOpened(id); }}
        className="sketch-card sketch-card-hover focus-ink instructor-metric" data-metric={id}>
        <span className="instructor-metric-icon"><SystemIcon name={icon} size={21} /></span>
        <span className="instructor-metric-value">{values[id][0]}</span>
        <span className="text-sm font-extrabold">{label}</span>
        <span className="text-xs text-[var(--ink-soft)]">{values[id][1]}</span>
      </button>)}
    </section>
    <div className="instructor-overview-grid">
      <section className="instructor-panel" aria-labelledby="overview-review">
        <div className="instructor-panel-heading"><div><h2 id="overview-review">Bài cần duyệt</h2><p>Ưu tiên bài đã chờ lâu nhất.</p></div><InkLink href="/#/instructor/grading">Mở trang chấm bài</InkLink></div>
        {queue.error ? <SectionError message={queue.error} onRetry={queue.reload} /> : queue.loading ? <PencilLines rows={3} /> : queue.data && (queue.data.length ?
          <ul className="instructor-dashboard-list">{queue.data.slice(0, 4).map(task => <li key={task.id}>
            <div className="min-w-0"><p className="break-words font-bold">{task.title}</p><p className="text-sm text-[var(--ink-soft)]">{[task.review?.studentName, task.review?.sessionName, task.sprint?.name].filter(Boolean).join(" · ")}</p><p className="mt-1 text-xs text-[var(--ink-soft)]">Nộp lúc {formatTime(task.review?.submittedAt ?? null)}</p></div>
            <InkLink href={`/instructor/tasks/${task.id}`}>Xem bài nộp</InkLink>
          </li>)}</ul> : <p className="instructor-empty-note">Chưa có bài đủ điều kiện để duyệt.</p>)}
      </section>
      <section className="instructor-panel" aria-labelledby="overview-sessions">
        <div className="instructor-panel-heading"><div><h2 id="overview-sessions">Phiên đang diễn ra</h2></div><InkLink href="/#/instructor/sessions">Tất cả phiên</InkLink></div>
        {sessions.loading && <PencilLines rows={2} />}
        {sessions.data && (live.length ? <ul className="instructor-dashboard-list">{live.slice(0, 4).map(item => <li key={item.id}>
          <div className="min-w-0"><p className="text-xs font-semibold text-[var(--ink-soft)]">{item.code}</p><p className="break-words font-bold">{item.name}</p><p className="text-xs text-[var(--ink-soft)]">{formatDate(item.startDate)} – {formatDate(item.endDate)}</p></div>
          <InkLink href={`/instructor/sessions/${item.id}`}>Điều phối</InkLink>
        </li>)}</ul> : <p className="instructor-empty-note">Chưa có phiên đang diễn ra trong phạm vi phụ trách.</p>)}
      </section>
    </div>
    <section className="instructor-panel" aria-labelledby="overview-sprint">
      <div className="instructor-panel-heading"><div><h2 id="overview-sprint">Theo dõi theo sprint</h2><p>Phạm vi dùng chung cho tiến độ và điểm chấm sơ bộ ở trên.</p></div>
        {active && sprint && <InkLink href={`/#/instructor/sprints/board/${active.id}/${sprint.id}`}>Mở bảng sprint</InkLink>}
      </div>
      <div className="instructor-overview-grid">
        {renderScope("overview")}
        <div className="instructor-sprint-readout">
          {sprints.error ? <SectionError message={sprints.error} onRetry={sprints.reload} /> : board.error ? <SectionError message={board.error} onRetry={board.reload} /> : board.loading && sprint ? <PencilLines rows={2} /> : !sprint ? <p className="text-sm text-[var(--ink-soft)]">Chọn phiên và sprint để xem công việc.</p> : <>
            <div className="flex flex-wrap justify-between gap-2"><div><h3 className="font-extrabold">{sprint.name}</h3><p className="text-xs text-[var(--ink-soft)]">{active?.code} · {formatDate(sprint.startsAt)} – {formatDate(sprint.endsAt)}</p></div>{taskCount > 0 && <strong className="tabular-nums">{doneCount}/{taskCount} · {percent}%</strong>}</div>
            {taskCount ? <>
              <div className="instructor-task-track" aria-hidden="true">{workColumns.map(key => (columnCounts.get(key) ?? 0) > 0 && <span key={key} data-status={key} style={{ flexGrow: columnCounts.get(key) }} />)}</div>
              <dl className="instructor-task-counts">{workColumns.map(key => <div key={key}><dt>{statusLabels[key]}</dt><dd>{columnCounts.get(key) ?? 0}</dd></div>)}</dl>
            </> : <p className="text-sm text-[var(--ink-soft)]">Sprint này chưa có nhiệm vụ.</p>}
          </>}
        </div>
      </div>
    </section>
    <Dialog open={!!opened} onOpenChange={value => { if (!value) setOpened(null); }}>
      <DialogContent className="max-h-[85dvh] overflow-y-auto sm:max-w-4xl" onCloseAutoFocus={event => { event.preventDefault(); tileTrigger.current?.focus(); }}>
        <DialogHeader><DialogTitle>{heading}</DialogTitle><DialogDescription>{opened ? values[opened][1] : ""}</DialogDescription></DialogHeader>
        {opened === "sessions" && <DetailTable columns={["Mã", "Tên phiên", "Trạng thái", "Khung thời gian", ""]} rows={rows.map(item => ({ key: item.id, cells: [item.code, item.name, statusLabels[item.status], `${formatTime(item.startDate)} – ${formatTime(item.endDate)}`, <InkLink key="session" href={`/instructor/sessions/${item.id}`}>Điều phối</InkLink>] }))} />}
        {opened === "people" && (people.error ? <SectionError message={people.error} onRetry={people.reload} /> : people.loading ? <PencilLines /> :
          <DetailTable columns={["Sinh viên", "Phiên", "Vai trò", "Phân công"]} rows={(people.data ?? []).map(item => ({ key: `${item.session.id}/${item.userId}`, cells: [item.displayName, item.session.name, item.role ?? "—", "Đang hướng dẫn"] }))} />)}
        {opened === "review" && (queue.error ? <SectionError message={queue.error} onRetry={queue.reload} /> : queue.loading ? <PencilLines /> :
          <DetailTable columns={["Nhiệm vụ", "Sinh viên", "Phiên", "Sprint", "Đã nộp", ""]} rows={(queue.data ?? []).map(item => ({
            key: item.id, cells: [item.title, item.review?.studentName ?? "Xem trong bài nộp",
              item.review?.sessionName ?? "—", item.sprint?.name ?? "—", formatTime(item.review?.submittedAt ?? null), <InkLink key="submission" href={`/instructor/tasks/${item.id}`}>Xem bài nộp</InkLink>],
          }))} />)}
        {(opened === "progress" || opened === "scores") && <>
          {renderScope("detail")}
          {sprints.error && <SectionError message={sprints.error} onRetry={sprints.reload} />}
          {active && sprint && opened === "progress" && (board.error ? <SectionError message={board.error} onRetry={board.reload} /> : board.loading ? <PencilLines /> : <>
            <p className="text-sm">{formatTime(sprint.startsAt)} – {formatTime(sprint.endsAt)} · {doneCount}/{taskCount} hoàn thành</p>
            {scoped.error ? <SectionError message={scoped.error} onRetry={scoped.reload} /> : scoped.loading ? <PencilLines /> : <DetailTable columns={["Mã", "Công việc", "Sinh viên", "Trạng thái"]} rows={(scoped.data ?? []).map(task => ({ key: task.id, cells: [task.code, <InkLink key="task" href={`/instructor/tasks/${task.id}`}>{task.title}</InkLink>, studentName(task.assigneeId), statusLabels[task.status ?? ""] ?? "—"] }))} />}
            <div><InkLink href={`/#/instructor/sprints/board/${active.id}/${sprint.id}`}>Mở bảng sprint</InkLink></div>
          </>)}
          {sprint && opened === "scores" && (scoped.error ? <SectionError message={scoped.error} onRetry={scoped.reload} /> : scoped.loading ? <PencilLines /> :
            <DetailTable columns={["Bài nộp", "Sinh viên", "Mã phiên bản", "Điểm sơ bộ", "Tình trạng", "Điểm chính thức"]} rows={(scoped.data ?? []).filter(task => task.submissionId).map(task => ({
              key: task.id, cells: [<InkLink key="submission" href={`/instructor/tasks/${task.id}`}>{task.title}</InkLink>, studentName(task.assigneeId), task.headSha?.slice(0, 8) ?? "—",
                scoreFor(task) === null ? "—" : `${scoreFor(task)}/100`, <InkBadge key="status" tone="neutral">{task.submissionStatus === "approved" ? "Đã duyệt" : reviewStatus[task.aiStatus ?? ""] ?? statusLabels[task.submissionStatus ?? ""] ?? "Chưa có kết quả chấm"}</InkBadge>,
                task.instructorScore ?? "—"],
            }))} />)}
        </>}
      </DialogContent>
    </Dialog>
  </div>;
}
