"use client";

import { useMemo, useState } from "react";
import { useReducedMotion } from "framer-motion";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/ui-ux/components/ui/dialog";
import { toast } from "sonner";
import {
  VChevronRight,
  VDownload,
  VMedal,
  VStar,
  VTarget,
  VTrend,
  VUsers,
} from "@/ui-ux/components/icons/v-icons";
import { FadeIn, InkButton } from "@/ui-ux/components/notebook/reveal";
import { createReport, reportLabels, type ReportKind } from "@/lib/api/reports";
import { listProjects, listProjectSessions } from "@/ui-ux/lib/api/projects";
import { listMemberOptions, listSprints } from "@/lib/api/delivery";
import { SketchInput, SectionError } from "@/ui-ux/components/staff/staff-kit";
import { ActionError, selectStyle, useLiveAction } from "@/ui-ux/components/workspace/live-actions";
import {
  ErrorState,
  MetricTile,
  MiniBar,
  PageHeading,
  SkeletonBlock,
  InitialDot,
} from "@/ui-ux/components/staff/instructor-shared";
import { InkBadge, MarginNote, NoteCard, SketchCard } from "@/ui-ux/components/notebook/ui";
import { useApi } from "@/ui-ux/lib/use-api";
import {
  downloadBlob,
  exportReportPdf,
  exportReportXlsx,
  getReport,
  listReports,
} from "@/ui-ux/lib/api/instructor";
import { errorMessage } from "@/ui-ux/lib/api/api-client";
import type { ReportDetail, ReportMember, ReportRow } from "@/ui-ux/lib/types";
import { ReportSuggestionButton } from "./report-suggestions";

/* =====================================================================
 * BÁO CÁO — danh sách report thật (GET /reports), chi tiết snapshot
 * (GET /reports/{id}) và xuất file PDF/XLSX thật từ BE.
 * ===================================================================== */

function formatDate(iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime())
    ? iso
    : d.toLocaleDateString("vi-VN", { day: "2-digit", month: "2-digit", year: "numeric" });
}

function CreateReportDialog({ requestId, onClose, onCreated }: { requestId: string; onClose: () => void; onCreated: (id: string) => void }) {
  const [page, setPage] = useState(1);
  const [project, setProject] = useState("");
  const [session, setSession] = useState("");
  const [sprintPage, setSprintPage] = useState(1);
  const [memberPage, setMemberPage] = useState(1);
  const [sprint, setSprint] = useState("");
  const [student, setStudent] = useState("");
  const projects = useApi(() => listProjects({ page, pageSize: 15 }), [page]);
  const sessions = useApi(() => project ? listProjectSessions(project) : Promise.resolve([]), [project]);
  const sprints = useApi(() => project ? listSprints({ projectId: project, sessionId: session || undefined, page: sprintPage, pageSize: 10 }) : Promise.resolve(null), [project, session, sprintPage]);
  const members = useApi(() => project ? listMemberOptions({ projectId: project, sessionId: session || undefined, page: memberPage }) : Promise.resolve(null), [project, session, memberPage]);
  const action = useLiveAction();
  function selectSession(id: string) {
    setSession(id);
    setSprint("");
    setStudent("");
    setSprintPage(1);
    setMemberPage(1);
  }
  function selectProject(id: string) {
    setProject(id);
    selectSession("");
  }
  return <Dialog open onOpenChange={open => !open && !action.busy && onClose()}>
    <DialogContent className="max-h-[85vh] overflow-auto">
      <DialogHeader>
        <DialogTitle>Tạo báo cáo</DialogTitle>
        <DialogDescription>Chọn phạm vi có sinh viên được phân công để lưu và xuất báo cáo.</DialogDescription>
      </DialogHeader>
      <form className="grid gap-3" onSubmit={event => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        const from = String(form.get("from"));
        const to = String(form.get("to"));
        void action.run(async () => {
          const result = await createReport({
            title: String(form.get("title")).trim(), projectId: project, kind: form.get("kind") as ReportKind, requestId,
            ...(session && { sessionId: session }), ...(sprint && { sprintId: sprint }), ...(student && { studentId: student }),
            ...(from && { from }), ...(to && { to }),
          });
          onCreated(result.id);
        }, "Đã tạo báo cáo.");
      }}>
        <label className="grid gap-1">Tên báo cáo<SketchInput name="title" required maxLength={200} /></label>
        <label className="grid gap-1">Loại báo cáo<select name="kind" className={selectStyle}>{Object.entries(reportLabels).map(([kind, label]) => <option key={kind} value={kind}>{label}</option>)}</select></label>
        <label className="grid gap-1">Dự án<select aria-label="Dự án" required className={selectStyle} value={project} onChange={event => selectProject(event.target.value)}>
          <option value="">Chọn dự án</option>{projects.data?.items.map(item => <option key={item.id} value={item.id}>{item.code} · {item.name}</option>)}
        </select></label>
        {projects.error && <SectionError message={projects.error} onRetry={projects.reload} />}
        {(projects.data?.totalPages ?? 0) > 1 && <nav aria-label="Trang dự án" className="flex items-center gap-2">
          <InkButton type="button" variant="outline" size="sm" disabled={page === 1} onClick={() => { setPage(page - 1); selectProject(""); }}>Trước</InkButton><span>Trang {page}</span>
          <InkButton type="button" variant="outline" size="sm" disabled={page >= (projects.data?.totalPages ?? 1)} onClick={() => { setPage(page + 1); selectProject(""); }}>Sau</InkButton>
        </nav>}
        {project && <>
          <label className="grid gap-1">Phiên<select aria-label="Phiên" className={selectStyle} value={session} onChange={event => selectSession(event.target.value)}>
            <option value="">Tất cả phiên</option>{sessions.data?.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
          </select></label>
          {sessions.error && <SectionError message={sessions.error} onRetry={sessions.reload} />}
          <ScopeOption name="Sprint" allLabel="Tất cả Sprint" value={sprint} onChange={setSprint} data={sprints.data?.items.map(item => ({ id: item.id, label: item.name })) ?? []}
            page={sprintPage} totalPages={sprints.data?.totalPages ?? 1} onPage={setSprintPage} error={sprints.error} retry={sprints.reload} />
          <ScopeOption name="Sinh viên" allLabel="Tất cả sinh viên" value={student} onChange={setStudent} data={members.data?.items.map(item => ({ id: item.userId, label: item.displayName })) ?? []}
            page={memberPage} totalPages={members.data?.totalPages ?? 1} onPage={setMemberPage} error={members.error} retry={members.reload} />
        </>}
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="grid gap-1">Từ ngày<SketchInput name="from" type="date" /></label>
          <label className="grid gap-1">Đến ngày (không gồm)<SketchInput name="to" type="date" /></label>
        </div>
        <ActionError message={action.error} />
        <InkButton type="submit" variant="royal" className="w-fit" disabled={action.busy || !project}>Tạo báo cáo</InkButton>
      </form>
    </DialogContent>
  </Dialog>;
}

function ScopeOption({ name, allLabel, value, onChange, data, page, totalPages, onPage, error, retry }: {
  name: string; allLabel: string; value: string; onChange: (id: string) => void; data: { id: string; label: string }[];
  page: number; totalPages: number; onPage: (page: number) => void; error?: string; retry: () => void;
}) {
  return <div className="space-y-2">
    <label className="grid gap-1">{name}<select aria-label={name} className={selectStyle} value={value} onChange={event => onChange(event.target.value)}>
      <option value="">{allLabel}</option>{data.map(item => <option key={item.id} value={item.id}>{item.label}</option>)}
    </select></label>
    {error && <SectionError message={error} onRetry={retry} />}
    {totalPages > 1 && <nav aria-label={`Trang lựa chọn ${name}`} className="flex items-center gap-2">
      <InkButton type="button" variant="outline" size="sm" disabled={page <= 1} onClick={() => { onChange(""); onPage(page - 1); }}>Trước</InkButton>
      <span>Trang {page}/{totalPages}</span>
      <InkButton type="button" variant="outline" size="sm" disabled={page >= totalPages} onClick={() => { onChange(""); onPage(page + 1); }}>Sau</InkButton>
    </nav>}
  </div>;
}

export default function InstructorReports() {
  const { data, loading, error, reload } = useApi<ReportRow[]>(listReports);
  const reduced = useReducedMotion();

  const [detailId, setDetailId] = useState<string | null>(null);
  const [exporting, setExporting] = useState<string | null>(null);
  const [createId, setCreateId] = useState("");

  const detail = useApi<ReportDetail | null>(
    () => (detailId ? getReport(detailId) : Promise.resolve(null)),
    [detailId],
  );

  const rows = data ?? [];

  /* Tổng hợp thật từ snapshot chi tiết (chỉ tính thành viên có điểm). */
  const summary = useMemo(() => {
    const snap = detail.data;
    if (!snap || snap.members.length === 0) return null;
    const members = snap.members;
    const scored = members.filter((m) => m.averageEvaluationScore !== null);
    const avg = (pick: (m: ReportMember) => number | null) => {
      const vals = members.map(pick).filter((x): x is number => x !== null);
      return vals.length === 0 ? 0 : Math.round((vals.reduce((a, b) => a + b, 0) / vals.length) * 10) / 10;
    };
    return {
      members: members.length,
      avgScore: avg((m) => m.averageEvaluationScore),
      completion: Math.round(avg((m) => m.taskCompletionRate)),
      onTime: Math.round(avg((m) => m.onTimeCompletionRate)),
      submissions: members.reduce((s, m) => s + m.submissionCount, 0),
      scoredCount: scored.length,
    };
  }, [detail.data]);

  const topMemberName = useMemo(() => {
    const snap = detail.data;
    if (!snap) return null;
    const scored = snap.members.filter((m) => m.averageEvaluationScore !== null);
    if (scored.length === 0) return null;
    return scored.reduce((best, m) =>
      (m.averageEvaluationScore ?? 0) > (best.averageEvaluationScore ?? 0) ? m : best,
    ).displayName;
  }, [detail.data]);

  async function handleExport(row: ReportRow, kind: "pdf" | "xlsx") {
    if (exporting !== null) return;
    setExporting(`${row.id}:${kind}`);
    try {
      const blob =
        kind === "pdf" ? await exportReportPdf(row.id) : await exportReportXlsx(row.id);
      downloadBlob(blob, `bao-cao-${row.id.slice(0, 8)}.${kind}`);
      toast.success(kind === "pdf" ? "Đã tải báo cáo PDF" : "Đã tải báo cáo Excel");
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setExporting(null);
    }
  }

  if (error) {
    return (
      <div className="space-y-5">
        <PageHeading eyebrow="Sổ tay hành trình · Giảng viên" title="Báo cáo" />
        <ErrorState message={error} onRetry={reload} />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeading
        eyebrow="Sổ tay hành trình · Giảng viên"
        title="Báo cáo"
        sub="Tổng hợp theo dự án và phiên thực tập, rồi tải báo cáo để chia sẻ."
      >
        <InkButton variant="royal" onClick={() => setCreateId(crypto.randomUUID())}>Tạo báo cáo</InkButton>
        <ReportSuggestionButton />
      </PageHeading>
      {createId && <CreateReportDialog requestId={createId} onClose={() => setCreateId("")} onCreated={id => {
        setCreateId("");
        setDetailId(id);
        reload();
      }} />}

      {loading && !data ? (
        <SkeletonBlock className="h-64" />
      ) : rows.length === 0 ? (
        <SketchCard hover={false} className="px-6 py-12 text-center">
          <p className="font-hand text-xl">Chưa có báo cáo nào được tạo</p>
          <p className="mt-2 text-sm text-[var(--ink-soft)]">
            Báo cáo xuất hiện ở đây sau khi được tổng hợp cho phiên của bạn.
          </p>
        </SketchCard>
      ) : (
        <FadeIn className="min-w-0">
          <div className="sketch-card focus-ink relative min-w-0 max-w-full overflow-x-auto" role="region" aria-label="Bảng báo cáo" tabIndex={0}>
            <table className="ink-table min-w-[46rem]">
              <caption className="sr-only">Bảng báo cáo đã tổng hợp</caption>
              <thead>
                <tr>
                  <th scope="col">Báo cáo</th>
                  <th scope="col">Loại</th>
                  <th scope="col">Dự án</th>
                  <th scope="col">Ngày tạo</th>
                  <th scope="col" className="text-right">Tải / Chi tiết</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id} className="sticker-pop transition-colors hover:bg-[var(--blue-mist)]">
                    <td>
                      <button
                        type="button"
                        onClick={() => setDetailId(r.id)}
                        aria-label={`Xem chi tiết báo cáo ${r.title}`}
                        className="link-chip focus-ink max-w-[22rem] truncate text-left font-semibold"
                      >
                        {r.title}
                      </button>
                    </td>
                    <td>
                      <InkBadge tone="amber">{r.kind}</InkBadge>
                    </td>
                    <td className="max-w-[14rem] truncate">{r.projectName}</td>
                    <td className="tabular">{formatDate(r.createdAt)}</td>
                    <td>
                      <span className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleExport(r, "pdf")}
                          disabled={exporting !== null}
                          aria-label={`Tải PDF báo cáo ${r.title}`}
                          className="focus-ink inline-grid h-9 w-9 place-items-center rounded-full border-2 border-[var(--ink)] bg-[var(--paper)] transition-all hover:-translate-y-0.5 hover:bg-[var(--blue-mist)] hover:text-[var(--royal)] disabled:opacity-50"
                        >
                          <VDownload size={15} />
                          <span className="sr-only">(PDF)</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleExport(r, "xlsx")}
                          disabled={exporting !== null}
                          aria-label={`Tải Excel báo cáo ${r.title}`}
                          className="focus-ink inline-grid h-9 w-9 place-items-center rounded-full border-2 border-[var(--ink)] bg-[var(--paper)] text-[0.62rem] font-extrabold transition-all hover:-translate-y-0.5 hover:bg-[var(--blue-mist)] hover:text-[var(--royal)] disabled:opacity-50"
                        >
                          XLS
                        </button>
                        <button
                          type="button"
                          onClick={() => setDetailId(r.id)}
                          aria-label={`Xem chi tiết báo cáo ${r.title}`}
                          className="focus-ink inline-grid h-9 w-9 place-items-center rounded-full border-2 border-[var(--ink)] bg-[var(--paper)] transition-all hover:-translate-y-0.5 hover:bg-[var(--blue-mist)] hover:text-[var(--royal)]"
                        >
                          <VChevronRight size={16} />
                        </button>
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </FadeIn>
      )}

      <MarginNote>Số liệu được ghi nhận tại thời điểm lập báo cáo</MarginNote>

      {/* ===== Dialog chi tiết báo cáo ===== */}
      <Dialog open={!!detailId} onOpenChange={(open) => !open && setDetailId(null)}>
        <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-2xl">
          {detail.loading && !detail.data ? (
            <div className="space-y-3">
              <DialogHeader>
                <DialogTitle>Chi tiết báo cáo</DialogTitle>
              </DialogHeader>
              <SkeletonBlock className="h-24" />
              <SkeletonBlock className="h-40" />
            </div>
          ) : detail.error ? (
            <>
              <DialogHeader>
                <DialogTitle>Chi tiết báo cáo</DialogTitle>
              </DialogHeader>
              <ErrorState message={detail.error} onRetry={detail.reload} />
            </>
          ) : detail.data ? (
            <>
              <DialogHeader>
                <DialogTitle className="leading-snug">{detail.data.title}</DialogTitle>
                <DialogDescription>
                  {detail.data.kind} · {detail.data.projectName ?? "—"} ·{" "}
                  {formatDate(detail.data.createdAt)}
                </DialogDescription>
              </DialogHeader>

              {summary ? (
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  <MetricTile
                    icon={VUsers}
                    label="Thành viên"
                    value={summary.members}
                    sub="trong báo cáo"
                    tone="neutral"
                  />
                  <MetricTile
                    icon={VStar}
                    label="Điểm ĐG TB"
                    value={summary.avgScore.toFixed(1)}
                    sub={`${summary.scoredCount} người có điểm`}
                    tone="green"
                  />
                  <MetricTile
                    icon={VTarget}
                    label="Hoàn thành TB"
                    value={`${summary.completion}%`}
                    bar={summary.completion}
                    tone="royal"
                  />
                  <MetricTile
                    icon={VTrend}
                    label="Lượt nộp bài"
                    value={summary.submissions}
                    sub="toàn phiên"
                    tone="amber"
                  />
                </div>
              ) : null}

              {detail.data.members.length === 0 ? (
                <NoteCard title="Báo cáo chưa có dữ liệu" tone="mint" rotate={-1}>
                  Báo cáo này chưa có dữ liệu thành viên.
                </NoteCard>
              ) : (
                <div className="overflow-x-auto rounded-[10px_12px_10px_12px] border-2 border-[var(--ink)]">
                  <table className="ink-table">
                    <caption className="sr-only">Chỉ số từng thành viên trong báo cáo</caption>
                    <thead>
                      <tr>
                        <th scope="col">Thành viên</th>
                        <th scope="col">Nhiệm vụ</th>
                        <th scope="col">Điểm ĐG</th>
                        <th scope="col">Nộp / Duyệt / Làm lại</th>
                      </tr>
                    </thead>
                    <tbody>
                      {detail.data.members.map((m) => (
                        <tr key={m.userId}>
                          <td>
                            <span className="flex items-center gap-2 font-semibold">
                              <InitialDot name={m.displayName} />
                              {m.displayName}
                              {m.displayName === topMemberName && (
                                <>
                                  <VMedal size={15} className="text-[var(--gold)]" aria-hidden="true" />
                                  <span className="sr-only">— thành viên xuất sắc nhất</span>
                                </>
                              )}
                            </span>
                          </td>
                          <td>
                            <span className="flex items-center gap-2">
                              <span className="tabular font-bold">
                                {m.completedTaskCount}/{m.totalTaskCount}
                              </span>
                              <MiniBar
                                value={m.taskCompletionRate}
                                tone="success"
                                className="w-14"
                                label={`Tiến độ ${m.displayName}`}
                              />
                            </span>
                          </td>
                          <td>
                            {m.averageEvaluationScore === null ? (
                              <InkBadge tone="neutral">—</InkBadge>
                            ) : (
                              <InkBadge
                                tone={
                                  m.averageEvaluationScore >= 8
                                    ? "green"
                                    : m.averageEvaluationScore >= 6.5
                                      ? "amber"
                                      : "red"
                                }
                                className="tabular"
                              >
                                {m.averageEvaluationScore.toFixed(1)}
                              </InkBadge>
                            )}
                          </td>
                          <td className="tabular">
                            {m.submissionCount} / {m.approvedCount} / {m.reworkCount}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              <NoteCard title="Ghi chú" tone="mint" rotate={-1}>
                Đúng hạn TB: {summary ? `${summary.onTime}%` : "—"} · số liệu tại thời điểm lập báo cáo
                được tạo{reduced ? "" : ""}.
              </NoteCard>
            </>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}
