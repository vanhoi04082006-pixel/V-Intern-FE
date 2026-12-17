"use client";

import { useEffect, useRef, useState } from 'react';
import { InkButton } from '@/ui-ux/components/notebook/reveal';
import { changeMeetingSignalConsent, getMeetingSignalState, recordMeetingSignal,
  type MeetingSignalState, type MeetingSignalType } from '@/ui-ux/lib/api/interview-meeting';
import { MeetingDisplay } from './meeting-display';

export function MeetingSignals({ sessionId, roomVersion }: { sessionId: string; roomVersion: number }) {
  const lifecycle = useRef<AbortController | null>(null);
  const suspended = useRef(false);
  const updating = useRef(false);
  const displaySignal = useRef<((type: MeetingSignalType) => void) | null>(null);
  const [state, setState] = useState<MeetingSignalState | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [paused, setPaused] = useState(false);
  const [load, setLoad] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    lifecycle.current = controller;
    void getMeetingSignalState(sessionId, controller.signal).then(result => {
      if (controller.signal.aborted) return;
      if (result.roomVersion !== roomVersion) throw new Error('Room changed');
      setState(result);
      setError(null);
    }).catch(() => {
      if (!controller.signal.aborted) setError('Chưa tải được lựa chọn chia sẻ tín hiệu.');
    });
    return () => { controller.abort(); };
  }, [load, roomVersion, sessionId]);

  useEffect(() => {
    if (busy || paused || !state?.enabled || !state.granted || state.roomVersion !== roomVersion) return;
    let lastSent = -Infinity;
    let sending: AbortController | null = null;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let requestTimer: ReturnType<typeof setTimeout> | undefined;
    let closed = false;
    const queue: { id: string; type: MeetingSignalType; observedAt: string }[] = [];
    const halt = () => {
      if (closed || suspended.current) return;
      suspended.current = true; setPaused(true); setState(null);
      setError('Chia sẻ đã tạm dừng trên cửa sổ này. Hãy tải lại lựa chọn.');
    };
    const sendNext = () => {
      if (closed || suspended.current || sending || !queue.length) return;
      if (!navigator.onLine) { queue.length = 0; return; }
      const delay = 5100 - (performance.now() - lastSent);
      if (delay > 0) { clearTimeout(timer); timer = setTimeout(sendNext, delay); return; }
      const signal = queue.shift()!;
      lastSent = performance.now();
      const controller = new AbortController();
      sending = controller;
      requestTimer = setTimeout(() => controller.abort(), 8000);
      void recordMeetingSignal(sessionId, { ...signal,
        roomVersion, consentVersion: state.consentVersion }, controller.signal).catch(() => {
        if (closed || suspended.current) return;
        halt();
      }).finally(() => { clearTimeout(requestTimer); sending = null; if (!closed) sendNext(); });
    };
    const emit = (type: MeetingSignalType) => {
      if (closed || suspended.current || !navigator.onLine || typeof crypto.randomUUID !== 'function') return;
      if (!type.startsWith('screen_share_') && queue.some(item => item.type === type)) return;
      if (queue.length >= 8) { halt(); return; }
      queue.push({ id: crypto.randomUUID(), type, observedAt: new Date().toISOString() });
      sendNext();
    };
    displaySignal.current = emit;
    const visibility = () => emit(document.visibilityState === 'hidden' ? 'tab_hidden' : 'tab_visible');
    const focus = () => emit('window_focused');
    const blur = () => emit('window_blurred');
    const online = () => emit('reconnected');
    document.addEventListener('visibilitychange', visibility);
    window.addEventListener('focus', focus);
    window.addEventListener('blur', blur);
    window.addEventListener('online', online);
    return () => {
      closed = true;
      queue.length = 0;
      displaySignal.current = null;
      sending?.abort();
      clearTimeout(timer);
      clearTimeout(requestTimer);
      document.removeEventListener('visibilitychange', visibility);
      window.removeEventListener('focus', focus);
      window.removeEventListener('blur', blur);
      window.removeEventListener('online', online);
    };
  }, [busy, paused, roomVersion, sessionId, state]);

  const change = async () => {
    const controller = lifecycle.current;
    if (updating.current || !state?.enabled || !controller || controller.signal.aborted) return;
    updating.current = true;
    suspended.current = true;
    setBusy(true);
    setError(null);
    try {
      const result = await changeMeetingSignalConsent(sessionId, { granted: !state.granted, policyVersion: state.policyVersion,
        roomVersion, consentVersion: state.consentVersion }, controller.signal);
      if (controller.signal.aborted) return;
      setState(result);
      suspended.current = false;
      setPaused(false);
    } catch {
      if (controller.signal.aborted) return;
      setState(null);
      setPaused(true);
      setError('Máy chủ chưa xác nhận thay đổi. Cửa sổ này đã dừng gửi. Hãy tải lại lựa chọn rồi thử lại.');
    } finally {
      updating.current = false;
      if (!controller.signal.aborted) setBusy(false);
    }
  };

  if (state?.enabled === false || (!state && !error)) return null;
  return <section aria-label="Chia sẻ tín hiệu trình duyệt" className="space-y-2 rounded-xl border border-[var(--ink)] bg-[var(--paper)] p-3 text-sm">
    {state && <>
      <p>Khi bạn bật chia sẻ, hệ thống ghi nhận một số lần chuyển tab, đổi cửa sổ, kết nối lại và trạng thái nguồn chia sẻ màn hình nếu bạn chủ động mở. Hình ảnh và âm thanh màn hình không tải lên máy chủ. Tín hiệu tự hết hạn sau {state.retentionDays} ngày và không ảnh hưởng điểm phỏng vấn. Khi quay lại sau khi tạm dừng, bạn cần bật lại.</p>
      <p role="status">{busy ? 'Đang lưu lựa chọn…' : !state.granted ? 'Đang tắt chia sẻ.' : paused ? 'Máy chủ ghi nhận đã bật. Cửa sổ này đang dừng gửi.' : 'Đang bật chia sẻ.'}</p>
      <InkButton size="sm" variant="outline" disabled={busy} onClick={() => { void change(); }}>{state.granted ? 'Tắt chia sẻ' : 'Bật chia sẻ'}</InkButton>
      {state.granted && !busy && !paused && <MeetingDisplay active onSignal={type => displaySignal.current?.(type)} />}
    </>}
    {error && <p role="alert">{error}{' '}<button type="button" className="underline" onClick={() => setLoad(value => value + 1)}>Tải lại lựa chọn</button></p>}
  </section>;
}
