import {act,fireEvent,render,screen,waitFor} from '@testing-library/react';
import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import {CodeReviewJobDetail} from './code-review-job-detail';
const api=vi.hoisted(()=>({get:vi.fn(),control:vi.fn()}));
vi.mock('@/lib/api/code-review-jobs',async original=>({...await original<typeof import('@/lib/api/code-review-jobs')>(),getReviewJob:api.get,controlReviewJob:api.control}));
const job={id:'review',submissionId:'submission',taskId:'task',headSha:'a'.repeat(40),status:'failed',requestedById:'student',phase:'review_required',attempts:1,version:5,availabilityChecks:0,createdAt:'2026-12-05T00:00:00Z',startedAt:null,completedAt:null,deadlineAt:null,nextAttemptAt:null,heartbeatAt:null,leaseUntil:null,errorCode:'REVIEW_INTERRUPTED_REVIEW_REQUIRED',aiRunId:'ai-run',provider:'mock',model:'strict-fixture',rubricVersion:'v1',promptVersion:'v5',canRetry:true,canCancel:false};
beforeEach(()=>{api.get.mockReset().mockImplementation(async(_id,stream,page)=>({job,history:{stream,page,pageSize:25,total:62,totals:{events:62,attempts:1,agents:0,aiRuns:1,inferenceReceipts:0},items:[{id:'event-'+page,eventType:'interrupted'}]},scope:'SQL metadata'}));api.control.mockReset();});
afterEach(()=>vi.useRealTimers());
it('uses real Backend stream pages and shows observed attempt/model without a progress percentage',async()=>{
 render(<CodeReviewJobDetail id="review" onClose={()=>{}}/>);expect(await screen.findByText('event-1')).toBeInTheDocument();
 fireEvent.click(screen.getByRole('button',{name:'Timeline code review tiếp'}));expect(await screen.findByText('event-2')).toBeInTheDocument();
 fireEvent.click(screen.getByRole('button',{name:'Attempt (1)'}));await waitFor(()=>expect(api.get).toHaveBeenLastCalledWith('review','attempts',1,expect.any(AbortSignal)));
 expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();expect(screen.getByText(/strict-fixture/)).toBeInTheDocument();
});
it('requires reason and acknowledgement, preserving the exact command after an unknown network outcome',async()=>{
 api.control.mockRejectedValueOnce(Error('network')).mockResolvedValueOnce({status:'queued'});
 render(<CodeReviewJobDetail id="review" onClose={()=>{}}/>);const request=await screen.findByRole('button',{name:'Yêu cầu retry code review'});expect(request).toBeDisabled();
 fireEvent.change(screen.getByLabelText('Lý do thao tác code review'),{target:{value:'Inspected interrupted attempt; allow a new run.'}});expect(request).toBeDisabled();
 fireEvent.click(screen.getByRole('checkbox'));fireEvent.click(request);fireEvent.click(screen.getByRole('button',{name:'Xác nhận thao tác code review'}));
 const again=await screen.findByRole('button',{name:'Gửi lại cùng lệnh code review'});const first=api.control.mock.calls[0][1];
 expect(first).toMatchObject({action:'retry',version:5,acknowledgeNewExecution:true});expect(first.requestId).toMatch(/^[a-f0-9-]{36}$/);
 fireEvent.click(again);expect(await screen.findByText('Đã xếp lại code review; điểm chính thức giữ nguyên.')).toBeInTheDocument();expect(api.control.mock.calls[1][1]).toEqual(first);
});
it('polls observed SQL state and stops after unmount',async()=>{
 vi.useFakeTimers();const view=render(<CodeReviewJobDetail id="review" onClose={()=>{}}/>);await act(async()=>{await Promise.resolve();});
 const n=api.get.mock.calls.length;await act(async()=>{vi.advanceTimersByTime(10000);await Promise.resolve();});expect(api.get.mock.calls.length).toBeGreaterThan(n);
 view.unmount();const final=api.get.mock.calls.length;await act(async()=>{vi.advanceTimersByTime(20000);});expect(api.get).toHaveBeenCalledTimes(final);
});
it('does not turn permission errors into empty success state',async()=>{
 api.get.mockRejectedValueOnce(Error('Forbidden'));render(<CodeReviewJobDetail id="review" onClose={()=>{}}/>);
 expect(await screen.findByText('Không đọc được code review job')).toBeInTheDocument();expect(screen.queryByRole('button',{name:'Yêu cầu retry code review'})).not.toBeInTheDocument();
});
