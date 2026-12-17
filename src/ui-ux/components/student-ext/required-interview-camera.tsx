"use client";

import { useCallback, useEffect, useRef, useState } from 'react';
import { InkButton } from '@/ui-ux/components/notebook/reveal';

export function useRequiredInterviewCamera(enabled: boolean) {
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const capture = useRef<MediaStream | null>(null);
  const generation = useRef(0);
  const busy = useRef(false);
  const stop = useCallback(() => {
    generation.current++;
    busy.current = false;
    capture.current?.getTracks().forEach(track => track.stop());
    capture.current = null;
  }, []);
  useEffect(() => {
    const reset = !enabled ? setTimeout(() => { setStream(null); setPending(false); }, 0) : undefined;
    return () => { clearTimeout(reset); stop(); };
  }, [enabled, stop]);

  async function start() {
    if (!enabled || busy.current || capture.current) return;
    busy.current = true;
    const own = ++generation.current;
    setError(null);
    setPending(true);
    try {
      const media = await navigator.mediaDevices.getUserMedia({ audio: false, video: {
        width: { ideal: 640 }, height: { ideal: 360 }, frameRate: { ideal: 15, max: 24 },
      } });
      const track = media.getVideoTracks()[0];
      if (own !== generation.current || !track || track.readyState !== 'live') {
        media.getTracks().forEach(item => item.stop());
        if (own === generation.current) setError('Camera không hoạt động. Hãy kiểm tra thiết bị rồi thử lại.');
        return;
      }
      capture.current = media;
      track.addEventListener('ended', () => {
        if (own !== generation.current) return;
        stop();
        setStream(null);
        setError('Camera đã ngắt. Bật lại camera để tiếp tục.');
      }, { once: true });
      setStream(media);
    } catch {
      if (own === generation.current) setError('Chưa truy cập được camera. Hãy cấp quyền camera rồi thử lại.');
    } finally {
      if (own === generation.current) { busy.current = false; setPending(false); }
    }
  }

  return { stream: enabled && stream?.getVideoTracks().some(track => track.readyState === 'live') ? stream : null, pending, error, start };
}

export function RequiredCameraGate({ pending, error, start, videoPolicy, videoError, reloadPolicy, onExit }: ReturnType<typeof useRequiredInterviewCamera> & {
  videoPolicy: { enabled: boolean; retentionDays: number } | null;
  videoError: string | null;
  reloadPolicy(): void;
  onExit(): void;
}) {
  const supportsVideo = !videoPolicy?.enabled || (typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported('video/webm;codecs=vp8'));
  return <section aria-label="Camera bắt buộc" className="space-y-3 rounded-xl border-2 border-[var(--ink)] bg-[var(--paper)] p-5">
    <h2 className="text-lg font-bold">Bật camera để phỏng vấn</h2>
    <p className="text-sm">Cả Chat và Meeting đều cần camera đang hoạt động. Đồng hồ phiên vẫn chạy trong lúc cấp quyền.</p>
    {videoPolicy?.enabled && <p className="text-sm">Khi bấm bật camera, bạn đồng ý ghi hình camera. Giảng viên có quyền xem cùng bản hội thoại trong {videoPolicy.retentionDays} ngày. Video không thu âm.</p>}
    {error && <p role="alert" className="text-sm text-[var(--danger)]">{error}</p>}
    {!supportsVideo && <p role="alert" className="text-sm text-[var(--danger)]">Trình duyệt chưa hỗ trợ ghi WebM. Hãy mở phiên bằng trình duyệt hỗ trợ.</p>}
    {!videoPolicy && videoError && <p role="alert" className="text-sm">{videoError} <button type="button" className="underline" onClick={reloadPolicy}>Thử lại</button></p>}
    <div className="flex flex-wrap gap-2">
      <InkButton size="sm" disabled={pending || !videoPolicy || !supportsVideo} onClick={() => void start()}>{pending ? 'Đang mở camera…' : 'Bật camera'}</InkButton>
      <InkButton size="sm" variant="ghost" onClick={onExit}>Về hub phỏng vấn</InkButton>
    </div>
  </section>;
}

export function InterviewCameraPreview({ stream, compact = false }: { stream: MediaStream; compact?: boolean }) {
  const attach = useCallback((element: HTMLVideoElement | null) => {
    if (element) element.srcObject = stream;
  }, [stream]);
  return <video ref={attach} autoPlay muted playsInline aria-label="Camera phỏng vấn"
    className={compact ? 'aspect-video w-40 rounded-lg bg-black object-contain' : 'aspect-video min-h-56 w-full rounded-lg bg-black object-contain'} />;
}

export function MeetingFramingGate({ stream, onConfirm, onBack }: { stream: MediaStream; onConfirm(): void; onBack(): void }) {
  return <section aria-labelledby="meeting-framing-heading" className="mx-auto max-w-3xl space-y-3 rounded-xl border-2 border-[var(--ink)] bg-[var(--paper)] p-4">
    <h2 id="meeting-framing-heading" className="text-lg font-extrabold">Căn khung hình trước khi vào meeting</h2>
    <p className="text-sm">Đặt điện thoại sang một bên. Lùi hoặc chỉnh camera để thấy rõ mặt và cả hai tay khi bạn đặt tay trên bàn.</p>
    <InterviewCameraPreview stream={stream} />
    <div className="flex flex-wrap gap-2">
      <InkButton size="sm" onClick={onConfirm}>Tôi đã đặt cả hai tay trong khung hình</InkButton>
      <InkButton size="sm" variant="outline" onClick={onBack}>Về chế độ chat</InkButton>
    </div>
  </section>;
}
