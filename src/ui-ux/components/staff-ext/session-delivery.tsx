"use client";

import { useState } from "react";
import { InkButton } from "@/ui-ux/components/notebook/reveal";
import { InkBadge, SketchCard, formatDateTimeVN } from "@/ui-ux/components/notebook/ui";
import { PencilLines, SectionError, SketchTextarea } from "@/ui-ux/components/staff/staff-kit";
import { ActionError, useLiveAction } from "@/ui-ux/components/workspace/live-actions";
import { request } from "@/ui-ux/lib/api/client";
import { array, nullable, number, record, string } from "@/ui-ux/lib/api/parse";
import { useApi } from "@/ui-ux/lib/use-api";

const stateLabel: Record<string, string> = {
  "no-pull-request": "Chưa có PR đã nộp", updated: "PR có commit mới, cần kiểm tra lại", conflict: "Cần xử lý xung đột",
  checking: "GitHub đang xác định", open: "Đang mở", closed: "Đã đóng hoặc chưa có trong nhánh chính",
  merged: "Đã ghép", "different-branch": "Sai nhánh đích", unavailable: "Chưa đọc được từ GitHub",
};
const checkLabel: Record<string, string> = { none: "Chưa có", passing: "Đạt", failed: "Có kiểm tra lỗi", pending: "Đang chạy", unavailable: "Chưa đọc được" };
const endpoint = (id: string) => `/sessions/${encodeURIComponent(id)}/github/delivery`;
const parseReceipt = (value: unknown) => {
  const data = record(value);
  return { commitSha: string(data.commitSha), evidence: string(data.evidence), confirmedAt: string(data.confirmedAt) };
};
const parseDelivery = (value: unknown) => {
  const data = record(value);
  const grading = record(data.grading);
  return {
    branchName: nullable(data.branchName, string), protected: data.protected === true, headSha: nullable(data.headSha, string),
    integrationChecks: nullable(data.integrationChecks, string) ?? "unavailable",
    total: number(data.total), completed: number(data.completed), inspectionComplete: data.inspectionComplete === true,
    pullRequests: array(data.pullRequests, row => {
      const item = record(row);
      return { taskId: string(item.taskId), code: string(item.code), title: string(item.title),
        assignee: nullable(item.assignee, string), state: string(item.state), checks: nullable(item.checks, string), conflicts: item.conflicts === true, url: nullable(item.url, string) };
    }),
    receipt: nullable(data.receipt, parseReceipt),
    grading: { configured: grading.runnerConfigured === true,
      missing: array(grading.missing, value => { const item = record(value); return { code: string(item.code), title: string(item.title) }; }) },
  };
};

export function SessionDelivery({ id, canManage }: { id: string; canManage: boolean }) {
  const delivery = useApi(() => request(endpoint(id), parseDelivery), [id]);
  const { data } = delivery;
  const [evidence, setEvidence] = useState("");
  const [verifiedCommit, setVerifiedCommit] = useState<string | null>(null);
  const action = useLiveAction(delivery.reload);
  const verified = Boolean(data?.headSha && data.headSha === verifiedCommit);
  const checksReady = data?.integrationChecks === "passing" || data?.integrationChecks === "none";
  const readyForReview = Boolean(data?.headSha && data.total && data.total === data.completed && checksReady);
  return <SketchCard hover={false} as="section" className="space-y-4 p-4">
    <div className="flex flex-wrap items-start justify-between gap-2"><h2 className="text-lg font-extrabold">Tích hợp và bàn giao</h2>
      <InkButton variant="outline" size="sm" onClick={() => { setVerifiedCommit(null); delivery.reload(); }}>Kiểm tra lại GitHub</InkButton></div>
    {delivery.loading && <PencilLines rows={2} />}
    {delivery.error && <SectionError message={delivery.error} onRetry={delivery.reload} />}
    {data && <>
      <p className="text-sm"><b>{data.completed}/{data.total}</b> nhiệm vụ có bài đã duyệt. Bàn giao cần bản sản phẩm được ghép và chạy thử.</p>
      {(!data.grading.configured || data.grading.missing.length > 0) && <details className="sketch-border-thin p-3 text-sm">
        <summary className="cursor-pointer font-bold">{!data.grading.configured ? "Máy chấm chưa được cấu hình" : `${data.grading.missing.length} nhiệm vụ chưa có bộ kiểm thử được duyệt`}</summary>
        <p className="mt-2">Sau khi giao việc, nhờ quản trị viên thiết lập bộ kiểm thử cho từng nhiệm vụ ở Vận hành &amp; Cấu hình AI. Cần hoàn tất bước này trước khi sinh viên nộp bài.</p>
        <ul className="mt-2 list-inside list-disc">{data.grading.missing.map(item => <li key={item.code}>{item.code} · {item.title}</li>)}</ul>
      </details>}
      {!data.branchName ? <p className="text-sm">Phiên chưa có kho GitHub sẵn sàng.</p> : <>
        <p className="text-sm">Nhánh đích <b>{data.branchName}</b> · <InkBadge tone={data.protected ? "green" : "amber"}>{data.protected ? "Có bảo vệ nhánh" : "Chưa ghi nhận bảo vệ nhánh"}</InkBadge></p>
        <p className="text-sm">Kiểm tra bản đã ghép <InkBadge tone={data.integrationChecks === "passing" ? "green" : data.integrationChecks === "failed" ? "red" : "amber"}>{checkLabel[data.integrationChecks] ?? "Chưa đọc được"}</InkBadge></p>
        {data.integrationChecks === "none" && <p className="text-sm">GitHub chưa có kết quả cho commit này. Chạy thử bản đã ghép theo README và ghi bằng chứng khi bàn giao.</p>}
        {!data.inspectionComplete && <p className="text-sm">Danh sách hiện tối đa 30 mục. Khi xác nhận, hệ thống kiểm tra toàn bộ.</p>}
        <div className="overflow-x-auto"><table className="ink-table min-w-[570px]">
          <thead><tr><th scope="col">Nhiệm vụ</th><th scope="col">Người phụ trách</th><th scope="col">PR</th><th scope="col">Tình trạng ghép</th><th scope="col">Kiểm tra trên GitHub</th></tr></thead>
          <tbody>{data.pullRequests.map(item => <tr key={item.taskId}>
            <td><a className="underline" href={`/instructor/tasks/${encodeURIComponent(item.taskId)}`}>{item.code} · {item.title}</a></td>
            <td>{item.assignee ?? "Chưa phân công"}</td>
            <td>{item.url && /^https:\/\/github\.com\//.test(item.url) ? <a className="underline" href={item.url} target="_blank" rel="noreferrer">Mở PR</a> : "—"}</td>
            <td><div className="flex flex-wrap gap-1">
              <InkBadge tone={item.state === "conflict" ? "red" : item.state === "merged" ? "green" : "neutral"}>{stateLabel[item.state] ?? "Chưa xác minh"}</InkBadge>
              {item.conflicts && item.state !== "conflict" && <InkBadge tone="red">{stateLabel.conflict}</InkBadge>}
            </div></td>
            <td className={item.checks === "failed" ? "font-bold text-[var(--danger)]" : ""}>{item.state === "open" ? checkLabel[item.checks ?? "unavailable"] : "—"}</td>
          </tr>)}</tbody>
        </table></div>
      </>}
      {data.receipt && <section className="sketch-border-thin space-y-1 p-3">
        <h3 className="font-bold">{data.headSha === data.receipt.commitSha ? "Đã xác nhận bàn giao" : "Bản bàn giao đã ghi nhận trước đó"}</h3>
        <p className="break-all font-mono text-xs">{data.receipt.commitSha}</p>
        <p className="text-sm">{formatDateTimeVN(data.receipt.confirmedAt)}</p>
        <p className="whitespace-pre-wrap break-words text-sm">{data.receipt.evidence}</p>
      </section>}
      {canManage && readyForReview && data.headSha && data.receipt?.commitSha !== data.headSha && <form className="grid gap-3"
        onSubmit={event => {
          event.preventDefault();
          if (!verified || evidence.trim().length < 20 || !data.headSha) return;
          void action.run(async () => {
            await request(endpoint(id), parseReceipt, { method: "POST", body: { commitSha: data.headSha, evidence: evidence.trim() } });
            setVerifiedCommit(null);
            setEvidence("");
          }, "Đã ghi nhận bản bàn giao.");
        }}>
        <p className="break-all text-sm">Bản đang kiểm tra <code>{data.headSha}</code></p>
        <label className="flex items-start gap-2 text-sm font-semibold"><input className="mt-1" type="checkbox" checked={verified} onChange={event => setVerifiedCommit(event.target.checked ? data.headSha : null)} />
          Tôi đã chạy bản này theo README và xác nhận các luồng bắt buộc và trường hợp lỗi đều đạt.</label>
        <label className="grid gap-1 text-sm font-bold">Bằng chứng chạy thử<SketchTextarea rows={3} value={evidence} maxLength={3000} onChange={event => setEvidence(event.target.value)}
          placeholder="Ghi lệnh đã chạy, luồng đã kiểm tra và đường dẫn kết quả nếu có." /></label>
        <div><InkButton type="submit" variant="royal" disabled={!verified || evidence.trim().length < 20 || action.busy}>Xác nhận bàn giao</InkButton></div>
        <ActionError message={action.error} />
      </form>}
    </>}
  </SketchCard>;
}
