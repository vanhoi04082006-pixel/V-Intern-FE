"use client";

import { useState } from "react";
import { SystemIcon, type SystemIconName } from "@/ui-ux/components/icons/system-icons";
import { InkBadge, SketchCard, formatDateTimeVN } from "@/ui-ux/components/notebook/ui";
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

const reviewable = (task: SessionWorkTask) => task.submissionStatus === "submitted" && task.aiStatus === "awaiting_instructor";
function scoreFor(task: SessionWorkTask): number | null {
  if (!task.headSha || !task.submissionStatus || task.submissionStatus === "withdrawn" ||
      !["awaiting_instructor", "needs_changes"].includes(task.aiStatus ?? "")) return null;
  return task.aiScore !== null && task.aiScore >= 0 && task.aiScore <= 100 ? task.aiScore : null;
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

export default function InstructorOverview() {
  const [opened, setOpened] = useState<Tile | null>(null);
  const [sessionChoice, setSessionChoice] = useState<string | null>(null);
  const [sprintChoice, setSprintChoice] = useState<string | null>(null);
  const sessions = useApi(teachingSessions);
  const rows = sessions.data ?? [];
  const live = rows.filter(row => row.status === "active");
  const active = sessionChoice === null && live.length === 1 ? live[0] : rows.find(item => item.id === sessionChoice);
  const sprints = useApi(() => active ? listSprints(active.id) : Promise.resolve([]), [active?.id]);
  const sprintRows = sprints.data ?? [];
  const sprint = sprintChoice === null && sprintRows.length === 1 ? sprintRows[0] : sprintRows.find(item => item.id === sprintChoice);
  const board = useApi(() => sprint ? getSprintBoard(sprint.id) : Promise.resolve(null), [sprint?.id]);
  const scoped = useApi(() => active && sprint ? sessionWork(active.id, { sprintId: sprint.id }) : Promise.resolve([]), [active?.id, sprint?.id]);
  const people = useApi(async () => {
    const result = [];
    for (const session of live) {
      const members = await listSessionMembers(session.id);
      result.push(...members.filter(person => person.assignmentStatus === "active").map(person => ({ ...person, session })));
    }
    return result;
  }, [sessions.data]);
  const queue = useApi(async () => {
    const result = [];
    for (const session of rows) {
      const tasks = await sessionWork(session.id, { status: "review" });
      result.push(...tasks.filter(reviewable).map(task => ({ ...task, session })));
    }
    return result;
  }, [sessions.data]);
  const taskCount = board.data?.columns.reduce((sum, column) => sum + column.tasks.length, 0) ?? 0;
  const doneCount = board.data?.columns.find(column => column.key === "done")?.tasks.length ?? 0;
  const scored = (scoped.data ?? []).flatMap(item => { const score = scoreFor(item); return score === null ? [] : [score]; });
  const scopeLabel = active && sprint ? `${active.code} · ${sprint.name}` : "Chọn phiên và sprint";
  const heading = tiles.find(tile => tile[0] === opened)?.[1];
  const values: Record<Tile, [string | number, string]> = {
    sessions: [sessions.data ? `${live.length}/${rows.length}` : "—", "Đang chạy / tổng phiên phụ trách"],
    people: [people.data && sessions.data ? new Set(people.data.map(item => item.userId.toLowerCase())).size : "—", "Trong các phiên đang chạy"],
    progress: [board.data && taskCount ? `${doneCount}/${taskCount}` : "—", board.data && taskCount ? `${scopeLabel} · ${Math.round(doneCount / taskCount * 100)}% hoàn thành` : sprint ? `${scopeLabel} · ${board.loading ? "Đang tải" : "Chưa có nhiệm vụ"}` : scopeLabel],
    scores: [scored.length ? `${(scored.reduce((sum, score) => sum + score, 0) / scored.length).toFixed(1)}/100` : "—", sprint ? `${scopeLabel} · ${scored.length ? `${scored.length} bài có điểm` : "Chưa có điểm hợp lệ"}` : scopeLabel],
    review: [queue.data && sessions.data ? queue.data.length : "—", "Đủ điều kiện chờ giảng viên duyệt"],
  };
  return <div className="space-y-5">
    <StaffPageHeader eyebrow="Giảng viên" title="Tổng quan giảng dạy"
      actions={<InkButton variant="outline" onClick={() => { sessions.reload(); people.reload(); queue.reload(); board.reload(); scoped.reload(); }}>Làm mới</InkButton>} />
    {sessions.error && <SectionError message={sessions.error} onRetry={sessions.reload} />}
    <div className="grid grid-cols-1 gap-4 min-[440px]:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-5">
      {tiles.map(([id, label, icon]) => <button type="button" key={id} onClick={() => setOpened(id)}
        className="sketch-card sketch-card-hover focus-ink flex min-h-28 cursor-pointer items-center gap-3 p-4 text-left">
        <span className="grid size-11 shrink-0 place-items-center rounded-xl border-2 border-[var(--ink)] bg-[var(--blue-mist)] text-[var(--royal)]"><SystemIcon name={icon} size={22} /></span>
        <span className="min-w-0"><strong className="block text-2xl tabular-nums">{values[id][0]}</strong><span className="block text-sm font-bold">{label}</span><span className="block text-xs text-[var(--ink-soft)]">{values[id][1]}</span></span>
      </button>)}
    </div>
    <SketchCard hover={false} className="space-y-3 p-4">
      <h2 className="font-extrabold">Phiên đang diễn ra</h2>
      {sessions.loading && <PencilLines rows={2} />}
      {sessions.data && <DetailTable columns={["Mã", "Tên phiên", "Kết thúc", ""]} rows={live.map(item => ({ key: item.id, cells: [item.code, item.name, formatTime(item.endDate), <InkLink key="session" href={`/instructor/sessions/${item.id}`}>Điều phối</InkLink>] }))} />}
    </SketchCard>
    <Dialog open={!!opened} onOpenChange={value => { if (!value) setOpened(null); }}>
      <DialogContent className="max-h-[85dvh] overflow-y-auto sm:max-w-4xl">
        <DialogHeader><DialogTitle>{heading}</DialogTitle><DialogDescription>{opened ? values[opened][1] : ""}</DialogDescription></DialogHeader>
        {opened === "sessions" && <DetailTable columns={["Mã", "Tên phiên", "Trạng thái", "Khung thời gian", ""]} rows={rows.map(item => ({ key: item.id, cells: [item.code, item.name, statusLabels[item.status], `${formatTime(item.startDate)} – ${formatTime(item.endDate)}`, <InkLink key="session" href={`/instructor/sessions/${item.id}`}>Điều phối</InkLink>] }))} />}
        {opened === "people" && (people.error ? <SectionError message={people.error} onRetry={people.reload} /> : people.loading ? <PencilLines /> :
          <DetailTable columns={["Sinh viên", "Phiên", "Vai trò", "Phân công"]} rows={(people.data ?? []).map(item => ({ key: `${item.session.id}/${item.userId}`, cells: [item.displayName, item.session.name, item.role ?? "—", "Đang hướng dẫn"] }))} />)}
        {opened === "review" && (queue.error ? <SectionError message={queue.error} onRetry={queue.reload} /> : queue.loading ? <PencilLines /> :
          <DetailTable columns={["Nhiệm vụ", "Sinh viên", "Phiên", "Sprint", "Đã nộp", ""]} rows={(queue.data ?? []).map(item => ({
            key: item.id, cells: [item.title, people.data?.find(person => person.userId.toLowerCase() === item.assigneeId?.toLowerCase())?.displayName ?? "Xem trong bài nộp",
              item.session.name, item.sprintName ?? "—", formatTime(item.submittedAt), <InkLink key="submission" href={`/instructor/tasks/${item.id}`}>Xem bài nộp</InkLink>],
          }))} />)}
        {(opened === "progress" || opened === "scores") && <>
          <div className="grid max-w-lg gap-2">
            <label className="grid gap-1 text-sm font-bold">Chọn phiên<select className={selectStyle} value={active?.id ?? ""} onChange={event => { setSessionChoice(event.target.value); setSprintChoice(null); }}>
              <option value="">Chọn phiên</option>{rows.map(item => <option value={item.id} key={item.id}>{item.code} · {item.name}</option>)}
            </select></label>
            <label className="grid gap-1 text-sm font-bold">Chọn sprint<select className={selectStyle} disabled={!sprintRows.length} value={sprint?.id ?? ""} onChange={event => setSprintChoice(event.target.value)}>
              <option value="">{active && !sprints.loading && !sprintRows.length ? "Phiên chưa có sprint" : "Chọn sprint"}</option>
              {sprintRows.map(item => <option value={item.id} key={item.id}>{item.name}</option>)}
            </select></label>
          </div>
          {sprints.error && <SectionError message={sprints.error} onRetry={sprints.reload} />}
          {active && sprint && opened === "progress" && (board.error ? <SectionError message={board.error} onRetry={board.reload} /> : board.loading ? <PencilLines /> : <>
            <p className="text-sm">{formatTime(sprint.startsAt)} – {formatTime(sprint.endsAt)} · {doneCount}/{taskCount} hoàn thành</p>
            <DetailTable columns={["Mã", "Công việc", "Sinh viên", "Trạng thái"]} rows={(board.data?.columns ?? []).flatMap(column => column.tasks.map(task => ({ key: task.id, cells: [task.code, task.title, task.assignee, statusLabels[task.status] ?? column.label] })))} />
            <div><InkLink href={`/#/instructor/sprints/board/${active.id}/${sprint.id}`}>Mở bảng sprint</InkLink></div>
          </>)}
          {sprint && opened === "scores" && (scoped.error ? <SectionError message={scoped.error} onRetry={scoped.reload} /> : scoped.loading ? <PencilLines /> :
            <DetailTable columns={["Bài nộp", "Mã phiên bản", "Điểm sơ bộ", "Tình trạng", "Điểm chính thức"]} rows={(scoped.data ?? []).filter(task => task.submissionId).map(task => ({
              key: task.id, cells: [<InkLink key="submission" href={`/instructor/tasks/${task.id}`}>{task.title}</InkLink>, task.headSha?.slice(0, 8) ?? "—",
                scoreFor(task) === null ? "—" : `${scoreFor(task)}/100`, <InkBadge key="status" tone="neutral">{task.submissionStatus === "approved" ? "Đã duyệt" : reviewStatus[task.aiStatus ?? ""] ?? statusLabels[task.submissionStatus ?? ""] ?? "Chưa có kết quả chấm"}</InkBadge>,
                task.instructorScore ?? "—"],
            }))} />)}
        </>}
      </DialogContent>
    </Dialog>
  </div>;
}
