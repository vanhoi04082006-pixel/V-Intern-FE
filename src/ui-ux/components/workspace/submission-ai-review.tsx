"use client";

import { useEffect, useRef, useState } from 'react';
import { listCodeReviews, type TaskSubmission } from '@/lib/api/submissions';
import { InkButton } from '@/ui-ux/components/notebook/reveal';

type CodeReview = Awaited<ReturnType<typeof listCodeReviews>>[number];
const labels: Record<CodeReview['status'], string> = {
  running: 'Đang đánh giá tự động bài nộp',
  awaiting_instructor: 'Đánh giá tự động đề xuất đạt · Chờ giảng viên xác nhận',
  needs_changes: 'Đánh giá tự động yêu cầu sửa bài',
  inconclusive: 'Chưa đủ bằng chứng để kết luận',
  failed: 'Đánh giá tự động gặp lỗi kỹ thuật',
};

/** Poll only the AI result. Parent forms keep their draft state and focus. */
export function SubmissionAiReview({ entry, onSettled }: { entry: TaskSubmission; onSettled: () => void }) {
  const [bundle, setBundle] = useState<{ id: string; review?: CodeReview; error?: string } | null>(null);
  const [retry, setRetry] = useState(0);
  const settled = useRef('');
  const onSettledRef = useRef(onSettled);
  useEffect(() => { onSettledRef.current = onSettled; });

  useEffect(() => {
    if (!entry.headSha) return;
    let alive = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const controller = new AbortController();
    async function load() {
      try {
        const rows = await listCodeReviews(entry.id, controller.signal);
        if (!alive) return;
        const review = rows.find(row => row.headSha === entry.headSha);
        setBundle({ id: entry.id, review });
        if (review && review.status !== 'running') {
          const key = `${entry.id}:${review.id}:${review.status}`;
          if (entry.status === 'submitted' && settled.current !== key) {
            settled.current = key;
            onSettledRef.current();
          }
          return;
        }
        if (entry.status === 'submitted') timer = setTimeout(() => void load(), 2000);
      } catch (error) {
        if (alive) setBundle({ id: entry.id, error: error instanceof Error ? error.message : 'Không tải được kết quả đánh giá tự động.' });
      }
    }
    void load();
    return () => { alive = false; clearTimeout(timer); controller.abort(); };
  }, [entry.id, entry.headSha, entry.status, retry]);

  const current = bundle?.id === entry.id ? bundle : null;
  const review = current?.review;
  const technical = review?.status === 'failed' || review?.status === 'inconclusive';
  return <section aria-label="Đánh giá tự động bài nộp" className="space-y-2 border-t border-dashed border-[var(--ink-faint)] pt-3 text-sm">
    <p className="font-bold" role="status">{review ? labels[review.status] : 'Đang chờ đánh giá tự động bài nộp'}</p>
    {current?.error && <div role="alert" className="space-y-2">
      <p>{current.error}</p>
      <InkButton variant="outline" size="sm" onClick={() => setRetry(value => value + 1)}>Thử tải lại đánh giá tự động</InkButton>
    </div>}
    {technical && <p>Bài nộp vẫn được lưu. Đây chưa phải kết luận bài làm không đạt; giảng viên cần kiểm tra hoặc chạy lại đánh giá.</p>}
    {review?.status === 'needs_changes' && <p>Sửa các vấn đề dưới đây, kiểm thử và nộp lại code để được đánh giá lần nữa.</p>}
    {review?.result?.summary && <p className="whitespace-pre-wrap break-words">{review.result.summary}</p>}
    {review?.result?.limitations.map((limitation, index) => <p key={index} className="whitespace-pre-wrap break-words">{limitation}</p>)}
    {review?.result?.findings.map((finding, index) => <p key={index} className="break-words">{finding.file}:{finding.line} · {finding.message}</p>)}
    {review?.evidence?.tests && <div className="space-y-1">
      <p>Kiểm thử tin cậy: {review.evidence.tests.status === 'completed'
        ? `${review.evidence.tests.passed} đạt · ${review.evidence.tests.failed} lỗi`
        : review.evidence.tests.status === 'not_configured' ? 'Chưa cấu hình bộ kiểm thử' : 'Chưa có bằng chứng thực thi hoàn tất'}</p>
      <p className="break-words">{review.evidence.tests.summary}</p>
      {review.evidence.tests.checks.map((check, index) => <div key={index}>
        <p className="font-semibold">{check.passed ? 'Đạt' : 'Chưa đạt'} · {check.name}</p>
        <p className="whitespace-pre-wrap break-words">{check.log}</p>
      </div>)}
    </div>}
  </section>;
}
