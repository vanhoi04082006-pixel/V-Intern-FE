import { fireEvent,render,screen,waitFor } from '@testing-library/react';
import { beforeEach,expect,it,vi } from 'vitest';
import { RepositoryAccessDetail } from './repository-access-detail';
const api=vi.hoisted(()=>({getRepositoryAccessDetail:vi.fn()}));vi.mock('@/lib/api/repository-access',()=>api);
const id='job-fixture';
beforeEach(()=>{vi.resetAllMocks();api.getRepositoryAccessDetail.mockImplementation(async(_id:string,_session:string|undefined,page:number)=>({job:{id,status:'retry',errorCode:'GITHUB_API_UNAVAILABLE',attempts:3},businessJob:{source:'repository_access_jobs',id},parentReplacementId:'replacement-fixture',attempts:{page,pageSize:25,total:56,items:[{id:'receipt-fixture',attempt:2,status:'interrupted',startedAt:null,completedAt:'2026-12-04T00:00:00Z',observedAt:'2026-12-04T00:00:00Z',legacyObservation:true,errorCode:'LEASE_EXPIRED',outcomeKind:null,nextAttemptAt:null,executionDurationMs:null}]}}));});
it('keeps legacy timestamps and duration unknown, explains ambiguous external outcomes and pages real history',async()=>{
 render(<RepositoryAccessDetail id={id} sessionId="session" onClose={()=>{}}/>);await screen.findByText('56 attempt đã ghi nhận · Trang 1/3');expect(screen.getByText('Quan sát legacy; không có bằng chứng về thời điểm bắt đầu.')).toBeInTheDocument();expect(screen.getByText(/Thời gian thực thi: Chưa đo/)).toBeInTheDocument();
 fireEvent.click(screen.getByRole('button',{name:'Attempt repository tiếp'}));await waitFor(()=>expect(api.getRepositoryAccessDetail).toHaveBeenLastCalledWith(id,'session',2,expect.any(AbortSignal)));
 expect(screen.queryByText(/leaseToken/)).not.toBeInTheDocument();expect(screen.getByText(/không chứng minh mutation ngoài hệ thống đã thất bại/)).toBeInTheDocument();
});
it('uses the signed-in owner route and clears private detail on a denied read',async()=>{
 api.getRepositoryAccessDetail.mockRejectedValue(Error('Forbidden'));render(<RepositoryAccessDetail id={id} onClose={()=>{}}/>);await screen.findByText('Không tải được lịch sử repository');expect(api.getRepositoryAccessDetail).toHaveBeenCalledWith(id,undefined,1,expect.any(AbortSignal));expect(screen.queryByText(/Business Job:/)).not.toBeInTheDocument();
});
it('uses the Admin-only SQL detail capability when opened from Operations Center',async()=>{
 render(<RepositoryAccessDetail id={id} admin onClose={()=>{}}/>);await screen.findByText('56 attempt đã ghi nhận · Trang 1/3');expect(api.getRepositoryAccessDetail).toHaveBeenCalledWith(id,undefined,1,expect.any(AbortSignal),'admin');
});
