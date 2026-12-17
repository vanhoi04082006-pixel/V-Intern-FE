import { fireEvent,render,screen,waitFor } from '@testing-library/react';
import { beforeEach,expect,it,vi } from 'vitest';
import { CvProcessingDetail } from '../cv-processing-detail';
const api=vi.hoisted(()=>({getCvProcessingDetail:vi.fn(),prioritizeCvProcessing:vi.fn(),commandCvProcessing:vi.fn()}));
vi.mock('@/lib/api/cv-processing',()=>api);
const id='00000000-0000-4000-8000-000000000001',version='0x0000000000000001';
const page={items:[],total:0,page:1,pageSize:25};
beforeEach(()=>{vi.resetAllMocks();api.getCvProcessingDetail.mockResolvedValue({application:{id,fullName:'Priority fixture',processingState:'queued',processingPriority:0,revision:3,version,canRetry:false,canCancel:true,canAdjustPriority:true},businessJob:{source:'cv_applications',id},links:{timeline:page,domainEvents:page,agents:page,aiRuns:page,inferenceReceipts:page}});});
it('confirms a bounded priority against the displayed revision and preserves command ID after network failure',async()=>{
 api.prioritizeCvProcessing.mockRejectedValueOnce(Error('Network interruption')).mockResolvedValueOnce({id,priority:5,revision:3});
 render(<CvProcessingDetail id={id} onClose={()=>{}} onChanged={()=>{}}/>);
 const input=await screen.findByLabelText('Độ ưu tiên xử lý CV mới');fireEvent.change(input,{target:{value:'11'}});expect(screen.getByRole('button',{name:'Yêu cầu đổi ưu tiên CV'})).toBeDisabled();
 fireEvent.change(input,{target:{value:'5'}});fireEvent.click(screen.getByRole('button',{name:'Yêu cầu đổi ưu tiên CV'}));expect(api.prioritizeCvProcessing).not.toHaveBeenCalled();
 fireEvent.click(screen.getByRole('button',{name:'Xác nhận ưu tiên CV'}));await screen.findByRole('button',{name:'Gửi lại cùng lệnh'});const first=api.prioritizeCvProcessing.mock.calls[0];
 expect(first).toEqual([id,{requestId:expect.any(String),version,revision:3,priority:5}]);fireEvent.click(screen.getByRole('button',{name:'Gửi lại cùng lệnh'}));await waitFor(()=>expect(api.prioritizeCvProcessing).toHaveBeenCalledTimes(2));expect(api.prioritizeCvProcessing.mock.calls[1]).toEqual(first);expect(api.commandCvProcessing).not.toHaveBeenCalled();
});
it('does not expose priority controls for a leased or terminal CV',async()=>{
 const data=await api.getCvProcessingDetail();data.application.canAdjustPriority=false;data.application.processingState='analyzing';api.getCvProcessingDetail.mockResolvedValue(data);
 render(<CvProcessingDetail id={id} onClose={()=>{}} onChanged={()=>{}}/>);await screen.findByText('Business Job: cv_applications / '+id);expect(screen.queryByRole('button',{name:'Yêu cầu đổi ưu tiên CV'})).not.toBeInTheDocument();
});
