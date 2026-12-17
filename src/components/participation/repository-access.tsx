"use client";
import Link from "next/link";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import {
  Modal,
  Field,
  btn,
  textareaClass,
} from "@/components/product/primitives";
import { ErrorState, LoadingState } from "@/components/shared/data-state";
import { errorMessage } from "@/lib/auth/api-client";
import { useResource } from "@/lib/api/use-resource";
import { RepositoryAccessDetail } from './repository-access-detail';
import {
  ownRepositoryAccess,
  sessionRepositoryAccess,
  retryRepositoryAccess,
  type RepositoryAccessItem,
} from "@/lib/api/repository-access";
const labels: Record<RepositoryAccessItem["displayStatus"], string> = {
  pending: "Chờ xử lý",
  leased: "Đang đối chiếu",
  retry: "Sẽ thử lại",
  waiting_user: "Cần bổ sung kết nối",
  done: "Đã đối chiếu",
  failed: "Cần xử lý",
  review_required: "Admin cần đối chiếu",
};
const date = (value: string) => new Date(value).toLocaleString("vi-VN");
export function RepositoryAccessStatus({ sessionId,refreshKey }: { sessionId?: string;refreshKey?:unknown }) {
  const [filters,setFilters]=useState({page:1,pageSize:25,search:'',status:''}),[form,setForm]=useState({search:'',status:''});
  const report = useResource(
    useCallback(
      (signal: AbortSignal) =>
        sessionId
          ? sessionRepositoryAccess(sessionId, signal,filters)
          : ownRepositoryAccess(signal,filters),
      [sessionId,filters],
    ),
    refreshKey,
  );
  const [selected, setSelected] = useState<RepositoryAccessItem | null>(null),
    [notice, setNotice] = useState("");
  const [detailId,setDetailId]=useState<string|null>(null);
  const reload=report.reload;
  useEffect(()=>{if(selected)return;const timer=setInterval(()=>{if(document.visibilityState==='visible')reload();},10000);return()=>clearInterval(timer);},[selected,reload]);
  return (
    <section
      aria-label="Quyền GitHub sau bàn giao"
      className="space-y-4 border-t border-border pt-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-section font-semibold text-foreground">
            Quyền GitHub sau bàn giao
          </h2>
          <p className="mt-1 max-w-3xl text-body leading-6 text-muted-foreground">
            Quyết định thay người và quyền GitHub được xác nhận riêng. Hệ thống
            đối chiếu theo lượt nền mỗi phút.
          </p>
        </div>
        <button
          className={btn("secondary")}
          disabled={report.loading}
          onClick={report.reload}
        >
          Cập nhật quyền
        </button>
      </div>
      <form className="flex flex-wrap items-end gap-3" onSubmit={event=>{event.preventDefault();setFilters({...filters,...form,page:1});}}>
        <label className="grid gap-1 text-sm">Tìm lượt đối chiếu / người / phiên<input className="min-h-11 rounded border bg-transparent p-2" maxLength={100} value={form.search} onChange={event=>setForm({...form,search:event.target.value})}/></label>
        <label className="grid gap-1 text-sm">Trạng thái đối chiếu<select className="min-h-11 rounded border bg-[var(--paper)] p-2" value={form.status} onChange={event=>setForm({...form,status:event.target.value})}><option value="">Tất cả</option>{Object.entries(labels).map(([key,label])=><option key={key} value={key}>{label}</option>)}</select></label>
        <button type="submit" className={btn('secondary')}>Lọc lượt đối chiếu</button>
      </form>
      {notice && (
        <p
          role="status"
          className="border-l border-success pl-3 text-body text-success"
        >
          {notice}
        </p>
      )}
      {report.loading && <LoadingState label="Đang tải quyền GitHub…" />}
      {Boolean(report.error) && (
        <ErrorState error={report.error} onRetry={report.reload} />
      )}
      {report.data && (
        <>
          <dl className="flex flex-wrap gap-x-7 gap-y-3 text-body">
            {report.data.summary.map((s) => (
              <div key={s.status} className="flex gap-2">
                <dt className="text-muted-foreground">{labels[s.status]}</dt>
                <dd className="font-semibold tabular-nums">{s.total}</dd>
              </div>
            ))}
          </dl>
          {!report.data.items.length ? (
            <p className="text-body text-muted-foreground">
              Chưa có lượt đối chiếu quyền sau bàn giao.
            </p>
          ) : (
            <ol className="divide-y divide-border">
              {report.data.items.map((job) => (
                <li key={job.id} className="space-y-3 py-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="text-caption text-muted-foreground">
                        {job.sessionName} ·{" "}
                        {job.role === "joining"
                          ? "Tiếp nhận phân công"
                          : "Kết thúc phân công"}
                      </p>
                      <h3 className="mt-1 font-semibold text-foreground">
                        {job.projectName}
                      </h3>
                      {sessionId && (
                        <p className="mt-1 text-body text-muted-foreground">
                          {job.displayName}
                        </p>
                      )}
                    </div>
                    <span
                      className={`text-body font-medium ${job.displayStatus === "done" ? "text-success" : job.displayStatus === "review_required" || job.displayStatus === "failed" ? "text-warning" : "text-muted-foreground"}`}
                    >
                      {labels[job.displayStatus]}
                    </span>
                  </div>
                  {job.displayStatus === "review_required" && (
                    <p className="max-w-3xl border-l border-border pl-3 text-body leading-6 text-warning">
                      Admin cần kiểm tra quyền hiện tại trên GitHub. Hệ thống
                      giữ nguyên quyền chưa xác minh được nguồn gốc. Sau khi xử
                      lý, giảng viên yêu cầu đối chiếu lại để cập nhật kết quả.
                    </p>
                  )}
                  {job.errorCode === "GITHUB_IDENTITY_CHANGED" && (
                    <p className="text-body text-warning">
                      Danh tính GitHub khác lần ghi nhận trước. Kết nối lại tài
                      khoản cũ hoặc liên hệ Admin kiểm tra; quyền cũ được giữ
                      nguyên.
                    </p>
                  )}
                  {job.errorCode === "GITHUB_MEMBER_NOT_CONNECTED" && (
                    <p className="text-body text-muted-foreground">
                      Sinh viên cần kết nối GitHub để kiểm tra lời mời và quyền
                      truy cập.
                    </p>
                  )}
                  {job.outcome === "invitation_pending" &&
                    job.status === "done" && (
                      <p className="text-body text-muted-foreground">
                        Lời mời đang chờ sinh viên chấp nhận trên GitHub.
                      </p>
                    )}
                  {job.outcome === "access_present" &&
                    job.status === "done" && (
                      <p className="text-body text-success">
                        Đã xác nhận quyền truy cập.
                      </p>
                    )}
                  <p className="text-caption leading-5 text-muted-foreground">
                    Cập nhật {date(job.updatedAt)}
                    {["retry", "waiting_user"].includes(job.status) &&
                      ` · Dự kiến đối chiếu lại ${date(job.nextAttemptAt)}`}
                  </p>
                  <div className="flex flex-wrap gap-x-4 gap-y-2 text-body">
                    {!sessionId &&
                      job.errorCode === "GITHUB_MEMBER_NOT_CONNECTED" && (
                        <Link
                          className="font-medium text-primary hover:underline"
                          href="/intern/github"
                        >
                          Kết nối GitHub
                        </Link>
                      )}
                    {job.repositoryUrl && (
                      <a
                        href={job.repositoryUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="font-medium text-primary hover:underline"
                      >
                        Mở repository
                      </a>
                    )}
                    {sessionId && job.retryAllowed && (
                      <button
                        className="font-medium text-primary hover:underline"
                        onClick={() => {
                          setNotice("");
                          setSelected(job);
                        }}
                      >
                        Đối chiếu lại
                      </button>
                    )}
                    <button className="font-medium text-primary hover:underline" onClick={()=>setDetailId(job.id)} aria-label={'Timeline quyền repository '+job.id}>Timeline xử lý</button>
                  </div>
                </li>
              ))}
            </ol>
          )}
          {report.data.items.length > 0 && (
            <p className="text-caption text-muted-foreground">
              “Đã đối chiếu” mô tả kết
              quả kiểm tra; lời mời đang chờ vẫn cần sinh viên chấp nhận.
            </p>
          )}
          <p className="text-sm">{report.data.total??'Chưa có dữ liệu tổng số'} lượt khớp bộ lọc · Trang {report.data.page??1}. Thống kê theo toàn bộ phạm vi được cấp quyền; danh sách phân trang tại Backend.</p>
          <div className="flex flex-wrap gap-2"><button className={btn('secondary')} disabled={report.loading||filters.page===1} onClick={()=>setFilters({...filters,page:filters.page-1})}>Lượt đối chiếu trước</button><button className={btn('secondary')} disabled={report.loading||report.data.total==null||filters.page*(report.data.pageSize??report.data.limit)>=report.data.total} onClick={()=>setFilters({...filters,page:filters.page+1})}>Lượt đối chiếu tiếp</button></div>
        </>
      )}
      {detailId&&<RepositoryAccessDetail key={(sessionId??'own')+detailId} id={detailId} sessionId={sessionId} onClose={()=>setDetailId(null)}/>}
      {selected && sessionId && selected.sessionId.toLowerCase()===sessionId.toLowerCase() && (
        <RetryDialog
          job={selected}
          sessionId={sessionId}
          onClose={() => setSelected(null)}
          onReload={() => {
            setSelected(null);
            report.reload();
          }}
          onSaved={() => {
            setSelected(null);
            setNotice(
              "Đã đưa vào hàng đợi đối chiếu lại. Chờ lượt nền rồi cập nhật; quyền GitHub chưa được xác nhận thay đổi.",
            );
            report.reload();
          }}
        />
      )}
    </section>
  );
}
function RetryDialog({
  job,
  sessionId,
  onClose,
  onReload,
  onSaved,
}: {
  job: RepositoryAccessItem;
  sessionId: string;
  onClose: () => void;
  onReload: () => void;
  onSaved: () => void;
}) {
  const [reason, setReason] = useState(""),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || reason.trim().length < 10) return;
    setBusy(true);
    setError("");
    try {
      await retryRepositoryAccess(sessionId, job.id, {
        expectedRevision: job.revision,
        reason: reason.trim(),
      });
      onSaved();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <Modal
      title="Đối chiếu lại quyền GitHub"
      description={`${job.displayName} · ${job.projectName}`}
      onClose={() => {
        if (!busy) onClose();
      }}
    >
      <form onSubmit={submit} className="space-y-4" aria-busy={busy}>
        <p className="text-body leading-6 text-muted-foreground">
          Kiểm tra kết nối hoặc quyền GitHub trước khi thử lại. Thao tác này ghi
          lý do và đưa lượt hiện tại vào hàng đợi; không tự cho phép thu hồi
          quyền đang cần Admin xem xét.
        </p>
        <Field
          htmlFor="repository-access-reason"
          label="Lý do đối chiếu lại"
          hint="Từ 10 đến 1000 ký tự, được lưu trong lịch sử."
        >
          <textarea
            id="repository-access-reason"
            className={textareaClass}
            minLength={10}
            maxLength={1000}
            value={reason}
            disabled={busy}
            onChange={(e) => setReason(e.target.value)}
          />
        </Field>
        {error && (
          <p role="alert" className="text-body text-destructive">
            {error}
          </p>
        )}
        <div className="flex flex-wrap justify-end gap-2">
          <button
            type="button"
            className={btn("secondary")}
            disabled={busy}
            onClick={onReload}
          >
            Đóng và tải lại
          </button>
          <button
            className={btn("primary")}
            disabled={busy || reason.trim().length < 10}
          >
            {busy ? "Đang lưu…" : "Đưa vào hàng đợi"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
