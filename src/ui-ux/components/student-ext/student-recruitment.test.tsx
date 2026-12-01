import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';
import { InterviewRoom } from './student-recruitment';
import type { ConversationView } from '@/ui-ux/lib/api/recruitment-interview';

const api = vi.hoisted(() => ({ get: vi.fn(), questions: vi.fn(), next: vi.fn(), save: vi.fn(), followUp: vi.fn() }));
vi.mock('@/ui-ux/lib/api/recruitment-interview', async original => ({
  ...await original<typeof import('@/ui-ux/lib/api/recruitment-interview')>(),
  getInterviewConversation: api.get, getInterviewQuestions: api.questions,
  nextInterviewQuestion: api.next, saveInterviewAnswer: api.save, answerInterviewFollowUp: api.followUp,
}));

function view(answered = 0): ConversationView {
  return {
    session: { id:'s1', roleCode:'frontend', status:'in_progress', questionCount:10, attemptNumber:1,
      startedAt:null, expiresAt:new Date(Date.now()+600000).toISOString(), submittedAt:null, evaluatedAt:null, serverNow:null, secondsRemaining:600 },
    messages:[{ id:'m1', from:'ai', text:'Hãy mô tả một dự án bạn đã thực hiện?', at:null, kind:'main' }],
    answeredCount:answered,
    currentQuestion:answered===10 ? null : { id:`q${answered+1}`, position:answered+1, kind:'main', phase:'technical', status:'ready', errorCode:null },
  };
}
function deferred<T>() { let resolve!: (v:T)=>void; let reject!: (e:Error)=>void; const promise=new Promise<T>((ok,no)=>{resolve=ok;reject=no;}); return {promise,resolve,reject}; }
function open() { render(<InterviewRoom sessionId="s1" onExit={()=>{}} onFinished={()=>{}}/>); }

beforeEach(()=>{
  vi.resetAllMocks();
  HTMLElement.prototype.scrollTo=vi.fn();
  api.get.mockResolvedValue(view());
  api.questions.mockResolvedValue({session:view().session,questions:[]});
  api.next.mockResolvedValue(view()); api.save.mockResolvedValue(undefined);
});

it('shows the answer immediately while saving and while the next AI question is delayed',async()=>{
  const save=deferred<void>(); const next=deferred<ConversationView>();
  api.save.mockReturnValueOnce(save.promise); api.next.mockReturnValueOnce(next.promise);
  open();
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
  open(); const input=await screen.findByRole('textbox',{name:'Ô câu trả lời phỏng vấn'});
  fireEvent.change(input,{target:{value:'Unsaved draft'}}); fireEvent.click(screen.getByRole('button',{name:'Gửi câu trả lời'}));
  await act(async()=>{save.reject(new Error('offline'));});
  expect(input).toHaveValue('Unsaved draft');
  expect(within(screen.getByRole('log')).queryByText('Unsaved draft')).not.toBeInTheDocument();
  expect(api.next).not.toHaveBeenCalled();
});

it('does not offer or request more questions after the last answer, including after reload',async()=>{
  const initial=view(9); api.get.mockResolvedValueOnce(initial).mockResolvedValue(view(10));
  open(); const input=await screen.findByRole('textbox',{name:'Ô câu trả lời phỏng vấn'});
  fireEvent.change(input,{target:{value:'Final answer'}}); fireEvent.click(screen.getByRole('button',{name:'Gửi câu trả lời'}));
  await waitFor(()=>expect(screen.queryByRole('textbox')).not.toBeInTheDocument());
  expect(api.next).not.toHaveBeenCalled();
  expect(screen.queryByRole('button',{name:/Nhận câu hỏi/})).not.toBeInTheDocument();
  expect(screen.getAllByRole('button',{name:'Nộp bài'}).every(b=>!b.hasAttribute('disabled'))).toBe(true);
});

it('renders ten main slots even with a partial question response and distinguishes supplementary answers',async()=>{
  const current=view(2);
  current.messages=Array.from({length:3},(_,i)=>({id:`a${i}`,from:'me' as const,text:`Answer ${i}`,at:null,kind:'user'}));
  api.get.mockResolvedValue(current);
  api.questions.mockResolvedValue({session:current.session,questions:[{id:'q1',position:1,category:'soft',phase:'introduction',prompt:null,answered:true,status:'ready'}]});
  open(); await screen.findByRole('textbox');
  expect(screen.getAllByRole('listitem')).toHaveLength(10);
  expect(screen.getByText(/1 câu hỏi thêm đã trả lời/)).toBeInTheDocument();
  expect(screen.getByText('Tiến độ câu chính')).toBeInTheDocument();
});

it('does not automatically start another question when reloading a fully answered interview', async()=>{
  api.get.mockResolvedValue(view(10)); open();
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
  open();
  fireEvent.change(await screen.findByRole('textbox'),{target:{value:'Persisted despite timeout'}});
  fireEvent.click(screen.getByRole('button',{name:'Gửi câu trả lời'}));
  await waitFor(()=>expect(api.next).toHaveBeenCalledOnce());
  expect(await screen.findByText('Persisted despite timeout')).toBeInTheDocument();
  expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
});
