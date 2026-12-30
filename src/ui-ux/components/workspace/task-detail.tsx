"use client";

import { useEffect, useId, useState } from "react";
import { addTaskComment, getComments, getHistory, getTask, statusLabels, updateOwnTask, type Task } from "@/lib/api/work";
import { confirmCodeReview, listCodeReviews, listSubmissions, rubricKeys, runCodeReview, submitCode, withdrawCode, type ReviewRubric, type TaskSubmission } from "@/lib/api/submissions";
import {isCodeReviewActive} from '@/lib/api/code-review-state';
import { getTaskSpec } from "@/lib/api/templates";
import { deleteTask, managerTransitions, saveManagedTask } from "@/lib/api/management";
import { InkButton } from "@/ui-ux/components/notebook/reveal";
import { InkBadge, SketchCard, formatDateTimeVN } from "@/ui-ux/components/notebook/ui";
import { PencilLines, SectionError, SketchInput, SketchTextarea, StaffPageHeader } from "@/ui-ux/components/staff/staff-kit";
import { useApi } from "@/ui-ux/lib/use-api";
import { ActionError, InkLink, useLiveAction } from "./live-actions";
import { SubmissionAiReview } from "./submission-ai-review";
import { SubmissionFeedback } from '@/components/product/code-review-result';
import { ApiError } from '@/lib/auth/api-client';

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
  const instructor = role === "instructor";
  const SpecContainer = instructor ? "details" : "section";

  const submissionSection = (
    <SketchCard hover={false} className="space-y-3 p-5">
      <h2 className="text-lg font-bold">Bài nộp</h2>
      {submissions.loading ? <PencilLines rows={2} /> : submissions.error ? <SectionError message={submissions.error} onRetry={submissions.reload} /> : submissions.data?.length ? submissions.data.map(entry => <article key={entry.id} className="space-y-2 rounded-lg border border-[var(--ink-faint)] p-4">
        <div className="flex flex-wrap items-center gap-2">
          <InkBadge tone={entry.status === 'approved' ? 'green' : ['ai_rework', 'rework'].includes(entry.status) ? 'red' : 'blue'}>{instructor && entry.status === "submitted" ? "Đã nộp" : submissionLabels[entry.status]}</InkBadge>
          {entry.submittedAt && <time className="text-xs text-[var(--ink-soft)]" dateTime={entry.submittedAt}>{formatDateTimeVN(entry.submittedAt)}</time>}
        </div>
        <p className="whitespace-pre-wrap break-words">{entry.summary}</p>
        {entry.prUrl && /^https:\/\/github\.com\//.test(entry.prUrl) && <a className="inline-flex font-semibold underline" href={entry.prUrl} target="_blank" rel="noreferrer">Mở bài nộp trên GitHub</a>}
        {entry.headSha && <details className="text-xs"><summary className="cursor-pointer">Phiên bản bài nộp</summary><p className="break-all font-mono">{entry.headSha}</p></details>}
        <SubmissionFeedback entry={entry} />
        {entry.status === 'ai_rework' && entry.feedback && <p className="whitespace-pre-wrap break-words">{entry.feedback}</p>}
        {role === "intern" && entry.headSha && entry.status !== 'withdrawn' && <SubmissionAiReview entry={entry} onSettled={() => { reloadTask(); submissions.reload(); history.reload(); }} />}
        {role === "intern" && entry.status === "submitted" && (withdrawId === entry.id ? <div className="flex flex-wrap gap-2">
          <InkButton variant="outline" disabled={action.busy} onClick={() => setWithdrawId(null)}>Giữ bài nộp</InkButton>
          <InkButton variant="royal" disabled={action.busy} onClick={() => void action.run(async () => { await withdrawCode(entry.id); setWithdrawId(null); }, "Đã rút bài nộp.")}>Xác nhận rút bài</InkButton>
        </div> : <InkButton variant="outline" onClick={() => setWithdrawId(entry.id)}>Rút bài nộp</InkButton>)}
        {canReview && entry.status === "submitted" && <ReviewSubmission entry={entry} version={task.version} reload={() => { reloadTask(); submissions.reload(); history.reload(); }} />}
      </article>) : <p className="text-sm">Chưa có bài nộp.</p>}
    </SketchCard>
  );

  return <div className="space-y-5">
    <InkLink href={role === "intern" ? "/intern/work" : role === "admin" ? "/admin/tasks" : "/#/instructor/grading"}>{role === "instructor" ? "Về danh sách chấm bài" : "Quay lại công việc"}</InkLink>
    <StaffPageHeader eyebrow={task.code} title={task.title} sub={[task.sprint?.name, statusLabels[task.status]].filter(Boolean).join(" · ")} />
    {instructor && submissionSection}
    <SketchCard hover={false} className="space-y-3 p-5">
      {instructor && <h2 className="text-lg font-extrabold">Công việc được giao</h2>}
      <p className="whitespace-pre-wrap">{task.description ?? "Chưa có mô tả."}</p>
      <p className="text-sm">Tiến độ {task.progress}%{task.dueDate && ` · Hạn ${formatDateTimeVN(task.dueDate)}`}</p>
      {role === "intern" && task.status === "todo" && <InkButton variant="royal" disabled={action.busy} onClick={() => void action.run(() => updateOwnTask(id, { status: "doing", expectedVersion: task.version }), "Đã bắt đầu công việc.")}>Bắt đầu công việc</InkButton>}
      {role === "intern" && task.status === "doing" && <form className="flex flex-wrap items-end gap-3" onSubmit={(e) => { e.preventDefault(); void action.run(async () => { await updateOwnTask(id, { progress: progress === null ? task.progress : Number(progress), expectedVersion: task.version }); setProgress(null); }, "Đã lưu tiến độ."); }}>
        <label className="grid max-w-40 gap-2 text-sm font-semibold">Tiến độ (%)<SketchInput type="number" min={0} max={100} step={1} required value={progress ?? task.progress} onChange={(e) => setProgress(e.target.value)} /></label>
        <InkButton type="submit" variant="royal" disabled={action.busy}>Lưu tiến độ</InkButton>
      </form>}
    </SketchCard>
    {spec.error ? <SectionError message={spec.error} onRetry={spec.reload} /> : spec.data && <SpecContainer className="sketch-card space-y-4 p-5">
      {instructor && <summary className="cursor-pointer text-lg font-extrabold">Tài liệu nhiệm vụ</summary>}
      <div className="flex flex-wrap items-center justify-between gap-2">
        {!instructor && <h2 className="text-lg font-bold">Tài liệu nhiệm vụ</h2>}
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
    </SpecContainer>}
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
    {!instructor && submissionSection}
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
  const [penalty, setPenalty] = useState<{ baseScore: number; latePenalty: number; score: number } | null>(null);
  const [acceptedPenalty, setAcceptedPenalty] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);
  const formId = useId();
  const latest = reviews.data?.[0];
  const statusText: Record<string, string> = {
    failed: "Chấm gặp sự cố kỹ thuật. Bài nộp đã được lưu và đang cần quản trị viên xử lý lại lượt chấm.",
    inconclusive: "Bài nộp còn thiếu bằng chứng hoặc kết quả kiểm thử để giảng viên xác nhận điểm.",
    needs_changes: "Bài cần chỉnh sửa theo các nhận xét dưới đây.", cancelled: "Lượt chấm đã dừng. Bài nộp và lịch sử vẫn được lưu.",
    queued: "Bài nộp đang chờ chấm.", waiting_ai: "Đang chờ dịch vụ chấm kết nối lại.", running: "Đang phân tích mã và chạy kiểm thử.",
  };
  const canConfirm = Boolean(entry.headSha && latest?.headSha === entry.headSha && latest?.status === 'awaiting_instructor' && !reviews.loading && !reviews.error);
  const { reload: reloadReviews, error: reviewError } = reviews;
  useEffect(() => {
    if (!latest || !isCodeReviewActive(latest.status) || reviewError) return;
    const refresh = () => { if (document.visibilityState === 'visible') reloadReviews(); };
    const timer = setTimeout(refresh, 2000);
    document.addEventListener('visibilitychange', refresh);
    return () => { clearTimeout(timer); document.removeEventListener('visibilitychange', refresh); };
  }, [latest, reviewError, reloadReviews]);

  return <div className="space-y-4 border-t border-[var(--ink-faint)] pt-3">
    <h3 className="font-extrabold">Kết quả chấm sơ bộ và kiểm thử</h3>
    {reviews.loading ? <PencilLines rows={1} /> : reviews.error ? <SectionError message={reviews.error} onRetry={reviews.reload} /> : latest && <div className="space-y-1 text-sm">
      {canConfirm && <p role="status" className="font-bold">Chấm sơ bộ đạt · Chờ giảng viên duyệt</p>}
      {typeof latest.result?.score === 'number' && latest.headSha === entry.headSha && <p className="font-bold">Điểm sơ bộ {latest.result.score}/100</p>}
      {!canConfirm && <p role="status" className={latest.status === "failed" ? "rounded-lg border border-[var(--danger)] bg-[var(--note-pink)] p-3 font-semibold text-[var(--danger)]" : "rounded-lg bg-[var(--blue-mist)] p-3"}>{statusText[latest.status] ?? "Đang cập nhật kết quả."}</p>}
      {latest.result?.summary && <p>{latest.result.summary}</p>}
      {!!latest.result?.limitations.length && <ul className="list-disc pl-5">{latest.result.limitations.map(item => <li key={item}>{item}</li>)}</ul>}
      {latest.evidence?.tests && <p>Kiểm thử {latest.evidence.tests.summary} · {latest.evidence.tests.passed} đạt · {latest.evidence.tests.failed} lỗi</p>}
      {!!latest.result?.findings.length && <details className="sketch-border-thin mt-2 p-2"><summary className="cursor-pointer font-bold">Xem phát hiện theo tệp</summary>
        {latest.result.findings.map((finding, index) => <p key={index}>{finding.file}:{finding.line} · {finding.message}</p>)}
      </details>}
    </div>}
    <div className="flex flex-wrap gap-2"><InkButton variant="outline" size="sm" disabled={action.busy || !entry.headSha || Boolean(latest&&isCodeReviewActive(latest.status))} onClick={() => void action.run(() => runCodeReview(entry.id), "Đã gửi yêu cầu đánh giá mã.")}>Chạy đánh giá mã</InkButton><InkButton variant="ghost" size="sm" onClick={reviews.reload}>Tải lại đánh giá</InkButton></div>
    <ActionError message={action.error} />
    {!canConfirm && <p role="status" className="text-sm">Giảng viên có thể xác nhận điểm sau khi bài nộp hiện tại qua bước chấm sơ bộ và kiểm thử.</p>}
    {canConfirm && <form className="space-y-3" noValidate key={latest?.id} onChange={event => {
      setValidationError(null);
      const target = event.target;
      if (target instanceof HTMLInputElement && rubricKeys.some(key => key === target.name)) {
        setPenalty(null); setAcceptedPenalty(false);
      }
    }} onSubmit={(e) => {
      e.preventDefault();
      if (!canConfirm) return;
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
      if (trimmedFeedback.length < 10 || trimmedFeedback.length > 4000) {
        setValidationError("Nhận xét cần từ 10 đến 4.000 ký tự (không tính khoảng trắng ở hai đầu).");
        return;
      }
      if (penalty && !acceptedPenalty) {
        setValidationError('Cần xác nhận điểm trừ theo bằng chứng và chính sách thời hạn trước khi lưu.');
        return;
      }
      setValidationError(null);
      const rubric = Object.fromEntries(rubricKeys.map(key => [key, Number(fields.get(key))])) as ReviewRubric;
      void save.run(async () => {
        try {
          return await confirmCodeReview(entry.id, { rubric, feedback: trimmedFeedback, taskVersion: version, ...(penalty && acceptedPenalty && { confirmedLatePenalty: penalty.latePenalty }) });
        } catch (error) {
          if (error instanceof ApiError && error.code === 'PARTICIPATION_PENALTY_CONFIRM_REQUIRED') {
            setPenalty(null); setAcceptedPenalty(false);
            if (typeof error.details === 'object' && error.details !== null && !Array.isArray(error.details)) {
              const { baseScore, latePenalty, score } = error.details as Record<string, unknown>;
              if (typeof baseScore === 'number' && typeof latePenalty === 'number' && typeof score === 'number'
                && [baseScore, latePenalty, score].every(value => Number.isFinite(value) && value >= 0 && value <= 100)
                && latePenalty > 0 && Math.abs(baseScore - latePenalty - score) < 0.01) {
                setPenalty({ baseScore, latePenalty, score });
              }
            }
          }
          throw error;
        }
      }, "Đã lưu quyết định của giảng viên.");
    }}>
      <fieldset className="grid gap-2 sm:grid-cols-3" disabled={save.busy}>
        <legend className="mb-2 text-sm font-bold">Quyết định của giảng viên · Điểm từng tiêu chí (0–100)</legend>
        {rubricKeys.map(key => <label key={key} className="grid gap-1 text-sm">{reviewLabels[key]}<SketchInput name={key} type="number" min={0} max={100} step={0.1} defaultValue={latest?.result?.rubric[key]} required /></label>)}
      </fieldset>
      <label className="grid gap-1 text-sm">Nhận xét<SketchTextarea value={feedback} onChange={e => setFeedback(e.target.value)} minLength={10} maxLength={4000} aria-describedby={`${formId}-feedback`} required /></label>
      <p id={`${formId}-feedback`} className="text-xs text-[var(--ink-muted)]">Từ 10 đến 4.000 ký tự, không tính khoảng trắng ở hai đầu.</p>
      {penalty && <section aria-label="Xác nhận điểm trừ do nộp trễ" className="space-y-3 rounded-lg border border-[var(--ink-faint)] p-3 text-sm">
        <h4 className="font-bold">Điểm sau khi xét thời hạn</h4>
        <dl className="grid grid-cols-3 gap-3"><div><dt>Rubric gốc</dt><dd className="font-bold">{penalty.baseScore}/100</dd></div><div><dt>Trừ nộp trễ</dt><dd className="font-bold">−{penalty.latePenalty}</dd></div><div><dt>Điểm cuối</dt><dd className="font-bold">{penalty.score}/100</dd></div></dl>
        <label className="flex items-start gap-2"><input type="checkbox" checked={acceptedPenalty} onChange={event => setAcceptedPenalty(event.target.checked)} disabled={save.busy} className="mt-1 size-4" />Tôi xác nhận trừ {penalty.latePenalty} điểm theo bằng chứng và chính sách thời hạn của phiên.</label>
        <p>Thay đổi rubric sẽ yêu cầu kiểm tra mức trừ lại. Backend tính và xác nhận điểm chính thức.</p>
      </section>}
      <ActionError message={validationError ?? save.error} />
      <p className="text-sm">Điểm chính thức từ 70 sẽ duyệt bài. Dưới 70, sinh viên nhận yêu cầu sửa kèm nhận xét.</p>
      <InkButton variant="royal" type="submit" disabled={save.busy || !feedback.trim() || Boolean(penalty && !acceptedPenalty)}>Xác nhận đánh giá</InkButton>
    </form>}
  </div>;
}
