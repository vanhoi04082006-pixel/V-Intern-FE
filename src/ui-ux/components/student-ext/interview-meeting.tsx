"use client";

import { useCallback, useEffect, useRef, useState } from 'react';
import { commandMeeting, getMeetingSnapshot, getSpeechCapabilities, saveMeetingDraft,
  type MeetingQuestionKind, type MeetingSnapshot, type SpeechCapabilities } from '@/ui-ux/lib/api/interview-meeting';
import { errorMessage } from '@/lib/auth/api-client';
import { InkButton } from '@/ui-ux/components/notebook/reveal';
import { VBot } from '@/ui-ux/components/icons/v-icons';
import { MeetingCamera } from './meeting-camera';
import { InterviewCameraPreview } from './required-interview-camera';
import { MeetingSignals } from './meeting-signals';
import { useMeetingMedia } from './meeting-media';
import { useBrowserMeetingMedia } from './use-browser-meeting-media';
import { MeetingConversation, type MeetingMessage } from './meeting-conversation';

export type MeetingDraft = Awaited<ReturnType<typeof saveMeetingDraft>>;
export interface MeetingQuestion { id: string; kind: MeetingQuestionKind; text: string; clarification?: string }
interface Props {
  cameraStream?: MediaStream | null;
  suspended?: boolean;
  speechMode?: 'browser' | 'server'; messages?: MeetingMessage[];
  sessionId: string; live: boolean; disabled: boolean; question: MeetingQuestion | null;
  onConfirm(turn: MeetingDraft, text: string): Promise<boolean>;
  onClarify?(request: string): Promise<boolean>;
}
const liveStatuses = ['active', 'paused', 'not_joined', 'left'];
const draftKey = (sessionId: string, question: MeetingQuestion | null) => `${sessionId.toLowerCase()}:${question?.id.toLowerCase() ?? ''}:${question?.kind ?? ''}`;
const statusText = (status: MeetingSnapshot['effectiveStatus']) => status === 'active' ? 'Meeting đang hoạt động'
  : status === 'paused' ? 'Meeting tạm dừng' : status === 'not_joined' || status === 'left' ? 'Chưa tham gia meeting' : 'Phiên phỏng vấn đã đóng';

/** Same SQL interview and timer as chat. Opening this view never enables a device. */
export function InterviewMeeting({ sessionId, live, disabled, suspended = false, question, onConfirm, onClarify, speechMode = 'browser', messages = [], cameraStream }: Props) {
  const [snapshot, setSnapshot] = useState<MeetingSnapshot | null>(null), [capabilities, setCapabilities] = useState<SpeechCapabilities | null>(null);
  const [edit, setEdit] = useState<{ key: string; text: string } | null>(null);
  const [consent, setConsent] = useState(false), [busy, setBusy] = useState(false), [error, setError] = useState<string | null>(null);
  const [connectionError, setConnectionError] = useState<string | null>(null);
  const [pollRequest, setPollRequest] = useState(0);
  const [audioStarted, setAudioStarted] = useState(false);
  const [speechError, setSpeechError] = useState<string | null>(null);
  const spokenQuestion = useRef<string | null>(null);
  const sendOnMicStop = useRef<string | null>(null);
  const key = draftKey(sessionId, question);
  const room = snapshot?.meeting;
  const turn = snapshot?.currentTurn;
  const savedDraft = room && question && turn?.status === 'ready' && turn.roomVersion === room.version
    && turn.generation === room.turnGeneration && turn.questionId.toLowerCase() === question.id.toLowerCase()
    && turn.kind === question.kind ? turn : null;
  const editKey = `${key}:${room?.version ?? 0}:${savedDraft?.id ?? ''}`;
  const text = edit?.key === editKey ? edit.text : savedDraft?.transcript ?? '';
  const setText = (text: string) => setEdit({ key: editKey, text });
  const mounted = useRef(false), inFlight = useRef(false);
  const requestSequence = useRef(0);
  const acceptedSnapshot = useRef<{ sequence: number; snapshot: MeetingSnapshot } | null>(null);
  const refresh = useCallback(async (signal?: AbortSignal) => {
    const sequence = ++requestSequence.current;
    const next = await getMeetingSnapshot(sessionId, signal);
    if (!mounted.current || signal?.aborted) return next;

    const prior = acceptedSnapshot.current;
    if (prior?.snapshot.interview.id === next.interview.id) {
      const versionDelta = (next.meeting?.version ?? 0) - (prior.snapshot.meeting?.version ?? 0);
      const generationDelta = (next.meeting?.turnGeneration ?? 0) - (prior.snapshot.meeting?.turnGeneration ?? 0);
      // A poll can finish after a user action. Prefer the newer SQL version and
      // generation, using client request order for snapshots of the same turn.
      const order = versionDelta || generationDelta || sequence - prior.sequence;
      if (order < 0) return prior.snapshot;
    }
    acceptedSnapshot.current = { sequence, snapshot: next };
    setSnapshot(next);
    return next;
  }, [sessionId]);
  useEffect(() => {
    mounted.current = true; const controller = new AbortController(); let timer: ReturnType<typeof setTimeout>;
    const poll = async () => {
      try {
        const current = await refresh(controller.signal);
        if (controller.signal.aborted) return;
        const next = speechMode === 'server' && current.enabled && liveStatuses.includes(current.effectiveStatus)
          ? await getSpeechCapabilities(sessionId, controller.signal) : null;
        if (!controller.signal.aborted) {
          setCapabilities(next);
          setConnectionError(null);
        }
      } catch (e) {
        if (!controller.signal.aborted) {
          setCapabilities(null);
          setConnectionError(errorMessage(e));
        }
      }
      finally { if (!controller.signal.aborted) timer = setTimeout(() => { void poll(); }, 5000); }
    };
    void poll(); return () => { mounted.current = false; controller.abort(); clearTimeout(timer); };
  }, [pollRequest, refresh, sessionId, speechMode]);
  const active = live && snapshot?.enabled === true && snapshot.effectiveStatus === 'active';
  const policyKnown = snapshot?.policy.version === 'interview-meeting-v2' && snapshot.policy.consentVersion === 'interview-media-v2'
    && !snapshot.policy.retainedRecordingEnabled && snapshot.policy.rawAudioRetentionSeconds === 0;
  const serverMedia = useMeetingMedia({ sessionId, active: speechMode === 'server' && active && policyKnown && !disabled, question,
    roomVersion: snapshot?.meeting?.version ?? 0, generation: snapshot?.meeting?.turnGeneration ?? 0,
    canTranscribe: capabilities?.stt.available === true, canSpeak: capabilities?.tts.available === true, refresh,
    onError: e => setError(errorMessage(e)) });
  const browserMedia = useBrowserMeetingMedia({ sessionId, active: speechMode === 'browser' && active && policyKnown && !disabled && !busy,
    question, roomVersion: room?.version ?? 0, onError: setSpeechError,
    onTranscript: value => {
      setText(value);
      const shouldSend = sendOnMicStop.current === editKey;
      sendOnMicStop.current = null;
      if (shouldSend) void run(() => sendAnswer(value));
    } });
  const media = serverMedia;
  const readIdentity = question ? `${key}:${room?.version ?? 0}:${question.clarification ?? question.text}` : '';
  const { canSpeak, canRecognize, voices, listen, record } = browserMedia;
  useEffect(() => {
    if (speechMode !== 'browser' || !active || !policyKnown || busy || disabled || !audioStarted || !readIdentity || savedDraft
      || spokenQuestion.current === readIdentity) return;
    const hasLocalVoice = canSpeak && voices.some(item => item.localService);
    const timer = setTimeout(() => {
      spokenQuestion.current = readIdentity;
      setSpeechError(null);
      if (hasLocalVoice) listen('', false);
    }, hasLocalVoice || !canSpeak ? 0 : 750);
    return () => clearTimeout(timer);
  }, [speechMode, active, policyKnown, busy, disabled, audioStarted, readIdentity, savedDraft, canSpeak, voices, listen]);
  const run = async (work: () => Promise<unknown>) => {
    if (inFlight.current) return;
    inFlight.current = true; setBusy(true); setError(null);
    try { await work(); } catch (e) { if (mounted.current) setError(errorMessage(e)); }
    finally {
      try { if (mounted.current) await refresh(); } catch (e) { if (mounted.current) setError(errorMessage(e)); }
      inFlight.current = false; if (mounted.current) setBusy(false);
    }
  };
  const command = (action: 'join' | 'pause' | 'resume' | 'leave') => run(async () => {
    if (!snapshot) return;
    if (action === 'pause' || action === 'leave') {
      sendOnMicStop.current = null;
      media.cancel();
      browserMedia.cancel();
      if (action === 'leave') { setAudioStarted(false); setConsent(false); }
    }
    if (speechMode === 'browser' && action === 'join') setAudioStarted(true);
    await commandMeeting(sessionId, { requestId: crypto.randomUUID(), expectedVersion: snapshot.meeting?.version ?? 0,
      ...(action === 'join' ? { action, consentVersion: snapshot.policy.consentVersion } : { action }) });
  });
  const sendAnswer = async (value: string) => {
    const answer = value.trim();
    if (!question || !room || !active || disabled || !answer || answer.length > 5000) return;
    const submittedDraft = savedDraft?.transcript === answer ? savedDraft : await saveMeetingDraft(sessionId, {
      requestId: crypto.randomUUID(), questionId: question.id, kind: question.kind, expectedVersion: room.version, text: answer,
    });
    if (await onConfirm(submittedDraft, answer) && mounted.current) { setText(''); setSpeechError(null); }
  };
  const confirm = () => run(() => sendAnswer(text));
  const blocked = busy || disabled;
  const visibleError = error ?? connectionError;
  return <section aria-label="Phòng meeting phỏng vấn" className="space-y-4 rounded-2xl border-2 border-[var(--ink)] bg-[var(--paper-raised)] p-4 shadow-ink-2 sm:p-5">
    <header className="flex flex-wrap items-center justify-between gap-3">
      <div><h2 className="text-lg font-extrabold">Meeting với người phỏng vấn AI</h2><p role="status" className="text-sm text-[var(--ink-soft)]">{snapshot ? statusText(snapshot.effectiveStatus) : 'Đang tải trạng thái meeting…'}</p></div>
      {snapshot?.meeting && snapshot.meeting.status !== 'left' && <div className="flex flex-wrap gap-2">
        <InkButton size="sm" variant="outline" disabled={blocked || !live} onClick={() => { void command(snapshot.meeting?.status === 'paused' ? 'resume' : 'pause'); }}>{snapshot.meeting.status === 'paused' ? 'Tiếp tục meeting' : 'Tạm dừng meeting'}</InkButton>
        <InkButton size="sm" variant="ghost" disabled={busy} onClick={() => { void command('leave'); }}>Rời meeting</InkButton>
      </div>}
    </header>
    {visibleError && <p role="alert" className="rounded-xl border border-[var(--danger)] p-3 text-sm text-[var(--danger)]">
      {visibleError}{' '}
      <button type="button" disabled={busy} className="underline" onClick={() => { setError(null); setPollRequest(value => value + 1); }}>Tải lại trạng thái</button>
    </p>}
    {snapshot?.enabled === false && <p className="rounded-xl border border-[var(--ink)] p-3 text-sm">Meeting chưa được bật trên hệ thống. Bạn có thể tiếp tục phỏng vấn bằng chat.</p>}
    {snapshot?.enabled && !policyKnown && <p role="alert">Chính sách meeting đã thay đổi. Hãy tiếp tục bằng văn bản hoặc liên hệ quản trị viên.</p>}
    {snapshot?.enabled && policyKnown && (!snapshot.meeting || snapshot.meeting.status === 'left') && <div className="space-y-3 rounded-xl border border-[var(--ink)] bg-[var(--paper)] p-3 text-sm">
      {speechMode === 'browser' ? <p>AI tự đọc câu hỏi. Bật mic khi bạn sẵn sàng trả lời. Trình duyệt có thể xử lý âm thanh trực tuyến.</p>
        : <><p>Giọng nói được gửi đến dịch vụ nhận dạng do hệ thống cấu hình để tạo bản chép lời. Máy chủ không lưu bản âm thanh.</p>
          <p>Microphone chỉ bật khi bạn bấm Thu âm. Câu trả lời được gửi sau khi bạn xác nhận.</p></>}
      <label className="flex items-start gap-2"><input type="checkbox" checked={consent} onChange={e => setConsent(e.target.checked)} />Tôi đồng ý chính sách xử lý âm thanh của meeting.</label>
      <InkButton size="sm" disabled={!consent || blocked || !live || !snapshot.enabled || !liveStatuses.includes(snapshot.effectiveStatus)} onClick={() => { void command('join'); }}>Tham gia meeting</InkButton>
    </div>}
    <div className={speechMode === 'browser' ? 'grid min-w-0 items-stretch gap-3 md:grid-cols-[minmax(0,1fr)_minmax(16rem,30%)]' : 'space-y-4'}>
    {speechMode === 'browser' ? <div className="relative min-w-0 overflow-hidden rounded-xl bg-[var(--paper)]">
      {cameraStream ? <InterviewCameraPreview stream={cameraStream} /> : cameraStream === undefined &&
        <MeetingCamera stage active={active && policyKnown && !suspended} onError={e => setError(errorMessage(e))} />}
      <div className="pointer-events-none absolute bottom-3 right-3 flex items-center gap-2 rounded-xl border border-[var(--ink)] bg-[var(--paper-raised)] p-3 shadow-ink-2">
        <VBot size={22} /><span className="text-xs font-bold">{browserMedia.phase === 'playing' ? 'AI đang nói' : 'Người phỏng vấn AI'}</span>
      </div>
    </div> : <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_12rem]">
      <div className="flex min-h-36 flex-col items-center justify-center gap-3 rounded-xl border border-[var(--ink)] bg-[var(--paper)] p-5 text-center">
        <span className="grid size-14 place-items-center rounded-full bg-[var(--royal)] text-white dark:text-[#101018]"><VBot size={30} /></span>
        <p className="max-w-3xl whitespace-pre-wrap text-base font-semibold">{question?.text || 'Câu hỏi sẽ xuất hiện tại đây khi máy chủ chuẩn bị xong.'}</p>
        <p className="text-xs text-[var(--ink-soft)]">Nội dung câu hỏi luôn hiển thị bằng chữ.</p>
      </div>
      <MeetingCamera active={active && policyKnown && !busy && !disabled} onError={e => setError(errorMessage(e))} />
    </div>}
    <div className={speechMode === 'browser' ? 'min-w-0 space-y-4 rounded-xl border border-[var(--ink)] bg-[var(--paper)] p-4' : 'space-y-4'}>
    {speechMode === 'browser' ? <>
      <MeetingConversation messages={messages} question={question} interim={browserMedia.interim} />
      {active && policyKnown && !audioStarted && <div className="space-y-2 text-xs">
        <p>Bật mic khi bạn sẵn sàng trả lời. Trình duyệt có thể xử lý âm thanh trực tuyến.</p>
        <InkButton size="sm" disabled={blocked} onClick={() => setAudioStarted(true)}>Bắt đầu hội thoại</InkButton>
      </div>}
      {active && audioStarted && !speechError && (browserMedia.phase !== 'idle' || busy) &&
        <p role="status" className="text-xs text-[var(--ink-soft)]">{busy ? 'Đang gửi câu trả lời…' :
          browserMedia.phase === 'playing' ? 'AI đang nói…' : browserMedia.phase === 'permission' ? 'Đang mở mic…' :
            browserMedia.phase === 'recording' ? 'Đang nghe bạn…' : 'Đang chuyển thành chữ…'}</p>}
      {active && policyKnown && question && audioStarted && canRecognize && !savedDraft &&
        <InkButton size="sm" variant="outline" disabled={blocked || (browserMedia.phase !== 'idle' && browserMedia.phase !== 'recording') || !!text.trim()}
          onClick={() => {
            if (browserMedia.phase === 'recording') {
              sendOnMicStop.current = editKey;
              browserMedia.finish();
            } else {
              sendOnMicStop.current = null;
              setSpeechError(null);
              record(true, 'vi-VN', true);
            }
          }}>{browserMedia.phase === 'recording' ? 'Dừng mic và gửi' : speechError ? 'Thử lại mic' : 'Bật mic'}</InkButton>}
      {active && policyKnown && question && (text.trim() || speechError || error || savedDraft || (audioStarted && !canRecognize)) && <form className="space-y-2" onSubmit={event => {
        event.preventDefault(); void confirm();
      }}>
        {speechError && <p role="status" className="text-xs text-[var(--ink-soft)]">{!canRecognize ? 'Trình duyệt chưa hỗ trợ mic. Hãy nhập câu trả lời.' : 'Giọng nói bị gián đoạn. Bạn có thể nhập câu trả lời.'}</p>}
        <label className="sr-only" htmlFor="meeting-fallback">Nhập câu trả lời</label>
        <div className="flex flex-col items-stretch gap-2">
          <textarea id="meeting-fallback" rows={5} maxLength={5000} placeholder="Nhập câu trả lời…" value={text}
            disabled={blocked} onChange={event => setText(event.target.value)} className="min-h-32 w-full resize-y rounded-lg border bg-[var(--paper-raised)] p-3 text-base" />
          <InkButton type="submit" size="sm" className="self-end" disabled={blocked || !text.trim()}>Gửi</InkButton>
        </div>
      </form>}
    </> : <>
    {question?.clarification && <section aria-label="Phần làm rõ câu hỏi" className="rounded-xl border border-[var(--ink)] bg-[var(--paper)] p-3 text-sm">
      <p className="font-semibold">AI làm rõ câu hỏi</p>
      <p className="mt-1 whitespace-pre-wrap">{question.clarification}</p>
    </section>}
    {active && policyKnown && question?.kind === 'main' && !question.clarification && onClarify &&
      <MeetingClarification key={key} disabled={blocked || media.phase !== 'idle'} onClarify={onClarify} />}
    <div className="flex flex-wrap items-center gap-2">
      <InkButton size="sm" variant="outline" disabled={!active || !policyKnown || blocked || !question || !capabilities?.tts.available || media.phase !== 'idle' || snapshot?.speechJob?.status === 'running'} onClick={() => { setError(null); void media.listen(); }}>Nghe câu hỏi</InkButton>
      <InkButton size="sm" variant="outline" disabled={!active || !policyKnown || blocked || !question || !capabilities?.stt.available || media.phase !== 'idle' || snapshot?.speechJob?.status === 'running'} onClick={() => { setError(null); void media.record(); }}>Thu âm câu trả lời</InkButton>
      {media.phase === 'recording' && <InkButton size="sm" onClick={() => { void media.finish(); }}>Dừng và chép lời</InkButton>}
      {media.phase === 'playback_blocked' && <InkButton size="sm" onClick={() => { void media.playDownloaded(); }}>Phát giọng đọc đã tải</InkButton>}
      {media.phase !== 'idle' && <InkButton size="sm" variant="ghost" onClick={() => { media.cancel(); void refresh().catch(e => setError(errorMessage(e))); }}>Hủy âm thanh</InkButton>}
    </div>
    {media.phase !== 'idle' && <p role="status" className="text-sm text-[var(--royal)]">{media.phase === 'permission' ? 'Đang xin quyền microphone…'
      : media.phase === 'recording' ? `Đang thu âm: ${media.recordedSeconds}/180 giây` : media.phase === 'transcribing' ? 'Đang chép lời — chưa gửi câu trả lời…'
      : media.phase === 'loading_audio' ? 'Đang chuẩn bị giọng đọc…' : media.phase === 'playing' ? 'AI đang đọc câu hỏi' : 'Trình duyệt yêu cầu bạn bấm để phát âm thanh.'}</p>}
    {active && capabilities?.stt.available && <p className="text-xs text-[var(--ink-soft)]">Tối đa 180 giây mỗi lượt thu; hết giới hạn sẽ tự dừng và chép lời. Hãy kiểm tra nội dung trước khi xác nhận gửi.</p>}
    {active && !capabilities && <p role="status" className="text-sm text-[var(--ink-soft)]">Đang kiểm tra dịch vụ giọng nói. Bạn có thể nhập câu trả lời ngay.</p>}
    {active && capabilities && (!capabilities.stt.available || !capabilities.tts.available) && <p className="text-sm text-[var(--ink-soft)]">
      Giọng nói chưa khả dụng đầy đủ. {!capabilities.tts.available && 'Bạn có thể đọc câu hỏi trên màn hình. '}
      {!capabilities.stt.available && 'Bạn có thể nhập câu trả lời.'}
    </p>}
    {active && policyKnown && <div className="space-y-2">
      <label className="block text-sm font-bold" htmlFor="meeting-transcript">Kiểm tra bản chép lời trước khi gửi</label>
      <textarea id="meeting-transcript" aria-label="Bản chép lời câu trả lời" rows={3} maxLength={5000} value={text} onChange={e => setText(e.target.value)} disabled={blocked || !question || media.phase !== 'idle'}
        className="focus-ink w-full rounded-xl border-2 border-[var(--ink)] bg-[var(--paper)] p-3 text-sm" />
      <div className="flex flex-wrap items-center justify-between gap-2"><p className="text-xs text-[var(--ink-soft)]">{text.length}/5000 ký tự · Chỉ gửi sau khi bạn xác nhận.</p>
        <InkButton size="sm" disabled={blocked || !question || !text.trim() || text.length > 5000 || media.phase !== 'idle' || snapshot?.speechJob?.status === 'running'} onClick={() => { void confirm(); }}>Xác nhận và gửi câu trả lời</InkButton></div>
    </div>}
    </>}
    </div></div>
    {speechMode === 'server' && active && policyKnown && !suspended && snapshot.policy.browserSignalsEnabled && room &&
      <MeetingSignals key={`${sessionId}:${room.version}`} sessionId={sessionId} roomVersion={room.version} />}
    {speechMode === 'server' && snapshot?.speechJob && <p className="text-xs text-[var(--ink-soft)]">Xử lý giọng nói: {({ running: 'đang xử lý', completed: 'hoàn thành', failed: 'gặp lỗi', cancelled: 'đã hủy', interrupted: 'bị gián đoạn' })[snapshot.speechJob.status]}
      {snapshot.speechJob.errorCode ? ` (${snapshot.speechJob.errorCode})` : ''} · Model được dịch vụ báo: {snapshot.speechJob.observedModel ?? 'Chưa có dữ liệu'}</p>}
  </section>;
}

function MeetingClarification({ disabled, onClarify }: { disabled: boolean; onClarify(request: string): Promise<boolean> }) {
  const [open, setOpen] = useState(false), [request, setRequest] = useState(''), [pending, setPending] = useState(false);
  const sending = useRef(false);
  return <div className="space-y-2">
    <InkButton type="button" size="sm" variant="outline" disabled={disabled || pending} aria-expanded={open}
      onClick={() => setOpen(value => !value)}>{open ? 'Đóng phần làm rõ' : 'Xin làm rõ câu hỏi'}</InkButton>
    {open && <form className="flex flex-wrap items-end gap-2" onSubmit={async event => {
      event.preventDefault();
      if (disabled || sending.current) return;
      sending.current = true;
      setPending(true);
      try {
        if (await onClarify(request.trim())) { setOpen(false); setRequest(''); }
      } finally { sending.current = false; setPending(false); }
    }}>
      <label className="min-w-48 flex-1 space-y-1 text-sm">
        <span>Nội dung cần làm rõ</span>
        <input value={request} onChange={event => setRequest(event.target.value)} maxLength={300} disabled={disabled || pending}
          placeholder="Bạn có thể để trống" className="focus-ink block w-full rounded-lg border border-[var(--ink)] bg-[var(--paper)] px-3 py-2" />
      </label>
      <InkButton type="submit" size="sm" disabled={disabled || pending}>{pending ? 'Đang gửi…' : 'Gửi yêu cầu làm rõ'}</InkButton>
    </form>}
  </div>;
}
