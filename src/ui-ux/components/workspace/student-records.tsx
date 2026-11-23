"use client";

import { useState } from "react";
import { getOwnProject } from "@/lib/api/work";
import { getWorkspace } from "@/lib/api/workspace";
import { getOwnProjectPackage, type LearningPackage } from "@/lib/api/template-materials";
import { ownParticipation } from "@/lib/api/participation";
import { getCertificate, getCertificatePdf, getEvaluation, getKpi } from "@/lib/api/outcomes";
import { InkBadge, SketchCard, formatDateVN } from "@/ui-ux/components/notebook/ui";
import { InkButton } from "@/ui-ux/components/notebook/reveal";
import { EmptyState, PencilLines, SectionError, StaffPageHeader } from "@/ui-ux/components/staff/staff-kit";
import { useApi } from "@/ui-ux/lib/use-api";
import { ActionError, InkLink, useLiveAction } from "./live-actions";

export function StudentProject() {
  const workspace = useApi(getWorkspace, []);
  const assignment = workspace.data?.assignment;
  const project = useApi(() => assignment ? getOwnProject() : Promise.resolve(null), [assignment?.project.id]);
  const learning = useApi(() => assignment ? getOwnProjectPackage(assignment.project.id) : Promise.resolve(null), [assignment?.project.id]);
  return <div className="space-y-4">
    <StaffPageHeader eyebrow="Không gian làm việc" title="Dự án thực tập" />
    {workspace.loading || project.loading ? <PencilLines rows={3} />
      : workspace.error ? <SectionError message={workspace.error} onRetry={workspace.reload} />
        : project.error ? <SectionError message={project.error} onRetry={project.reload} />
          : !assignment || !project.data ? <EmptyState title="Chưa có dự án đang thực tập" />
            : <SketchCard hover={false} className="space-y-4 p-5">
              <p className="font-mono text-xs">{project.data.code}</p>
              <h2 className="text-xl font-extrabold">{project.data.name}</h2>
              <p className="whitespace-pre-wrap">{project.data.description}</p>
              <p>Phiên <strong>{assignment.session.name}</strong> · Phân công ngày {formatDateVN(assignment.assignedAt)}</p>
              <p>{workspace.data?.taskSummary.done}/{workspace.data?.taskSummary.total} nhiệm vụ hoàn thành</p>
              <div className="flex flex-wrap gap-2">{project.data.technologies.map(tech => <InkBadge key={tech} tone="blue">{tech}</InkBadge>)}</div>
              {learning.error && <SectionError message={learning.error} onRetry={learning.reload} />}
              {learning.data?.learningPackage && <LearningPackageCard definition={learning.data.learningPackage} />}
              <div className="flex flex-wrap gap-2"><InkLink href="/intern/work">Công việc</InkLink><InkLink href="/intern/sprint">Sprint Board</InkLink><InkLink href="/intern/github">Kho mã GitHub</InkLink></div>
            </SketchCard>}
  </div>;
}

function LearningPackageCard({ definition }: { definition: LearningPackage }) {
  return <section className="space-y-3 border-y border-dashed py-4">
    <h3 className="font-extrabold">Tài liệu khởi động dự án</h3>
    {definition.prerequisites.length > 0 && <ul className="list-inside list-disc">{definition.prerequisites.map((item, index) => <li key={index}>{item}</li>)}</ul>}
    <p className="whitespace-pre-wrap">{definition.setup}</p>
    <p className="whitespace-pre-wrap">{definition.run}</p>
    {[...definition.starterFiles, ...(definition.sampleData ?? [])].map((file, index) => <details key={index}>
      <summary className="focus-ink cursor-pointer break-all font-mono text-sm">{file.path}</summary>
      <pre className="max-h-80 overflow-auto rounded-lg bg-[var(--paper)] p-3 text-xs">{file.content}</pre>
    </details>)}
  </section>;
}

export function StudentParticipation() {
  const [page, setPage] = useState(1);
  const report = useApi(() => ownParticipation(page), [page]);
  return <div className="space-y-4">
    <StaffPageHeader eyebrow="Không gian làm việc" title="Thời hạn & kỷ luật" />
    {report.loading ? <PencilLines rows={3} /> : report.error ? <SectionError message={report.error} onRetry={report.reload} />
      : report.data && <>
        <SketchCard hover={false} className="flex flex-wrap gap-4 p-4">
          <span>{report.data.summary.total} sự kiện</span><span>{report.data.summary.active} đang áp dụng</span><span>{report.data.summary.registeredPenalty} điểm phạt ghi nhận</span>
        </SketchCard>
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
  </div>;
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
  return <RecordPage {...result} title="Chi tiết KPI" collection="kpi">
    {value && <SketchCard hover={false} className="space-y-3 p-5">
      <p>Kết quả <strong>{value.finalScore ?? "Chưa đủ dữ liệu"}</strong> · {formatDateVN(value.calculatedAt)} · Quy tắc {value.ruleVersion}</p>
      {value.metrics.map(metric => <dl key={metric.metricCode} className="border-t border-dashed pt-2">
        <dt className="font-bold">{metric.metricCode}</dt>
        <dd>Nguồn {metric.sourceValue ?? "—"} · Trọng số áp dụng {metric.effectiveWeight ?? "—"} · Đóng góp {metric.weightedContribution ?? "—"}</dd>
      </dl>)}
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
