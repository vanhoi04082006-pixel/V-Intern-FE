"use client";

import { useCallback, useEffect, useRef, useState } from 'react';
import { InkButton } from '@/ui-ux/components/notebook/reveal';
import { getFullscreenDepartures, recordFullscreenDeparture, type FullscreenDepartures } from '@/ui-ux/lib/api/interview-meeting';

export function useInterviewFullscreen(sessionId: string, active: boolean, cancelled: boolean) {
  const [locked, setLocked] = useState(true);
  const [entered, setEntered] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [permissionExit, setPermissionExit] = useState<'waiting' | 'resume' | null>(null);
  const devicePermission = useRef<symbol | null>(null);
  const ownership = useRef(false);
  const request = useRef(0);
  const interrupted = useRef(false);
  const armed = useRef(false);
  const incident = useRef<string | null>(null);
  const report = useRef<Promise<void> | null>(null);
  const [departures, setDepartures] = useState<FullscreenDepartures | null>(null);
  const [checking, setChecking] = useState(false);
  const [syncError, setSyncError] = useState(false);
  const storageKey = 'vintern:fullscreen-departure:' + sessionId;
  const sync = useCallback(() => {
    if (report.current) return report.current;
    setChecking(true);
    setSyncError(false);
    const incidentId = incident.current;
    const task = incidentId ? recordFullscreenDeparture(sessionId, incidentId) : getFullscreenDepartures(sessionId);
    report.current = task.then(state => {
      setDepartures(state);
      if (incidentId && incident.current === incidentId) {
        incident.current = null;
        try { sessionStorage.removeItem(storageKey); } catch { /* The server has acknowledged the event. */ }
      }
    }).catch(() => setSyncError(true)).finally(() => { report.current = null; setChecking(false); });
    return report.current;
  }, [sessionId, storageKey]);

  useEffect(() => {
    if (!active && !cancelled) return;
    try { incident.current = sessionStorage.getItem(storageKey); } catch { /* Keep the in-memory event. */ }
    const task = setTimeout(() => { void sync(); }, 0);
    return () => clearTimeout(task);
  }, [active, cancelled, storageKey, sync]);

  useEffect(() => {
    if (!active) return;
    const lock = () => {
      interrupted.current = true;
      devicePermission.current = null;
      setPermissionExit(null);
      setLocked(true);
      if (!armed.current) return;
      armed.current = false;
      incident.current = crypto.randomUUID();
      try { sessionStorage.setItem(storageKey, incident.current); } catch { /* Retry in the current tab. */ }
      void sync();
    };
    const onFullscreen = () => {
      if (document.fullscreenElement === document.documentElement || interrupted.current) return;
      if (armed.current && devicePermission.current && document.visibilityState === 'visible') {
        setPermissionExit('waiting');
        setLocked(true);
        return;
      }
      lock();
    };
    const onVisibility = () => { if (document.visibilityState !== 'visible') lock(); };
    document.addEventListener('fullscreenchange', onFullscreen);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      request.current += 1;
      document.removeEventListener('fullscreenchange', onFullscreen);
      document.removeEventListener('visibilitychange', onVisibility);
      if (ownership.current && document.fullscreenElement === document.documentElement) void document.exitFullscreen().catch(() => {});
      ownership.current = false;
      armed.current = false;
      devicePermission.current = null;
    };
  }, [active, storageKey, sync]);

  const beginDevicePermission = useCallback(() => {
    const ticket = Symbol();
    devicePermission.current = ticket;
    return () => {
      if (devicePermission.current !== ticket) return;
      devicePermission.current = null;
      if (!armed.current || document.visibilityState !== 'visible') return;
      // A browser permission dialog can exit fullscreen while the interview tab stays visible.
      const needsFullscreen = document.fullscreenElement !== document.documentElement;
      if (needsFullscreen) {
        armed.current = false;
        interrupted.current = true;
      }
      setPermissionExit(needsFullscreen ? 'resume' : null);
      setLocked(needsFullscreen);
    };
  }, []);

  async function resume() {
    if (!active || pending || checking || !departures || departures.ended || incident.current || syncError || document.visibilityState !== 'visible') return;
    const attempt = ++request.current;
    const root = document.documentElement;
    const needsFullscreen = document.fullscreenElement !== root;
    interrupted.current = false;
    setPending(true);
    setError(null);
    try {
      if (needsFullscreen) await root.requestFullscreen();
      if (request.current !== attempt) {
        if (needsFullscreen && document.fullscreenElement === root) void document.exitFullscreen().catch(() => {});
        return;
      }
      if (document.fullscreenElement !== root) throw new Error();
      if (needsFullscreen) ownership.current = true;
      setEntered(true);
      if (!interrupted.current && document.visibilityState === 'visible') {
        armed.current = true;
        setPermissionExit(null);
        setLocked(false);
      }
    } catch {
      if (request.current === attempt) setError('Không bật được toàn màn hình. Hãy thử lại hoặc mở phiên bằng trình duyệt có hỗ trợ.');
    } finally {
      if (request.current === attempt) setPending(false);
    }
  }

  return { locked: (active && (locked || departures?.ended === true)) || (cancelled && departures?.ended === true),
    entered, pending, error, resume, checking, syncError, departures, sync, permissionExit, beginDevicePermission };
}

export function InterviewFullscreenGate({ entered, pending, error, resume, onExit, checking, syncError, departures, sync, permissionExit }: ReturnType<typeof useInterviewFullscreen> & { onExit(): void }) {
  const panel = useRef<HTMLElement>(null);
  useEffect(() => {
    panel.current?.focus();
    const keepFocus = (event: FocusEvent) => {
      if (panel.current && event.target instanceof Node && !panel.current.contains(event.target)) panel.current.focus();
    };
    document.addEventListener('focusin', keepFocus);
    return () => document.removeEventListener('focusin', keepFocus);
  }, []);
  return <div className="fixed inset-0 z-[100] flex items-center justify-center overflow-y-auto bg-[var(--paper)] p-4">
  <section ref={panel} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby="interview-fullscreen-title"
    className="w-full max-w-lg space-y-4 rounded-xl border-2 border-[var(--ink)] bg-[var(--paper-raised)] p-6">
    <h2 id="interview-fullscreen-title" className="text-lg font-bold">{departures?.ended ? 'Không đạt — phiên đã kết thúc' : permissionExit ? 'Quay lại phòng phỏng vấn' : entered ? 'Phiên phỏng vấn đang bị che' : 'Phỏng vấn toàn màn hình'}</h2>
    <p className="text-sm">{departures?.ended ? 'Bạn đã rời tab hoặc thoát toàn màn hình 4 lần. Phiên này đã kết thúc theo quy định phòng.' :
      permissionExit === 'waiting' ? 'Hãy hoàn tất yêu cầu quyền thiết bị trên trình duyệt. Đồng hồ vẫn chạy.' :
      permissionExit === 'resume' ? 'Trình duyệt đã thoát toàn màn hình khi xin quyền thiết bị. Lần này không tính là rời phòng. Hãy quay lại để tiếp tục.' :
      entered ? 'Bạn đã rời tab hoặc thoát toàn màn hình. Quay lại toàn màn hình để tiếp tục. Đồng hồ vẫn chạy.' :
        'Bật toàn màn hình để mở phòng. Phiên kết thúc nếu bạn rời tab hoặc thoát toàn màn hình lần thứ 4.'}</p>
    {departures && !departures.ended && departures.count > 0 && <p role="alert" className="text-sm text-[var(--danger)]">
      Đã ghi nhận {departures.count}/{departures.limit - 1} lần rời phòng. {departures.count === departures.limit - 1 ? 'Lần tiếp theo sẽ kết thúc phiên.' : 'Bạn có thể quay lại tiếp tục.'}
    </p>}
    {checking && <p role="status" className="text-sm">Đang kiểm tra lượt rời phòng…</p>}
    {syncError && <p role="alert" className="text-sm">Chưa xác nhận được số lượt với máy chủ.</p>}
    {error && <p role="alert" className="text-sm text-[var(--danger)]">{error}</p>}
    <div className="flex flex-wrap gap-2">
      {!departures?.ended && (syncError
        ? <InkButton size="sm" onClick={() => void sync()}>Thử kiểm tra lại</InkButton>
        : <InkButton size="sm" disabled={pending || checking || !departures || permissionExit === 'waiting'} onClick={() => void resume()}>{entered ? 'Quay lại toàn màn hình' : 'Vào toàn màn hình'}</InkButton>)}
      <InkButton size="sm" variant="ghost" onClick={onExit}>Về hub phỏng vấn</InkButton>
    </div>
  </section></div>;
}
