import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { InterviewMeeting } from './interview-meeting';
import type { MeetingSnapshot } from '@/ui-ux/lib/api/interview-meeting';
import type { BrowserRecognition } from './browser-speech';
const api = vi.hoisted(() => ({ getMeetingSnapshot: vi.fn(), getSpeechCapabilities: vi.fn(), commandMeeting: vi.fn(), saveMeetingDraft: vi.fn(), uploadMeetingAudio: vi.fn(), requestQuestionAudio: vi.fn() }));
vi.mock('@/ui-ux/lib/api/interview-meeting', () => api);
const id = '00000000-0000-4000-8000-000000000001', qid = '00000000-0000-4000-8000-000000000002', hash = 'a'.repeat(64), time = '2026-12-09T02:00:00.000Z';
let state: MeetingSnapshot;
class Recognition implements BrowserRecognition {
  static latest: Recognition | undefined;
  lang = ''; continuous = false; interimResults = false; maxAlternatives = 0;
  onstart: BrowserRecognition['onstart'] = null; onend: BrowserRecognition['onend'] = null;
  onresult: BrowserRecognition['onresult'] = null; onerror: BrowserRecognition['onerror'] = null;
  constructor() { Recognition.latest = this; }
  start = vi.fn(() => this.onstart?.()); stop = vi.fn(() => this.onend?.()); abort = vi.fn();
}
const speak = vi.fn(), cancel = vi.fn(), confirm = vi.fn(async () => true);
const question = { id: qid, kind: 'main' as const, text: 'Mô tả transaction trong SQL.' };
const open = () => render(<InterviewMeeting sessionId={id} live disabled={false} question={question} onConfirm={confirm} />);
beforeEach(() => {
  vi.clearAllMocks();
  Recognition.latest = undefined;
  state = { enabled: true, serverNow: time, effectiveStatus: 'active',
    interview: { id, status: 'in_progress', attemptNumber: 1, startedAt: time, expiresAt: '2099-01-01T00:00:00Z', submittedAt: null },
    meeting: { id, sessionId: id, status: 'active', version: 4, turnGeneration: 2, policyVersion: 'interview-meeting-v2', consentVersion: 'interview-media-v2', consentedAt: time, createdAt: time, updatedAt: time, leftAt: null },
    currentTurn: null, speechJob: null, policy: { version: 'interview-meeting-v2', consentVersion: 'interview-media-v2', recordingEnabled: false, retainedRecordingEnabled: false,
      audioProcessing: 'transient_server_processing', rawAudioRetentionSeconds: 0, textFallbackAllowed: true, supervision: 'client_reported_events_only' } };
  api.getMeetingSnapshot.mockImplementation(async () => state);
  api.saveMeetingDraft.mockImplementation(async (_, body) => {
    state = { ...state, currentTurn: { id, questionId: qid, kind: 'main', generation: 2, roomVersion: 4, promptHash: hash, transcriptHash: hash,
      createdAt: time, confirmedAt: null, errorCode: null, transcript: body.text, status: 'ready' } };
    return state.currentTurn;
  });
  vi.stubGlobal('isSecureContext', true); vi.stubGlobal('SpeechRecognition', Recognition);
  vi.stubGlobal('speechSynthesis', { speak, cancel, getVoices: () => [{ voiceURI: 'local-vi', name: 'Tiếng Việt', lang: 'vi-VN', localService: true }], addEventListener: vi.fn(), removeEventListener: vi.fn() });
  vi.stubGlobal('SpeechSynthesisUtterance', class { text: string; constructor(text: string) { this.text = text; } });
});
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

it('shows the camera stage and conversation without speech-server probes, automatic speech or recording on refresh', async () => {
  open(); await screen.findByText('Meeting đang hoạt động');
  expect(screen.getByRole('region', { name: 'Bản hội thoại' })).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Thu âm câu trả lời' })).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Xin làm rõ câu hỏi' })).not.toBeInTheDocument();
  expect(screen.queryByRole('combobox')).not.toBeInTheDocument();
  expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
  expect(api.getSpeechCapabilities).not.toHaveBeenCalled(); expect(api.requestQuestionAudio).not.toHaveBeenCalled(); expect(speak).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Bắt đầu hội thoại' }));
  await waitFor(() => expect(speak).toHaveBeenCalledOnce());
  expect(speak.mock.calls[0][0]).toMatchObject({ text: question.text, voice: { voiceURI: 'local-vi' } });
});
async function startConversation() {
  fireEvent.click(await screen.findByRole('button', { name: 'Bắt đầu hội thoại' }));
  await waitFor(() => expect(speak).toHaveBeenCalledOnce());
  expect(Recognition.latest).toBeUndefined();
  const speech = speak.mock.calls[0][0] as SpeechSynthesisUtterance;
  act(() => speech.onend?.call(speech, {} as SpeechSynthesisEvent));
  expect(Recognition.latest).toBeUndefined();
  fireEvent.click(screen.getByRole('button', { name: 'Bật mic' }));
  const recording = Recognition.latest;
  if (!recording) throw new Error('Microphone did not start.');
  return recording;
}
it('opens the mic only on click and sends only the reviewed text after explicit confirmation', async () => {
  open(); const recognition = await startConversation();
  act(() => recognition.onresult?.({ results: [{ isFinal: true, 0: { transcript: 'Tôi dùng trình duyệt để bảo vệ dữ liệu.' } }] }));
  expect(screen.getByText('Bạn · Đang nhận dạng, chưa gửi')).toBeInTheDocument(); expect(confirm).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Dừng mic' }));
  const editor = screen.getByRole('textbox', { name: 'Kiểm tra và chỉnh sửa câu trả lời' });
  expect(editor).toHaveValue('Tôi dùng trình duyệt để bảo vệ dữ liệu.');
  expect(api.saveMeetingDraft).not.toHaveBeenCalled();
  expect(confirm).not.toHaveBeenCalled();
  fireEvent.change(editor, { target: { value: '' } });
  const send = screen.getByRole('button', { name: 'Gửi câu trả lời' });
  expect(editor).toBeVisible();
  expect(send).toBeDisabled();
  fireEvent.change(editor, { target: { value: 'Tôi dùng transaction để bảo vệ dữ liệu.' } });
  fireEvent.click(send);
  await waitFor(() => expect(api.saveMeetingDraft).toHaveBeenCalledOnce());
  expect(api.saveMeetingDraft.mock.calls[0]).toMatchObject([id, { text: 'Tôi dùng transaction để bảo vệ dữ liệu.', questionId: qid, expectedVersion: 4 }]);
  expect(api.uploadMeetingAudio).not.toHaveBeenCalled();
  await waitFor(() => expect(confirm).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ id, transcriptHash: hash }), 'Tôi dùng transaction để bảo vệ dữ liệu.'));
  expect(api.saveMeetingDraft).toHaveBeenCalledOnce();
});
it('keeps a transcript as editable text when the browser stops before the user clicks send', async () => {
  open(); const recognition = await startConversation();
  act(() => recognition.onresult?.({ results: [{ isFinal: true, 0: { transcript: 'Câu trả lời chưa gửi.' } }] }));
  act(() => recognition.onend?.());
  expect(screen.getByRole('textbox', { name: 'Kiểm tra và chỉnh sửa câu trả lời' })).toHaveValue('Câu trả lời chưa gửi.');
  expect(api.saveMeetingDraft).not.toHaveBeenCalled();
  expect(confirm).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Gửi câu trả lời' }));
  await waitFor(() => expect(confirm).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ transcriptHash: hash }), 'Câu trả lời chưa gửi.'));
});
it('cancels recognition when the question changes and never saves late text against the next question', async () => {
  const view = open(); const recognition = await startConversation();
  const late = recognition.onresult!, ended = recognition.onend!;
  view.rerender(<InterviewMeeting sessionId={id} live disabled={false} question={{ ...question, id: '00000000-0000-4000-8000-000000000003', text: 'Câu hỏi mới' }} onConfirm={confirm} />);
  act(() => { late({ results: [{ isFinal: true, 0: { transcript: 'old answer' } }] }); ended(); });
  expect(recognition.abort).toHaveBeenCalledOnce(); expect(api.saveMeetingDraft).not.toHaveBeenCalled(); expect(confirm).not.toHaveBeenCalled();
});
it('reads each new question after voice activation and never repeats it merely because the component rerenders', async () => {
  const view = open(); await startConversation();
  view.rerender(<InterviewMeeting sessionId={id} live disabled={false} question={{ ...question, text: question.text }} onConfirm={confirm} />);
  expect(speak).toHaveBeenCalledOnce();
  view.rerender(<InterviewMeeting sessionId={id} live disabled={false} question={{ ...question, id: '00000000-0000-4000-8000-000000000003', text: 'Câu hỏi tiếp theo' }} onConfirm={confirm} />);
  await waitFor(() => expect(speak).toHaveBeenCalledTimes(2)); expect(speak.mock.calls[1][0].text).toBe('Câu hỏi tiếp theo');
  const previousMic = Recognition.latest;
  const nextSpeech = speak.mock.calls[1][0] as SpeechSynthesisUtterance;
  act(() => nextSpeech.onend?.call(nextSpeech, {} as SpeechSynthesisEvent));
  expect(Recognition.latest).toBe(previousMic);
  fireEvent.click(screen.getByRole('button', { name: 'Bật mic' }));
  expect(Recognition.latest).not.toBe(previousMic);
});
it('falls back to a simple chat input on browser recognition failure without auto-submitting partial words', async () => {
  open(); const recognition = await startConversation();
  act(() => recognition.onresult?.({ results: [{ isFinal: true, 0: { transcript: 'partial' } }] }));
  act(() => recognition.onerror?.({ error: 'network' }));
  expect(confirm).not.toHaveBeenCalled();
  expect(screen.queryByRole('button', { name: 'Tải lại trạng thái' })).not.toBeInTheDocument();
  fireEvent.change(screen.getByRole('textbox', { name: 'Kiểm tra và chỉnh sửa câu trả lời' }), { target: { value: 'Câu trả lời bằng chữ.' } });
  fireEvent.click(screen.getByRole('button', { name: 'Gửi câu trả lời' }));
  await waitFor(() => expect(confirm).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ transcriptHash: hash }), 'Câu trả lời bằng chữ.'));
});
