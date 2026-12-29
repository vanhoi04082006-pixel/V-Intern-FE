import { fireEvent,render,screen,waitFor } from '@testing-library/react';
import { beforeEach,expect,it,vi } from 'vitest';
import { CvProcessingMonitor } from '../cv-processing-monitor';
import { CvProcessingDetail } from '../cv-processing-detail';
const api=vi.hoisted(()=>({getCvProcessing:vi.fn(),getCvProcessingDetail:vi.fn(),commandCvProcessing:vi.fn()}));
vi.mock('@/lib/api/cv-processing',()=>api);
const id='00000000-0000-4000-8000-000000000001';
const row={id,fullName:'Ứng viên kiểm thử',email:'fixture@example.invalid',roundId:id,roundName:'Đợt thử',status:'failed',processingState:'failed',processingStage:'cv_analysis',submittedAt:'2026-12-04T01:00:00Z',processingStartedAt:null,processingCompletedAt:null,aiAgent:'cv-analyst',aiModel:'fixture:local',aiFeature:'cv-analysis',errorCode:'AI_PROVIDER_TIMEOUT',retryCount:2,workerAttempts:3,processingAttempt:3,version:'0x0000000000000001',canRetry:true,canCancel:true};
const page={items:[],total:0,page:1,pageSize:25};
beforeEach(()=>{
 vi.clearAllMocks();
 api.getCvProcessing.mockResolvedValue({items:[row],total:76,page:1,pageSize:25,summary:{total:376,queued:10,processing:5,completed:300,failed:1,waitingForAi:50,cancelled:3,other:7},checkedAt:'2026-12-04T01:00:00Z'});
 api.getCvProcessingDetail.mockResolvedValue({application:row,businessJob:{source:'cv_applications',id},links:{timeline:{...page,items:[{sequence:'1',kind:'retry_scheduled',stage:'retry_wait',status:'analyzing',workerAttempts:2,processingAttempt:2,errorCode:'AI_PROVIDER_TIMEOUT',occurredAt:'2026-12-04T01:00:00Z'}],total:51},domainEvents:page,agents:page,aiRuns:page,inferenceReceipts:page}});
 api.commandCvProcessing.mockResolvedValue({id,status:'queued'});
});
it('quick filters failures and retries through Backend pagination', async()=>{
 render(<CvProcessingMonitor/>);
 fireEvent.click(screen.getByRole('button',{name:'Lỗi xử lý'}));
 await waitFor(()=>expect(api.getCvProcessing).toHaveBeenLastCalledWith(expect.objectContaining({status:'failed',page:1,pageSize:25}),expect.any(AbortSignal)));
 fireEvent.click(screen.getByRole('button',{name:'Chờ thử lại'}));
 expect(screen.getByRole('button',{name:'Chờ thử lại'})).toHaveAttribute('aria-pressed','true');
 await waitFor(()=>expect(api.getCvProcessing).toHaveBeenLastCalledWith(expect.objectContaining({status:'retry_wait',page:1}),expect.any(AbortSignal)));
});
it('loads whole SQL totals, searches and pages at the backend, and links to a new detail tab',async()=>{
 render(<CvProcessingMonitor/>);
 await screen.findByText('Ứng viên kiểm thử');
 expect(screen.getByText('376')).toBeInTheDocument();
 fireEvent.change(screen.getByLabelText('Tìm CV / tên / email'),{target:{value:'tìm thật'}});
 fireEvent.click(screen.getByRole('button',{name:'Lọc CV'}));
 await waitFor(()=>expect(api.getCvProcessing).toHaveBeenLastCalledWith(expect.objectContaining({search:'tìm thật',page:1}),expect.any(AbortSignal)));
 fireEvent.click(screen.getByRole('button',{name:'Trang CV tiếp'}));
 await waitFor(()=>expect(api.getCvProcessing).toHaveBeenLastCalledWith(expect.objectContaining({page:2}),expect.any(AbortSignal)));
 await screen.findByText('Ứng viên kiểm thử');
 const link=screen.getByRole('link',{name:'Chi tiết CV của Ứng viên kiểm thử (tab mới)'});
 expect(link).toHaveAttribute('href','/admin/cv-monitor/'+id);
 expect(link).toHaveAttribute('target','_blank');
 expect(api.getCvProcessingDetail).not.toHaveBeenCalled();
});
it('opens persisted history directly and pages through it',async()=>{
 render(<CvProcessingDetail id={id}/>);
 await screen.findByText('Business Job: cv_applications / '+id);
 expect(screen.getByText('Đã lên lịch xử lý lại')).toBeVisible();
 fireEvent.click(screen.getByRole('button',{name:'Lịch sử tiếp'}));
 await waitFor(()=>expect(api.getCvProcessingDetail).toHaveBeenLastCalledWith(id,2,expect.any(AbortSignal)));
});
it('requires explicit confirmation and preserves the command UUID after an unknown HTTP outcome',async()=>{
 api.commandCvProcessing.mockRejectedValueOnce(new Error('Mất kết nối'));
 render(<CvProcessingDetail id={id}/>);
 fireEvent.click(await screen.findByRole('button',{name:'Yêu cầu xử lý lại CV'}));
 expect(api.commandCvProcessing).not.toHaveBeenCalled();
 fireEvent.click(screen.getByRole('button',{name:'Xác nhận xử lý lại'}));
 await screen.findByRole('button',{name:'Gửi lại cùng lệnh'});
 const first=api.commandCvProcessing.mock.calls[0];
 fireEvent.click(screen.getByRole('button',{name:'Gửi lại cùng lệnh'}));
 await waitFor(()=>expect(api.commandCvProcessing).toHaveBeenCalledTimes(2));
 expect(api.commandCvProcessing.mock.calls[1]).toEqual(first);
 expect(first).toEqual([id,'retry',{requestId:expect.any(String),version:row.version}]);
});
it('shows permission failure without candidate data or action controls',async()=>{
 api.getCvProcessing.mockRejectedValue(new Error('Không có quyền'));
 render(<CvProcessingMonitor/>);
 await screen.findByText('Không tải được CV');
 expect(screen.queryByText('Ứng viên kiểm thử')).not.toBeInTheDocument();
 expect(screen.queryByRole('button',{name:'Yêu cầu xử lý lại CV'})).not.toBeInTheDocument();
});
it('shows actual review cues without inventing approval, changing a score or issuing a business mutation',async()=>{
 const data=await api.getCvProcessingDetail();data.application={...row,reviewSignals:{recommended:true,reasons:['near_threshold','low_facts_confidence'],score:59,threshold:60,rubricVersion:5,currentRubricVersion:5,factsConfidence:.55,matchConfidence:null}};
 api.getCvProcessingDetail.mockResolvedValue(data);
 render(<CvProcessingDetail id={id}/>);
 expect(await screen.findByRole('region',{name:'CV cần người có chuyên môn xem xét'})).toHaveTextContent('Điểm CV: 59');
 expect(screen.getByText(/không xác nhận hồ sơ đã được human review/)).toBeVisible();
 expect(api.commandCvProcessing).not.toHaveBeenCalled();
});
