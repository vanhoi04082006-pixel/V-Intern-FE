'use client';
import { useCallback, useEffect, useState } from 'react';
import { EVALUATION_STREAMS, getInterviewEvaluationJob, type EvaluationStream } from '@/lib/api/interview-evaluation-jobs';
import { useResource } from '@/lib/api/use-resource';
import { ErrorState, LoadingState } from '@/components/shared/data-state';
import { InkButton } from '@/ui-ux/components/notebook/reveal';
import { InterviewMeetingTimeline } from './interview-meeting-timeline';

const date = (value: string | null) => value ? new Date(value).toLocaleString('vi-VN') : 'Chưa ghi nhận';
const streams = { attempts: 'Lượt xử lý', agents: 'Agent Run', aiRuns: 'AI Run', inferenceReceipts: 'Inference Receipt' };
const states: Record<string, string> = { submitted: 'Đã nộp, chờ chấm', evaluating: 'Đang chấm', completed: 'Đã hoàn tất chấm', evaluation_failed: 'Chấm chưa hoàn tất', cancelled: 'Đã hủy', created: 'Đã tạo', in_progress: 'Đang phỏng vấn', expired: 'Đã hết hạn' };
const fields: Record<string, string> = { id: 'ID', attemptNumber: 'Lượt xử lý kỹ thuật', status: 'Trạng thái', generation: 'Mốc nhận xử lý', startedAt: 'Bắt đầu', deadlineAt: 'Hạn xử lý', completedAt: 'Kết thúc', errorCode: 'Mã lỗi', agentId: 'Agent', attempts: 'Số lần xử lý', createdAt: 'Ghi nhận', updatedAt: 'Cập nhật', executionId: 'AI Execution', feature: 'Tác vụ', provider: 'Provider', model: 'Model', requestId: 'Request ID', aiRunId: 'AI Run' };

export function InterviewEvaluationDetail({ id, onClose }: { id: string; onClose: () => void }) {
  const [stream, setStream] = useState<EvaluationStream>('attempts'), [page, setPage] = useState(1);
  const [showMeetingSignals, setShowMeetingSignals] = useState(false);
  const state = useResource(useCallback((signal: AbortSignal) => getInterviewEvaluationJob(id, stream, page, signal), [id, stream, page]));
  const reload = state.reload, data = state.data;
  useEffect(() => {
    const timer = setInterval(() => { if (document.visibilityState === 'visible') reload(); }, 10000);
    return () => clearInterval(timer);
  }, [reload]);
  return <section aria-label="Lịch sử chấm phỏng vấn" className="space-y-4 rounded border p-4">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h3 className="font-extrabold">Lịch sử chấm phỏng vấn</h3>
      <InkButton variant="outline" onClick={onClose}>Đóng lịch sử chấm phỏng vấn</InkButton>
    </div>
    {state.loading && !data ? <LoadingState /> : state.error ? <ErrorState title="Không tải được lịch sử chấm phỏng vấn" error={state.error} onRetry={reload} /> : data ? <>
      <dl className="grid gap-2 text-sm sm:grid-cols-2">
        <div><dt className="font-semibold">Phiên phỏng vấn</dt><dd className="break-all font-mono">{data.job.id}</dd></div>
        <div><dt className="font-semibold">Ứng viên</dt><dd className="break-all font-mono">{data.job.userId}</dd></div>
        <div><dt className="font-semibold">Vị trí</dt><dd>{data.job.roleCode}</dd></div>
        <div><dt className="font-semibold">Trạng thái nghiệp vụ</dt><dd>{states[data.job.status]}</dd></div>
        <div><dt className="font-semibold">Lượt phỏng vấn</dt><dd>{data.job.interviewAttemptNumber}</dd></div>
        <div><dt className="font-semibold">Model quan sát cuối</dt><dd>{data.job.provider ?? 'Chưa ghi nhận'} / {data.job.model ?? 'Chưa ghi nhận'}</dd></div>
        <div><dt className="font-semibold">Bắt đầu chấm</dt><dd>{date(data.job.startedAt)}</dd></div>
        <div><dt className="font-semibold">Hoàn tất</dt><dd>{date(data.job.completedAt)}</dd></div>
        <div><dt className="font-semibold">Mã lỗi quan sát cuối</dt><dd>{data.job.errorCode ?? 'Chưa ghi nhận'}</dd></div>
        <div><dt className="font-semibold">AI Run quan sát cuối</dt><dd className="break-all font-mono">{data.job.lastAiRunId ?? 'Chưa ghi nhận'}</dd></div>
      </dl>
      <p className="text-sm text-[var(--ink-soft)]">Lượt xử lý kỹ thuật khác lượt phỏng vấn của ứng viên. Lỗi xử lý không phải kết quả đánh trượt. Model quan sát cuối không chứng minh AI đang khả dụng.</p>
      <InkButton variant="outline" aria-expanded={showMeetingSignals} onClick={() => setShowMeetingSignals(value => !value)}>
        {showMeetingSignals ? 'Ẩn lịch sử tín hiệu trình duyệt' : 'Xem lịch sử tín hiệu trình duyệt'}
      </InkButton>
      {showMeetingSignals && <InterviewMeetingTimeline id={id} />}
      {data.job.legacyHistory && <p role="status">Lịch sử cũ chưa được ghi nhận đầy đủ; hệ thống không tự tạo lại các lượt xử lý đã thiếu.</p>}
      <div className="flex flex-wrap gap-2" aria-label="Các luồng lịch sử chấm">
        {EVALUATION_STREAMS.map(value => <InkButton key={value} variant="outline" aria-pressed={stream === value} onClick={() => { setStream(value); setPage(1); }}>{streams[value]} ({data.history.totals[value]})</InkButton>)}
      </div>
      <p className="text-sm">{data.history.total} bản ghi · Trang {data.history.page} · {data.history.pageSize} bản ghi/trang</p>
      <ol className="space-y-2">
        {data.history.items.map((item, index) => <li key={String(item.id ?? index)} className="rounded border p-3 text-sm">
          <dl className="grid gap-2 sm:grid-cols-2">{Object.entries(item).map(([key, value]) => <div key={key}>
            <dt className="font-semibold">{fields[key] ?? key}</dt>
            <dd className="break-all">{value === null ? 'Chưa ghi nhận' : typeof value === 'string' && (/At$/.test(key) || key === 'generation') ? date(value) : String(value)}</dd>
          </div>)}</dl>
        </li>)}
      </ol>
      {!data.history.items.length && <p>Chưa có bản ghi được lưu trong luồng này.</p>}
      <div className="flex flex-wrap gap-2">
        <InkButton variant="outline" disabled={state.loading || page === 1} onClick={() => setPage(page - 1)}>Lịch sử chấm trước</InkButton>
        <InkButton variant="outline" disabled={state.loading || page * data.history.pageSize >= data.history.total} onClick={() => setPage(page + 1)}>Lịch sử chấm tiếp</InkButton>
        <InkButton variant="outline" disabled={state.loading} onClick={reload}>Cập nhật lịch sử chấm</InkButton>
      </div>
    </> : null}
  </section>;
}
