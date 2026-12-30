"use client";

import { useMemo, useState } from "react";
import { DndContext, DragOverlay, KeyboardSensor, PointerSensor, TouchSensor, closestCorners, useDraggable, useDroppable, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import { toast } from "sonner";
import { getTask, listTasks, priorityLabels, updateOwnTask, type Task, type TaskStatus } from "@/lib/api/work";
import { InkBadge, formatDateVN } from "@/ui-ux/components/notebook/ui";
import { InkButton } from "@/ui-ux/components/notebook/reveal";
import { EmptyState, PencilLines, SectionError, SketchInput, StaffPageHeader } from "@/ui-ux/components/staff/staff-kit";
import { ActionError, InkLink, selectStyle, useLiveAction } from "@/ui-ux/components/workspace/live-actions";
import { useApi } from "@/ui-ux/lib/use-api";
import { useApp } from "@/ui-ux/lib/store";
import { cn } from "@/ui-ux/lib/utils";

const columns = [
  { key: "todo", label: "Cần làm" }, { key: "doing", label: "Đang làm" },
  { key: "review", label: "Đã nộp" }, { key: "done", label: "Hoàn thành" },
] as const;
const evaluationLabels: Record<string, string> = {
  failed: "Chấm gặp sự cố", inconclusive: "Cần kiểm tra bằng chứng", queued: "Đang chờ chấm",
  waiting_ai: "Chờ dịch vụ chấm", running: "Đang chấm", awaiting_instructor: "Chờ giảng viên duyệt",
  needs_changes: "Cần sửa bài",
};

async function loadTasks() {
  const tasks: Task[] = [];
  for (let page = 1; ; page++) {
    const result = await listTasks(new URLSearchParams({ mine: "true", reviewStage: "all", page: String(page), pageSize: "50" }));
    tasks.push(...result.items);
    if (page >= result.totalPages) return tasks;
  }
}

function canEdit(task: Task) {
  return task.workflow?.editable ?? task.sprint?.status === "active";
}

export default function StudentSprint({ initialStatus = "" }: { initialStatus?: TaskStatus | "" } = {}) {
  const source = useApi(loadTasks);
  const navigate = useApp(state => state.navigate);
  const [sprintId, setSprintId] = useState("");
  const [filter, setFilter] = useState<TaskStatus | "">(initialStatus);
  const [search, setSearch] = useState("");
  const [dragged, setDragged] = useState<Task | null>(null);
  const [changingId, setChangingId] = useState<string | null>(null);
  const action = useLiveAction(source.reload);
  const tasks = source.data ?? [];
  const sprints = useMemo(() => [...new Map((source.data ?? []).flatMap(task => task.sprint ? [[task.sprint.id.toLowerCase(), task.sprint] as const] : [])).values()], [source.data]);
  const query = search.trim().toLocaleLowerCase("vi");
  const scoped = tasks.filter(task => (!sprintId || task.sprintId?.toLowerCase() === sprintId.toLowerCase())
    && (!filter || task.status === filter) && (!query || `${task.code} ${task.title}`.toLocaleLowerCase("vi").includes(query)));
  const done = tasks.filter(task => task.status === "done").length;
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 180, tolerance: 8 } }), useSensor(KeyboardSensor));

  function move(task: Task, status: TaskStatus) {
    if (action.busy || status === task.status) return;
    if (!canEdit(task)) { toast.info("Đợt công việc đã đóng hoặc phân công đã kết thúc. Mở nhiệm vụ để xem lịch sử."); return; }
    if (task.status === "doing" && status === "review") {
      toast.info("Kiểm tra bài làm và nhập đường dẫn PR để xác nhận nộp bài.");
      navigate(`work/${task.id}`, `/intern/work/${task.id}`);
      return;
    }
    if (task.status !== "todo" || status !== "doing") {
      toast.info(status === "done" ? "Nhiệm vụ hoàn thành sau khi giảng viên duyệt bài nộp." : "Chuyển việc Cần làm sang Đang làm, rồi mở nhiệm vụ để nộp bài.");
      return;
    }
    if (task.workflow?.blockedBy.length) { toast.error(`Cần hoàn thành và duyệt ${task.workflow.blockedBy.join(", ")} trước khi bắt đầu việc này.`); return; }
    setChangingId(task.id);
    void action.run(async () => {
      const current = await getTask(task.id);
      await updateOwnTask(task.id, { status: "doing", expectedVersion: current.version });
    }, `Đã bắt đầu ${task.code}.`).finally(() => setChangingId(null));
  }

  function drop(event: DragEndEvent) {
    setDragged(null);
    const column = columns.find(item => item.key === event.over?.id);
    const task = tasks.find(item => item.id === event.active.id);
    if (task && column) move(task, column.key);
  }

  return <div className="student-workspace-board space-y-5">
    <StaffPageHeader eyebrow="Dự án và công việc" title="Công việc của tôi" sub="Bắt đầu việc trên bảng, mở nhiệm vụ để nộp bài và theo dõi phản hồi."
      actions={<InkButton variant="outline" disabled={source.loading || action.busy} onClick={source.reload}>Làm mới</InkButton>} />
    <section className="student-board-toolbar" aria-label="Lọc công việc">
      <div className="student-board-summary"><strong>{tasks.length}</strong><span>nhiệm vụ</span><span className="student-board-completed">{done} hoàn thành</span></div>
      <div className="student-board-filters">
        <label className="grid min-w-0 gap-1 text-sm font-bold">Đợt công việc<select aria-label="Đợt công việc" className={selectStyle} value={sprintId} onChange={event => setSprintId(event.target.value)}>
          <option value="">Tất cả đợt · gồm việc đã hoàn thành</option>{sprints.map(sprint => <option key={sprint.id} value={sprint.id}>{sprint.name}{sprint.status === "completed" ? " · Đã kết thúc" : ""}</option>)}
        </select></label>
        <label className="grid min-w-0 gap-1 text-sm font-bold">Trạng thái<select aria-label="Trạng thái công việc" className={selectStyle} value={filter} onChange={event => setFilter(event.target.value as TaskStatus | "")}>
          <option value="">Tất cả trạng thái</option>{columns.map(column => <option key={column.key} value={column.key}>{column.label}</option>)}
        </select></label>
        <label className="grid min-w-0 gap-1 text-sm font-bold">Tìm nhiệm vụ<SketchInput type="search" placeholder="Tên hoặc mã nhiệm vụ" value={search} onChange={event => setSearch(event.target.value)} /></label>
      </div>
      {(sprintId || filter || search) && <div className="flex flex-wrap items-center justify-between gap-2 text-sm"><span>Hiện {scoped.length}/{tasks.length} nhiệm vụ</span><button type="button" className="focus-ink font-bold underline" onClick={() => { setSprintId(""); setFilter(""); setSearch(""); }}>Xóa bộ lọc</button></div>}
    </section>
    <ActionError message={action.error} />
    {source.loading && !source.data ? <PencilLines rows={4} /> : source.error ? <SectionError message={source.error} onRetry={source.reload} /> : !tasks.length ? <EmptyState title="Chưa có nhiệm vụ" note="Công việc sẽ xuất hiện khi giảng viên hoàn tất phân công." /> : <>
      <p className="text-sm text-[var(--ink-soft)]">Dùng tay nắm để kéo thẻ hoặc bấm Bắt đầu. Các việc chờ nhiệm vụ trước có ghi rõ mã cần hoàn thành.</p>
      <DndContext sensors={sensors} collisionDetection={closestCorners} onDragStart={event => setDragged(tasks.find(task => task.id === event.active.id) ?? null)} onDragEnd={drop} onDragCancel={() => setDragged(null)}>
        <div className="student-kanban">
          {columns.map(column => <BoardColumn key={column.key} column={column} tasks={scoped.filter(task => task.status === column.key)} busy={action.busy} changingId={changingId} onMove={move} />)}
        </div>
        <DragOverlay>{dragged && <div className="student-task-card student-task-overlay"><p className="text-xs font-bold">{dragged.code}</p><p className="mt-2 font-bold">{dragged.title}</p></div>}</DragOverlay>
      </DndContext>
    </>}
  </div>;
}

function BoardColumn({ column, tasks, busy, changingId, onMove }: {
  column: (typeof columns)[number]; tasks: Task[]; busy: boolean; changingId: string | null; onMove: (task: Task, status: TaskStatus) => void;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: column.key });
  return <section ref={setNodeRef} className={cn("student-kanban-column", isOver && "student-kanban-over")} data-column={column.key} aria-label={`Cột ${column.label}`}>
    <header><h2>{column.label}</h2><span>{tasks.length}</span></header>
    <div className="student-kanban-cards">{tasks.length ? tasks.map(task => <BoardCard key={task.id} task={task} busy={busy} changing={changingId === task.id} onMove={onMove} />)
      : <p className="student-column-empty">Chưa có nhiệm vụ</p>}</div>
  </section>;
}

function BoardCard({ task, busy, changing, onMove }: { task: Task; busy: boolean; changing: boolean; onMove: (task: Task, status: TaskStatus) => void }) {
  const editable = canEdit(task) && ["todo", "doing"].includes(task.status);
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, isDragging } = useDraggable({ id: task.id, disabled: busy || !editable });
  const blockers = task.workflow?.blockedBy ?? [];
  const evaluation = task.review?.evaluationStatus;
  const reviewLabel = task.review?.submissionStatus === "approved" ? "Giảng viên đã duyệt" : evaluationLabels[evaluation ?? ""] ?? "Đang xử lý bài nộp";
  return <article ref={setNodeRef} data-task-id={task.id} className={cn("student-task-card", isDragging && "opacity-40")} aria-label={task.title}>
    <div className="flex items-start justify-between gap-2">
      <span className="min-w-0 break-all font-mono text-[.65rem] font-semibold text-[var(--ink-soft)]">{task.code}</span>
      {editable && <button ref={setActivatorNodeRef} type="button" {...attributes} {...listeners} aria-label={`Kéo thẻ ${task.code}`} className="student-drag-handle focus-ink" style={{ touchAction: "none" }}><span aria-hidden="true">⠿</span></button>}
    </div>
    <h3 className="mt-2 font-extrabold leading-snug"><a className="focus-ink hover:underline" href={`/intern/work/${task.id}`}>{task.title}</a></h3>
    {task.sprint && <p className="mt-2 text-xs text-[var(--ink-soft)]">{task.sprint.name}</p>}
    <div className="mt-3 flex flex-wrap items-center gap-2"><InkBadge tone={task.priority === "critical" || task.priority === "high" ? "amber" : "neutral"}>{priorityLabels[task.priority]}</InkBadge>
      {task.dueDate && <span className="text-xs text-[var(--ink-soft)]">Hạn {formatDateVN(task.dueDate)}</span>}</div>
    {task.status === "doing" && <p className="mt-2 text-xs text-[var(--ink-soft)]">Tiến độ đã lưu {task.progress}%</p>}
    {task.status === "review" && <p className={cn("student-review-state", evaluation === "failed" ? "text-[var(--danger)]" : "text-[var(--royal-deep)]")}>{reviewLabel}</p>}
    {!!blockers.length && task.status !== "done" && <p className="student-blocked-note">Đang chờ {blockers.join(", ")}</p>}
    <div className="mt-3 flex flex-wrap items-center gap-2">
      {editable && task.status === "todo" && <InkButton variant="royal" size="sm" disabled={busy} onClick={() => onMove(task, "doing")}>{changing ? "Đang lưu…" : "Bắt đầu"}</InkButton>}
      {editable && task.status === "doing" && <InkButton variant="royal" size="sm" disabled={busy} onClick={() => onMove(task, "review")}>Nộp bài</InkButton>}
      <InkLink href={`/intern/work/${task.id}`} className="min-h-8 px-2.5 text-xs">{task.status === "done" ? "Xem kết quả" : task.status === "review" ? "Xem phản hồi" : "Chi tiết"}</InkLink>
    </div>
  </article>;
}
