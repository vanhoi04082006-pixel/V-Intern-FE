"use client";

import { InkLink } from "@/ui-ux/components/workspace/live-actions";
import { useApp } from "@/ui-ux/lib/store";

import { useMemo, useState, type ButtonHTMLAttributes } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/ui-ux/components/ui/dialog";
import { Input } from "@/ui-ux/components/ui/input";
import { Label } from "@/ui-ux/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/ui-ux/components/ui/select";
import { Textarea } from "@/ui-ux/components/ui/textarea";
import { toast } from "sonner";
import {
  VBan,
  VCheckCheck,
  VCircleDot,
  VClock,
  VColumns,
  VEdit,
  VPlay,
  VPlus,
  VRefresh,
  VSend,
  VStar,
} from "@/ui-ux/components/icons/v-icons";
import { InkButton } from "@/ui-ux/components/notebook/reveal";
import { CheckDoodle } from "@/ui-ux/components/notebook/doodles";
import {
  CodeChip,
  EmptyState,
  ErrorState,
  PageHeading,
  PRIORITY_DOT,
  PRIORITY_LABEL,
  SkeletonBlock,
  initialsOf,
} from "@/ui-ux/components/staff/instructor-shared";
import { InkBadge, SketchCard } from "@/ui-ux/components/notebook/ui";
import { useApi } from "@/ui-ux/lib/use-api";
import {
  createTask,
  createSprint,
  getSprintBoard,
  listSessions,
  listSprints,
  transitionSprintStatus,
  updateSprint,
} from "@/ui-ux/lib/api/instructor";
import { listProjectOptions } from "@/ui-ux/lib/api/evaluation-cycles";
import { staffApiErrorMessage } from "@/ui-ux/components/staff/staff-api";
import type {
  InstructorSession,
  Priority,
  Sprint,
  SprintBoardTask,
  SprintStatus,
} from "@/ui-ux/lib/types";

/* =====================================================================
 * SPRINT & TASK — vòng đời sprint theo phiên + bảng kanban chỉ xem của
 * giảng viên. Hành động: kích hoạt / hoàn thành / hủy / sửa,
 * tạo sprint, giao nhiệm vụ (codex: sprint lifecycle actions).
 * ===================================================================== */

/* ------------------------- Vòng đời sprint ------------------------- */

/** Codex sprintTransitions: planned → active; active → completed/cancelled
 *  (suy ra client-side — rule giống hệt dữ liệu gốc). */
function sprintTransitionsOf(status: SprintStatus): SprintStatus[] {
  switch (status) {
    case "planned":
      return ["active", "cancelled"];
    case "active":
      return ["completed", "cancelled"];
    default:
      return [];
  }
}

const SPRINT_STATUS_META: Record<SprintStatus, { label: string; tone: string }> = {
  planned: { label: "Đã lập kế hoạch", tone: "neutral" },
  active: { label: "Đang diễn ra", tone: "blue" },
  completed: { label: "Đã hoàn thành", tone: "green" },
  cancelled: { label: "Đã hủy", tone: "red" },
};

const PRIORITY_OPTIONS: { value: Priority; label: string }[] = [
  { value: "low", label: PRIORITY_LABEL.low },
  { value: "medium", label: PRIORITY_LABEL.medium },
  { value: "high", label: PRIORITY_LABEL.high },
  { value: "urgent", label: PRIORITY_LABEL.urgent },
];

/** dd/MM — mốc gọn cho dòng sprint. */
function fmtMD(iso: string) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  /* dd/MM cố định — không phụ thuộc ICU của máy (toLocaleDateString có thể trả 13-12). */
  return `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}`;
}

function SprintStatusBadge({ status }: { status: SprintStatus }) {
  const meta = SPRINT_STATUS_META[status];
  return (
    <InkBadge tone={meta.tone} className={status === "planned" ? "border-dashed" : ""}>
      {status === "active" && <span aria-hidden="true" className="ws-dot-live" />}
      {meta.label}
    </InkBadge>
  );
}

/** Nút mực đỏ cho hành động hủy (InkButton không có variant danger). */
function DangerInkButton({ children, ...props }: ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      className="inline-flex items-center justify-center gap-2 rounded-[10px_13px_11px_12px] border-2 border-[var(--ink)] bg-[var(--danger)] px-3.5 py-2 text-[0.82rem] font-semibold text-white shadow-ink-3 transition-all duration-150 hover:-translate-y-0.5 hover:shadow-ink-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ink)] disabled:pointer-events-none disabled:opacity-40"
      {...props}
    >
      {children}
    </button>
  );
}

function TaskStatusIcon({ status }: { status: SprintBoardTask["status"] }) {
  if (status === "done") return <CheckDoodle className="h-4 w-4 text-[var(--success)]" />;
  if (status === "review") return <VClock size={14} className="text-[var(--warning)]" />;
  if (status === "doing") return <VPlay size={14} className="text-[var(--royal)]" />;
  return <VCircleDot size={14} className="text-[var(--ink-soft)]" />;
}

export default function InstructorSprints({ initialSessionId = "", initialSprintId = "" }: { initialSessionId?: string; initialSprintId?: string } = {}) {
  const role = useApp(state => state.user?.role === "admin" ? "admin" : "instructor");
  const {
    data: sessions,
    loading: sessionsLoading,
    error: sessionsError,
    reload: reloadSessions,
  } = useApi<InstructorSession[]>(listSessions);
  const projects = useApi(listProjectOptions);
  const canManage = useApp(state => !!state.user?.permissions?.includes("sprints.manage"));
  const canAssign = useApp(state => !!state.user?.permissions?.includes("tasks.manage"));
  const [sessionChoice, setSessionChoice] = useState(initialSessionId);
  const [sprintChoice, setSprintChoice] = useState(initialSprintId);
  const selectedSession = (sessions ?? []).find(item => item.id.toLowerCase() === sessionChoice.toLowerCase())
    ?? (!sessionChoice ? (sessions ?? []).find(item => item.status === "active") ?? sessions?.[0] : undefined);
  const sessionId = selectedSession?.id;
  const { data: sprintList, loading: sprintsLoading, error: sprintsError, reload: reloadSprints } = useApi(
    () => sessionId ? listSprints(sessionId) : Promise.resolve([]),
    [sessionId],
  );
  const sprints = (sprintList ?? []).filter(item => item.sessionId.toLowerCase() === sessionId?.toLowerCase());
  const selectedSprint = sprints.find(item => item.id.toLowerCase() === sprintChoice.toLowerCase())
    ?? (!sprintChoice && sprints.length === 1 ? sprints[0] : undefined);
  const sprintId = selectedSprint?.id;
  const { data: board, loading, error, reload: reloadBoard } = useApi(
    () => sprintId ? getSprintBoard(sprintId) : Promise.resolve(null),
    [sprintId],
  );

  /* ---------- trạng thái hành động vòng đời ---------- */
  const [pending, setPending] = useState<{ sprint: Sprint; kind: "completed" | "cancelled" } | null>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);
  const [confirmError, setConfirmError] = useState<string | null>(null);

  const [busySprintId, setBusySprintId] = useState<string | null>(null);
  const [rowError, setRowError] = useState<{ id: string; message: string } | null>(null);

  /* ---------- dialog sửa sprint ---------- */
  const [editTarget, setEditTarget] = useState<Sprint | null>(null);
  const [editForm, setEditForm] = useState({ name: "", goal: "", startsAt: "", endsAt: "" });
  const [editBusy, setEditBusy] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);

  /* ---------- dialog tạo sprint ---------- */
  const [createOpen, setCreateOpen] = useState(false);
  const [createForm, setCreateForm] = useState({ projectId: "", sessionId: "", name: "", goal: "", startsAt: "", endsAt: "" });
  const [createBusy, setCreateBusy] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);
  const [createdNotice, setCreatedNotice] = useState<string | null>(null);

  /* ---------- dialog tạo nhiệm vụ ---------- */
  const [taskOpen, setTaskOpen] = useState(false);
  const [taskForm, setTaskForm] = useState({
    sprintId: "",
    title: "",
    assignee: "",
    priority: "medium" as Priority,
    points: "3",
  });
  const [taskBusy, setTaskBusy] = useState(false);
  const [taskError, setTaskError] = useState<string | null>(null);
  const [taskNotice, setTaskNotice] = useState<string | null>(null);

  /* ---------- dữ liệu suy ra ---------- */

  const openSprints = sprints.filter(item => item.status === "planned" || item.status === "active");
  const assigneeOptions = selectedSession?.memberNames ?? [];
  const allowed = selectedSprint ? sprintTransitionsOf(selectedSprint.status) : [];
  const sessionOpen = selectedSession?.status === "upcoming" || selectedSession?.status === "active";

  const counts = useMemo(() => {
    const by = (key: string) => board?.columns.find((c) => c.key === key)?.count ?? 0;
    return {
      total: board?.columns.reduce((s, c) => s + c.count, 0) ?? 0,
      todo: by("todo"),
      doing: by("doing"),
      review: by("review"),
      done: by("done"),
    };
  }, [board]);

  const completion = counts.total > 0 ? Math.round((counts.done / counts.total) * 100) : 0;

  function reloadAll() {
    reloadBoard();
    reloadSprints();
    reloadSessions();
  }

  /* ---------- hành động vòng đời sprint ---------- */

  function validateDates(startsAt: string, endsAt: string): string | null {
    if (!startsAt || !endsAt) return "Chọn đủ ngày bắt đầu và ngày kết thúc.";
    if (endsAt <= startsAt) return "Ngày kết thúc phải sau ngày bắt đầu.";
    return null;
  }

  async function activateSprint(sprint: Sprint) {
    setBusySprintId(sprint.id);
    setRowError(null);
    try {
      await transitionSprintStatus(sprint.id, "active");
      toast.success(`Đã kích hoạt ${sprint.name}.`);
      reloadAll();
    } catch (err) {
      setRowError({ id: sprint.id, message: staffApiErrorMessage(err, "Không đổi được trạng thái Sprint.") });
    } finally {
      setBusySprintId(null);
    }
  }

  function openConfirm(sprint: Sprint, kind: "completed" | "cancelled") {
    setConfirmError(null);
    setPending({ sprint, kind });
  }

  async function submitConfirm() {
    if (!pending) return;
    setConfirmBusy(true);
    setConfirmError(null);
    try {
      await transitionSprintStatus(pending.sprint.id, pending.kind);
      toast.success(
        pending.kind === "completed"
          ? `Đã hoàn thành ${pending.sprint.name}.`
          : `Đã hủy ${pending.sprint.name}.`,
      );
      setPending(null);
      reloadAll();
    } catch (err) {
      // Giữ modal mở và nêu rõ lỗi (VD còn nhiệm vụ mở).
      setConfirmError(staffApiErrorMessage(err, "Không đổi được trạng thái Sprint."));
    } finally {
      setConfirmBusy(false);
    }
  }

  function openEdit(sprint: Sprint) {
    setEditTarget(sprint);
    setEditForm({ name: sprint.name, goal: sprint.goal, startsAt: sprint.startsAt, endsAt: sprint.endsAt });
    setEditError(null);
  }

  async function submitEdit() {
    if (!editTarget) return;
    const name = editForm.name.trim();
    if (!name) {
      setEditError("Sprint cần có tên.");
      return;
    }
    const dateErr = validateDates(editForm.startsAt, editForm.endsAt);
    if (dateErr) {
      setEditError(dateErr);
      return;
    }
    setEditBusy(true);
    setEditError(null);
    try {
      await updateSprint(editTarget.id, {
        name,
        goal: editForm.goal.trim(),
        startDate: editForm.startsAt,
        endDate: editForm.endsAt,
      });
      toast.success("Đã lưu thay đổi Sprint.");
      setEditTarget(null);
      reloadAll();
    } catch (err) {
      setEditError(staffApiErrorMessage(err, "Không lưu được thay đổi Sprint."));
    } finally {
      setEditBusy(false);
    }
  }

  function openCreate() {
    setCreateForm({ projectId: selectedSprint?.projectId ?? "", sessionId: sessionId ?? "", name: "", goal: "", startsAt: "", endsAt: "" });
    setCreateError(null);
    setCreateOpen(true);
  }

  async function submitCreate() {
    const name = createForm.name.trim();
    if (!createForm.projectId) {
      setCreateError("Hãy chọn dự án của Sprint.");
      return;
    }
    if (!createForm.sessionId) {
      setCreateError("Hãy chọn phiên thực tập.");
      return;
    }
    if (!name) {
      setCreateError("Sprint cần có tên (VD: Sprint 6).");
      return;
    }
    const dateErr = validateDates(createForm.startsAt, createForm.endsAt);
    if (dateErr) {
      setCreateError(dateErr);
      return;
    }
    setCreateBusy(true);
    setCreateError(null);
    try {
      await createSprint({
        sessionId: createForm.sessionId,
        projectId: createForm.projectId,
        name,
        goal: createForm.goal.trim(),
        startDate: createForm.startsAt,
        endDate: createForm.endsAt,
      });
      toast.success("Đã tạo Sprint.");
      setCreatedNotice("Đã tạo Sprint.");
      setCreateOpen(false);
      reloadAll();
    } catch (err) {
      setCreateError(staffApiErrorMessage(err, "Không tạo được Sprint."));
    } finally {
      setCreateBusy(false);
    }
  }

  function openTask(sprint?: Sprint) {
    setTaskNotice(null);
    setTaskForm({
      sprintId: sprint?.id ?? openSprints[0]?.id ?? "",
      title: "",
      assignee: "",
      priority: "medium",
      points: "3",
    });
    setTaskError(null);
    setTaskOpen(true);
  }

  async function submitTask() {
    const title = taskForm.title.trim();
    const assignee = taskForm.assignee.trim();
    if (!taskForm.sprintId) {
      setTaskError("Chọn Sprint nhận nhiệm vụ.");
      return;
    }
    if (!title) {
      setTaskError("Nhiệm vụ cần có tiêu đề.");
      return;
    }
    if (!assignee) {
      setTaskError("Điền người nhận nhiệm vụ.");
      return;
    }
    const pts = Math.round(Number(taskForm.points));
    if (!Number.isFinite(pts) || pts < 1 || pts > 13) {
      setTaskError("Story points chọn trong khoảng 1–13.");
      return;
    }
    setTaskBusy(true);
    setTaskError(null);
    const targetSprint = sprints.find((s) => s.id === taskForm.sprintId);
    if (!targetSprint?.projectId) {
      setTaskError("Không xác định được dự án của Sprint — hãy tải lại danh sách Sprint.");
      setTaskBusy(false);
      return;
    }
    try {
      await createTask({
        projectId: targetSprint.projectId,
        sprintId: targetSprint.id,
        title,
        assignee,
        priority: taskForm.priority,
        points: pts,
        description: "",
      });
      toast.success("Đã giao nhiệm vụ.");
      if (board && taskForm.sprintId !== board.id) {
        setTaskNotice(
          `Nhiệm vụ mới hiện diện ở bảng Kanban của ${selectedSprint?.name ?? "sprint đã chọn"} — nhiệm vụ giao trong ${
            targetSprint?.name ?? "Sprint khác"
          } được ghi nhận ở danh sách Sprint.`,
        );
      } else {
        reloadBoard();
      }
      setTaskOpen(false);
      reloadSprints();
    } catch (err) {
      setTaskError(staffApiErrorMessage(err, "Không tạo được nhiệm vụ."));
    } finally {
      setTaskBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      <PageHeading eyebrow="Tổ chức thực tập" title={role === "admin" ? "Sprint và công việc" : "Sprint & Task"}>
        <InkButton variant="outline" size="sm" onClick={reloadAll}><VRefresh size={15} /> Làm mới</InkButton>
        {role === "instructor" && sessionId && sprintId && <InkLink href={`/#/instructor/overview/sprint/${sessionId}/${sprintId}`}>Xem tiến độ trên Tổng quan</InkLink>}
      </PageHeading>
      <SketchCard hover={false} data-slot="collection-toolbar" className="space-y-4 p-4 sm:p-5">
        <div className="grid max-w-xl gap-3">
          <label className="grid gap-1.5 text-sm font-bold">Chọn phiên
            <select className="focus-ink min-w-0 rounded-lg border border-[var(--ink)] bg-[var(--paper)] p-2.5" value={sessionId ?? ""}
              onChange={event => { setSessionChoice(event.target.value); setSprintChoice(""); }}>
              <option value="">{sessionsLoading ? "Đang tải phiên…" : "Chọn phiên thực tập"}</option>
              {(sessions ?? []).map(item => <option key={item.id} value={item.id}>{item.code} · {item.project}</option>)}
            </select>
          </label>
          <label className="grid gap-1.5 text-sm font-bold">Chọn sprint
            <select className="focus-ink min-w-0 rounded-lg border border-[var(--ink)] bg-[var(--paper)] p-2.5 disabled:opacity-70"
              disabled={!sprints.length} value={sprintId ?? ""} onChange={event => setSprintChoice(event.target.value)}>
              <option value="">{!sessionId ? "Chọn phiên trước" : sprintsLoading ? "Đang tải sprint…" : !sprints.length && !sprintsError ? "Phiên chưa có sprint" : "Chọn sprint của phiên"}</option>
              {sprints.map(item => <option key={item.id} value={item.id}>{item.name} · {fmtMD(item.startsAt)} – {fmtMD(item.endsAt)}</option>)}
            </select>
          </label>
        </div>
        <div className="flex flex-wrap items-start gap-2">
          {sessionOpen && canManage && <InkButton variant="outline" size="sm" onClick={openCreate}> <VPlus size={15} /> Tạo Sprint</InkButton>}
          {selectedSprint && <InkLink href={`/${role}/sprints/${selectedSprint.id}`}>Chi tiết sprint</InkLink>}
          {selectedSprint && canAssign && openSprints.some(item => item.id === sprintId) &&
            <InkButton variant="royal" size="sm" onClick={() => openTask(selectedSprint)}><VSend size={15} /> Giao việc</InkButton>}
          {selectedSprint && canManage && allowed.length > 0 && <details className="sketch-border-thin px-3 py-2 text-sm">
            <summary className="cursor-pointer font-bold">Thao tác</summary>
            <div className="mt-2 flex flex-wrap gap-2">
              <InkButton variant="outline" size="sm" onClick={() => openEdit(selectedSprint)}><VEdit size={14} /> Sửa sprint</InkButton>
              {allowed.includes("active") && <InkButton variant="outline" size="sm" disabled={busySprintId === sprintId} onClick={() => activateSprint(selectedSprint)}>Kích hoạt sprint</InkButton>}
              {allowed.includes("completed") && <InkButton variant="outline" size="sm" onClick={() => openConfirm(selectedSprint, "completed")}>Hoàn thành sprint</InkButton>}
              {allowed.includes("cancelled") && <InkButton variant="outline" size="sm" onClick={() => openConfirm(selectedSprint, "cancelled")}>Hủy sprint</InkButton>}
            </div>
          </details>}
        </div>
        {rowError && rowError.id === sprintId && <p role="alert" className="text-sm text-[var(--danger)]">{rowError.message}</p>}
        {(createdNotice || taskNotice) && <p role="status" className="text-sm">{createdNotice ?? taskNotice}</p>}
      </SketchCard>
      {sessionsError || sprintsError || error ? <ErrorState message={sessionsError ?? sprintsError ?? error ?? ""} onRetry={reloadAll} />
        : sprintId && loading ? <SkeletonBlock className="h-72" />
        : board && selectedSprint && selectedSession ? <>
          <SketchCard hover={false} as="section" className="space-y-3 p-4" aria-label="Tiến độ sprint đã chọn">
            <p className="text-sm font-semibold text-[var(--ink-soft)]">{selectedSession.code} · {selectedSession.project}</p>
            <div className="flex flex-wrap items-center gap-2"><h2 className="text-lg font-extrabold">{selectedSprint.name}</h2><SprintStatusBadge status={selectedSprint.status} /><span className="text-sm">{fmtMD(selectedSprint.startsAt)} – {fmtMD(selectedSprint.endsAt)}</span></div>
            {selectedSprint.goal.trim() && <p className="text-sm">{selectedSprint.goal}</p>}
            <dl className="grid grid-cols-2 gap-2 sm:grid-cols-5">
              {([["Tổng nhiệm vụ", counts.total], ["Cần làm", counts.todo], ["Đang làm", counts.doing], ["Chờ duyệt", counts.review], ["Hoàn thành", counts.done]] as const).map(([label, count]) => <div className="sketch-border-thin p-2" key={label}>
                <dt className="text-xs font-semibold">{label}</dt><dd className="text-lg font-extrabold tabular-nums">{count}</dd>
              </div>)}
            </dl>
            <p className="text-sm font-bold">{counts.total ? `${counts.done}/${counts.total} nhiệm vụ hoàn thành · ${completion}%` : "Chưa có nhiệm vụ"}</p>
            {counts.total > 0 && <progress className="instructor-completion" aria-label="Phần trăm nhiệm vụ hoàn thành" max={100} value={completion} />}
          </SketchCard>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {board.columns.map((col) => (
              <section key={col.key} aria-label={`Cột ${col.label}`} className="flex flex-col">
                <SketchCard hover={false} className="relative flex min-h-0 flex-1 flex-col overflow-hidden">
                  <header data-status={col.key} className="instructor-kanban-header flex items-center justify-between gap-2 px-3.5 pb-2.5 pt-3">
                    <h2 className="flex items-center gap-1.5 text-[0.92rem] font-bold">
                      <VColumns size={15} className="text-[var(--ink-soft)]" aria-hidden="true" />
                      {col.label}
                    </h2>
                    <span className="rounded-full border-[1.5px] border-[var(--ink)] bg-[var(--paper)] px-2 py-px font-geist-mono text-[0.66rem] font-bold tabular">
                      {col.count}
                    </span>
                  </header>
                  <div className="paper-lined flex-1 border-t-2 border-dashed border-[color-mix(in_srgb,var(--ink)_18%,transparent)] p-2.5">
                    <ul className="space-y-2.5">
                      {col.tasks.map((t) => (
                        <li
                          key={t.id}
                          className={`sketch-border-thin bg-[var(--paper-raised)] p-3 transition-all duration-150 hover:-translate-x-0.5 hover:-translate-y-0.5  hover:shadow-ink-3 ${
                            t.status === "review" ? "border-l-[3px] border-l-[var(--warning)]" : ""
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <CodeChip>{t.code}</CodeChip>
                            <TaskStatusIcon status={t.status} />
                          </div>
                          <p
                            className={`mt-1.5 line-clamp-2 min-h-[2.4rem] text-[0.82rem] font-semibold leading-snug ${
                              t.status === "done" ? "strikethrough-ink" : ""
                            }`}
                          >
                            <a className="focus-ink hover:underline" href={`/${role}/tasks/${t.id}`}>{t.title}</a>
                          </p>
                          <div className="mt-2 flex items-center gap-1.5 text-[0.7rem] font-semibold text-[var(--ink-soft)]">
                            <span
                              aria-hidden="true"
                              className="grid h-4.5 w-4.5 place-items-center rounded-full border-[1.5px] border-[var(--ink)] bg-[var(--blue-mist)] text-[0.5rem] font-bold text-[var(--royal)]"
                              style={{ height: 18, width: 18 }}
                            >
                              {initialsOf(t.assignee)}
                            </span>
                            <span className="truncate">{t.assignee}</span>
                          </div>
                          <div className="mt-2 flex items-center justify-between border-t border-dashed border-[color-mix(in_srgb,var(--ink)_20%,transparent)] pt-2">
                            <span
                              title={`Ưu tiên: ${PRIORITY_LABEL[t.priority]}`}
                              className="inline-flex items-center gap-1.5 text-[0.66rem] font-bold text-[var(--ink-soft)]"
                            >
                              <span aria-hidden="true" className={`h-2.5 w-2.5 rounded-full border border-[var(--ink)] ${PRIORITY_DOT[t.priority]}`} />
                              <span className="sr-only">Ưu tiên {PRIORITY_LABEL[t.priority]} —</span>
                              {PRIORITY_LABEL[t.priority]}
                            </span>
                            <span className="inline-flex items-center gap-1 text-[0.68rem] font-bold tabular">
                              <VStar size={12} className="text-[var(--royal)]" />
                              {t.points} điểm
                            </span>
                          </div>
                        </li>
                      ))}
                      {col.tasks.length === 0 && (
                        <li className="py-4 text-center font-hand text-[0.95rem] text-[var(--ink-soft)]">
                          Chưa có nhiệm vụ
                        </li>
                      )}
                      {col.count > col.tasks.length && <li className="p-2 text-xs text-[var(--ink-soft)]">
                        Đang hiện {col.tasks.length}/{col.count} nhiệm vụ. <a className="font-bold underline" href={`/${role}/sprints/${selectedSprint.id}`}>Xem tất cả</a>
                      </li>}
                    </ul>
                  </div>
                </SketchCard>
              </section>
            ))}
          </div>


        </> : !sessionsLoading && !sprintsLoading && <EmptyState title={sessionId ? sprints.length ? "Chọn sprint để xem công việc" : "Phiên chưa có sprint" : "Chọn phiên thực tập"} />}

      {/* ===== Dialog xác nhận hoàn thành / hủy Sprint ===== */}
      <Dialog
        open={!!pending}
        onOpenChange={(open) => {
          if (!open && !confirmBusy) setPending(null);
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{pending?.kind === "completed" ? "Hoàn thành Sprint?" : "Hủy Sprint?"}</DialogTitle>
            <DialogDescription>
              {pending?.kind === "completed"
                ? "Sau khi hoàn thành, Sprint không kích hoạt lại được. Kiểm tra nhiệm vụ còn mở trước khi xác nhận."
                : "Sau khi hủy, Sprint không thể kích hoạt lại. Hãy kiểm tra tiến độ trước khi xác nhận."}
            </DialogDescription>
          </DialogHeader>
          {pending && (
            <div className="sketch-border-thin bg-[var(--paper)] p-3 text-[0.8rem]">
              <p className="flex flex-wrap items-center gap-2 font-bold">
                {pending.sprint.name}
                <SprintStatusBadge status={pending.sprint.status} />
              </p>
              <p className="mt-1 text-[var(--ink-soft)] tabular">
                {fmtMD(pending.sprint.startsAt)} → {fmtMD(pending.sprint.endsAt)} · còn{" "}
                {pending.sprint.openTasks}/{pending.sprint.totalTasks} nhiệm vụ mở
              </p>
            </div>
          )}
          {confirmError && (
            <p
              key={confirmError}
              role="alert"
              className="animate-shake-ink text-[0.8rem] font-semibold text-[var(--danger)]"
            >
              {confirmError}
            </p>
          )}
          <DialogFooter>
            <InkButton variant="ghost" size="sm" onClick={() => setPending(null)} disabled={confirmBusy}>
              {pending?.kind === "cancelled" ? "Giữ Sprint" : "Để sau"}
            </InkButton>
            {pending?.kind === "cancelled" ? (
              <DangerInkButton onClick={submitConfirm} disabled={confirmBusy} aria-label="Xác nhận hủy Sprint">
                <VBan size={15} /> {confirmBusy ? "Đang hủy…" : "Xác nhận hủy Sprint"}
              </DangerInkButton>
            ) : (
              <InkButton
                variant="royal"
                size="sm"
                onClick={submitConfirm}
                disabled={confirmBusy}
                aria-label="Xác nhận hoàn thành Sprint"
              >
                <VCheckCheck size={15} /> {confirmBusy ? "Đang xử lý…" : "Xác nhận hoàn thành"}
              </InkButton>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ===== Dialog sửa Sprint ===== */}
      <Dialog
        open={!!editTarget}
        onOpenChange={(open) => {
          if (!open && !editBusy) {
            setEditTarget(null);
            setEditError(null);
          }
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Sửa Sprint</DialogTitle>
            <DialogDescription>
              Chỉnh tên, mục tiêu và hai mốc thời gian — áp dụng cho Sprint đang lập kế hoạch hoặc đang diễn
              ra.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="sp-edit-name">Tên Sprint</Label>
              <Input
                id="sp-edit-name"
                value={editForm.name}
                onChange={(e) => setEditForm((f) => ({ ...f, name: e.target.value }))}
                placeholder="VD: Sprint 3"
                className="focus-ink"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="sp-edit-goal">Mục tiêu</Label>
              <Textarea
                id="sp-edit-goal"
                rows={3}
                value={editForm.goal}
                onChange={(e) => setEditForm((f) => ({ ...f, goal: e.target.value }))}
                placeholder="Mục tiêu Sprint cần đạt được..."
                className="focus-ink resize-none"
              />
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="sp-edit-start">Ngày bắt đầu</Label>
                <Input
                  id="sp-edit-start"
                  type="date"
                  value={editForm.startsAt}
                  onChange={(e) => setEditForm((f) => ({ ...f, startsAt: e.target.value }))}
                  className="focus-ink"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="sp-edit-end">Ngày kết thúc</Label>
                <Input
                  id="sp-edit-end"
                  type="date"
                  value={editForm.endsAt}
                  onChange={(e) => setEditForm((f) => ({ ...f, endsAt: e.target.value }))}
                  className="focus-ink"
                />
              </div>
            </div>
            {editError && (
              <p key={editError} role="alert" className="animate-shake-ink text-[0.8rem] font-semibold text-[var(--danger)]">
                {editError}
              </p>
            )}
            <DialogFooter>
              <InkButton
                variant="ghost"
                size="sm"
                onClick={() => {
                  setEditTarget(null);
                  setEditError(null);
                }}
                disabled={editBusy}
              >
                Đóng
              </InkButton>
              <InkButton variant="royal" size="sm" onClick={submitEdit} disabled={editBusy}>
                <VEdit size={15} /> {editBusy ? "Đang xử lý…" : "Lưu thay đổi"}
              </InkButton>
            </DialogFooter>
          </div>
        </DialogContent>
      </Dialog>

      {/* ===== Dialog tạo Sprint ===== */}
      <Dialog
        open={createOpen}
        onOpenChange={(open) => {
          if (!open && !createBusy) setCreateOpen(false);
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Tạo Sprint mới</DialogTitle>
            <DialogDescription>
              Sprint mới vào trạng thái đã lập kế hoạch — kích hoạt khi đội hình sẵn sàng.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="sp-create-project">Dự án</Label>
              <Select
                value={createForm.projectId}
                onValueChange={(v) => setCreateForm((f) => ({ ...f, projectId: v }))}
              >
                <SelectTrigger id="sp-create-project" className="focus-ink w-full" aria-label="Chọn dự án">
                  <SelectValue placeholder="Chọn dự án" />
                </SelectTrigger>
                <SelectContent>
                  {(projects.data ?? []).map((p) => (
                    <SelectItem key={p.id} value={p.id}>
                      {p.code} · {p.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="sp-create-session">Phiên thực tập</Label>
              <Select
                value={createForm.sessionId}
                onValueChange={(v) => setCreateForm((f) => ({ ...f, sessionId: v }))}
              >
                <SelectTrigger id="sp-create-session" className="focus-ink w-full" aria-label="Chọn phiên thực tập">
                  <SelectValue placeholder="Chọn phiên" />
                </SelectTrigger>
                <SelectContent>
                  {(sessions ?? [])
                    .filter((s) => s.status !== "cancelled")
                    .map((s) => (
                      <SelectItem key={s.id} value={s.id}>
                        {s.code} · {s.project}
                      </SelectItem>
                    ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="sp-create-name">Tên Sprint</Label>
              <Input
                id="sp-create-name"
                value={createForm.name}
                onChange={(e) => setCreateForm((f) => ({ ...f, name: e.target.value }))}
                placeholder="VD: Sprint 6"
                className="focus-ink"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="sp-create-goal">Mục tiêu</Label>
              <Textarea
                id="sp-create-goal"
                rows={3}
                value={createForm.goal}
                onChange={(e) => setCreateForm((f) => ({ ...f, goal: e.target.value }))}
                placeholder="Mục tiêu Sprint cần đạt được..."
                className="focus-ink resize-none"
              />
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="sp-create-start">Ngày bắt đầu</Label>
                <Input
                  id="sp-create-start"
                  type="date"
                  value={createForm.startsAt}
                  onChange={(e) => setCreateForm((f) => ({ ...f, startsAt: e.target.value }))}
                  className="focus-ink"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="sp-create-end">Ngày kết thúc</Label>
                <Input
                  id="sp-create-end"
                  type="date"
                  value={createForm.endsAt}
                  onChange={(e) => setCreateForm((f) => ({ ...f, endsAt: e.target.value }))}
                  className="focus-ink"
                />
              </div>
            </div>
            {createError && (
              <p key={createError} role="alert" className="animate-shake-ink text-[0.8rem] font-semibold text-[var(--danger)]">
                {createError}
              </p>
            )}
            <DialogFooter>
              <InkButton variant="ghost" size="sm" onClick={() => setCreateOpen(false)} disabled={createBusy}>
                Huỷ
              </InkButton>
              <InkButton variant="royal" size="sm" onClick={submitCreate} disabled={createBusy}>
                <VPlus size={15} /> {createBusy ? "Đang xử lý…" : "Tạo Sprint"}
              </InkButton>
            </DialogFooter>
          </div>
        </DialogContent>
      </Dialog>

      {/* ===== Dialog tạo nhiệm vụ ===== */}
      <Dialog
        open={taskOpen}
        onOpenChange={(open) => {
          if (!open && !taskBusy) setTaskOpen(false);
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Tạo nhiệm vụ</DialogTitle>
            <DialogDescription>
              Nhiệm vụ mới rơi vào cột Cần làm của Sprint được chọn — sinh viên tự kéo thẻ trên kanban cá nhân.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="sp-task-sprint">Sprint nhận nhiệm vụ</Label>
              <Select
                value={taskForm.sprintId}
                onValueChange={(v) => setTaskForm((f) => ({ ...f, sprintId: v }))}
              >
                <SelectTrigger id="sp-task-sprint" className="focus-ink w-full" aria-label="Chọn Sprint nhận nhiệm vụ">
                  <SelectValue placeholder={openSprints.length === 0 ? "Không có Sprint đang mở" : "Chọn Sprint"} />
                </SelectTrigger>
                <SelectContent>
                  {openSprints.map((sp) => (
                    <SelectItem key={sp.id} value={sp.id}>
                      {sp.name} · {SPRINT_STATUS_META[sp.status].label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="sp-task-title">Tiêu đề nhiệm vụ</Label>
              <Input
                id="sp-task-title"
                value={taskForm.title}
                onChange={(e) => setTaskForm((f) => ({ ...f, title: e.target.value }))}
                placeholder="VD: Hoàn thiện bộ lọc danh sách nhiệm vụ"
                className="focus-ink"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="sp-task-assignee">Người nhận</Label>
              <Input
                id="sp-task-assignee"
                list="sp-task-assignee-options"
                value={taskForm.assignee}
                onChange={(e) => setTaskForm((f) => ({ ...f, assignee: e.target.value }))}
                placeholder="VD: Nguyễn Minh"
                className="focus-ink"
              />
              <datalist id="sp-task-assignee-options">
                {assigneeOptions.map((n) => (
                  <option key={n} value={n} />
                ))}
              </datalist>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="sp-task-priority">Ưu tiên</Label>
                <Select
                  value={taskForm.priority}
                  onValueChange={(v) => setTaskForm((f) => ({ ...f, priority: v as Priority }))}
                >
                  <SelectTrigger id="sp-task-priority" className="focus-ink w-full" aria-label="Chọn mức ưu tiên">
                    <SelectValue placeholder="Chọn mức ưu tiên" />
                  </SelectTrigger>
                  <SelectContent>
                    {PRIORITY_OPTIONS.map((o) => (
                      <SelectItem key={o.value} value={o.value}>
                        {o.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="sp-task-points">Story points (1–13)</Label>
                <Input
                  id="sp-task-points"
                  type="number"
                  min={1}
                  max={13}
                  step={1}
                  value={taskForm.points}
                  onChange={(e) => setTaskForm((f) => ({ ...f, points: e.target.value }))}
                  className="focus-ink"
                />
              </div>
            </div>
            {board && (
              <p className="font-hand text-[0.9rem] leading-snug text-[var(--ink-soft)]">
                Nhiệm vụ trong {selectedSprint?.name} sẽ hiện trên bảng Kanban này.
              </p>
            )}
            {taskError && (
              <p key={taskError} role="alert" className="animate-shake-ink text-[0.8rem] font-semibold text-[var(--danger)]">
                {taskError}
              </p>
            )}
            <DialogFooter>
              <InkButton variant="ghost" size="sm" onClick={() => setTaskOpen(false)} disabled={taskBusy}>
                Đóng
              </InkButton>
              <InkButton
                variant="royal"
                size="sm"
                onClick={submitTask}
                disabled={taskBusy || openSprints.length === 0}
                aria-label="Giao nhiệm vụ"
              >
                <VSend size={15} /> {taskBusy ? "Đang xử lý…" : "Giao nhiệm vụ"}
              </InkButton>
            </DialogFooter>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
