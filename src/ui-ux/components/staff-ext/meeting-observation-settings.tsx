"use client";

import { useState } from 'react';
import { ErrorState, LoadingState } from '@/components/shared/data-state';
import { useResource } from '@/lib/api/use-resource';
import { InkButton } from '@/ui-ux/components/notebook/reveal';
import { SketchCard } from '@/ui-ux/components/notebook/ui';
import { getMeetingObservationPolicy, updateMeetingObservationPolicy } from '@/ui-ux/lib/api/interview-video';

export function MeetingObservationSettings({ canUpdate }: { canUpdate: boolean }) {
  const policy = useResource(getMeetingObservationPolicy);
  const [draft, setDraft] = useState<boolean | null>(null);
  const [pending, setPending] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<unknown>();
  const enabled = draft ?? policy.data?.requireVisibleHands;

  async function save() {
    if (!canUpdate || pending || draft === null) return;
    setPending(true);
    setError(undefined);
    try {
      await updateMeetingObservationPolicy(draft);
      setDraft(null);
      setSaved(true);
      policy.reload();
    } catch (reason) {
      setError(reason);
    } finally {
      setPending(false);
    }
  }

  return <SketchCard as="section" hover={false} className="space-y-3 p-5" aria-label="Quan sát meeting">
    <h2 className="text-lg font-extrabold">Quan sát meeting</h2>
    {policy.error ? <ErrorState title="Không tải được cấu hình meeting" error={policy.error} onRetry={policy.reload} /> :
      !policy.data ? <LoadingState /> : <>
        <label className="flex items-start gap-2 text-sm font-semibold">
          <input type="checkbox" checked={enabled ?? false} disabled={!canUpdate || pending || policy.loading}
            onChange={event => { setDraft(event.target.checked); setSaved(false); }} />
          Yêu cầu ứng viên đặt hai tay trong khung hình
        </label>
        <p className="text-sm text-[var(--ink-soft)]">Ứng viên xem trước camera và xác nhận khung hình trước khi vào meeting. Giảng viên có thể đối chiếu video sau buổi phỏng vấn khi bản ghi còn thời hạn.</p>
        {canUpdate && <InkButton size="sm" variant="outline" disabled={pending || policy.loading || draft === null || draft === policy.data.requireVisibleHands}
          onClick={() => void save()}>{pending ? 'Đang lưu…' : 'Lưu cấu hình quan sát'}</InkButton>}
        {saved && <p role="status" className="text-sm">Đã lưu cấu hình quan sát.</p>}
        {error ? <ErrorState title="Chưa lưu được cấu hình" error={error} onRetry={() => void save()} /> : null}
      </>}
  </SketchCard>;
}
