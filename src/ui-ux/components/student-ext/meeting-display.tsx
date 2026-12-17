"use client";

import { useCallback, useEffect, useRef, useState } from 'react';
import { InkButton } from '@/ui-ux/components/notebook/reveal';

export type DisplaySignal = 'screen_share_monitor' | 'screen_share_window' | 'screen_share_browser'
  | 'screen_share_unknown' | 'screen_share_stopped';
type Surface = 'monitor' | 'window' | 'browser' | 'unknown';
const surfaceName: Record<Surface, string> = {
  monitor: 'Toàn màn hình', window: 'Một cửa sổ', browser: 'Một tab trình duyệt', unknown: 'Trình duyệt không cung cấp loại nguồn',
};
interface Props { active: boolean; onSignal(type: DisplaySignal): void }

/** Capture stays local. Only finite source/lifecycle metadata may be reported. */
export function MeetingDisplay(props: Props) {
  return <DisplayCapture key={String(props.active)} {...props} />;
}
function DisplayCapture({ active, onSignal }: Props) {
  const [surface, setSurface] = useState<Surface | null>(null), [pending, setPending] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const stream = useRef<MediaStream | null>(null), video = useRef<HTMLVideoElement | null>(null);
  const epoch = useRef(0), listeners = useRef<AbortController | null>(null), report = useRef(onSignal);
  useEffect(() => { report.current = onSignal; }, [onSignal]);
  const release = useCallback(() => {
    epoch.current++;
    listeners.current?.abort(); listeners.current = null;
    stream.current?.getTracks().forEach(track => track.stop()); stream.current = null;
    if (video.current) { video.current.pause(); video.current.srcObject = null; }
  }, []);
  useEffect(() => release, [release]);
  const attach = useCallback((element: HTMLVideoElement | null) => {
    video.current = element;
    if (element && stream.current) { element.srcObject = stream.current; void element.play().catch(() => {}); }
  }, []);
  const stop = (interrupted = false) => {
    const wasSharing = !!stream.current;
    release(); setSurface(null); setPending(false);
    setMessage(interrupted ? 'Trình duyệt đã dừng chia sẻ. Bạn có thể chọn lại nguồn hoặc tạm dừng meeting để kiểm tra thiết bị.' : 'Đã dừng chia sẻ.');
    if (wasSharing) report.current('screen_share_stopped');
  };
  const start = async () => {
    if (!active || pending || stream.current) return;
    const own = ++epoch.current; setPending(true); setMessage(null);
    try {
      if (!globalThis.isSecureContext || !navigator.mediaDevices?.getDisplayMedia) {
        throw new Error('Trình duyệt chưa hỗ trợ chia sẻ màn hình. Hãy dùng trình duyệt máy tính qua HTTPS.');
      }
      const result = await navigator.mediaDevices.getDisplayMedia({ audio: false,
        video: { width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 5, max: 5 } } });
      if (own !== epoch.current) { result.getTracks().forEach(track => track.stop()); return; }
      const track = result.getVideoTracks()[0];
      if (!track || track.readyState === 'ended') { result.getTracks().forEach(item => item.stop()); throw new Error('Nguồn chia sẻ đã đóng. Hãy chọn lại nguồn.'); }
      let selected: Surface = 'unknown';
      try { const value = track.getSettings().displaySurface; if (value === 'monitor' || value === 'window' || value === 'browser') selected = value; } catch { /* Missing settings remain Unknown. */ }
      stream.current = result; listeners.current = new AbortController();
      track.addEventListener('ended', () => stop(true), { once: true, signal: listeners.current.signal });
      setSurface(selected); report.current(`screen_share_${selected}`);
    } catch (error) {
      if (own !== epoch.current) return;
      release(); setPending(false);
      const denied = error instanceof DOMException && ['NotAllowedError', 'AbortError'].includes(error.name);
      setMessage(denied ? 'Bạn chưa cấp quyền hoặc đã đóng hộp chọn nguồn. Bạn có thể thử lại; thao tác này không làm bạn trượt phỏng vấn.'
        : error instanceof Error ? error.message : 'Chưa mở được nguồn chia sẻ. Hãy thử lại.');
    } finally { if (own === epoch.current) setPending(false); }
  };
  return <section aria-label="Chia sẻ màn hình trong meeting" className="space-y-2 rounded-xl border border-dashed border-[var(--ink)] p-3 text-sm">
    <p className="font-bold">Nguồn chia sẻ màn hình</p>
    <p className="text-[var(--ink-soft)]">Hình ảnh chỉ xem trước trên máy bạn, không tải lên máy chủ. Hệ thống có thể ghi nhận loại nguồn và sự kiện bắt đầu/dừng theo lựa chọn chia sẻ tín hiệu. Đây không phải bằng chứng kết luận gian lận và không thay đổi điểm.</p>
    <p role="status">{pending ? 'Đang chờ bạn chọn nguồn…' : surface ? `Đang mở: ${surfaceName[surface]}` : 'Chưa mở nguồn chia sẻ.'}</p>
    {surface && <><video ref={attach} muted autoPlay playsInline aria-label="Màn hình xem trước trên máy bạn" className="aspect-video w-full rounded-lg object-contain" />
      {surface !== 'monitor' && <p className="text-[var(--ink-soft)]">Nguồn này không xác nhận bạn đang chia sẻ toàn màn hình.</p>}</>}
    <InkButton size="sm" variant="outline" disabled={!active} onClick={() => { if (pending || surface) stop(); else void start(); }}>
      {pending ? 'Hủy yêu cầu chia sẻ màn hình' : surface ? 'Dừng chia sẻ màn hình' : 'Chọn nguồn chia sẻ màn hình'}
    </InkButton>
    {message && <p role="status">{message}</p>}
  </section>;
}
