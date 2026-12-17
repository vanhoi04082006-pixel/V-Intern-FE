import type { listCodeReviews, TaskSubmission } from '@/lib/api/submissions';

type Review = Awaited<ReturnType<typeof listCodeReviews>>[number];
const severityLabels: Record<string, string> = { critical: 'Nghiêm trọng nhất', major: 'Nghiêm trọng', minor: 'Cần cải thiện' };

/** AI text remains escaped React text; outcomes are decided by the server. */
export function CodeReviewReport({ review, officialStatus }: { review: Pick<Review, 'status' | 'result' | 'evidence'>; officialStatus?: TaskSubmission['status'] }) {
  const rejected = review.status === 'needs_changes';
  const tests = review.evidence?.tests;
  return <div className="space-y-4 text-sm">
    {rejected && <div role="alert" data-outcome="needs_changes" className="rounded-lg border-l-4 border-[var(--danger)] bg-[color-mix(in_srgb,var(--danger)_8%,transparent)] p-3 text-[var(--danger)]">
      <p className="font-bold">Bài nộp chưa đạt — cần sửa và nộp lại</p>
      <p>Đây là kết quả đánh giá tự động; bài nộp chưa được giảng viên duyệt.</p>
    </div>}
    {review.result && <>
      <section className="space-y-2" aria-label="Nhận xét tổng quan">
        <h3 className="font-bold">Nhận xét tổng quan</h3>
        <p>Điểm AI: <strong className="tabular">{review.result.score}/100</strong> <span className="text-xs">· Điểm đề xuất, chưa phải điểm chính thức</span></p>
        <p className="whitespace-pre-wrap break-words leading-relaxed">{review.result.summary}</p>
      </section>
      {review.result.findings.length > 0 && <section className="space-y-2" aria-label="Vấn đề cần sửa">
        <h3 className="font-bold">Vấn đề cần sửa</h3>
        <ol className="list-decimal space-y-3 pl-5">
          {review.result.findings.map((finding, index) => <li key={index} className="space-y-1 pl-1">
            <p><strong>{severityLabels[finding.severity] ?? finding.severity}</strong></p>
            <code className="block break-all text-xs">{finding.file}:{finding.line}</code>
            <p className="whitespace-pre-wrap break-words leading-relaxed">{finding.message}</p>
          </li>)}
        </ol>
      </section>}
      {review.result.limitations.length > 0 && <section className="space-y-2" aria-label="Giới hạn đánh giá">
        <h3 className="font-bold">Giới hạn đánh giá</h3>
        <ul className="list-disc space-y-1 pl-5">{review.result.limitations.map((text, index) => <li className="whitespace-pre-wrap break-words" key={index}>{text}</li>)}</ul>
      </section>}
    </>}
    {tests && <section className="space-y-2" aria-label="Kết quả kiểm thử">
      <h3 className="font-bold">Kết quả kiểm thử</h3>
      <p>Kiểm thử tin cậy: {tests.status === 'completed' ? `${tests.passed} đạt · ${tests.failed} lỗi` : tests.status === 'not_configured' ? 'Chưa cấu hình bộ kiểm thử' : 'Chưa có bằng chứng thực thi hoàn tất'}</p>
      <p className="whitespace-pre-wrap break-words">{tests.summary}</p>
      <ul className="space-y-3">{tests.checks.map((check, index) => <li key={index} className="rounded-lg border border-current/20 p-3">
        <p className="font-semibold">{check.passed ? 'Đạt' : 'Chưa đạt'} · {check.name}</p>
        <pre className="mt-2 max-h-48 overflow-auto whitespace-pre-wrap break-words font-mono text-xs">{check.log}</pre>
      </li>)}</ul>
    </section>}
    {['needs_changes', 'awaiting_instructor', 'inconclusive', 'failed'].includes(review.status) && <section className="space-y-1" aria-label="Bước tiếp theo">
      <h3 className="font-bold">Bước tiếp theo</h3>
      <p>{officialStatus === 'approved' ? 'Giảng viên đã xác nhận bài nộp. Xem điểm chính thức và nhận xét ở phần kết quả giảng viên.' : officialStatus === 'rework' ? 'Giảng viên đã yêu cầu sửa bài. Thực hiện theo nhận xét chính thức và nộp lại.' : rejected ? 'Sửa các vấn đề nêu trên, chạy kiểm thử và nộp lại code để AI đánh giá lần nữa.' : review.status === 'awaiting_instructor' ? 'AI và kiểm thử đã đề xuất đạt. Chờ giảng viên review và xác nhận kết quả chính thức.' : 'Bài nộp vẫn được lưu. Đây chưa phải kết luận bài làm không đạt. Kiểm tra bằng chứng còn thiếu hoặc chạy lại đánh giá khi dịch vụ khả dụng.'}</p>
    </section>}
  </div>;
}

export function SubmissionFeedback({ entry }: { entry: TaskSubmission }) {
  if (!['approved', 'rework'].includes(entry.status)) return null;
  const approved = entry.status === 'approved';
  return <section aria-label="Kết quả giảng viên" data-outcome={approved ? 'approved' : 'needs_changes'} className={`space-y-3 rounded-lg border-l-4 p-4 ${approved ? 'border-[var(--success)] bg-[color-mix(in_srgb,var(--success)_8%,transparent)]' : 'border-[var(--danger)] bg-[color-mix(in_srgb,var(--danger)_8%,transparent)]'}`}>
    <h3 className={`font-bold ${approved ? 'text-[var(--success)]' : 'text-[var(--danger)]'}`}>{approved ? 'Giảng viên đã duyệt bài' : 'Giảng viên yêu cầu sửa bài'}</h3>
    {entry.score !== null && <p>Điểm chính thức: <strong>{entry.score}/100</strong></p>}
    {!!entry.latePenalty && entry.baseScore != null && <p>Rubric gốc: {entry.baseScore}/100 · Trừ nộp trễ: {entry.latePenalty}</p>}
    <div className="space-y-1"><h4 className="font-semibold">Nhận xét của giảng viên</h4><p className="whitespace-pre-wrap break-words leading-relaxed">{entry.feedback || 'Chưa có nhận xét.'}</p></div>
    <div className="space-y-1"><h4 className="font-semibold">Bước tiếp theo</h4><p>{approved ? 'Bài nộp đã được xác nhận. Tiếp tục nhiệm vụ tiếp theo trong kế hoạch.' : 'Sửa theo nhận xét, kiểm thử và nộp lại để AI đánh giá.'}</p></div>
  </section>;
}
