"use client";

import { useCallback, useEffect, useState } from 'react';
import { ErrorState, LoadingState } from '@/components/shared/data-state';
import { useResource } from '@/lib/api/use-resource';
import { formatDateTimeVN } from '@/ui-ux/components/notebook/ui';
import { getInterviewVideo, getInterviewVideoTranscript, listInterviewVideos } from '@/ui-ux/lib/api/interview-video';

const sessionLabels: Record<string, string> = {
  completed: 'Đã chấm', submitted: 'Đã nộp', evaluating: 'Đang chấm',
  evaluation_failed: 'Lỗi chấm điểm', expired: 'Hết giờ', cancelled: 'Đã hủy',
};

export function InterviewVideoReview({ candidate }: { candidate: string }) {
  const history = useResource(useCallback((signal) => listInterviewVideos(candidate, signal), [candidate]));
  const [sessionId, setSessionId] = useState('');
  const session = history.data?.sessions.find(item => item.id === sessionId) ?? history.data?.sessions[0];

  return <section aria-labelledby="interview-review-heading" className="space-y-4 rounded-xl border border-[var(--ink)] bg-[var(--paper-raised)] p-4 md:p-5">
    <h2 id="interview-review-heading" className="text-lg font-extrabold">Phỏng vấn đã lưu</h2>
    {history.error ? <ErrorState title="Không tải được lịch sử phỏng vấn" error={history.error} onRetry={history.reload} /> :
      !history.data ? <LoadingState /> : !session ? <p>Chưa có lượt phỏng vấn đã kết thúc.</p> : <>
        <label className="grid max-w-lg gap-1 text-sm font-semibold">Lượt phỏng vấn
          <select value={session.id} onChange={event => setSessionId(event.target.value)} className="rounded-lg border bg-[var(--paper)] p-2">
            {history.data.sessions.map(item => <option key={item.id} value={item.id}>
              Lượt {item.attemptNumber} · {item.roleCode} · {sessionLabels[item.status] ?? item.status}
              {item.startedAt && ` · ${formatDateTimeVN(item.startedAt)}`}
            </option>)}
          </select>
        </label>
        <InterviewReplay key={session.id} candidate={candidate} sessionId={session.id}
          segments={history.data.segments.filter(item => item.sessionId === session.id)} />
      </>}
  </section>;
}

type Segment = Awaited<ReturnType<typeof listInterviewVideos>>['segments'][number];

function InterviewReplay({ candidate, sessionId, segments }: { candidate: string; sessionId: string; segments: Segment[] }) {
  const [segmentId, setSegmentId] = useState('');
  const [advance, setAdvance] = useState(false);
  const index = Math.max(0, segments.findIndex(item => item.id === segmentId));
  const activeSegmentId = segments[index]?.id;
  const transcript = useResource(useCallback((signal) => getInterviewVideoTranscript(candidate, sessionId, signal), [candidate, sessionId]));

  return <div className="grid items-start gap-5 lg:grid-cols-2">
    <section aria-label="Video phỏng vấn" className="min-w-0 space-y-3">
      <h3 className="font-extrabold">Video phỏng vấn</h3>
      {activeSegmentId ? <>
        <label className="grid gap-1 text-sm">Đoạn video
          <select value={activeSegmentId} onChange={event => { setAdvance(false); setSegmentId(event.target.value); }}
            className="rounded-lg border bg-[var(--paper)] p-2">
            {segments.map((item, position) => <option key={item.id} value={item.id}>Đoạn {position + 1}/{segments.length} · {formatDateTimeVN(item.createdAt)}</option>)}
          </select>
        </label>
        <VideoSegment key={activeSegmentId} candidate={candidate} sessionId={sessionId} segmentId={activeSegmentId} autoPlay={advance}
          onEnded={() => {
            const next = segments[index + 1];
            if (next) { setAdvance(true); setSegmentId(next.id); }
          }} />
        <p className="text-xs text-[var(--ink-soft)]">Bản ghi chỉ có hình và được giữ trong 7 ngày.</p>
      </> : <p className="text-sm text-[var(--ink-soft)]">Lượt này không có video còn thời hạn lưu.</p>}
    </section>
    <section aria-label="Bản hội thoại" className="min-w-0 space-y-3">
      <h3 className="font-extrabold">Bản hội thoại</h3>
      {transcript.error ? <ErrorState title="Không tải được hội thoại" error={transcript.error} onRetry={transcript.reload} /> :
        !transcript.data ? <LoadingState /> : transcript.data.length === 0 ? <p className="text-sm">Chưa có nội dung hội thoại.</p> :
          <ol className="space-y-2 text-sm">
            {transcript.data.map((message, position) => <li key={position} className="rounded-lg border p-3">
              <p className="font-bold">{message.role === 'assistant' ? 'Người phỏng vấn AI' : 'Ứng viên'}</p>
              <p className="whitespace-pre-wrap break-words">{message.content}</p>
            </li>)}
          </ol>}
    </section>
  </div>;
}

function VideoSegment({ candidate, sessionId, segmentId, autoPlay, onEnded }: {
  candidate: string; sessionId: string; segmentId: string; autoPlay: boolean; onEnded(): void;
}) {
  const media = useResource(useCallback((signal) => getInterviewVideo(candidate, sessionId, segmentId, signal), [candidate, sessionId, segmentId]));
  const [source, setSource] = useState<{ blob: Blob; url: string }>();
  const [playbackFailed, setPlaybackFailed] = useState(false);
  const blob = media.data;
  useEffect(() => {
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    setSource({ blob, url });
    return () => URL.revokeObjectURL(url);
  }, [blob]);
  if (media.error || playbackFailed) return <ErrorState title="Không phát được đoạn này" error={media.error}
    onRetry={() => { setPlaybackFailed(false); media.reload(); }} />;
  if (!source || source.blob !== blob) return <LoadingState />;
  return <video key={source.url} src={source.url} controls playsInline muted autoPlay={autoPlay} onEnded={onEnded}
    onError={() => setPlaybackFailed(true)} aria-label="Video camera phỏng vấn"
    className="aspect-video w-full rounded-lg bg-black object-contain" />;
}
