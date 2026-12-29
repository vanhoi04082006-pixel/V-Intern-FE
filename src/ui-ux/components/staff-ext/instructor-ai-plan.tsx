"use client";
/* =====================================================================
 * INSTRUCTOR AI PLAN — "Lập kế hoạch AI" (route: instructor → ai-plan).
 * Endpoint BE cover:
 *   · POST /ai-generations/sprint-plan/draft   (sinh nháp, KHÔNG lưu)
 *   · POST /ai-generations/sprint-plan/confirm (chốt nháp đã duyệt)
 *   · POST /ai-generations/plans/generate      (sinh + lưu plan)
 *   · GET  /ai-generations/plans?sessionId=    (lịch sử plan)
 *   · GET  /ai-generations/plans/{id}          (chi tiết 1 plan)
 * Selector dùng GET /projects + GET /sessions (adapter operations).
 * Lưu ý AI throttle 5-15 lượt/phút — nút disable khi busy.
 * ===================================================================== */
import { useEffect, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/ui-ux/components/ui/dialog";
import { toast } from "sonner";
import {
  VAlert,
  VBot,
  VCheck,
  VClock,
  VInbox,
  VLayers,
  VPlay,
  VSparkles,
  VTarget,
  VUsers,
} from "@/ui-ux/components/icons/v-icons";
import { InkButton } from "@/ui-ux/components/notebook/reveal";
import { InkBadge, NoteCard, SketchCard, StampMoc, Tape, formatDateVN, formatDateTimeVN } from "@/ui-ux/components/notebook/ui";
import {
  EmptyState,
  PencilLines,
  SectionError,
  SketchInput,
  StaffPageHeader,
} from "@/ui-ux/components/staff/staff-kit";
import { useApi } from "@/ui-ux/lib/use-api";
import { errorMessage } from "@/ui-ux/lib/api/api-client";
import { PlanProcessingStatus } from '@/components/sessions/plan-processing-status';
import {
  confirmSprintPlan,
  draftSprintPlan,
  generatePlan,
  getAiPlan,
  listAiPlans,
  newRequestId,
  type SprintPlanDraft,
} from "@/ui-ux/lib/api/ai-plan";
import { listOpSessions, listSessionMembers } from "@/ui-ux/lib/api/operations";
import { listProjects } from "@/ui-ux/lib/api/projects";

/* ------------------------------ hiển thị ------------------------------- */

const PRIORITY_META: Record<string, { label: string; tone: string }> = {
  low: { label: "Thấp", tone: "neutral" },
  medium: { label: "Trung bình", tone: "blue" },
  high: { label: "Cao", tone: "amber" },
  critical: { label: "Khẩn cấp", tone: "red" },
};

/* =====================================================================
 * MÀN CHÍNH
 * ===================================================================== */

type PlanScope = { initialProjectId?: string; initialSessionId?: string; onConfirmed?: () => void };

const commonProjectPaths = /(?:\b(?:package\.json|package-lock\.json|README\.md|tsconfig\.json)\b|(?:docs|apps|integration|migrations)\/[a-z0-9_.\/-]+)/gi;

export default function InstructorAiPlan(scope: PlanScope = {}) {
  return (
    <div className="w-full space-y-6">
      <StaffPageHeader
        eyebrow="Sổ tay hành trình · Giảng viên"
        title="Lập kế hoạch tự động"
        sub="Tạo bản nháp từ đề bài của phiên, kiểm tra phân công rồi xác nhận giao việc."
        icon={VBot}
      />
      <SprintAssistant {...scope} />
      <details className="sketch-card p-4"><summary className="cursor-pointer font-bold">Lịch sử kế hoạch</summary><div className="mt-4"><PlanLibrary /></div></details>
    </div>
  );
}

/* =====================================================================
 * KHỐI 1 — TRỢ LÝ LẬP SPRINT (draft → confirm)
 * ===================================================================== */

function SprintAssistant({ initialProjectId, initialSessionId, onConfirmed }: PlanScope) {
  const projects = useApi(() => listProjects({ page: 1, pageSize: 50 }), []);
  const [projectId, setProjectId] = useState(initialProjectId ?? "");
  const [sessionId, setSessionId] = useState(initialSessionId ?? "");
  const sessions = useApi(() => projectId ? listOpSessions({ projectId, page: 1, pageSize: 50 }) : Promise.resolve(null), [projectId]);
  const [sprintCount, setSprintCount] = useState("");
  const [startDate, setStartDate] = useState("");
  const [busy, setBusy] = useState<"draft" | "confirm" | "generate" | null>(null);
  const [draft, setDraft] = useState<SprintPlanDraft | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [requestId, setRequestId] = useState("");
  const [planId, setPlanId] = useState<string>();
  const [pendingPlanId, setPendingPlanId] = useState<string>();
  const [sprintNames, setSprintNames] = useState<Record<number, string>>({});
  const [taskEdits, setTaskEdits] = useState<Record<string, { assigneeId?: string; dueDate?: string; description?: string; expectedOutput?: string }>>({});
  const members = useApi(() => sessionId ? listSessionMembers(sessionId) : Promise.resolve([]), [sessionId]);
  const taskTitles = new Map(draft?.sprints.flatMap(sprint =>
    sprint.tasks.flatMap(task => task.key ? [[task.key, task.title] as const] : []),
  ));
  const unfinishedEdits = Object.values(taskEdits).some(edit =>
    (edit.description !== undefined && !edit.description.trim()) || (edit.expectedOutput !== undefined && !edit.expectedOutput.trim()),
  );
  const tasksByPath = new Map<string, string[]>();
  draft?.sprints.forEach((sprint, sprintIndex) => sprint.tasks.forEach((task, taskIndex) => {
    const edit = taskEdits[`${sprintIndex}/${taskIndex}`];
    const scope = `${edit?.description ?? task.description ?? ""} ${edit?.expectedOutput ?? task.expectedOutput ?? ""}`;
    const paths = new Set(scope.match(commonProjectPaths)?.map(path => path.replace(/\.+$/, "").toLowerCase()));
    paths.forEach(path => tasksByPath.set(path, [...(tasksByPath.get(path) ?? []), task.title]));
  }));
  const possiblySharedPaths = [...tasksByPath].filter(([, tasks]) => tasks.length > 1);

  const scopeMissing = !initialProjectId && projects.data?.items.length === 0
    || Boolean(projectId && !initialSessionId && sessions.data?.items.length === 0);

  useEffect(() => {
    if (!pendingPlanId) return;
    let stopped = false;
    let timer: ReturnType<typeof setTimeout>;
    const deadline = Date.now() + 210_000;
    async function readPlan(id: string) {
      try {
        const plan = await getAiPlan(id);
        if (stopped) return;
        if (plan.status === "generating" && Date.now() < deadline) {
          timer = setTimeout(() => void readPlan(id), 2_500);
          return;
        }
        if (plan.status === "ready" && plan.draft) {
          setDraft(plan.draft);
          setRequestId(newRequestId());
          toast.success("Đã lưu nháp kế hoạch. Hãy kiểm tra trước khi chốt.");
        } else {
          toast.error(plan.error ?? "Kế hoạch chưa sẵn sàng. Xem trạng thái trong thư viện plan.");
        }
      } catch (error) {
        if (!stopped) toast.error(errorMessage(error));
      }
      if (!stopped) {
        setPendingPlanId(undefined);
        setBusy(null);
      }
    }
    timer = setTimeout(() => void readPlan(pendingPlanId), 2_500);
    return () => { stopped = true; clearTimeout(timer); };
  }, [pendingPlanId]);

  async function runDraft() {
    if (!projectId || !sessionId) {
      toast.error("Chọn dự án và phiên trước khi soạn kế hoạch.");
      return;
    }
    setBusy("draft");
    setDraft(null);
    setPlanId(undefined);
    setSprintNames({});
    setTaskEdits({});
    try {
      const result = await draftSprintPlan({
        projectId,
        sessionId,
        sprintCount: sprintCount ? Number(sprintCount) : undefined,
        startDate: startDate ? new Date(startDate).toISOString() : undefined,
      });
      setDraft(result);
      setRequestId(newRequestId());
      toast.success("Đã soạn xong bản nháp — hãy duyệt rồi chốt.");
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(null);
    }
  }

  async function runConfirm() {
    if (!draft) return;
    setBusy("confirm");
    try {
      await confirmSprintPlan({
        projectId,
        sessionId,
        draft: {
          ...draft.raw,
          sprints: Array.isArray(draft.raw.sprints) ? draft.raw.sprints.map((sprint, index) => ({
            ...sprint,
            ...(sprintNames[index] !== undefined && { name: sprintNames[index].trim() }),
            tasks: Array.isArray(sprint.tasks) ? sprint.tasks.map((task: Record<string, unknown>, taskIndex: number) =>
              ({ ...task, ...taskEdits[`${index}/${taskIndex}`] })) : [],
          })) : [],
        },
        requestId,
        ...(planId && { planId }),
        ...(draft.templateVersion !== null && { templateVersion: draft.templateVersion }),
      });
      toast.success("Đã chốt kế hoạch sprint từ bản nháp.");
      setConfirmOpen(false);
      setDraft(null);
      onConfirmed?.();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(null);
    }
  }

  async function runGenerate() {
    if (!projectId || !sessionId) {
      toast.error("Chọn dự án và phiên trước khi sinh plan.");
      return;
    }
    setBusy("generate");
    setDraft(null);
    setPlanId(undefined);
    setSprintNames({});
    setTaskEdits({});
    try {
      const plan = await generatePlan({
        projectId,
        sessionId,
        sprintCount: sprintCount ? Number(sprintCount) : undefined,
        startDate: startDate ? new Date(startDate).toISOString() : undefined,
      });
      if (plan.status === "generating") {
        setPlanId(plan.planId);
        setPendingPlanId(plan.planId);
        return;
      }
      if (plan.status !== "ready" || !plan.draft) {
        toast.error(plan.error ?? "Kế hoạch này không có bản nháp đang chờ duyệt.");
        setBusy(null);
        return;
      }
      setDraft(plan.draft);
      setPlanId(plan.planId);
      setRequestId(newRequestId());
      toast.success("Đã tải bản nháp. Hãy kiểm tra trước khi chốt.");
    } catch (err) {
      toast.error(errorMessage(err));
    }
    setBusy(null);
  }

  return (
    <section aria-label="Trợ lý lập sprint" className="space-y-4">
      <SketchCard hover={false} className="relative space-y-4 p-4 sm:p-5">
        <Tape variant="candy" rotate={-4} className="-top-3 left-8 !w-16 !h-5" />
        <div className="flex flex-wrap items-center gap-2">
          <span className="grid h-10 w-10 place-items-center rounded-[11px] border-2 border-[var(--ink)] bg-[var(--blue-mist)] text-[var(--royal)]">
            <VSparkles size={19} />
          </span>
          <div>
            <h2 className="text-lg font-extrabold leading-tight">Chọn phiên và tạo bản nháp</h2>
            <p className="text-[0.78rem] text-[var(--ink-soft)]">
              Hệ thống chia việc từ tài liệu của phiên. Bạn xem, điều chỉnh và xác nhận trước khi giao.
            </p>
          </div>
        </div>

        {projects.error ? (
          <SectionError message={projects.error} onRetry={projects.reload} />
        ) : sessions.error ? (
          <SectionError message={sessions.error} onRetry={sessions.reload} />
        ) : (
          <div className="grid min-w-0 gap-3 sm:grid-cols-[repeat(2,minmax(0,1fr))]" data-slot="collection-toolbar">
            <div className="min-w-0 space-y-1">
              <label className="text-xs font-bold" htmlFor="ai-project">Dự án *</label>
              <select
                id="ai-project"
                value={projectId}
                disabled={Boolean(initialProjectId) || Boolean(busy)}
                onChange={(e) => { setProjectId(e.target.value); setSessionId(""); setDraft(null); setPlanId(undefined); }}
                className="focus-ink w-full rounded-[9px] border-2 border-[var(--ink)] bg-[var(--paper)] px-2.5 py-2 text-sm font-semibold"
              >
                <option value="">— Chọn dự án —</option>
                {initialProjectId && !projects.data?.items.some(item => item.id === initialProjectId) && <option value={initialProjectId}>Dự án của phiên này</option>}
                {(projects.data?.items ?? []).map((p) => (
                  <option key={p.id} value={p.id}>{p.code} — {p.name}</option>
                ))}
              </select>
            </div>
            <div className="min-w-0 space-y-1">
              <label className="text-xs font-bold" htmlFor="ai-session">Phiên *</label>
              <select
                id="ai-session"
                value={sessionId}
                disabled={!projectId || sessions.loading || Boolean(initialSessionId) || Boolean(busy)}
                onChange={(e) => { setSessionId(e.target.value); setDraft(null); setPlanId(undefined); }}
                className="focus-ink w-full rounded-[9px] border-2 border-[var(--ink)] bg-[var(--paper)] px-2.5 py-2 text-sm font-semibold"
              >
                <option value="">{!projectId ? "Chọn dự án trước" : sessions.loading ? "Đang tải các phiên…" : scopeMissing ? "Dự án chưa có phiên" : "Chọn phiên"}</option>
                {initialSessionId && !sessions.data?.items.some(item => item.id === initialSessionId) && <option value={initialSessionId}>Phiên đang thiết lập</option>}
                {(sessions.data?.items ?? []).map((s) => (
                  <option key={s.id} value={s.id}>{s.code} — {s.name}</option>
                ))}
              </select>
            </div>
            <details className="space-y-2 sm:col-span-2">
              <summary className="cursor-pointer text-sm font-bold">Tùy chọn lịch</summary>
              <div className="grid gap-2 sm:grid-cols-2">
              <div className="space-y-1">
              <label className="text-xs font-bold" htmlFor="ai-count">Số sprint (1-8)</label>
              <SketchInput
                id="ai-count"
                type="number"
                min={1}
                max={8}
                value={sprintCount}
                onChange={(e) => setSprintCount(e.target.value)}
                placeholder="Tự động chọn"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-bold" htmlFor="ai-start">Ngày bắt đầu</label>
              <SketchInput id="ai-start" type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
            </div>
              </div>
            </details>
          </div>
        )}

        {scopeMissing && !projects.loading && !sessions.loading && (
          <NoteCard title="Chưa có phạm vi để lập kế hoạch" tone="yellow">
            Bạn cần có dự án đang quản lý và phiên đang chạy (có ít nhất 1 sinh viên) trước khi soạn kế hoạch.
            Mở phiên mới ở trang <b>Phiên thực tập</b> hoặc <b>Điều phối phiên</b>.
          </NoteCard>
        )}

        <div className="flex flex-wrap items-center gap-2.5">
          <InkButton variant="royal" size="md" disabled={busy !== null || !projectId || !sessionId} onClick={runGenerate}>
            <VBot size={16} /> {busy === "generate" ? "Đang tạo bản nháp…" : "Tạo bản nháp"}
          </InkButton>
          {busy && (
            <span className="inline-flex items-center gap-2 text-[0.78rem] font-semibold text-[var(--ink-soft)]">
              <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-[var(--ink)] border-t-transparent" aria-hidden="true" />
              AI có thể mất tới 1-2 phút — tránh bấm lặp.
            </span>
          )}
        </div>
        <details><summary className="cursor-pointer text-sm font-bold">Tùy chọn xem nhanh</summary>
          <div className="mt-2"><InkButton variant="outline" size="sm" disabled={busy !== null || !projectId || !sessionId} onClick={runDraft}>Xem nháp không lưu</InkButton></div>
        </details>
      </SketchCard>

      {/* Xem trước nháp */}
      {busy === "draft" && !draft && <PencilLines rows={4} />}
      {draft && (
        <SketchCard hover={false} className="space-y-4 p-4 sm:p-5">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-[1.05rem] font-extrabold">Nháp kế hoạch · {draft.sprints.length} sprint</h3>
            <span className="ml-auto flex flex-wrap gap-2">
              <InkButton variant="ghost" size="sm" disabled={busy !== null} onClick={() => setDraft(null)}>
                Bỏ nháp
              </InkButton>
              <InkButton variant="royal" size="sm" disabled={busy !== null || unfinishedEdits || Object.values(sprintNames).some(name => !name.trim())} onClick={() => setConfirmOpen(true)}>
                <VCheck size={14} /> {busy === "confirm" ? "Đang áp dụng…" : "Xác nhận áp dụng"}
              </InkButton>
            </span>
          </div>
          {unfinishedEdits && <p role="status" className="rounded-lg border border-[var(--warning)] p-2 text-sm">Điền phạm vi và đầu ra ở các nhiệm vụ vừa chỉnh trước khi áp dụng.</p>}

          {draft.warnings.length > 0 && (
            <div className="space-y-1.5 rounded-[10px] border-2 border-dashed border-[var(--warning)] p-3">
              <p className="flex items-center gap-1.5 text-[0.8rem] font-bold text-[var(--warning)]">
                <VAlert size={14} /> {draft.warnings.length} cảnh báo từ hệ thống
              </p>
              <ul className="list-inside list-disc space-y-0.5 text-[0.72rem]">
                {draft.warnings.map((w, i) => (
                  <li key={i}>{w.taskTitle ? `${w.taskTitle}: ` : ""}{w.message}</li>
                ))}
              </ul>
            </div>
          )}
          {possiblySharedPaths.length > 0 && <details className="rounded-lg border border-[var(--warning)] p-3 text-sm">
            <summary className="focus-ink cursor-pointer font-bold">Các phần nhiều nhiệm vụ cùng nhắc đến</summary>
            <p className="mt-2">Nếu các việc cùng sửa một tệp, hãy chốt người phụ trách và thứ tự ghép PR.</p>
            <ul className="mt-2 list-disc space-y-1 pl-4">{possiblySharedPaths.map(([path, tasks]) => <li key={path}><strong>{path}</strong> · {tasks.join(", ")}</li>)}</ul>
          </details>}

          <div className="space-y-3">
            {draft.sprints.map((sprint, i) => (
              <div key={`${sprint.name}-${i}`} className="sketch-border-thin space-y-2.5 bg-[var(--paper)] p-3.5">
                <div className="flex flex-wrap items-center gap-2">
                  <InkBadge tone="blue">Sprint {i + 1}</InkBadge>
                  <label className="grid flex-1 gap-1 text-xs font-bold">Tên Sprint {i + 1}
                    <SketchInput value={sprintNames[i] ?? sprint.name} maxLength={256} disabled={Boolean(busy)} onChange={event => setSprintNames(prev => ({ ...prev, [i]: event.target.value }))} />
                  </label>
                  <span className="ml-auto text-[0.7rem] tabular text-[var(--ink-soft)]">
                    {sprint.startDate ? formatDateVN(sprint.startDate) : "?"} → {sprint.endDate ? formatDateVN(sprint.endDate) : "?"}
                  </span>
                </div>
                {sprint.goal && <p className="text-[0.76rem] text-[var(--ink-soft)]">{sprint.goal}</p>}
                {sprint.tasks.length === 0 ? (
                  <p className="text-[0.74rem] text-[var(--ink-soft)]">Sprint chưa có nhiệm vụ nào.</p>
                ) : (
                  <ul className="space-y-1.5">
                    {sprint.tasks.map((task, j) => (
                      <li key={task.key ?? j} className="rounded-[9px] border-[1.5px] border-[color-mix(in_srgb,var(--ink)_20%,transparent)] p-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="text-[0.8rem] font-bold">{task.title}</p>
                          {task.priority && (
                            <InkBadge tone={PRIORITY_META[task.priority]?.tone ?? "neutral"}>
                              {PRIORITY_META[task.priority]?.label ?? task.priority}
                            </InkBadge>
                          )}
                          {task.storyPoints !== null && <InkBadge tone="neutral">{task.storyPoints.toLocaleString("vi-VN")} điểm</InkBadge>}
                          {task.suggestedRole && <InkBadge tone="blue">{task.suggestedRole}</InkBadge>}
                          {task.dueDate && (
                            <span className="ml-auto inline-flex items-center gap-1 text-[0.66rem] text-[var(--ink-soft)]">
                              <VClock size={12} /> {formatDateVN(task.dueDate)}
                            </span>
                          )}
                        </div>
                        {task.description && <p className="mt-0.5 text-[0.72rem] text-[var(--ink-soft)]">{task.description}</p>}
                        <div className="mt-2 grid gap-2 sm:grid-cols-2">
                          <label className="grid gap-1 text-xs font-bold">Người thực hiện
                            <select className="focus-ink min-w-0 rounded-lg border border-[var(--ink)] bg-[var(--paper)] p-2"
                              value={taskEdits[`${i}/${j}`]?.assigneeId ?? task.assigneeId ?? ""} disabled={Boolean(busy) || members.loading}
                              onChange={event => { const assigneeId = event.target.value; setTaskEdits(current => ({ ...current, [`${i}/${j}`]: { ...current[`${i}/${j}`], assigneeId } })); }}>
                              <option value="">Chưa phân công</option>{members.data?.filter(member => member.assignmentStatus === "active").map(member =>
                                <option key={member.userId} value={member.userId}>{member.displayName} · {member.role ?? "Thành viên"}</option>)}
                            </select>
                          </label>
                          <label className="grid gap-1 text-xs font-bold">Hạn nộp
                            <SketchInput type="date" value={(taskEdits[`${i}/${j}`]?.dueDate ?? task.dueDate ?? "").slice(0, 10)} disabled={Boolean(busy)}
                              onChange={event => { const dueDate = event.target.value; setTaskEdits(current => ({ ...current, [`${i}/${j}`]: { ...current[`${i}/${j}`], dueDate } })); }} />
                          </label>
                        </div>
                        {task.expectedOutput && <p className="mt-1 whitespace-pre-wrap break-words text-[0.72rem]"><strong>Đầu ra: </strong>{task.expectedOutput}</p>}
                        <details className="mt-2 text-sm">
                          <summary className="focus-ink cursor-pointer font-bold">Điều chỉnh phạm vi và đầu ra</summary>
                          <div className="mt-2 grid gap-2">
                            <label className="grid gap-1 font-semibold">Phạm vi nhiệm vụ
                              <textarea className="focus-ink min-w-0 rounded-lg border border-[var(--ink)] bg-[var(--paper-raised)] p-2" rows={3} maxLength={2000} disabled={Boolean(busy)}
                                value={taskEdits[`${i}/${j}`]?.description ?? task.description ?? ""}
                                onChange={event => { const description = event.target.value; setTaskEdits(current => ({ ...current, [`${i}/${j}`]: { ...current[`${i}/${j}`], description } })); }} />
                            </label>
                            <label className="grid gap-1 font-semibold">Đầu ra cần bàn giao
                              <textarea className="focus-ink min-w-0 rounded-lg border border-[var(--ink)] bg-[var(--paper-raised)] p-2" rows={2} maxLength={2000} disabled={Boolean(busy)}
                                value={taskEdits[`${i}/${j}`]?.expectedOutput ?? task.expectedOutput ?? ""}
                                onChange={event => { const expectedOutput = event.target.value; setTaskEdits(current => ({ ...current, [`${i}/${j}`]: { ...current[`${i}/${j}`], expectedOutput } })); }} />
                            </label>
                          </div>
                        </details>
                        {task.documentation && (
                          <details className="mt-2 min-w-0 text-[0.74rem]">
                            <summary className="focus-ink cursor-pointer font-bold">Hướng dẫn thực hiện nhiệm vụ</summary>
                            <p className="mt-2 whitespace-pre-wrap break-words leading-relaxed">{task.documentation}</p>
                          </details>
                        )}
                        {task.dependsOn.length > 0 && (
                          <p className="mt-1 text-[0.72rem] text-[var(--ink-soft)]">
                            Phụ thuộc vào {task.dependsOn.map(key => taskTitles.get(key) ?? key).join(", ")}
                          </p>
                        )}
                        {task.acceptanceCriteria.length > 0 && (
                          <ul className="mt-1 list-inside list-disc text-[0.7rem] text-[var(--ink-soft)]">
                            {task.acceptanceCriteria.map((a) => <li key={a}>{a}</li>)}
                          </ul>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ))}
          </div>

          {draft.milestones.length > 0 && (
            <div className="space-y-1.5">
              <p className="eyebrow">Mốc giao</p>
              <ul className="space-y-1">
                {draft.milestones.map((m, i) => (
                  <li key={i} className="flex flex-wrap items-center gap-2 text-[0.76rem]">
                    <VTarget size={13} className="text-[var(--ink-soft)]" />
                    <span className="font-bold">{m.title ?? "Mốc"}</span>
                    {m.dueDate && <span className="text-[var(--ink-soft)]">hạn {formatDateVN(m.dueDate)}</span>}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </SketchCard>
      )}

      {/* Xác nhận chốt */}
      <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Chốt kế hoạch từ nháp AI?</DialogTitle>
            <DialogDescription>
              Hệ thống kiểm tra phân công, ngày và các việc phụ thuộc trước khi tạo nhiệm vụ cho sinh viên.
            </DialogDescription>
          </DialogHeader>
          <div className="flex justify-end gap-2">
            <InkButton variant="ghost" size="sm" onClick={() => setConfirmOpen(false)}>Hủy</InkButton>
            <InkButton variant="royal" size="sm" disabled={busy !== null} onClick={runConfirm}>
              <VCheck size={14} /> {busy === "confirm" ? "Đang chốt…" : "Chốt kế hoạch"}
            </InkButton>
          </div>
        </DialogContent>
      </Dialog>
    </section>
  );
}

/* =====================================================================
 * KHỐI 2 — THƯ VIỆN PLAN AI
 * ===================================================================== */

function PlanLibrary() {
  const sessions = useApi(() => listOpSessions({ page: 1, pageSize: 50 }), []);
  const [sessionId, setSessionId] = useState("");
  const plans = useApi(
    () => (sessionId ? listAiPlans(sessionId) : Promise.resolve([])),
    [sessionId],
  );
  const [detailId, setDetailId] = useState<string | null>(null);

  return (
    <section aria-label="Thư viện plan AI" className="space-y-4">
      <SketchCard hover={false} className="space-y-3 p-4 sm:p-5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="grid h-10 w-10 place-items-center rounded-[11px] border-2 border-[var(--ink)] bg-[var(--note-mint)] text-[var(--note-mint-ink)]">
            <VLayers size={19} />
          </span>
          <div>
            <h2 className="text-lg font-extrabold leading-tight">Thư viện plan AI</h2>
            <p className="text-[0.78rem] text-[var(--ink-soft)]">Lịch sử các kế hoạch AI đã sinh theo phiên.</p>
          </div>
        </div>
        <div className="max-w-md space-y-1">
          <label className="text-xs font-bold" htmlFor="plan-session">Phiên</label>
          <select
            id="plan-session"
            value={sessionId}
            onChange={(e) => setSessionId(e.target.value)}
            className="focus-ink w-full rounded-[9px] border-2 border-[var(--ink)] bg-[var(--paper)] px-2.5 py-2 text-sm font-semibold"
          >
            <option value="">— Chọn phiên để xem plan —</option>
            {(sessions.data?.items ?? []).map((s) => (
              <option key={s.id} value={s.id}>{s.code} — {s.name}</option>
            ))}
          </select>
        </div>

        {!sessionId ? (
          <EmptyState
            icon={VInbox}
            title="Chưa chọn phiên"
            note="Chọn một phiên bạn quản lý để xem các kế hoạch AI đã sinh cho phiên đó."
          />
        ) : plans.loading ? (
          <PencilLines rows={3} />
        ) : plans.error ? (
          <SectionError message={plans.error} onRetry={plans.reload} />
        ) : !plans.data || plans.data.length === 0 ? (
          <EmptyState
            icon={VInbox}
            title="Phiên này chưa có plan AI nào"
            note="Dùng khối Trợ lý lập Sprint phía trên với đúng phiên này để sinh plan đầu tiên."
          />
        ) : (
          <div className="grid gap-3 md:grid-cols-2">
            {plans.data.map((plan) => (
              <button
                key={plan.planId}
                type="button"
                onClick={() => setDetailId(plan.planId)}
                className="focus-ink sketch-card sketch-card-hover flex flex-col gap-2 p-4 text-left"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <InkBadge tone={plan.status === "confirmed" ? "green" : "amber"} dot>{plan.status}</InkBadge>
                  {plan.hasDraft && <InkBadge tone="blue">có nháp</InkBadge>}
                  <span className="ml-auto text-[0.68rem] text-[var(--ink-soft)]">
                    {plan.createdAt ? formatDateTimeVN(plan.createdAt) : "—"}
                  </span>
                </div>
                <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[0.78rem] font-semibold tabular">
                  <span className="inline-flex items-center gap-1"><VTarget size={13} /> {plan.sprintCount ?? 0} sprint</span>
                  <span className="inline-flex items-center gap-1"><VPlay size={12} /> {plan.taskCount ?? 0} nhiệm vụ</span>
                  <span className="inline-flex items-center gap-1 text-[var(--ink-soft)]">mẫu v{plan.templateVersion ?? "?"}</span>
                </p>
              </button>
            ))}
          </div>
        )}
      </SketchCard>

      {detailId && <PlanDetailDialog planId={detailId} onClose={() => setDetailId(null)} />}
    </section>
  );
}

function PlanDetailDialog({ planId, onClose }: { planId: string; onClose: () => void }) {
  const { data, loading, error, reload } = useApi(() => getAiPlan(planId), [planId]);
  useEffect(()=>{if(data?.status!=='generating')return;const timer=setInterval(()=>{if(document.visibilityState==='visible')reload();},3000);return()=>clearInterval(timer);},[data?.status,reload]);

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[88vh] overflow-y-auto sm:max-w-3xl">
        {error ? (
          <>
            <DialogHeader><DialogTitle>Không tải được plan</DialogTitle></DialogHeader>
            <SectionError message={error} onRetry={reload} />
          </>
        ) : loading || !data ? (
          <>
            <DialogHeader><DialogTitle>Đang tải plan…</DialogTitle></DialogHeader>
            <PencilLines rows={4} />
          </>
        ) : (
          <>
            <DialogHeader>
              <div className="flex flex-wrap items-center gap-2">
                <InkBadge tone={data.status === "confirmed" ? "green" : "amber"} dot>{data.status}</InkBadge>
                {data.deduped && <InkBadge tone="blue">bản tái sử dụng</InkBadge>}
              </div>
              <DialogTitle className="mt-1.5">
                Plan AI · {data.sprintCount ?? 0} sprint / {data.taskCount ?? 0} nhiệm vụ
              </DialogTitle>
              <DialogDescription>
                {data.createdAt ? formatDateTimeVN(data.createdAt) : "—"} · mẫu v{data.templateVersion ?? "?"}
              </DialogDescription>
            </DialogHeader>

            <PlanProcessingStatus processing={data.processing}/>
            {data.error && (
              <p className="rounded-[10px] border-2 border-dashed border-[var(--danger)] p-3 text-[0.78rem] text-[var(--danger)]">
                {data.error}
              </p>
            )}
            {data.warnings.length > 0 && (
              <div className="space-y-1 rounded-[10px] border-2 border-dashed border-[var(--warning)] p-3">
                <p className="text-[0.8rem] font-bold text-[var(--warning)]">Cảnh báo hiện hành</p>
                <ul className="list-inside list-disc text-[0.72rem]">
                  {data.warnings.map((w, i) => <li key={i}>{w.taskTitle ? `${w.taskTitle}: ` : ""}{w.message}</li>)}
                </ul>
              </div>
            )}

            {data.draft ? (
              <div className="space-y-3">
                {data.draft.sprints.map((sprint, i) => (
                  <div key={`${sprint.name}-${i}`} className="sketch-border-thin space-y-2 bg-[var(--paper)] p-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <InkBadge tone="blue">Sprint {i + 1}</InkBadge>
                      <p className="font-bold">{sprint.name}</p>
                      <span className="ml-auto text-[0.68rem] tabular text-[var(--ink-soft)]">
                        {sprint.startDate ? formatDateVN(sprint.startDate) : "?"} → {sprint.endDate ? formatDateVN(sprint.endDate) : "?"}
                      </span>
                    </div>
                    <ul className="space-y-1">
                      {sprint.tasks.map((task, j) => (
                        <li key={task.key ?? j} className="flex flex-wrap items-center gap-2 text-[0.76rem]">
                          <span className="min-w-0 flex-1 truncate font-semibold">{task.title}</span>
                          {task.priority && (
                            <InkBadge tone={PRIORITY_META[task.priority]?.tone ?? "neutral"}>
                              {PRIORITY_META[task.priority]?.label ?? task.priority}
                            </InkBadge>
                          )}
                          {task.storyPoints !== null && (
                            <span className="tabular text-[var(--ink-soft)]">{task.storyPoints.toLocaleString("vi-VN")} điểm</span>
                          )}
                          {task.suggestedRole && (
                            <span className="inline-flex items-center gap-1 text-[0.66rem] text-[var(--ink-soft)]">
                              <VUsers size={12} /> {task.suggestedRole}
                            </span>
                          )}
                          {task.expectedOutput && <p className="w-full whitespace-pre-wrap break-words"><strong>Đầu ra: </strong>{task.expectedOutput}</p>}
                          {task.documentation && (
                            <details className="w-full min-w-0">
                              <summary className="focus-ink cursor-pointer font-bold">Hướng dẫn thực hiện nhiệm vụ</summary>
                              <p className="mt-2 whitespace-pre-wrap break-words leading-relaxed">{task.documentation}</p>
                            </details>
                          )}
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
                {data.draft.sprints.length === 0 && (
                  <EmptyState icon={VInbox} title="Plan chưa có sprint nào" />
                )}
              </div>
            ) : (
              <EmptyState icon={VInbox} title="Plan này chưa có nội dung nháp" note="Nội dung sẽ có sau khi AI hoàn tất." />
            )}

            {data.status === "confirmed" && (
              <div className="flex items-center gap-3">
                <StampMoc tone="blue" rotate={-6}>Đã chốt</StampMoc>
                <p className="text-[0.76rem] text-[var(--ink-soft)]">Kế hoạch đã được giảng viên duyệt và áp dụng.</p>
              </div>
            )}
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
