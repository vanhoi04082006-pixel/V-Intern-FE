"use client";

import { useEffect, useRef, useState } from 'react';
import { listCodeReviews, type TaskSubmission } from '@/lib/api/submissions';
import { isCodeReviewActive } from '@/lib/api/code-review-state';
import { InkButton } from '@/ui-ux/components/notebook/reveal';
import { CodeReviewReport } from '@/components/product/code-review-result';

type CodeReview = Awaited<ReturnType<typeof listCodeReviews>>[number];
const labels: Record<CodeReview['status'], string> = {
  queued: 'Đang chờ worker đánh giá bài nộp',
  waiting_ai: 'Đang chờ AI khả dụng để đánh giá bài nộp',
  cancelled: 'Đã hủy đánh giá tự động bài nộp',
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
        if (review && !isCodeReviewActive(review.status)) {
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
  return <section aria-label="Đánh giá tự động bài nộp" className="space-y-2 border-t border-dashed border-[var(--ink-faint)] pt-3 text-sm">
    <p className="font-bold" role="status">{review?.status === 'awaiting_instructor' && ['approved', 'rework'].includes(entry.status) ? `AI đề xuất đạt · ${entry.status === 'approved' ? 'Giảng viên đã duyệt' : 'Giảng viên yêu cầu sửa'}` : review ? labels[review.status] : 'Đang chờ đánh giá tự động bài nộp'}</p>
    {current?.error && <div role="alert" className="space-y-2">
      <p>{current.error}</p>
      <InkButton variant="outline" size="sm" onClick={() => setRetry(value => value + 1)}>Thử tải lại đánh giá tự động</InkButton>
    </div>}
    {review && <CodeReviewReport review={review} officialStatus={entry.status} />}
  </section>;
}
