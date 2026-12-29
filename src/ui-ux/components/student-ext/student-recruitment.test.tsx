import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { useRef } from 'react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import StudentRecruitment, { InterviewRoom } from './student-recruitment';
import type { ConversationView } from '@/ui-ux/lib/api/recruitment-interview';
import type { MeetingQuestion } from './interview-meeting';
import type { MeetingMessage } from './meeting-conversation';

const api = vi.hoisted(() => ({ get: vi.fn(), questions: vi.fn(), next: vi.fn(), save: vi.fn(), submit: vi.fn(), followUp: vi.fn(), meetingConfirm: vi.fn(), clarify: vi.fn(), departures: vi.fn(), depart: vi.fn(), videoPolicy: vi.fn(), hub: vi.fn(), history: vi.fn(), result: vi.fn(), roles: vi.fn() }));
vi.mock('@/ui-ux/lib/api/interview-meeting', () => ({
  confirmMeetingTurn: api.meetingConfirm, getFullscreenDepartures: api.departures, recordFullscreenDeparture: api.depart,
}));
vi.mock('@/ui-ux/lib/api/interview-video', () => ({ getInterviewVideoPolicy: api.videoPolicy }));
vi.mock('./interview-meeting', () => ({ InterviewMeeting: ({ onConfirm, question, onClarify, messages, onDevicePermission }: {
  onConfirm: (turn: unknown, text: string) => Promise<boolean>; question: MeetingQuestion | null; onClarify: (text: string) => Promise<boolean>;
  messages: MeetingMessage[]; onDevicePermission: () => () => void;
}) => {
  const finishPermission = useRef<(() => void) | undefined>(undefined);
  return <section aria-label="Meeting fixture">
  <button onClick={() => { void onConfirm({ id: 'turn1', questionId: 'q1', kind: 'main', roomVersion: 4, transcriptHash: 'saved-hash' }, 'Confirmed voice answer'); }}>Confirm voice fixture</button>
  <button onClick={() => { void onClarify('Làm rõ phạm vi'); }}>Clarify voice fixture</button>
  <button onClick={() => { finishPermission.current = onDevicePermission(); }}>Start mic permission fixture</button>
  <button onClick={() => { finishPermission.current?.(); }}>Finish mic permission fixture</button>
  {question?.clarification && <section aria-label="Giải thích câu hỏi">{question.clarification}</section>}
  <div role="log">{messages.map(message => <p key={message.id}>{message.text}</p>)}</div>
</section>;
} }));
vi.mock('@/ui-ux/lib/api/recruitment-interview', async original => ({
  ...await original<typeof import('@/ui-ux/lib/api/recruitment-interview')>(),
  getInterviewConversation: api.get, getInterviewQuestions: api.questions,
  getMyRecruitment: api.hub, listMyInterviews: api.history, getMyRecruitmentResult: api.result, listPublicCareerRoles: api.roles,
  nextInterviewQuestion: api.next, saveInterviewAnswer: api.save, answerInterviewFollowUp: api.followUp, clarifyInterviewQuestion: api.clarify,
  submitInterview: api.submit,
}));

function view(answered = 0): ConversationView {
  return {
    session: { id:'s1', roleCode:'frontend', status:'in_progress', questionCount:10, attemptNumber:1,
      startedAt:null, expiresAt:new Date(Date.now()+600000).toISOString(), submittedAt:null, evaluatedAt:null, serverNow:null, secondsRemaining:600 },
    messages:[{ id:'m1', from:'ai', text:'Hãy mô tả một dự án bạn đã thực hiện?', at:null, kind:'main', questionId:`q${answered+1}` }],
    answeredCount:answered,
    currentQuestion:answered===10 ? null : { id:`q${answered+1}`, position:answered+1, kind:'main', phase:'technical', status:'ready', errorCode:null },
  };
}
function deferred<T>() { let resolve!: (v:T)=>void; let reject!: (e:Error)=>void; const promise=new Promise<T>((ok,no)=>{resolve=ok;reject=no;}); return {promise,resolve,reject}; }
async function open() {
  render(<InterviewRoom sessionId="s1" onExit={()=>{}} onFinished={()=>{}}/>);
  const entry = await screen.findByRole('button', { name: 'Vào toàn màn hình' });
  await waitFor(() => expect(entry).toBeEnabled());
  fireEvent.click(entry);
  await enableCamera();
  await screen.findByRole('button', { name: 'Chuyển sang meeting' });
}
async function enableCamera() {
  const button = await screen.findByRole('button', { name: 'Bật camera' });
  await waitFor(() => expect(button).toBeEnabled());
  fireEvent.click(button);
}
let fullscreenElement: Element | null;
let visibility: DocumentVisibilityState;
const requestFullscreen = vi.fn(async () => {
  fullscreenElement = document.documentElement;
  document.dispatchEvent(new Event('fullscreenchange'));
});
const getUserMedia = vi.fn();

beforeEach(()=>{
  vi.resetAllMocks();
  api.videoPolicy.mockResolvedValue({ enabled: false, retentionDays: 7, requireVisibleHands: false });
  getUserMedia.mockImplementation(async () => {
    const track = Object.assign(new EventTarget(), { readyState: 'live', stop: vi.fn() });
    track.stop.mockImplementation(() => { track.readyState = 'ended'; });
    return { getTracks: () => [track], getVideoTracks: () => [track] };
  });
  Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: { getUserMedia } });
  api.departures.mockResolvedValue({ count: 0, limit: 4, ended: false });
  let departureCount = 0;
  api.depart.mockImplementation(async () => {
    departureCount++;
    return { count: departureCount, limit: 4, ended: departureCount >= 4 };
  });
  fullscreenElement = null;
  visibility = 'visible';
  Object.defineProperty(document, 'fullscreenElement', { configurable: true, get: () => fullscreenElement });
  Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => visibility });
  Object.defineProperty(document.documentElement, 'requestFullscreen', { configurable: true, value: requestFullscreen });
  Object.defineProperty(document, 'exitFullscreen', { configurable: true, value: vi.fn(async () => { fullscreenElement = null; }) });
  requestFullscreen.mockImplementation(async () => {
    fullscreenElement = document.documentElement;
    document.dispatchEvent(new Event('fullscreenchange'));
  });
  HTMLElement.prototype.scrollTo=vi.fn();
  api.get.mockResolvedValue(view());
  api.questions.mockResolvedValue({session:view().session,questions:[]});
  api.next.mockResolvedValue(view()); api.save.mockResolvedValue(undefined);
  sessionStorage.clear(); api.meetingConfirm.mockResolvedValue({ saved: true });
});
afterEach(() => {
  Reflect.deleteProperty(document, 'fullscreenElement');
  Reflect.deleteProperty(document, 'visibilityState');
  Reflect.deleteProperty(document.documentElement, 'requestFullscreen');
  Reflect.deleteProperty(document, 'exitFullscreen');
  Reflect.deleteProperty(navigator, 'mediaDevices');
  vi.unstubAllGlobals();
});

it('locks chat on fullscreen exit and locks meeting on a tab switch until the user resumes', async () => {
  await open();
  const chat = screen.getByRole('textbox', { name: 'Ô câu trả lời phỏng vấn' });
  fireEvent.change(chat, { target: { value: 'Bản nháp cần giữ' } });
  act(() => { fullscreenElement = null; document.dispatchEvent(new Event('fullscreenchange')); });
  expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
  expect(await screen.findByRole('alert')).toHaveTextContent('1/3');
  fireEvent.click(screen.getByRole('button', { name: 'Quay lại toàn màn hình' }));
  await enableCamera();
  expect(await screen.findByRole('textbox', { name: 'Ô câu trả lời phỏng vấn' })).toHaveValue('Bản nháp cần giữ');
  fireEvent.click(screen.getByRole('button', { name: 'Chuyển sang meeting' }));
  expect(screen.getByRole('region', { name: 'Meeting fixture' })).toBeVisible();
  act(() => {
    visibility = 'hidden'; document.dispatchEvent(new Event('visibilitychange'));
    visibility = 'visible'; document.dispatchEvent(new Event('visibilitychange'));
  });
  expect(screen.queryByRole('region', { name: 'Meeting fixture' })).not.toBeInTheDocument();
  expect(await screen.findByRole('alert')).toHaveTextContent('2/3');
  fireEvent.click(screen.getByRole('button', { name: 'Quay lại toàn màn hình' }));
  await enableCamera();
  expect(await screen.findByRole('region', { name: 'Meeting fixture' })).toBeVisible();
  expect(requestFullscreen).toHaveBeenCalledTimes(2);
});

it('warns on the third departure and prevents resume on the fourth', async () => {
  api.departures.mockResolvedValue({ count: 2, limit: 4, ended: false });
  api.depart.mockResolvedValueOnce({ count: 3, limit: 4, ended: false }).mockResolvedValueOnce({ count: 4, limit: 4, ended: true });
  await open();
  const leave = () => act(() => {
    fullscreenElement = null;
    document.dispatchEvent(new Event('fullscreenchange'));
    visibility = 'hidden'; document.dispatchEvent(new Event('visibilitychange'));
    visibility = 'visible'; document.dispatchEvent(new Event('visibilitychange'));
  });
  leave();
  expect(await screen.findByRole('alert')).toHaveTextContent('Lần tiếp theo sẽ kết thúc phiên.');
  expect(api.depart).toHaveBeenCalledOnce();
  fireEvent.click(screen.getByRole('button', { name: 'Quay lại toàn màn hình' }));
  await enableCamera();
  await screen.findByRole('textbox');
  leave();
  expect(await screen.findByRole('heading', { name: 'Không đạt — phiên đã kết thúc' })).toBeVisible();
  expect(screen.queryByRole('button', { name: 'Quay lại toàn màn hình' })).not.toBeInTheDocument();
  expect(api.depart).toHaveBeenCalledTimes(2);
});

it('refreshes the hub on return from a fourth departure and shows no score or stale resume action', async () => {
  const profile = { status: 'interview_in_progress', currentInterviewSessionId: 's1', attemptNumber: 1,
    attemptsRemaining: 2, interviewSchedule: { managed: true, phase: 'started', sessionId: 's1' } };
  const nextEligibleAt = new Date(Date.now() + 24 * 3600000).toISOString();
  const history = { ...view().session, result: null };
  api.hub.mockResolvedValue(profile);
  api.history.mockResolvedValue([history]);
  api.result.mockResolvedValue(null);
  api.roles.mockResolvedValue([]);
  api.departures.mockResolvedValue({ count: 3, limit: 4, ended: false });
  api.depart.mockImplementation(async () => {
    api.hub.mockResolvedValue({ ...profile, status: 'failed', currentInterviewSessionId: null, interviewEndReason: 'FULLSCREEN_DEPARTURE_LIMIT', nextEligibleAt });
    api.history.mockResolvedValue([{ ...history, status: 'cancelled', endReason: 'FULLSCREEN_DEPARTURE_LIMIT' }]);
    return { count: 4, limit: 4, ended: true };
  });
  render(<StudentRecruitment />);
  const entry = await screen.findByRole('button', { name: 'Vào toàn màn hình' });
  await waitFor(() => expect(entry).toBeEnabled());
  fireEvent.click(entry);
  await enableCamera();
  act(() => { fullscreenElement = null; document.dispatchEvent(new Event('fullscreenchange')); });
  await screen.findByRole('heading', { name: 'Không đạt — phiên đã kết thúc' });
  fireEvent.click(screen.getByRole('button', { name: 'Về hub phỏng vấn' }));
  expect(await screen.findByText('Không đạt phỏng vấn')).toBeVisible();
  expect(screen.getByText('Đã kết thúc — Không đạt')).toBeVisible();
  expect(screen.getByText(/không có điểm chấm AI/)).toBeVisible();
  expect(screen.getByText(/Có thể phỏng vấn lại từ/)).toBeVisible();
  expect(screen.queryByRole('button', { name: /Vào phiên đang mở|Bắt đầu phỏng vấn mới/ })).not.toBeInTheDocument();
  expect(screen.queryByText('Đang phỏng vấn')).not.toBeInTheDocument();
  expect(api.depart).toHaveBeenCalledOnce();
});

it.each([true, false])('respects the cooldown on a new managed appointment (waiting: %s)', async waiting => {
  api.hub.mockResolvedValue({
    status: 'role_selected', currentInterviewSessionId: null, attemptNumber: 1, attemptsRemaining: 2,
    nextEligibleAt: new Date(Date.now() + (waiting ? 60_000 : -60_000)).toISOString(),
    interviewSchedule: { managed: true, phase: 'ready', sessionId: null },
  });
  api.history.mockResolvedValue([{ ...view().session, status: 'cancelled', endReason: 'FULLSCREEN_DEPARTURE_LIMIT' }]);
  api.result.mockResolvedValue(null);
  api.roles.mockResolvedValue([]);
  render(<StudentRecruitment />);
  const start = await screen.findByRole('button', { name: 'Bắt đầu phỏng vấn mới' });
  if (waiting) expect(start).toBeDisabled();
  else expect(start).toBeEnabled();
});

it('covers meeting during the microphone prompt without recording a departure', async () => {
  api.departures.mockResolvedValue({ count: 2, limit: 4, ended: false });
  await open();
  fireEvent.click(screen.getByRole('button', { name: 'Chuyển sang meeting' }));
  const finishMic = screen.getByRole('button', { name: 'Finish mic permission fixture' });
  fireEvent.click(screen.getByRole('button', { name: 'Start mic permission fixture' }));
  act(() => { fullscreenElement = null; document.dispatchEvent(new Event('fullscreenchange')); });
  expect(screen.getByRole('button', { name: 'Quay lại toàn màn hình' })).toBeDisabled();
  expect(screen.queryByRole('region', { name: 'Meeting fixture' })).not.toBeInTheDocument();
  fireEvent.click(finishMic);
  expect(screen.getByText(/Lần này không tính là rời phòng/)).toBeVisible();
  expect(screen.getByRole('alert')).toHaveTextContent('2/3');
  expect(api.depart).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Quay lại toàn màn hình' }));
  expect(await screen.findByRole('region', { name: 'Meeting fixture' })).toBeVisible();
  expect(getUserMedia).toHaveBeenCalledOnce();
  act(() => { fullscreenElement = null; document.dispatchEvent(new Event('fullscreenchange')); });
  await waitFor(() => expect(api.depart).toHaveBeenCalledOnce());
});

it('still counts an actual tab switch while waiting for a microphone permission response', async () => {
  await open();
  fireEvent.click(screen.getByRole('button', { name: 'Chuyển sang meeting' }));
  const finishMic = screen.getByRole('button', { name: 'Finish mic permission fixture' });
  fireEvent.click(screen.getByRole('button', { name: 'Start mic permission fixture' }));
  act(() => {
    fullscreenElement = null; document.dispatchEvent(new Event('fullscreenchange'));
    visibility = 'hidden'; document.dispatchEvent(new Event('visibilitychange'));
  });
  fireEvent.click(finishMic);
  expect(await screen.findByRole('alert')).toHaveTextContent('1/3');
  expect(api.depart).toHaveBeenCalledOnce();
  expect(screen.queryByText(/Lần này không tính là rời phòng/)).not.toBeInTheDocument();
});

it('covers chat and meeting until the camera is granted and covers the interview again if the device ends', async () => {
  getUserMedia.mockRejectedValueOnce(new Error('permission denied'));
  const track = Object.assign(new EventTarget(), { readyState: 'live', stop: vi.fn() });
  getUserMedia.mockResolvedValueOnce({ getTracks: () => [track], getVideoTracks: () => [track] });
  render(<InterviewRoom sessionId="s1" onExit={() => {}} onFinished={() => {}} />);
  const entry = await screen.findByRole('button', { name: 'Vào toàn màn hình' });
  await waitFor(() => expect(entry).toBeEnabled());
  fireEvent.click(entry);
  await enableCamera();
  expect(await screen.findByText(/Chưa truy cập được camera/)).toBeVisible();
  expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Chuyển sang meeting' })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Bật camera' }));
  fireEvent.click(await screen.findByRole('button', { name: 'Chuyển sang meeting' }));
  act(() => { track.readyState = 'ended'; track.dispatchEvent(new Event('ended')); });
  expect(screen.getByText(/Camera đã ngắt/)).toBeVisible();
  expect(screen.queryByRole('region', { name: 'Meeting fixture' })).not.toBeInTheDocument();
});

it('enters meeting without the retired framing prompt even if an older API returns it', async () => {
  api.videoPolicy.mockResolvedValue({ enabled: false, retentionDays: 7, requireVisibleHands: true });
  await open();
  expect(screen.getByRole('textbox', { name: 'Ô câu trả lời phỏng vấn' })).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: 'Chuyển sang meeting' }));
  const confirm = 'Tôi đã đặt cả hai tay trong khung hình';
  expect(screen.queryByRole('button', { name: confirm })).not.toBeInTheDocument();
  expect(screen.getByRole('region', { name: 'Meeting fixture' })).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: 'Chuyển về chat' }));
  fireEvent.click(screen.getByRole('button', { name: 'Chuyển sang meeting' }));
  expect(screen.getByRole('region', { name: 'Meeting fixture' })).toBeVisible();
});

it('keeps the interview covered when the browser denies fullscreen', async () => {
  requestFullscreen.mockRejectedValueOnce(new Error('not permitted'));
  render(<InterviewRoom sessionId="s1" onExit={() => {}} onFinished={() => {}} />);
  const entry = await screen.findByRole('button', { name: 'Vào toàn màn hình' });
  await waitFor(() => expect(entry).toBeEnabled());
  fireEvent.click(entry);
  expect(await screen.findByRole('alert')).toHaveTextContent('Không bật được toàn màn hình');
  expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
});

it('uses the persisted meeting confirmation and existing conversation advancement without submitting a second text answer', async () => {
  const saved = view(1); saved.messages.push({ id: 'a1', from: 'me', text: 'Confirmed voice answer', at: null, kind: 'user' });
  api.get.mockResolvedValueOnce(view()).mockResolvedValue(saved); api.next.mockResolvedValue(saved);
  await open(); fireEvent.click(await screen.findByRole('button', { name: 'Chuyển sang meeting' }));
  const confirmButton = screen.getByRole('button', { name: 'Confirm voice fixture' }); fireEvent.click(confirmButton); fireEvent.click(confirmButton);
  await waitFor(() => expect(api.next).toHaveBeenCalledOnce());
  expect(api.meetingConfirm).toHaveBeenCalledExactlyOnceWith('s1', 'turn1', { expectedVersion: 4, transcriptHash: 'saved-hash' });
  expect(api.save).not.toHaveBeenCalled(); expect(api.followUp).not.toHaveBeenCalled();
  expect(within(screen.getByRole('log')).getByText('Confirmed voice answer')).toBeInTheDocument();
});

it('uses the existing clarification endpoint and routes the saved explanation to the meeting', async () => {
  const updated = view();
  updated.messages.push({ id: 'm2', from: 'ai', text: 'Chọn một dự án bạn trực tiếp đóng góp.', at: null, kind: 'assistant', questionId: 'Q1' });
  api.clarify.mockResolvedValue(updated);
  await open();
  fireEvent.click(await screen.findByRole('button', { name: 'Chuyển sang meeting' }));
  const room = within(screen.getByRole('region', { name: 'Meeting fixture' }));
  fireEvent.click(room.getByRole('button', { name: 'Clarify voice fixture' }));

  expect(await room.findByRole('region', { name: 'Giải thích câu hỏi' })).toHaveTextContent('Chọn một dự án bạn trực tiếp đóng góp.');
  expect(api.clarify).toHaveBeenCalledExactlyOnceWith('s1', 'Làm rõ phạm vi');
  expect(api.meetingConfirm).not.toHaveBeenCalled();
  expect(api.next).not.toHaveBeenCalled();
});

it('shows the answer immediately while saving and while the next AI question is delayed',async()=>{
  const save=deferred<void>(); const next=deferred<ConversationView>();
  api.save.mockReturnValueOnce(save.promise); api.next.mockReturnValueOnce(next.promise);
  await open();
  fireEvent.change(await screen.findByRole('textbox',{name:'Ô câu trả lời phỏng vấn'}),{target:{value:'My immediately visible answer'}});
  fireEvent.click(screen.getByRole('button',{name:'Gửi câu trả lời'}));
  expect(within(screen.getByRole('log')).getByText('My immediately visible answer')).toBeInTheDocument();
  const saved=view(1); saved.messages.push({id:'a1',from:'me',text:'My immediately visible answer',at:null,kind:'user'});
  api.get.mockResolvedValue(saved);
  await act(async()=>{save.resolve();});
  await waitFor(()=>expect(api.next).toHaveBeenCalledOnce());
  expect(within(screen.getByRole('log')).getAllByText('My immediately visible answer')).toHaveLength(1);
  await act(async()=>{next.resolve(saved);});
});

it('retains the draft and removes the unconfirmed bubble when saving fails',async()=>{
  const save=deferred<void>(); api.save.mockReturnValueOnce(save.promise);
  await open(); const input=await screen.findByRole('textbox',{name:'Ô câu trả lời phỏng vấn'});
  fireEvent.change(input,{target:{value:'Unsaved draft'}}); fireEvent.click(screen.getByRole('button',{name:'Gửi câu trả lời'}));
  await act(async()=>{save.reject(new Error('offline'));});
  expect(input).toHaveValue('Unsaved draft');
  expect(within(screen.getByRole('log')).queryByText('Unsaved draft')).not.toBeInTheDocument();
  expect(api.next).not.toHaveBeenCalled();
});

it('does not offer or request more questions after the last answer, including after reload',async()=>{
  const initial=view(9); api.get.mockResolvedValueOnce(initial).mockResolvedValue(view(10));
  await open(); const input=await screen.findByRole('textbox',{name:'Ô câu trả lời phỏng vấn'});
  fireEvent.change(input,{target:{value:'Final answer'}}); fireEvent.click(screen.getByRole('button',{name:'Gửi câu trả lời'}));
  await waitFor(()=>expect(screen.queryByRole('textbox')).not.toBeInTheDocument());
  expect(api.next).not.toHaveBeenCalled();
  expect(screen.queryByRole('button',{name:/Nhận câu hỏi/})).not.toBeInTheDocument();
  expect(screen.getAllByRole('button',{name:'Nộp bài'}).every(b=>!b.hasAttribute('disabled'))).toBe(true);
});

it('keeps the submit button in meeting and waits for confirmation', async () => {
  api.get.mockResolvedValue(view(10));
  await open();
  fireEvent.click(screen.getByRole('button',{name:'Chuyển sang meeting'}));
  fireEvent.click(await screen.findByRole('button',{name:'Nộp bài'}));
  const confirmation = await screen.findByRole('dialog',{name:'Nộp bài phỏng vấn?'});
  expect(within(confirmation).getByText('10/10')).toBeInTheDocument();
  expect(api.submit).not.toHaveBeenCalled();
  fireEvent.click(within(confirmation).getByRole('button',{name:'Xem lại đã'}));
  expect(api.submit).not.toHaveBeenCalled();
  expect(screen.getByRole('button',{name:'Nộp bài'})).toBeEnabled();
});

it('renders ten main slots even with a partial question response and distinguishes supplementary answers',async()=>{
  const current=view(2);
  current.messages=Array.from({length:3},(_,i)=>({id:`a${i}`,from:'me' as const,text:`Answer ${i}`,at:null,kind:'user'}));
  api.get.mockResolvedValue(current);
  api.questions.mockResolvedValue({session:current.session,questions:[{id:'q1',position:1,category:'soft',phase:'introduction',prompt:null,answered:true,status:'ready'}]});
  await open(); await screen.findByRole('textbox');
  expect(screen.getAllByRole('listitem')).toHaveLength(10);
  expect(screen.getByText(/1 câu hỏi thêm đã trả lời/)).toBeInTheDocument();
  expect(screen.getByText('Tiến độ câu chính')).toBeInTheDocument();
});

it('does not automatically start another question when reloading a fully answered interview', async()=>{
  api.get.mockResolvedValue(view(10)); await open();
  await screen.findByText('Đã đủ câu — sẵn sàng nộp bài');
  expect(api.next).not.toHaveBeenCalled();
  expect(screen.queryByRole('button',{name:/Nhận câu hỏi/})).not.toBeInTheDocument();
});

it('keeps a saved answer visible if generating the next question fails', async()=>{
  const initial=view(); const saved=view(1);
  saved.messages.push({id:'a1',from:'me',text:'Persisted despite timeout',at:null,kind:'user'});
  saved.currentQuestion!.status='failed';
  api.get.mockResolvedValueOnce(initial).mockResolvedValue(saved);
  api.next.mockRejectedValueOnce(new Error('timeout'));
  await open();
  fireEvent.change(await screen.findByRole('textbox'),{target:{value:'Persisted despite timeout'}});
  fireEvent.click(screen.getByRole('button',{name:'Gửi câu trả lời'}));
  await waitFor(()=>expect(api.next).toHaveBeenCalledOnce());
  expect(await screen.findByText('Persisted despite timeout')).toBeInTheDocument();
  expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
});
