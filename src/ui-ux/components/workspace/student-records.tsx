"use client";

import { useState } from "react";
import { getOwnProject } from "@/lib/api/work";
import { getWorkspace } from "@/lib/api/workspace";
import { getOwnProjectPackage } from "@/lib/api/template-materials";
import { ApiError } from "@/lib/auth/api-client";
import { ownParticipation } from "@/lib/api/participation";
import { ownReplacements } from "@/lib/api/replacements";
import { getCertificate, getCertificatePdf, getEvaluation, getKpi } from "@/lib/api/outcomes";
import { InkBadge, SketchCard, formatDateVN } from "@/ui-ux/components/notebook/ui";
import { InkButton } from "@/ui-ux/components/notebook/reveal";
import { EmptyState, PencilLines, SectionError, StaffPageHeader } from "@/ui-ux/components/staff/staff-kit";
import { useApi } from "@/ui-ux/lib/use-api";
import { ActionError, InkLink, useLiveAction } from "./live-actions";
import { LearningFiles, TemplateGuide } from "./template-guide";
import { parseTemplateDefinition } from "@/ui-ux/lib/api/projects";
import { kpiMetricLabel, readKpiMeasurement } from "@/ui-ux/lib/kpi-presentation";

export function StudentProject() {
  const workspace = useApi(getWorkspace, []);
  const assignment = workspace.data?.assignment;
  const project = useApi(() => assignment ? getOwnProject() : Promise.resolve(null), [assignment?.project.id]);
  const learning = useApi(async () => {
    if (!assignment) return null;
    try {
      return await getOwnProjectPackage(assignment.project.id);
    } catch (error) {
      if (error instanceof ApiError && error.statusCode === 404) return null;
      throw error;
    }
  }, [assignment?.project.id]);
  const definition = learning.data?.definition ? parseTemplateDefinition(learning.data.definition) : null;
  return <div className="space-y-4">
    <StaffPageHeader eyebrow="Dự án và công việc" title={project.data?.name ?? "Dự án thực tập"} sub={assignment ? `Phiên ${assignment.session.name}` : "Xem đề bài, tài liệu và tiến độ của dự án được giao."}
      actions={project.data && <InkLink href="/intern/work">Mở công việc</InkLink>} />
    {workspace.loading || project.loading ? <PencilLines rows={3} />
      : workspace.error ? <SectionError message={workspace.error} onRetry={workspace.reload} />
        : project.error ? <SectionError message={project.error} onRetry={project.reload} />
          : !assignment || !project.data ? <EmptyState title="Chưa được phân công dự án" note="Khi có dự án, đề bài và công việc của bạn sẽ xuất hiện ở đây." />
            : <>
              <div className="grid gap-4 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
                <SketchCard hover={false} className="space-y-3 p-5">
                  <h2 className="text-lg font-extrabold">Mục tiêu dự án</h2>
                  <p className="whitespace-pre-wrap break-words text-sm">{project.data.description}</p>
                  <div className="flex flex-wrap gap-2">{project.data.technologies.map(tech => <InkBadge key={tech} tone="blue">{tech}</InkBadge>)}</div>
                </SketchCard>
                <SketchCard hover={false} className="space-y-3 p-5">
                  <h2 className="text-lg font-extrabold">Phân công của tôi</h2>
                  <p className="text-sm">{project.data.code} · Nhận ngày {formatDateVN(assignment.assignedAt)}</p>
                  {workspace.data && <p className="font-bold">{workspace.data.taskSummary.done}/{workspace.data.taskSummary.total} nhiệm vụ hoàn thành</p>}
                  <div className="flex flex-wrap gap-2"><InkLink href="/intern/sprint">Bảng công việc</InkLink><InkLink href="/intern/github">Kho mã GitHub</InkLink></div>
                </SketchCard>
              </div>
              {learning.loading ? <PencilLines rows={2} /> : learning.error ? <SectionError message={learning.error} onRetry={learning.reload} /> : learning.data && <section aria-labelledby="student-project-guide" className="space-y-3">
                <h2 id="student-project-guide" className="text-lg font-extrabold">Đề bài và cách bàn giao</h2>
                {definition ? <TemplateGuide definition={definition} code={learning.data.templateCode} learningPackage={learning.data.learningPackage} />
                  : learning.data.learningPackage && <LearningFiles material={learning.data.learningPackage} code={learning.data.templateCode} />}
              </section>}
            </>}
  </div>;
}

export function StudentParticipation() {
  const [page, setPage] = useState(1);
  const report = useApi(() => ownParticipation(page), [page]);
  return <div className="space-y-4">
    <StaffPageHeader eyebrow="Dự án và công việc" title="Hạn nộp và phân công" sub="Xem bài nộp muộn, điểm trừ và lịch sử thay đổi phân công của bạn." />
    {report.loading ? <PencilLines rows={3} /> : report.error ? <SectionError message={report.error} onRetry={report.reload} />
      : report.data && <>
        <dl className="grid gap-3 sm:grid-cols-3">
          {[["Sự kiện hạn nộp", report.data.summary.total], ["Đang áp dụng", report.data.summary.active], ["Điểm trừ đã ghi nhận", report.data.summary.registeredPenalty]].map(([label, value]) => <div className="sketch-card p-4" key={label}>
            <dt className="text-sm font-semibold">{label}</dt><dd className="text-xl font-extrabold tabular-nums">{value}</dd>
          </div>)}
        </dl>
        {!report.data.items.length && <EmptyState title="Chưa có sự kiện về hạn nộp" />}
        {report.data.items.map(item => <SketchCard key={item.id} hover={false} className="space-y-2 p-4">
          <h2 className="font-extrabold">{item.taskCode} · {item.taskTitle}</h2>
          <p>{item.kind === "late" ? "Nộp muộn" : "Thiếu bài nộp"} · {item.status === "active" ? "Đang áp dụng" : item.status === "excused" ? "Đã miễn" : "Đã đảo ngược"} · {item.points} điểm</p>
          <p>Hạn {formatDateVN(item.dueAt)}{item.submittedAt && ` · Nộp ${formatDateVN(item.submittedAt)}`}</p>
          {item.reason && <p className="whitespace-pre-wrap">{item.reason}</p>}
          <InkLink href={`/intern/work/${item.taskId}`}>Mở nhiệm vụ</InkLink>
        </SketchCard>)}
        <nav className="flex items-center gap-3" aria-label="Trang sự kiện">
          <InkButton variant="outline" disabled={page === 1} onClick={() => setPage(page - 1)}>Trước</InkButton>
          <span>Trang {page}</span>
          <InkButton variant="outline" disabled={page * report.data.pageSize >= report.data.summary.total} onClick={() => setPage(page + 1)}>Sau</InkButton>
        </nav>
      </>}
    <StudentReplacementHistory />
  </div>;
}

function StudentReplacementHistory() {
  const history = useApi(() => ownReplacements(), []);
  return <section aria-labelledby="own-replacement-history" className="space-y-3">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h2 id="own-replacement-history" className="text-lg font-extrabold">Thay đổi phân công</h2>
      <InkButton type="button" variant="outline" size="sm" disabled={history.loading} onClick={history.reload}>Cập nhật lịch sử</InkButton>
    </div>
    {history.loading ? <div role="status"><span className="sr-only">Đang tải lịch sử phân công…</span><PencilLines rows={3} /></div>
      : history.error ? <SectionError message={history.error} onRetry={history.reload} />
        : history.data && (history.data.items.length ? <>
          <ol className="space-y-3">
            {history.data.items.map(({ result, sessionName, projectName }) => <li key={result.replacementId}>
              <SketchCard hover={false} className="space-y-2 p-4">
                <p className="text-sm text-[var(--ink-soft)]"><time dateTime={result.approvedAt}>{new Date(result.approvedAt).toLocaleString("vi-VN")}</time> · {sessionName}</p>
                <h3 className="font-extrabold">{projectName}</h3>
                <p className="whitespace-pre-wrap">{result.reason}</p>
                <p className="text-sm text-[var(--ink-soft)]">{result.transferredTaskIds.length} nhiệm vụ được bàn giao · {result.preservedTaskCount} bài và phần lịch sử giữ nguyên</p>
              </SketchCard>
            </li>)}
          </ol>
          <p className="text-sm text-[var(--ink-soft)]">Hiển thị tối đa {history.data.limit} quyết định gần nhất.</p>
        </> : <EmptyState title="Chưa có quyết định thay đổi phân công liên quan đến bạn" />)}
  </section>;
}

function RecordPage({ title, collection, loading, error, reload, children }: {
  title: string; collection: string; loading: boolean; error?: string; reload: () => void; children: React.ReactNode;
}) {
  return <div className="space-y-4">
    <StaffPageHeader eyebrow="Năng lực & kết quả" title={title} actions={<InkLink href={`/intern/${collection}`}>Quay lại danh sách</InkLink>} />
    {loading ? <PencilLines rows={3} /> : error ? <SectionError message={error} onRetry={reload} /> : children}
  </div>;
}

export function StudentEvaluationDetail({ id }: { id: string }) {
  const result = useApi(() => getEvaluation(id), [id]);
  const value = result.data;
  return <RecordPage {...result} title="Chi tiết đánh giá" collection="evaluations">
    {value && <SketchCard hover={false} className="space-y-3 p-5">
      <p>Điểm tổng hợp <strong>{value.overallScore ?? "Chưa có điểm"}</strong> · Bản {value.revisionNumber}</p>
      {value.summary && <p className="whitespace-pre-wrap">{value.summary}</p>}
      {value.scores.map(score => <div className="border-t border-dashed pt-2" key={score.id}>
        <h2 className="font-bold">{score.criterionName ?? "Tiêu chí"} · {score.score}{score.maxScore === null ? "" : ` / ${score.maxScore}`}</h2>
        {score.comment && <p className="whitespace-pre-wrap">{score.comment}</p>}
      </div>)}
    </SketchCard>}
  </RecordPage>;
}

export function StudentKpiDetail({ id }: { id: string }) {
  const result = useApi(() => getKpi(id), [id]);
  const value = result.data;
  const policy = readKpiMeasurement(value?.metrics[0]?.sourceJson ?? null);
  return <RecordPage {...result} title="Chi tiết KPI" collection="kpi">
    {value && <SketchCard hover={false} className="space-y-3 p-5">
      <p>Kết quả <strong>{value.finalScore ?? "Chưa đủ dữ liệu"}</strong> · {formatDateVN(value.calculatedAt)}</p>
      <div className="overflow-x-auto"><table className="ink-table min-w-[38rem] text-sm">
        <thead><tr><th>Hạng mục</th><th>Đã làm / Được giao</th><th>Mục tiêu</th><th>Tỷ lệ hoàn thành</th><th>Trọng số</th><th>Điểm đóng góp</th></tr></thead>
        <tbody>{value.metrics.map(metric => {
          const measurement = readKpiMeasurement(metric.sourceJson);
          return <tr key={metric.metricCode}>
            <th scope="row">{kpiMetricLabel(metric.metricCode)}</th>
            <td>{measurement ? `${measurement.actual}/${measurement.assigned} ${measurement.unit}` : "—"}</td>
            <td>{measurement ? `${measurement.target}%` : "—"}</td>
            <td>{metric.sourceValue === null ? "—" : `${metric.sourceValue}%`}</td>
            <td>{metric.configuredWeight}%</td><td>{metric.weightedContribution ?? "—"}</td>
          </tr>;
        })}</tbody>
      </table></div>
      {policy && policy.bonusRate !== null && policy.penaltyRate !== null && <p className="text-sm">
        Điểm mỗi hạng mục được tính tối đa đến mức đã đặt. Hạng mục chưa có dữ liệu được bỏ qua và trọng số còn lại được chia lại.
        Tỷ lệ thưởng {policy.bonusRate}% áp dụng cho phần vượt mục tiêu theo trọng số.
        Tỷ lệ phạt {policy.penaltyRate}% áp dụng cho phần thiếu mục tiêu theo trọng số.
      </p>}
    </SketchCard>}
  </RecordPage>;
}

export function StudentCertificateDetail({ id }: { id: string }) {
  const result = useApi(() => getCertificate(id), [id]);
  const value = result.data;
  const action = useLiveAction();
  return <RecordPage {...result} title="Chi tiết chứng nhận" collection="certificates">
    {value && <SketchCard hover={false} className="space-y-3 p-5">
      <InkBadge tone={value.status === "issued" ? "green" : "red"}>{value.status === "issued" ? "Đã cấp" : "Đã thu hồi"}</InkBadge>
      <h2 className="text-xl font-extrabold">{value.certificateNumber}</h2>
      <p>{value.projectName ?? "Dự án thực tập"}{value.sessionName && ` · ${value.sessionName}`} · Cấp ngày {formatDateVN(value.issuedAt)}</p>
      {value.revokeReason && <p>Lý do thu hồi {value.revokeReason}</p>}
      <ActionError message={action.error} />
      <div className="flex flex-wrap gap-2">
        <InkLink href={`/verify?code=${encodeURIComponent(value.verificationCode)}`}>Tra cứu chứng nhận</InkLink>
        {value.status === "issued" && <InkButton variant="royal" disabled={action.busy} onClick={() => void action.run(async () => {
          const url = URL.createObjectURL(await getCertificatePdf(id));
          const link = document.createElement("a");
          link.href = url;
          link.download = `${value.certificateNumber}.pdf`;
          link.click();
          window.setTimeout(() => URL.revokeObjectURL(url), 1000);
        }, "Đã nhận tệp PDF.")}>Tải PDF</InkButton>}
      </div>
    </SketchCard>}
  </RecordPage>;
}
