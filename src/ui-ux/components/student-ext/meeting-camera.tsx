"use client";

import { useCallback, useEffect, useRef, useState } from 'react';
import { InkButton } from '@/ui-ux/components/notebook/reveal';

/** Optional local preview only. It is not evidence of supervision or cheating. */
export function MeetingCamera({ active, onError, stage = false }: { active: boolean; onError(error: unknown): void; stage?: boolean }) {
  return <CameraPreview key={String(active)} active={active} onError={onError} stage={stage} />;
}
function CameraPreview({ active, onError, stage }: { active: boolean; onError(error: unknown): void; stage: boolean }) {
  const [on, setOn] = useState(false), [pending, setPending] = useState(false);
  const stream = useRef<MediaStream | null>(null), video = useRef<HTMLVideoElement | null>(null), epoch = useRef(0), listeners = useRef<AbortController | null>(null);
  const release = useCallback(() => {
    epoch.current++;
    listeners.current?.abort(); listeners.current = null;
    stream.current?.getTracks().forEach(track => track.stop()); stream.current = null;
    if (video.current) { video.current.pause(); video.current.srcObject = null; }
  }, []);
  const stop = () => { release(); setOn(false); setPending(false); };
  useEffect(() => release, [release]);
  const attach = useCallback((element: HTMLVideoElement | null) => {
    video.current = element;
    if (element && stream.current) { element.srcObject = stream.current; void element.play().catch(() => {}); }
  }, []);
  const start = async () => {
    if (!active || pending || stream.current) return;
    const own = ++epoch.current; setPending(true);
    try {
      if (!globalThis.isSecureContext || !navigator.mediaDevices?.getUserMedia) throw new Error('Camera cần HTTPS và quyền truy cập từ trình duyệt.');
      const result = await navigator.mediaDevices.getUserMedia({ audio: false, video: { width: { ideal: 640 }, height: { ideal: 360 } } });
      if (own !== epoch.current) { result.getTracks().forEach(track => track.stop()); return; }
      stream.current = result; listeners.current = new AbortController();
      result.getTracks().forEach(track => track.addEventListener('ended', stop, { once: true, signal: listeners.current!.signal })); setOn(true);
    } catch (error) { if (own === epoch.current) onError(error); }
    finally { if (own === epoch.current) setPending(false); }
  };
  return <div className={`${stage ? 'min-h-72 sm:min-h-96' : 'min-h-36'} flex h-full flex-col items-center justify-center gap-2 overflow-hidden rounded-xl border border-dashed border-[var(--ink)] p-3 text-center text-sm text-[var(--ink-soft)]`}>
    {on ? <><video ref={attach} muted playsInline autoPlay aria-label="Camera xem trước trên máy bạn" className="aspect-video w-full rounded-lg object-cover" /><p className="text-xs">Chỉ xem trên máy bạn</p></> : <p>Camera đang tắt</p>}
    <InkButton size="sm" variant="outline" disabled={!active || pending} onClick={() => { if (on) stop(); else void start(); }}>{pending ? 'Đang xin quyền camera…' : on ? 'Tắt camera' : 'Bật camera xem trước'}</InkButton>
  </div>;
}
