'use client';

import { useCallback, useState } from 'react';
import { ErrorState, LoadingState } from '@/components/shared/data-state';
import { getInterviewMeetingTimeline } from '@/lib/api/interview-evaluation-jobs';
import { useResource } from '@/lib/api/use-resource';
import { InkButton } from '@/ui-ux/components/notebook/reveal';

const labels = { tab_hidden: 'Tab phỏng vấn bị ẩn', tab_visible: 'Tab phỏng vấn hiển thị lại',
  window_blurred: 'Cửa sổ mất tiêu điểm', window_focused: 'Cửa sổ lấy lại tiêu điểm', reconnected: 'Trình duyệt báo đã kết nối lại',
  screen_share_monitor: 'Trình duyệt báo mở nguồn toàn màn hình', screen_share_window: 'Trình duyệt báo mở nguồn một cửa sổ',
  screen_share_browser: 'Trình duyệt báo mở nguồn một tab', screen_share_unknown: 'Trình duyệt báo mở nguồn chưa rõ loại',
  screen_share_stopped: 'Trình duyệt báo đã dừng chia sẻ màn hình' };

export function InterviewMeetingTimeline({ id }: { id: string }) {
  const [page, setPage] = useState(1);
  const state = useResource(useCallback((signal: AbortSignal) => getInterviewMeetingTimeline(id, page, signal), [id, page]));
  const timeline = state.data;
  return <section aria-label="Lịch sử tín hiệu trình duyệt" className="space-y-3 rounded border p-3 text-sm">
    <h4 className="font-bold">Lịch sử tín hiệu trình duyệt</h4>
    <p className="text-[var(--ink-soft)]">Các tín hiệu do trình duyệt báo khi ứng viên đồng ý chia sẻ. Chúng chỉ cung cấp ngữ cảnh và không ảnh hưởng điểm.</p>
    {state.error ? <ErrorState title="Không tải được tín hiệu trình duyệt" error={state.error} onRetry={state.reload} />
      : state.loading && !timeline ? <LoadingState /> : timeline && <>
        <p>{timeline.total} tín hiệu · Trang {timeline.page}</p>
        {timeline.items.length ? <ol className="space-y-2">{timeline.items.map(item => <li key={item.id} className="rounded border p-3">
          <p className="font-semibold">{labels[item.type]}</p>
          <dl className="grid gap-2 sm:grid-cols-2">
            <div><dt>Máy chủ nhận</dt><dd><time dateTime={item.receivedAt}>{new Date(item.receivedAt).toLocaleString('vi-VN')}</time></dd></div>
            <div><dt>Trình duyệt báo</dt><dd><time dateTime={item.observedAt}>{new Date(item.observedAt).toLocaleString('vi-VN')}</time></dd></div>
            <div><dt>Phiên bản phòng</dt><dd>{item.roomVersion}</dd></div>
            <div><dt>Mốc lượt ghi nhận</dt><dd>{item.turnGeneration || 'Chưa gắn với lượt'}</dd></div>
          </dl>
        </li>)}</ol> : <p>Chưa có tín hiệu còn trong thời hạn lưu trữ ở trang này.</p>}
        <div className="flex flex-wrap gap-2">
          <InkButton size="sm" variant="outline" disabled={state.loading || page === 1} onClick={() => setPage(page - 1)}>Tín hiệu trang trước</InkButton>
          <InkButton size="sm" variant="outline" disabled={state.loading || page * timeline.pageSize >= timeline.total} onClick={() => setPage(page + 1)}>Tín hiệu trang tiếp</InkButton>
          <InkButton size="sm" variant="outline" disabled={state.loading} onClick={state.reload}>Tải lại tín hiệu</InkButton>
        </div>
      </>}
  </section>;
}
