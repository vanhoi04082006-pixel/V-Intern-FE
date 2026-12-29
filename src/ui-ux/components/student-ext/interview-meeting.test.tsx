import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { InterviewMeeting as Meeting } from './interview-meeting';
// Preserve the original server-speech regression contract; browser mode has its own suite.
const InterviewMeeting = (props: Parameters<typeof Meeting>[0]) => <Meeting {...props} speechMode="server" />;
import type { MeetingSnapshot } from '@/ui-ux/lib/api/interview-meeting';
const api = vi.hoisted(() => ({ getMeetingSnapshot: vi.fn(), getSpeechCapabilities: vi.fn(), commandMeeting: vi.fn(), saveMeetingDraft: vi.fn(),
  uploadMeetingAudio: vi.fn(), requestQuestionAudio: vi.fn(), startAnswerCapture: vi.fn() }));
vi.mock('@/ui-ux/lib/api/interview-meeting', () => api);
vi.mock('./meeting-capture', () => ({ startAnswerCapture: api.startAnswerCapture }));
const id = '00000000-0000-4000-8000-000000000001', qid = '00000000-0000-4000-8000-000000000002', hash = 'a'.repeat(64);
const time = '2026-12-09T02:00:00.000Z';
function snapshot(status: 'active' | 'paused' | 'left' | null = 'active'): MeetingSnapshot {
  return { enabled: true, serverNow: time, effectiveStatus: status ?? 'not_joined',
    interview: { id, status: 'in_progress', attemptNumber: 1, startedAt: time, expiresAt: '2099-01-01T00:00:00.000Z', submittedAt: null },
    meeting: status ? { id, sessionId: id, status, version: 4, turnGeneration: 2, policyVersion: 'interview-meeting-v2', consentVersion: 'interview-media-v2', consentedAt: time, createdAt: time, updatedAt: time, leftAt: null } : null,
    currentTurn: null, speechJob: null, policy: { version: 'interview-meeting-v2', consentVersion: 'interview-media-v2', recordingEnabled: false,
      retainedRecordingEnabled: false, audioProcessing: 'transient_server_processing', rawAudioRetentionSeconds: 0, textFallbackAllowed: true, supervision: 'client_reported_events_only' } };
}
const confirm = vi.fn(async () => true), getUserMedia = vi.fn();
function open() { return render(<InterviewMeeting sessionId={id} live question={{ id: qid, kind: 'main', text: 'Mô tả transaction trong SQL.' }} disabled={false} onConfirm={confirm} />); }
beforeEach(() => {
  vi.clearAllMocks(); api.getMeetingSnapshot.mockResolvedValue(snapshot());
  api.getSpeechCapabilities.mockResolvedValue({ enabled: true, stt: { configured: false, available: false, errorCode: null }, tts: { configured: false, available: false, errorCode: null } });
  vi.stubGlobal('navigator', { mediaDevices: { getUserMedia } });
});
afterEach(() => vi.unstubAllGlobals());
it('restores the SQL room without requesting microphone/camera permission or speaking automatically', async () => {
  open(); expect(await screen.findByText('Meeting đang hoạt động')).toBeInTheDocument();
  expect(getUserMedia).not.toHaveBeenCalled(); expect(api.uploadMeetingAudio).not.toHaveBeenCalled(); expect(api.requestQuestionAudio).not.toHaveBeenCalled();
  expect(screen.getByRole('button', { name: 'Thu âm câu trả lời' })).toBeDisabled();
  expect(await screen.findByText(/Giọng nói chưa khả dụng/)).toBeInTheDocument();
});
it('explains how to continue in chat when meeting has been disabled by the server', async () => {
  api.getMeetingSnapshot.mockResolvedValue({ ...snapshot(null), enabled: false });
  open();
  expect(await screen.findByText(/Meeting chưa được bật trên hệ thống/)).toHaveTextContent('tiếp tục phỏng vấn bằng chat');
  expect(screen.queryByRole('button', { name: 'Tham gia meeting' })).not.toBeInTheDocument();
  expect(getUserMedia).not.toHaveBeenCalled();
});
it('requires explicit current consent to join, reuses the original interview and does not request media on Join', async () => {
  api.getMeetingSnapshot.mockResolvedValue(snapshot(null)); open();
  const join = await screen.findByRole('button', { name: 'Tham gia meeting' }); expect(join).toBeDisabled();
  fireEvent.click(screen.getByRole('checkbox', { name: /Tôi đồng ý/ }));
  api.commandMeeting.mockResolvedValue({}); api.getMeetingSnapshot.mockResolvedValue(snapshot());
  fireEvent.click(join); await waitFor(() => expect(api.commandMeeting).toHaveBeenCalledOnce());
  expect(api.commandMeeting.mock.calls[0][1]).toMatchObject({ action: 'join', expectedVersion: 0, consentVersion: 'interview-media-v2' });
  expect(getUserMedia).not.toHaveBeenCalled();
});
it('restores a saved transcript after refresh and confirms only its exact hash', async () => {
  const s = snapshot(); s.currentTurn = { id, questionId: qid, kind: 'main', generation: 2, roomVersion: 4, promptHash: hash, transcriptHash: hash,
    createdAt: time, confirmedAt: null, errorCode: null, transcript: 'SQL transaction bảo đảm tính nguyên tử.', status: 'ready' };
  api.getMeetingSnapshot.mockResolvedValue(s); open();
  expect(await screen.findByRole('textbox', { name: 'Bản chép lời câu trả lời' })).toHaveValue(s.currentTurn.transcript);
  fireEvent.click(screen.getByRole('button', { name: 'Xác nhận và gửi câu trả lời' }));
  await waitFor(() => expect(confirm).toHaveBeenCalledWith(expect.objectContaining({ id, transcriptHash: hash, roomVersion: 4 }), s.currentTurn!.transcript));
  expect(api.saveMeetingDraft).not.toHaveBeenCalled(); expect(api.uploadMeetingAudio).not.toHaveBeenCalled();
});
it('restores SQL draft identity when the existing conversation represents a UUID in uppercase', async () => {
  const questionId = 'abcdef12-0000-4000-8000-abcdef123456', s = snapshot();
  s.currentTurn = { id, questionId, kind: 'main', generation: 2, roomVersion: 4, promptHash: hash, transcriptHash: hash,
    createdAt: time, confirmedAt: null, errorCode: null, transcript: 'Bản nháp từ SQL phải được giữ sau refresh.', status: 'ready' };
  api.getMeetingSnapshot.mockResolvedValue(s);
  render(<InterviewMeeting sessionId={id} live question={{ id: questionId.toUpperCase(), kind: 'main', text: 'Question' }} disabled={false} onConfirm={confirm} />);
  expect(await screen.findByRole('textbox', { name: 'Bản chép lời câu trả lời' })).toHaveValue(s.currentTurn.transcript);
  fireEvent.click(screen.getByRole('button', { name: 'Xác nhận và gửi câu trả lời' }));
  await waitFor(() => expect(confirm).toHaveBeenCalledWith(expect.objectContaining({ id, transcriptHash: hash }), s.currentTurn!.transcript));
  expect(api.saveMeetingDraft).not.toHaveBeenCalled();
});
it('restores a saved transcript as soon as its question finishes loading', async () => {
  const state = snapshot();
  state.currentTurn = { id, questionId: qid, kind: 'main', generation: 2, roomVersion: 4, promptHash: hash, transcriptHash: hash,
    createdAt: time, confirmedAt: null, errorCode: null, transcript: 'Bản chép lời đến trước câu hỏi.', status: 'ready' };
  api.getMeetingSnapshot.mockResolvedValue(state);
  const { rerender } = render(<InterviewMeeting sessionId={id} live question={null} disabled={false} onConfirm={confirm} />);
  await screen.findByText('Meeting đang hoạt động');

  rerender(<InterviewMeeting sessionId={id} live question={{ id: qid, kind: 'main', text: 'Question' }} disabled={false} onConfirm={confirm} />);

  expect(screen.getByRole('textbox', { name: 'Bản chép lời câu trả lời' })).toHaveValue(state.currentTurn.transcript);
});

it('removes a cancelled transcript after pause and resume', async () => {
  const state = snapshot();
  state.currentTurn = { id, questionId: qid, kind: 'main', generation: 2, roomVersion: 4, promptHash: hash, transcriptHash: hash,
    createdAt: time, confirmedAt: null, errorCode: null, transcript: 'Bản chép lời đã bị hủy khi tạm dừng.', status: 'ready' };
  api.getMeetingSnapshot.mockResolvedValue(state);
  api.commandMeeting.mockResolvedValue({});
  open();
  expect(await screen.findByRole('textbox', { name: 'Bản chép lời câu trả lời' })).toHaveValue(state.currentTurn.transcript);

  const paused = snapshot('paused');
  paused.meeting!.version = 5;
  paused.currentTurn = { ...state.currentTurn, status: 'cancelled', errorCode: 'MEETING_CANCELLED' };
  api.getMeetingSnapshot.mockResolvedValue(paused);
  fireEvent.click(screen.getByRole('button', { name: 'Tạm dừng meeting' }));
  await screen.findByText('Meeting tạm dừng');

  const resumed = snapshot();
  resumed.meeting!.version = 6;
  resumed.currentTurn = paused.currentTurn;
  api.getMeetingSnapshot.mockResolvedValue(resumed);
  fireEvent.click(screen.getByRole('button', { name: 'Tiếp tục meeting' }));
  expect(await screen.findByRole('textbox', { name: 'Bản chép lời câu trả lời' })).toHaveValue('');
  expect(screen.getByRole('button', { name: 'Xác nhận và gửi câu trả lời' })).toBeDisabled();
});
it('does not confirm an edited draft until the replacement text has been persisted', async () => {
  open(); const input = await screen.findByRole('textbox', { name: 'Bản chép lời câu trả lời' });
  fireEvent.change(input, { target: { value: 'Câu trả lời đã chỉnh sửa.' } });
  let resolve!: (v: unknown) => void; api.saveMeetingDraft.mockReturnValue(new Promise(r => { resolve = r; }));
  fireEvent.click(screen.getByRole('button', { name: 'Xác nhận và gửi câu trả lời' }));
  await waitFor(() => expect(api.saveMeetingDraft).toHaveBeenCalledOnce()); expect(confirm).not.toHaveBeenCalled();
  await act(async () => resolve({ id, questionId: qid, kind: 'main', generation: 3, roomVersion: 4, promptHash: hash, transcriptHash: hash, createdAt: time }));
  await waitFor(() => expect(confirm).toHaveBeenCalledWith(expect.objectContaining({ id, transcriptHash: hash }), 'Câu trả lời đã chỉnh sửa.'));
});
it('shows a real paused room and keeps media and confirmation disabled until an explicit resume', async () => {
  api.getMeetingSnapshot.mockResolvedValue(snapshot('paused')); open();
  expect(await screen.findByText('Meeting tạm dừng')).toBeInTheDocument(); expect(screen.getByRole('button', { name: 'Tiếp tục meeting' })).toBeEnabled();
  expect(screen.queryByRole('button', { name: 'Xác nhận và gửi câu trả lời' })).not.toBeInTheDocument(); expect(getUserMedia).not.toHaveBeenCalled();
});
it('requests clarification from the meeting and shows the saved explanation above the answer', async () => {
  const onClarify = vi.fn<(request: string) => Promise<boolean>>(async () => true);
  const question = { id: qid, kind: 'main' as const, text: 'Mô tả transaction trong SQL.' };
  const { rerender } = render(<InterviewMeeting sessionId={id} live question={question} disabled={false} onConfirm={confirm} onClarify={onClarify} />);
  const ask = await screen.findByRole('button', { name: 'Xin làm rõ câu hỏi' });
  fireEvent.click(ask);
  fireEvent.change(screen.getByRole('textbox', { name: 'Nội dung cần làm rõ' }), { target: { value: '  Ví dụ thực tế là gì?  ' } });
  fireEvent.click(screen.getByRole('button', { name: 'Gửi yêu cầu làm rõ' }));
  await waitFor(() => expect(onClarify).toHaveBeenCalledExactlyOnceWith('Ví dụ thực tế là gì?'));
  expect(confirm).not.toHaveBeenCalled();

  rerender(<InterviewMeeting sessionId={id} live question={{ ...question, clarification: 'Hãy chọn một thao tác cần tính toàn vẹn.' }} disabled={false} onConfirm={confirm} onClarify={onClarify} />);
  expect(screen.getByRole('region', { name: 'Phần làm rõ câu hỏi' })).toHaveTextContent('Hãy chọn một thao tác cần tính toàn vẹn.');
  expect(screen.getByRole('textbox', { name: 'Bản chép lời câu trả lời' })).toHaveValue('');
  expect(screen.queryByRole('button', { name: 'Xin làm rõ câu hỏi' })).not.toBeInTheDocument();
});
it('keeps a confirmed pause when an older polling response arrives late', async () => {
  vi.useFakeTimers();
  let resolveOld!: (value: MeetingSnapshot) => void;
  const oldPoll = new Promise<MeetingSnapshot>(resolve => { resolveOld = resolve; });
  const paused = snapshot('paused');
  paused.meeting!.version = 5;
  api.getMeetingSnapshot.mockResolvedValueOnce(snapshot()).mockReturnValueOnce(oldPoll).mockResolvedValue(paused);
  api.commandMeeting.mockResolvedValue({});
  try {
    await act(async () => { open(); });
    await act(async () => { await vi.advanceTimersByTimeAsync(5000); });
    expect(api.getMeetingSnapshot).toHaveBeenCalledTimes(2);
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Tạm dừng meeting' })); });
    expect(screen.getByText('Meeting tạm dừng')).toBeInTheDocument();
    await act(async () => { resolveOld(snapshot()); });
    expect(screen.getByText('Meeting tạm dừng')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Thu âm câu trả lời' })).toBeDisabled();
  } finally { vi.useRealTimers(); }
});
it('removes the connection error and restores speech controls after a successful poll', async () => {
  vi.useFakeTimers();
  api.getSpeechCapabilities.mockRejectedValueOnce(new Error('Mất kết nối thử nghiệm')).mockResolvedValue({
    enabled: true, stt: { configured: true, available: true }, tts: { configured: true, available: true },
  });
  try {
    await act(async () => { open(); });
    expect(screen.getByRole('alert')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Thu âm câu trả lời' })).toBeDisabled();

    await act(async () => { await vi.advanceTimersByTimeAsync(5000); });

    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Thu âm câu trả lời' })).toBeEnabled();
  } finally { vi.useRealTimers(); }
});
it('transcribes only after Stop, restores the SQL draft and never submits it automatically', async () => {
  api.getSpeechCapabilities.mockResolvedValue({ enabled: true, stt: { configured: true, available: true }, tts: { configured: true, available: true } });
  const stop = vi.fn(async () => new Blob([new Uint8Array(46)], { type: 'audio/wav' })); api.startAnswerCapture.mockResolvedValue({ stop, cancel: vi.fn() });
  open(); await waitFor(() => expect(screen.getByRole('button', { name: 'Thu âm câu trả lời' })).toBeEnabled());
  fireEvent.click(screen.getByRole('button', { name: 'Thu âm câu trả lời' }));
  await screen.findByRole('button', { name: 'Dừng và chép lời' }); expect(api.uploadMeetingAudio).not.toHaveBeenCalled();
  const s = snapshot(); s.currentTurn = { id, questionId: qid, kind: 'main', generation: 2, roomVersion: 4, promptHash: hash, transcriptHash: hash,
    createdAt: time, confirmedAt: null, errorCode: null, transcript: 'Câu trả lời được chép lời.', status: 'ready' };
  api.uploadMeetingAudio.mockResolvedValue({}); api.getMeetingSnapshot.mockResolvedValue(s);
  fireEvent.click(screen.getByRole('button', { name: 'Dừng và chép lời' }));
  await waitFor(() => expect(screen.getByRole('textbox', { name: 'Bản chép lời câu trả lời' })).toHaveValue(s.currentTurn!.transcript));
  expect(api.uploadMeetingAudio).toHaveBeenCalledOnce(); expect(confirm).not.toHaveBeenCalled();
});
