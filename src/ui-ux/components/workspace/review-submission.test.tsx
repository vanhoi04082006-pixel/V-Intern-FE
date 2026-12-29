import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';
import { ReviewSubmission } from './task-detail';
import { ApiError } from '@/lib/auth/api-client';
import type { TaskSubmission } from '@/lib/api/submissions';

const api=vi.hoisted(()=>({list:vi.fn(),confirm:vi.fn()}));
vi.mock('@/lib/api/submissions',async original=>({...await original<typeof import('@/lib/api/submissions')>(),listCodeReviews:api.list,confirmCodeReview:api.confirm}));
const entry:TaskSubmission={id:'submission',taskId:'task',internId:'student',prUrl:'https://github.com/owner/repo/pull/1',summary:'Initial run evidence',status:'submitted',score:null,feedback:null,headSha:'a'.repeat(40),submittedAt:'2026-12-01T17:00:00.000Z'};
let reload=vi.fn();
beforeEach(()=>{vi.resetAllMocks();reload=vi.fn();api.list.mockResolvedValue([{id:'review',headSha:entry.headSha,status:'awaiting_instructor',result:null,evidence:null}]);api.confirm.mockResolvedValue({});});
async function open(){await act(async()=>{render(<ReviewSubmission entry={entry} version={2} reload={reload}/>);});for(const input of screen.getAllByRole('spinbutton'))fireEvent.change(input,{target:{value:'80'}});}
function send(){fireEvent.submit(screen.getByRole('button',{name:'Xác nhận đánh giá'}).closest('form')!);}

it.each(['Đạt','          '])('explains a short trimmed feedback before a review is sent: %j',async text=>{
 await open();fireEvent.change(screen.getByLabelText('Nhận xét'),{target:{value:text}});send();
 expect(await screen.findByRole('alert')).toHaveTextContent('Nhận xét cần từ 10 đến 4.000 ký tự');
 expect(api.confirm).not.toHaveBeenCalled();
});
it.each([null,'queued','waiting_ai','running','failed','cancelled','inconclusive','needs_changes'])('does not offer manual review before AI acceptance (%s)',async status=>{
 api.list.mockResolvedValue(status?[{id:'review',headSha:entry.headSha,status,result:null,evidence:null}]:[]);
 await act(async()=>{render(<ReviewSubmission entry={entry} version={2} reload={reload}/>);});
 expect(screen.queryByRole('button',{name:'Xác nhận đánh giá'})).toBeNull();
 expect(screen.queryByLabelText(/Lý do chấm thủ công/)).toBeNull();
 expect(screen.getByText(/Giảng viên có thể xác nhận điểm sau khi bài nộp hiện tại qua bước chấm sơ bộ/)).toBeVisible();
 expect(api.confirm).not.toHaveBeenCalled();
});
it('does not unlock review for an accepted result belonging to another commit',async()=>{
 api.list.mockResolvedValue([{id:'review',headSha:'b'.repeat(40),status:'awaiting_instructor',result:null,evidence:null}]);
 await act(async()=>{render(<ReviewSubmission entry={entry} version={2} reload={reload}/>);});
 expect(screen.queryByRole('button',{name:'Xác nhận đánh giá'})).toBeNull();
});
it('does not use an older accepted result to bypass a newer inconclusive attempt',async()=>{
 api.list.mockResolvedValue([{id:'new',headSha:entry.headSha,status:'inconclusive',result:null,evidence:null},{id:'old',headSha:entry.headSha,status:'awaiting_instructor',result:null,evidence:null}]);
 await act(async()=>{render(<ReviewSubmission entry={entry} version={2} reload={reload}/>);});
 expect(screen.queryByRole('button',{name:'Xác nhận đánh giá'})).toBeNull();
});
it('opens the instructor form automatically when the persisted AI job reaches acceptance',async()=>{
 vi.useFakeTimers();
 try {
  api.list.mockResolvedValueOnce([{id:'review',headSha:entry.headSha,status:'queued',result:null,evidence:null}]).mockResolvedValue([{id:'review',headSha:entry.headSha,status:'awaiting_instructor',result:null,evidence:null}]);
  const view=render(<ReviewSubmission entry={entry} version={2} reload={reload}/>);
  await act(async()=>{});
  expect(screen.queryByRole('button',{name:'Xác nhận đánh giá'})).toBeNull();
  await act(async()=>{await vi.advanceTimersByTimeAsync(2100);});
  expect(screen.getByRole('button',{name:'Xác nhận đánh giá'})).toBeVisible();
  view.unmount();
 } finally { vi.useRealTimers(); }
});
it('rejects extra score precision with a Vietnamese field message',async()=>{
 await open();fireEvent.change(screen.getByLabelText('Nhận xét'),{target:{value:'Đã kiểm tra đầy đủ báo cáo ban đầu.'}});
 fireEvent.change(screen.getByLabelText('Đúng chức năng'),{target:{value:'88.25'}});send();
 expect(await screen.findByRole('alert')).toHaveTextContent('Đúng chức năng');
 expect(screen.getByRole('alert')).toHaveTextContent('1 chữ số thập phân');expect(api.confirm).not.toHaveBeenCalled();
});
it('does not convert an empty score into zero',async()=>{
 await open();fireEvent.change(screen.getByLabelText('Nhận xét'),{target:{value:'Đã kiểm tra đầy đủ báo cáo ban đầu.'}});
 fireEvent.change(screen.getByLabelText('Bảo mật'),{target:{value:''}});send();
 expect(await screen.findByRole('alert')).toHaveTextContent('Bảo mật');expect(api.confirm).not.toHaveBeenCalled();
});
it('sends one valid review after AI acceptance with trimmed text and the correct task version',async()=>{
 await open();fireEvent.change(screen.getByLabelText('Nhận xét'),{target:{value:'  Đã kiểm tra đầy đủ báo cáo ban đầu.  '}});
 send();
 await waitFor(()=>expect(api.confirm).toHaveBeenCalledOnce());
 expect(api.confirm).toHaveBeenCalledWith('submission',{rubric:{functional:80,quality:80,testing:80,errors:80,security:80,dod:80},feedback:'Đã kiểm tra đầy đủ báo cáo ban đầu.',taskVersion:2});
});
it('shows backend validation details and preserves the draft after a rejected save',async()=>{
 api.confirm.mockRejectedValue(new ApiError(400,'VALIDATION_ERROR','Validation failed.',['feedback must be longer than or equal to 10 characters',{private:'do not display'}]));
 await open();fireEvent.change(screen.getByLabelText('Nhận xét'),{target:{value:'Đã kiểm tra đầy đủ báo cáo ban đầu.'}});send();
 expect(await screen.findByRole('alert')).toHaveTextContent('feedback must be longer than or equal to 10 characters');
 expect(screen.getByRole('alert')).not.toHaveTextContent('do not display');
 expect(screen.getByLabelText('Nhận xét')).toHaveValue('Đã kiểm tra đầy đủ báo cáo ban đầu.');expect(reload).not.toHaveBeenCalled();
});
it('requires explicit acknowledgement of a server-computed late penalty before confirming',async()=>{
 api.confirm.mockRejectedValueOnce(new ApiError(409,'PARTICIPATION_PENALTY_CONFIRM_REQUIRED','Cần xác nhận điểm trừ.',{baseScore:80,latePenalty:5,score:75}));
 await open();fireEvent.change(screen.getByLabelText('Nhận xét'),{target:{value:'Đã kiểm tra đầy đủ báo cáo ban đầu.'}});send();
 const acknowledgement=await screen.findByRole('checkbox',{name:/Tôi xác nhận trừ 5 điểm/});
 expect(screen.getByRole('button',{name:'Xác nhận đánh giá'})).toBeDisabled();
 expect(screen.getByText('75/100')).toBeVisible();expect(api.confirm).toHaveBeenCalledOnce();
 fireEvent.click(acknowledgement);send();
 await waitFor(()=>expect(api.confirm).toHaveBeenCalledTimes(2));
 expect(api.confirm).toHaveBeenLastCalledWith('submission',expect.objectContaining({confirmedLatePenalty:5,taskVersion:2}));
 expect(screen.getByLabelText('Nhận xét')).toHaveValue('Đã kiểm tra đầy đủ báo cáo ban đầu.');
});
it('clears the old penalty acknowledgement when the instructor changes a rubric score',async()=>{
 api.confirm.mockRejectedValueOnce(new ApiError(409,'PARTICIPATION_PENALTY_CONFIRM_REQUIRED','Cần xác nhận điểm trừ.',{baseScore:80,latePenalty:5,score:75}));
 await open();fireEvent.change(screen.getByLabelText('Nhận xét'),{target:{value:'Đã kiểm tra đầy đủ báo cáo ban đầu.'}});send();
 fireEvent.click(await screen.findByRole('checkbox',{name:/Tôi xác nhận trừ 5 điểm/}));
 fireEvent.change(screen.getByLabelText('Đúng chức năng'),{target:{value:'90'}});
 expect(screen.queryByRole('checkbox',{name:/Tôi xác nhận trừ 5 điểm/})).toBeNull();
 send();await waitFor(()=>expect(api.confirm).toHaveBeenCalledTimes(2));
 expect(api.confirm.mock.lastCall?.[1]).not.toHaveProperty('confirmedLatePenalty');
});
