"use client";

import { useCallback, useEffect, useRef, useState } from 'react';
import { requestQuestionAudio, uploadMeetingAudio, type MeetingSnapshot } from '@/ui-ux/lib/api/interview-meeting';
import { startAnswerCapture, type AnswerCapture } from './meeting-capture';
import type { MeetingQuestion } from './interview-meeting';
interface Options {
  sessionId: string; active: boolean; question: MeetingQuestion | null; roomVersion: number; generation: number;
  canTranscribe: boolean; canSpeak: boolean; refresh(signal?: AbortSignal): Promise<MeetingSnapshot>; onError(error: unknown): void;
  onDevicePermission?: () => () => void;
}
type Phase = 'idle' | 'permission' | 'recording' | 'transcribing' | 'loading_audio' | 'playing' | 'playback_blocked';
const mediaKey = (o: Options) => `${o.sessionId}:${o.question?.id ?? ''}:${o.question?.kind ?? ''}:${o.roomVersion}:${o.active}`;

/** Only local media resources live here; SQL owns interview and job state. */
export function useMeetingMedia(options: Options) {
  const [state, setState] = useState<{ key: string; phase: Phase; recordedSeconds: number }>({ key: '', phase: 'idle', recordedSeconds: 0 });
  const phase = state.key === mediaKey(options) ? state.phase : 'idle', recordedSeconds = state.key === mediaKey(options) ? state.recordedSeconds : 0;
  const latest = useRef(options);
  useEffect(() => { latest.current = options; }, [options]);
  const setPhase = (phase: Phase) => setState(s => ({ ...s, key: mediaKey(latest.current), phase }));
  const setRecordedSeconds = (recordedSeconds: number) => setState(s => ({ ...s, key: mediaKey(latest.current), recordedSeconds }));
  const mounted = useRef(false), controller = useRef<AbortController | null>(null), capture = useRef<AnswerCapture | null>(null);
  const playback = useRef<{ audio: HTMLAudioElement; url: string; generation: number } | null>(null), occupied = useRef(false);
  const release = useCallback((update = true) => {
    controller.current?.abort(); controller.current = null; capture.current?.cancel(); capture.current = null;
    const p = playback.current;
    if (p) { p.audio.onended = null; p.audio.onerror = null; p.audio.pause(); p.audio.src = ''; URL.revokeObjectURL(p.url); playback.current = null; }
    occupied.current = false;
    if (update && mounted.current) setState({ key: mediaKey(latest.current), phase: 'idle', recordedSeconds: 0 });
  }, []);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; release(false); };
  }, [options.sessionId, options.active, options.question?.id, options.question?.kind, options.roomVersion, release]);
  useEffect(() => {
    const current = playback.current;
    if (current && current.generation < options.generation) release();
  }, [options.generation, release]);
  const own = (c: AbortController) => mounted.current && controller.current === c && !c.signal.aborted;
  const error = (c: AbortController, e: unknown) => { if (own(c)) { latest.current.onError(e); release(); } };
  const finish = async () => {
    const c = controller.current, handle = capture.current, o = latest.current, q = o.question;
    if (!c || !handle || !q || !own(c)) return;
    capture.current = null; setPhase('transcribing');
    try {
      const audio = await handle.stop();
      if (!own(c)) return;
      await uploadMeetingAudio(o.sessionId, { requestId: crypto.randomUUID(), questionId: q.id, kind: q.kind, expectedVersion: o.roomVersion }, audio, c.signal);
      if (own(c)) await o.refresh(c.signal);
      if (own(c)) release();
    } catch (e) { error(c, e); }
  };
  const record = async () => {
    const o = latest.current;
    if (occupied.current || !o.active || !o.question || !o.canTranscribe) return;
    occupied.current = true; const c = new AbortController(); controller.current = c; setRecordedSeconds(0); setPhase('permission');
    const finishPermission = o.onDevicePermission?.();
    try {
      const handle = await startAnswerCapture({ signal: c.signal,
        onSamples: samples => { if (own(c)) setRecordedSeconds(Math.floor(samples / 16000)); },
        onLimit: () => { if (own(c)) void finish(); }, onError: e => error(c, e) });
      if (!own(c)) { handle.cancel(); return; }
      capture.current = handle; setPhase('recording');
    } catch (e) { error(c, e); }
    finally { finishPermission?.(); }
  };
  const playDownloaded = async () => {
    const p = playback.current, c = controller.current;
    if (!p || !c || !own(c)) return;
    if (p.generation < latest.current.generation) { release(); return; }
    try { await p.audio.play(); if (own(c)) setPhase('playing'); }
    catch { if (own(c)) setPhase('playback_blocked'); }
  };
  const listen = async () => {
    const o = latest.current, q = o.question;
    if (occupied.current || !o.active || !q || !o.canSpeak) return;
    occupied.current = true; const c = new AbortController(); controller.current = c; setPhase('loading_audio');
    try {
      const result = await requestQuestionAudio(o.sessionId, { requestId: crypto.randomUUID(), questionId: q.id, kind: q.kind, expectedVersion: o.roomVersion }, c.signal);
      if (!own(c)) return;
      const current = await o.refresh(c.signal);
      if (!own(c)) return;
      if (current.effectiveStatus !== 'active' || current.meeting?.version !== result.roomVersion || current.meeting.turnGeneration !== result.generation
        || result.generation < latest.current.generation
        || latest.current.question?.id !== q.id || latest.current.question.kind !== q.kind) throw new Error('Câu hỏi đã thay đổi. Hãy nghe câu hỏi hiện tại.');
      const url = URL.createObjectURL(result.audio), audio = new Audio(url);
      playback.current = { audio, url, generation: result.generation };
      audio.onended = () => { if (own(c)) release(); };
      audio.onerror = () => error(c, new Error('Không phát được âm thanh. Nội dung câu hỏi vẫn hiển thị bằng chữ.'));
      await playDownloaded();
    } catch (e) { error(c, e); }
  };
  return { phase, recordedSeconds, record, finish, listen, playDownloaded, cancel: release };
}
