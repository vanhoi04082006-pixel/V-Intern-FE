"use client";

import { useId, useState } from "react";
import { addTaskComment, getComments, getHistory, getTask, statusLabels, updateOwnTask, type Task } from "@/lib/api/work";
import { confirmCodeReview, listCodeReviews, listSubmissions, rubricKeys, runCodeReview, submitCode, withdrawCode, type ReviewRubric, type TaskSubmission } from "@/lib/api/submissions";
import { getTaskSpec } from "@/lib/api/templates";
import { deleteTask, managerTransitions, saveManagedTask } from "@/lib/api/management";
import { InkButton } from "@/ui-ux/components/notebook/reveal";
import { InkBadge, SketchCard, formatDateTimeVN } from "@/ui-ux/components/notebook/ui";
import { PencilLines, SectionError, SketchInput, SketchTextarea, StaffPageHeader } from "@/ui-ux/components/staff/staff-kit";
import { useApi } from "@/ui-ux/lib/use-api";
import { ActionError, InkLink, useLiveAction } from "./live-actions";
import { SubmissionAiReview } from "./submission-ai-review";

const reviewLabels: Record<(typeof rubricKeys)[number], string> = {
  functional: "Đúng chức năng", quality: "Chất lượng mã", testing: "Kiểm thử", errors: "Xử lý lỗi", security: "Bảo mật", dod: "Tiêu chí hoàn thành",
};
const submissionLabels = { submitted: "Chờ duyệt", approved: "Đã duyệt", rework: "Cần sửa", ai_rework: "Đánh giá tự động yêu cầu chỉnh sửa", withdrawn: "Đã rút" };

export function TaskDetail({ id, role, canReview, canManage = false }: { id: string; role: "intern" | "instructor" | "admin"; canReview: boolean; canManage?: boolean }) {
  const task = useApi(() => getTask(id), [id]);
  if (task.loading) return <PencilLines />;
  if (!task.data) return <SectionError message={task.error ?? "Không tìm thấy nhiệm vụ."} onRetry={task.reload} />;
  return <TaskBody key={id} task={task.data} role={role} canReview={canReview} canManage={canManage} reloadTask={task.reload} />;
}

function TaskBody({ task, role, canReview, canManage, reloadTask }: { task: Task; role: "intern" | "instructor" | "admin"; canReview: boolean; canManage: boolean; reloadTask: () => void }) {
  const id = task.id;
  const spec = useApi(() => getTaskSpec(id), [id]);
  const submissions = useApi(() => listSubmissions(id), [id]);
  const [logPage, setLogPage] = useState(1);
  const comments = useApi(() => getComments(id, logPage), [id, logPage]);
  const history = useApi(() => getHistory(id, logPage), [id, logPage]);
  const action = useLiveAction(() => { reloadTask(); submissions.reload(); history.reload(); });
  const commentAction = useLiveAction(comments.reload);
  const [progress, setProgress] = useState<string | null>(null);
  const [url, setUrl] = useState("");
  const [summary, setSummary] = useState("");
  const [ref, setRef] = useState("");
  const [comment, setComment] = useState("");
  const [withdrawId, setWithdrawId] = useState<string | null>(null);

  return <div className="space-y-5">
    <InkLink href={role === "intern" ? "/intern/work" : role === "admin" ? "/admin/tasks" : "/instructor/sprints"}>Quay lại công việc</InkLink>
    <StaffPageHeader eyebrow={task.code} title={task.title} sub={statusLabels[task.status]} />
    <SketchCard hover={false} className="space-y-3 p-5">
      <p className="whitespace-pre-wrap">{task.description ?? "Chưa có mô tả."}</p>
      <p className="text-sm">Tiến độ {task.progress}%{task.dueDate && ` · Hạn ${formatDateTimeVN(task.dueDate)}`}</p>
      {role === "intern" && task.status === "todo" && <InkButton variant="royal" disabled={action.busy} onClick={() => void action.run(() => updateOwnTask(id, { status: "doing", expectedVersion: task.version }), "Đã bắt đầu công việc.")}>Bắt đầu công việc</InkButton>}
      {role === "intern" && task.status === "doing" && <form className="flex flex-wrap items-end gap-3" onSubmit={(e) => { e.preventDefault(); void action.run(async () => { await updateOwnTask(id, { progress: progress === null ? task.progress : Number(progress), expectedVersion: task.version }); setProgress(null); }, "Đã lưu tiến độ."); }}>
        <label className="grid max-w-40 gap-2 text-sm font-semibold">Tiến độ (%)<SketchInput type="number" min={0} max={100} step={1} required value={progress ?? task.progress} onChange={(e) => setProgress(e.target.value)} /></label>
        <InkButton type="submit" variant="royal" disabled={action.busy}>Lưu tiến độ</InkButton>
      </form>}
    </SketchCard>
    {spec.error ? <SectionError message={spec.error} onRetry={spec.reload} /> : spec.data && <SketchCard hover={false} className="space-y-4 p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-bold">Tài liệu nhiệm vụ</h2>
        {spec.data.blocked && <InkBadge tone="amber">Đang chờ nhiệm vụ phụ thuộc</InkBadge>}
      </div>
      <p className="text-xs font-semibold">
        {[spec.data.role, spec.data.estimatedHours === null ? null : `${spec.data.estimatedHours} giờ`, spec.data.complexity].filter(Boolean).join(" · ")}
      </p>
      <div className="space-y-1">
        <p className="font-bold">Yêu cầu</p>
        <p className="whitespace-pre-wrap">{spec.data.requirements}</p>
      </div>
      {spec.data.expectedOutput && <div className="space-y-1">
        <p className="font-bold">Kết quả mong đợi</p>
        <p className="whitespace-pre-wrap">{spec.data.expectedOutput}</p>
      </div>}
      {spec.data.dod.length > 0 && <div className="space-y-1">
        <p className="font-bold">Tiêu chí nghiệm thu</p>
        <ul className="list-inside list-disc space-y-1">{spec.data.dod.map((item, index) => <li key={index} className="break-words">{item}</li>)}</ul>
      </div>}
      {spec.data.skillTags.length > 0 && <div className="flex flex-wrap gap-2">
        {spec.data.skillTags.map(tag => <InkBadge key={tag} tone="blue">{tag}</InkBadge>)}
      </div>}
      {spec.data.documentation && <div className="space-y-1 border-t border-dashed pt-3">
        <p className="font-bold">Quy chuẩn và hướng dẫn</p>
        <p className="whitespace-pre-wrap break-words">{spec.data.documentation}</p>
      </div>}
      {spec.data.dependencies.length > 0 && <div className="space-y-1 border-t border-dashed pt-3">
        <p className="font-bold">Nhiệm vụ phụ thuộc</p>
        {spec.data.dependencies.map(item => <div key={item.taskId}><InkLink href={`/${role}/${role === "intern" ? "work" : "tasks"}/${item.taskId}`}>{item.code} · {item.title}</InkLink></div>)}
      </div>}
      {role === "intern" && <InkLink href="/intern/project">Đọc đề bài và quy chuẩn dự án</InkLink>}
    </SketchCard>}
    {canManage && <ManageTask task={task} returnPath={role === "admin" ? "/admin/tasks" : "/instructor/sprints"} reload={() => { reloadTask(); history.reload(); }} />}
    <ActionError message={action.error} />
    {role === "intern" && task.status === "doing" && <SketchCard hover={false} className="p-5">
      <h2 className="mb-3 text-lg font-bold">Nộp bài qua GitHub</h2>
      {task.repository?.fullName && <p className="mb-3 text-sm">Kho dự án <b>{task.repository.fullName}</b></p>}
      <form className="grid gap-3" onSubmit={(e) => { e.preventDefault(); void action.run(async () => {
        await submitCode(id, { prUrl: url.trim(), summary: summary.trim(), version: task.version, ...(ref.trim() && { ref: ref.trim() }) });
        setUrl(""); setSummary(""); setRef("");
      }, "Đã nộp bài."); }}>
        <label className="grid gap-2 text-sm font-semibold">URL GitHub<SketchInput type="url" value={url} onChange={(e) => setUrl(e.target.value)} required /></label>
        <label className="grid gap-2 text-sm font-semibold">Nhánh hoặc ref (nếu dùng)<SketchInput value={ref} onChange={(e) => setRef(e.target.value)} /></label>
        <label className="grid gap-2 text-sm font-semibold">Tóm tắt bài nộp<SketchTextarea value={summary} onChange={(e) => setSummary(e.target.value)} required /></label>
        <InkButton type="submit" variant="royal" className="w-fit" disabled={action.busy || !summary.trim()}>Nộp bài</InkButton>
      </form>
    </SketchCard>}
    <SketchCard hover={false} className="space-y-3 p-5">
      <h2 className="text-lg font-bold">Bài nộp</h2>
      {submissions.loading ? <PencilLines rows={2} /> : submissions.error ? <SectionError message={submissions.error} onRetry={submissions.reload} /> : submissions.data?.length ? submissions.data.map(entry => <article key={entry.id} className="space-y-2 rounded-lg border border-[var(--ink-faint)] p-4">
        <InkBadge tone={entry.status === "approved" ? "green" : "blue"}>{submissionLabels[entry.status]}</InkBadge>
        <p className="whitespace-pre-wrap break-words">{entry.summary}</p>
        {entry.headSha && <p className="break-all font-mono text-xs">SHA {entry.headSha}</p>}
        {entry.score !== null && <p>Điểm {entry.score}/100</p>}
        {entry.feedback && <p className="whitespace-pre-wrap">{entry.feedback}</p>}
        {role === "intern" && entry.headSha && ["submitted", "rework", "ai_rework"].includes(entry.status) && <SubmissionAiReview entry={entry} onSettled={() => { reloadTask(); submissions.reload(); history.reload(); }} />}
        {role === "intern" && entry.status === "submitted" && (withdrawId === entry.id ? <div className="flex flex-wrap gap-2">
          <InkButton variant="outline" disabled={action.busy} onClick={() => setWithdrawId(null)}>Giữ bài nộp</InkButton>
          <InkButton variant="royal" disabled={action.busy} onClick={() => void action.run(async () => { await withdrawCode(entry.id); setWithdrawId(null); }, "Đã rút bài nộp.")}>Xác nhận rút bài</InkButton>
        </div> : <InkButton variant="outline" onClick={() => setWithdrawId(entry.id)}>Rút bài nộp</InkButton>)}
        {canReview && entry.status === "submitted" && <ReviewSubmission entry={entry} version={task.version} reload={() => { reloadTask(); submissions.reload(); history.reload(); }} />}
      </article>) : <p className="text-sm">Chưa có bài nộp.</p>}
    </SketchCard>
    <div className="grid gap-4 lg:grid-cols-2">
      <SketchCard hover={false} className="space-y-3 p-5">
        <h2 className="text-lg font-bold">Trao đổi</h2>
        {comments.loading ? <PencilLines rows={2} /> : comments.error ? <SectionError message={comments.error} onRetry={comments.reload} /> : comments.data?.items.map(c => <article key={c.id} className="border-b border-[var(--ink-faint)] pb-2"><p className="whitespace-pre-wrap break-words">{c.content}</p><time className="text-xs" dateTime={c.createdAt}>{formatDateTimeVN(c.createdAt)}</time></article>)}
        <form className="space-y-2" onSubmit={(e) => { e.preventDefault(); void commentAction.run(async () => { await addTaskComment(id, comment.trim()); setComment(""); setLogPage(1); }, "Đã gửi trao đổi."); }}>
          <label className="grid gap-2 text-sm font-semibold">Nội dung<SketchTextarea value={comment} onChange={(e) => setComment(e.target.value)} maxLength={2000} required /></label>
          <ActionError message={commentAction.error} />
          <InkButton type="submit" variant="royal" disabled={commentAction.busy || !comment.trim()}>Gửi</InkButton>
        </form>
      </SketchCard>
      <SketchCard hover={false} className="space-y-3 p-5">
        <h2 className="text-lg font-bold">Lịch sử trạng thái</h2>
        {history.loading ? <PencilLines rows={2} /> : history.error ? <SectionError message={history.error} onRetry={history.reload} /> : history.data?.items.map(event => <article key={event.id}>
          <p>{event.fromStatus && `${statusLabels[event.fromStatus]} → `}{statusLabels[event.toStatus]}</p>
          <p className="text-xs">{formatDateTimeVN(event.createdAt)}{event.reason && ` · ${event.reason}`}</p>
        </article>)}
      </SketchCard>
    </div>
    <nav aria-label="Trang trao đổi và lịch sử" className="flex gap-3">
      <InkButton variant="outline" size="sm" disabled={logPage <= 1} onClick={() => setLogPage(logPage - 1)}>Trang trước</InkButton>
      <InkButton variant="outline" size="sm" disabled={Math.max(comments.data?.total ?? 0, history.data?.total ?? 0) <= logPage * 20} onClick={() => setLogPage(logPage + 1)}>Trang sau</InkButton>
    </nav>
  </div>;
}

function ManageTask({ task, returnPath, reload }: { task: Task; returnPath: string; reload: () => void }) {
  const [open, setOpen] = useState(false);
  const [removing, setRemoving] = useState(false);
  const action = useLiveAction(reload);
  return <SketchCard hover={false} className="space-y-3 p-5">
    <div className="flex flex-wrap gap-2">
      <InkButton variant="outline" disabled={action.busy} onClick={() => { setOpen(!open); setRemoving(false); }}>{open ? "Đóng chỉnh sửa" : "Sửa nhiệm vụ"}</InkButton>
      <InkButton variant="ghost" disabled={action.busy} onClick={() => { setRemoving(true); setOpen(false); }}>Xóa nhiệm vụ</InkButton>
    </div>
    {open && <form key={task.version} className="grid gap-3" onSubmit={event => {
      event.preventDefault();
      const fields = new FormData(event.currentTarget);
      const status = managerTransitions(task.status).find(item => item === fields.get("status"));
      void action.run(async () => {
        await saveManagedTask(task.id, { title: String(fields.get("title")).trim(), description: String(fields.get("description")).trim(), expectedVersion: task.version, ...(status && { status, reason: String(fields.get("reason")).trim() }) });
        setOpen(false);
      }, "Đã lưu nhiệm vụ.");
    }}>
      <label className="grid gap-1">Tên nhiệm vụ<SketchInput name="title" defaultValue={task.title} required maxLength={200} /></label>
      <label className="grid gap-1">Mô tả<SketchTextarea name="description" defaultValue={task.description ?? ""} /></label>
      {managerTransitions(task.status).length > 0 && <>
        <label className="grid gap-1">Chuyển trạng thái<select className="min-h-11 rounded-lg border-2 border-[var(--ink)] bg-[var(--paper)] px-3" name="status">
          <option value="">Giữ nguyên</option>{managerTransitions(task.status).map(status => <option key={status} value={status}>{statusLabels[status]}</option>)}
        </select></label>
        <label className="grid gap-1">Lý do đổi trạng thái<SketchInput name="reason" /></label>
      </>}
      <InkButton type="submit" variant="royal" className="w-fit" disabled={action.busy}>Lưu nhiệm vụ</InkButton>
    </form>}
    {removing && <div className="flex flex-wrap gap-2">
      <p>Bạn muốn xóa nhiệm vụ {task.code}?</p>
      <InkButton variant="royal" disabled={action.busy} onClick={() => void action.run(async () => { await deleteTask(task.id); window.location.assign(returnPath); }, "Đã xóa nhiệm vụ.")}>Xác nhận xóa</InkButton>
      <InkButton variant="ghost" disabled={action.busy} onClick={() => setRemoving(false)}>Quay lại</InkButton>
    </div>}
    <ActionError message={action.error} />
  </SketchCard>;
}

export function ReviewSubmission({ entry, version, reload }: { entry: TaskSubmission; version: number; reload: () => void }) {
  const reviews = useApi(() => listCodeReviews(entry.id), [entry.id]);
  const action = useLiveAction(() => { reviews.reload(); reload(); });
  const save = useLiveAction(reload);
  const [feedback, setFeedback] = useState("");
  const [reason, setReason] = useState("");
  const [penalty, setPenalty] = useState("");
  const [validationError, setValidationError] = useState<string | null>(null);
  const formId = useId();
  const latest = reviews.data?.find(review => review.headSha === entry.headSha);

  return <div className="space-y-4 border-t border-[var(--ink-faint)] pt-3">
    {reviews.loading ? <PencilLines rows={1} /> : reviews.error ? <SectionError message={reviews.error} onRetry={reviews.reload} /> : latest && <div className="space-y-1 text-sm">
      <p>Đánh giá tự động: {latest.result?.summary ?? latest.status}</p>
      {latest.evidence?.tests && <p>Kiểm thử {latest.evidence.tests.summary} · {latest.evidence.tests.passed} đạt · {latest.evidence.tests.failed} lỗi</p>}
      {latest.result?.findings.map((finding, index) => <p key={index}>{finding.file}:{finding.line} · {finding.message}</p>)}
    </div>}
    <div className="flex flex-wrap gap-2"><InkButton variant="outline" size="sm" disabled={action.busy || !entry.headSha} onClick={() => void action.run(() => runCodeReview(entry.id), "Đã gửi yêu cầu đánh giá mã.")}>Chạy đánh giá mã</InkButton><InkButton variant="ghost" size="sm" onClick={reviews.reload}>Tải lại đánh giá</InkButton></div>
    <ActionError message={action.error} />
    <form className="space-y-3" noValidate key={latest?.id ?? "manual"} onChange={() => setValidationError(null)} onSubmit={(e) => {
      e.preventDefault();
      const fields = new FormData(e.currentTarget);
      const invalidScore = rubricKeys.find(key => {
        const raw = String(fields.get(key) ?? "").trim();
        const value = Number(raw);
        return !raw || !Number.isFinite(value) || value < 0 || value > 100 || Number(value.toFixed(1)) !== value;
      });
      if (invalidScore) {
        setValidationError(`${reviewLabels[invalidScore]}: nhập điểm từ 0 đến 100, tối đa 1 chữ số thập phân.`);
        return;
      }
      const trimmedFeedback = feedback.trim();
      const trimmedReason = reason.trim();
      if (trimmedFeedback.length < 10 || trimmedFeedback.length > 4000) {
        setValidationError("Nhận xét cần từ 10 đến 4.000 ký tự (không tính khoảng trắng ở hai đầu).");
        return;
      }
      if (trimmedReason && (trimmedReason.length < 30 || trimmedReason.length > 2000)) {
        setValidationError("Lý do chấm thủ công cần từ 30 đến 2.000 ký tự (không tính khoảng trắng ở hai đầu).");
        return;
      }
      const penaltyValue = Number(penalty);
      if (penalty !== "" && (!Number.isFinite(penaltyValue) || penaltyValue < 0 || penaltyValue > 100 || Number(penaltyValue.toFixed(2)) !== penaltyValue)) {
        setValidationError("Điểm trừ đi muộn cần từ 0 đến 100, tối đa 2 chữ số thập phân.");
        return;
      }
      setValidationError(null);
      const rubric = Object.fromEntries(rubricKeys.map(key => [key, Number(fields.get(key))])) as ReviewRubric;
      void save.run(() => confirmCodeReview(entry.id, { rubric, feedback: trimmedFeedback, taskVersion: version, ...(trimmedReason && { overrideReason: trimmedReason }), ...(penalty !== "" && { confirmedLatePenalty: penaltyValue }) }), "Đã lưu quyết định của giảng viên.");
    }}>
      <fieldset className="grid gap-2 sm:grid-cols-3" disabled={save.busy}>
        <legend className="mb-2 text-sm font-bold">Điểm theo tiêu chí (0–100)</legend>
        {rubricKeys.map(key => <label key={key} className="grid gap-1 text-sm">{reviewLabels[key]}<SketchInput name={key} type="number" min={0} max={100} step={0.1} defaultValue={latest?.result?.rubric[key]} required /></label>)}
      </fieldset>
      <label className="grid gap-1 text-sm">Nhận xét<SketchTextarea value={feedback} onChange={e => setFeedback(e.target.value)} minLength={10} maxLength={4000} aria-describedby={`${formId}-feedback`} required /></label>
      <p id={`${formId}-feedback`} className="text-xs text-[var(--ink-muted)]">Từ 10 đến 4.000 ký tự, không tính khoảng trắng ở hai đầu.</p>
      <label className="grid gap-1 text-sm">Lý do chấm thủ công (khi cần)<SketchInput value={reason} onChange={e => setReason(e.target.value)} minLength={30} maxLength={2000} aria-describedby={`${formId}-reason`} /></label>
      <p id={`${formId}-reason`} className="text-xs text-[var(--ink-muted)]">Nếu nhập, cần từ 30 đến 2.000 ký tự. Khi duyệt bài chưa có kết quả AI đủ điều kiện, máy chủ yêu cầu lý do này.</p>
      {entry.latePenalty != null && <label className="grid gap-1 text-sm">Xác nhận điểm trừ đi muộn<SketchInput type="number" min={0} max={100} step={0.01} value={penalty} onChange={e => setPenalty(e.target.value)} /></label>}
      <ActionError message={validationError ?? save.error} />
      <InkButton variant="royal" type="submit" disabled={save.busy || !feedback.trim()}>Xác nhận đánh giá</InkButton>
    </form>
  </div>;
}
