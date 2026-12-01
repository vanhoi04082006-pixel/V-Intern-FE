import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';
import { ReviewSubmission } from './task-detail';
import { ApiError } from '@/lib/auth/api-client';
import type { TaskSubmission } from '@/lib/api/submissions';

const api=vi.hoisted(()=>({list:vi.fn(),confirm:vi.fn()}));
vi.mock('@/lib/api/submissions',async original=>({...await original<typeof import('@/lib/api/submissions')>(),listCodeReviews:api.list,confirmCodeReview:api.confirm}));
const entry:TaskSubmission={id:'submission',taskId:'task',internId:'student',prUrl:'https://github.com/owner/repo/pull/1',summary:'Initial run evidence',status:'submitted',score:null,feedback:null,headSha:'a'.repeat(40),submittedAt:'2026-12-01T17:00:00.000Z'};
let reload=vi.fn();
beforeEach(()=>{vi.resetAllMocks();reload=vi.fn();api.list.mockResolvedValue([]);api.confirm.mockResolvedValue({});});
async function open(){await act(async()=>{render(<ReviewSubmission entry={entry} version={2} reload={reload}/>);});for(const input of screen.getAllByRole('spinbutton'))fireEvent.change(input,{target:{value:'80'}});}
function send(){fireEvent.submit(screen.getByRole('button',{name:'Xác nhận đánh giá'}).closest('form')!);}

it.each(['Đạt','          '])('explains a short trimmed feedback before a review is sent: %j',async text=>{
 await open();fireEvent.change(screen.getByLabelText('Nhận xét'),{target:{value:text}});send();
 expect(await screen.findByRole('alert')).toHaveTextContent('Nhận xét cần từ 10 đến 4.000 ký tự');
 expect(api.confirm).not.toHaveBeenCalled();
});
it('explains a short manual reason without discarding the entered rubric or feedback',async()=>{
 await open();fireEvent.change(screen.getByLabelText('Nhận xét'),{target:{value:'Đã kiểm tra đầy đủ báo cáo ban đầu.'}});
 fireEvent.change(screen.getByLabelText(/Lý do chấm thủ công/),{target:{value:'Đọc đề đạt'}});send();
 expect(await screen.findByRole('alert')).toHaveTextContent('Lý do chấm thủ công cần từ 30 đến 2.000 ký tự');
 expect(screen.getByLabelText('Nhận xét')).toHaveValue('Đã kiểm tra đầy đủ báo cáo ban đầu.');expect(api.confirm).not.toHaveBeenCalled();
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
it('sends one valid manual review with trimmed text and the correct task version',async()=>{
 await open();fireEvent.change(screen.getByLabelText('Nhận xét'),{target:{value:'  Đã kiểm tra đầy đủ báo cáo ban đầu.  '}});
 fireEvent.change(screen.getByLabelText(/Lý do chấm thủ công/),{target:{value:'  Đã đọc trực tiếp các file evidence và đối chiếu với yêu cầu của nhiệm vụ đọc đề.  '}});send();
 await waitFor(()=>expect(api.confirm).toHaveBeenCalledOnce());
 expect(api.confirm).toHaveBeenCalledWith('submission',expect.objectContaining({rubric:{functional:80,quality:80,testing:80,errors:80,security:80,dod:80},feedback:'Đã kiểm tra đầy đủ báo cáo ban đầu.',overrideReason:'Đã đọc trực tiếp các file evidence và đối chiếu với yêu cầu của nhiệm vụ đọc đề.',taskVersion:2}));
});
it('shows backend validation details and preserves the draft after a rejected save',async()=>{
 api.confirm.mockRejectedValue(new ApiError(400,'VALIDATION_ERROR','Validation failed.',['feedback must be longer than or equal to 10 characters',{private:'do not display'}]));
 await open();fireEvent.change(screen.getByLabelText('Nhận xét'),{target:{value:'Đã kiểm tra đầy đủ báo cáo ban đầu.'}});send();
 expect(await screen.findByRole('alert')).toHaveTextContent('feedback must be longer than or equal to 10 characters');
 expect(screen.getByRole('alert')).not.toHaveTextContent('do not display');
 expect(screen.getByLabelText('Nhận xét')).toHaveValue('Đã kiểm tra đầy đủ báo cáo ban đầu.');expect(reload).not.toHaveBeenCalled();
});
