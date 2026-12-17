import { render,screen } from '@testing-library/react';
import { expect,it } from 'vitest';
import { PlanProcessingStatus } from '../plan-processing-status';
import { parsePlanProcessing } from '@/lib/api/plan-processing';
const waiting={phase:'waiting_ai',attempts:0,startedAt:null,completedAt:null,deadlineAt:'2026-12-04T12:00:00Z',nextAttemptAt:'2026-12-04T11:01:00Z',queuePaused:false};
it('shows persisted availability waiting with no invented progress or execution attempts',()=>{
 render(<PlanProcessingStatus processing={parsePlanProcessing(waiting)}/>);expect(screen.getByText('Đang chờ AI khả dụng')).toBeInTheDocument();expect(screen.getByText(/Attempt đã dispatch: 0\/3 · Bắt đầu: Chưa ghi nhận/)).toBeInTheDocument();expect(screen.getByRole('status')).not.toHaveTextContent('%');
});
it('explains an operator pause independently of inference execution',()=>{
 render(<PlanProcessingStatus processing={parsePlanProcessing({...waiting,phase:'queued',queuePaused:true})}/>);expect(screen.getByText(/Hàng đợi đang tạm dừng nhận việc mới/)).toBeInTheDocument();
});
it('keeps absent historical processing metadata unknown and validates actual counters/states',()=>{
 expect(parsePlanProcessing(undefined)).toBeNull();expect(parsePlanProcessing(null)).toBeNull();expect(()=>parsePlanProcessing({...waiting,attempts:99})).toThrow();expect(()=>parsePlanProcessing({...waiting,phase:'quality_verified'})).toThrow();
 const {container}=render(<PlanProcessingStatus processing={null}/>);expect(container).toBeEmptyDOMElement();
});
