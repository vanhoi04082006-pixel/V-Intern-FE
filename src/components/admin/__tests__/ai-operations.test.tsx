import { render,screen } from '@testing-library/react';
import { expect,it,vi } from 'vitest';
import { AiOperationsPanel } from '../ai-operations';
vi.mock('@/lib/api/ai-operations',()=>({getAiOperations:vi.fn(async()=>({windowDays:7,provider:{configured:true,credentialsPresent:true,name:'gemini',capabilityStatus:'not_runtime_verified'},executionMode:'off',requests:2,succeeded:1,failed:1,active:null,queued:null,staleLeases:null,p95Ms:null,unknownReservations:null,streaming:false}))}));
it('never labels a configured provider verified and does not invent zero for unavailable counters',async()=>{render(<AiOperationsPanel/>);expect(await screen.findByText('Chưa xác minh capability runtime')).toBeInTheDocument();expect(screen.getAllByText('Chưa có dữ liệu').length).toBeGreaterThan(0);expect(screen.getByRole('button',{name:'Cập nhật chỉ số AI'})).toBeEnabled();});
