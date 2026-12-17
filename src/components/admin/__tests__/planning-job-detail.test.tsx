import { fireEvent,render,screen,waitFor } from '@testing-library/react';
import { beforeEach,expect,it,vi } from 'vitest';
import { PlanningJobDetail } from '../planning-job-detail';
const api=vi.hoisted(()=>({getPlanningJob:vi.fn(),controlPlanningJob:vi.fn(),PLANNING_STREAMS:['events','attempts','agents','aiRuns','inferenceReceipts']}));
vi.mock('@/lib/api/planning-jobs',()=>api);
const fixture=()=>({job:{id:'plan',projectId:'project',sessionId:'session',createdById:'owner',status:'failed',createdAt:'2026-12-04T00:00:00Z',phase:'review_required',attempts:1,version:3,availabilityChecks:0,startedAt:'2026-12-04T00:00:00Z',completedAt:'2026-12-04T00:01:00Z',deadlineAt:null,nextAttemptAt:null,heartbeatAt:null,leaseUntil:null,aiRunId:null,errorCode:'GENERATION_INTERRUPTED_REVIEW_REQUIRED',originalIntentKnown:true,canRetry:true,canCancel:false},history:{stream:'events',page:1,pageSize:25,total:57,totals:{events:57,attempts:1,agents:1,aiRuns:3,inferenceReceipts:3},items:[]},scope:'Observed metadata'});
beforeEach(()=>{vi.resetAllMocks();api.getPlanningJob.mockResolvedValue(fixture());});
it('requires reviewed reason, acknowledgment and confirmation, retaining the exact UUID after an uncertain HTTP result',async()=>{
 api.controlPlanningJob.mockRejectedValueOnce(Error('Unknown HTTP response')).mockResolvedValueOnce({status:'generating'});
 render(<PlanningJobDetail id="plan" onClose={()=>{}}/>);const retry=await screen.findByRole('button',{name:'Yêu cầu retry planning job'});expect(retry).toBeDisabled();
 fireEvent.change(screen.getByLabelText('Lý do thao tác planning'),{target:{value:'Đã xem xét dữ liệu và cho phép tạo lại bản nháp.'}});expect(retry).toBeDisabled();fireEvent.click(screen.getByRole('checkbox'));fireEvent.click(retry);expect(api.controlPlanningJob).not.toHaveBeenCalled();
 fireEvent.click(screen.getByRole('button',{name:'Xác nhận thao tác planning'}));await screen.findByRole('button',{name:'Gửi lại cùng lệnh planning'});const first=api.controlPlanningJob.mock.calls[0];
 expect(first).toEqual(['plan',{action:'retry',requestId:expect.any(String),version:3,reason:'Đã xem xét dữ liệu và cho phép tạo lại bản nháp.',acknowledgeNewInference:true}]);
 fireEvent.click(screen.getByRole('button',{name:'Gửi lại cùng lệnh planning'}));await waitFor(()=>expect(api.controlPlanningJob).toHaveBeenCalledTimes(2));expect(api.controlPlanningJob.mock.calls[1]).toEqual(first);expect(await screen.findByText(/chưa xuất bản task/)).toBeInTheDocument();
});
it('uses backend pagination and switches correlation streams without claiming missing legacy timings',async()=>{
 render(<PlanningJobDetail id="plan" onClose={()=>{}}/>);await screen.findByText('57 bản ghi · Trang 1 · 25 bản ghi/trang');fireEvent.click(screen.getByRole('button',{name:'Lịch sử planning tiếp'}));
 await waitFor(()=>expect(api.getPlanningJob).toHaveBeenCalledWith('plan','events',2,expect.any(AbortSignal)));
 fireEvent.click(screen.getByRole('button',{name:'AI Run (3)'}));await waitFor(()=>expect(api.getPlanningJob).toHaveBeenCalledWith('plan','aiRuns',1,expect.any(AbortSignal)));
 expect(screen.getByText(/Hạn xử lý: Chưa ghi nhận/)).toBeInTheDocument();
});
it('shows unknown old counts and permits only an explicit cancellation for legacy active work',async()=>{
 const data=fixture();Object.assign(data.job,{status:'generating',phase:null,attempts:null,version:null,originalIntentKnown:false,canRetry:false,canCancel:true});api.getPlanningJob.mockResolvedValue(data);api.controlPlanningJob.mockResolvedValue({status:'cancelled'});
 render(<PlanningJobDetail id="plan" onClose={()=>{}}/>);await screen.findByText(/Attempt đã dispatch: Chưa có dữ liệu/);expect(screen.queryByRole('button',{name:'Yêu cầu retry planning job'})).not.toBeInTheDocument();
 fireEvent.change(screen.getByLabelText('Lý do thao tác planning'),{target:{value:'Dừng job cũ chưa xác định intent.'}});fireEvent.click(screen.getByRole('button',{name:'Yêu cầu hủy planning job'}));fireEvent.click(screen.getByRole('button',{name:'Xác nhận thao tác planning'}));
 await waitFor(()=>expect(api.controlPlanningJob).toHaveBeenCalledWith('plan',expect.objectContaining({action:'cancel',version:null})));expect(api.controlPlanningJob.mock.calls[0][1]).not.toHaveProperty('acknowledgeNewInference');
});
