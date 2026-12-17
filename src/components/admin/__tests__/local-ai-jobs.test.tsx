import { fireEvent,render,screen,waitFor } from '@testing-library/react';
import { beforeEach,expect,it,vi } from 'vitest';
import { LocalAiJobs } from '../local-ai-jobs';
const api=vi.hoisted(()=>({getLocalAiJobs:vi.fn(),prioritizeLocalAi:vi.fn(),cancelLocalAi:vi.fn(),releaseLocalAiHold:vi.fn()}));
vi.mock('@/lib/api/local-ai',()=>api);
const queued='00000000-0000-4000-8000-000000000001',held='00000000-0000-4000-8000-000000000002';
beforeEach(()=>{
 vi.clearAllMocks();
 api.getLocalAiJobs.mockResolvedValue({items:[{id:queued,status:'QUEUED',model:'fixture:local',feature:'cv-analysis',agentId:'cv-analyst',priority:0,capacityHeld:false,createdAt:'2026-12-03T00:00:00Z',startedAt:null,completedAt:null,errorCode:null},{id:held,status:'FAILED',model:'fixture:local',feature:'cv-analysis',agentId:null,priority:0,capacityHeld:true,createdAt:'2026-12-03T00:00:00Z',startedAt:null,completedAt:null,errorCode:'LEASE_OUTCOME_UNKNOWN'}],offset:0,nextOffset:30,limit:30});
 api.prioritizeLocalAi.mockResolvedValue({});api.releaseLocalAiHold.mockResolvedValue({});
});
it('filters by model/Agent and pages the bounded operational window',async()=>{
 render(<LocalAiJobs version={7} onChanged={vi.fn()}/>);
 await screen.findByText('LEASE_OUTCOME_UNKNOWN');
 fireEvent.change(screen.getByLabelText('Model'),{target:{value:'fixture:small'}});
 fireEvent.change(screen.getByLabelText('Agent'),{target:{value:'cv-analyst'}});
 fireEvent.click(screen.getByRole('button',{name:'Lọc lượt inference'}));
 await waitFor(()=>expect(api.getLocalAiJobs).toHaveBeenLastCalledWith(expect.objectContaining({model:'fixture:small',agentId:'cv-analyst',offset:0}),expect.any(AbortSignal)));
 fireEvent.click(screen.getByRole('button',{name:'Trang tiếp'}));
 await waitFor(()=>expect(api.getLocalAiJobs).toHaveBeenLastCalledWith(expect.objectContaining({model:'fixture:small',offset:30}),expect.any(AbortSignal)));
});
it('saves a queued priority and requires confirmation before releasing unknown capacity',async()=>{
 const changed=vi.fn();render(<LocalAiJobs version={7} onChanged={changed}/>);
 await screen.findByText('LEASE_OUTCOME_UNKNOWN');
 fireEvent.change(screen.getByLabelText('Ưu tiên job '+queued),{target:{value:'4'}});
 fireEvent.click(screen.getByRole('button',{name:'Lưu ưu tiên '+queued}));
 await waitFor(()=>expect(api.prioritizeLocalAi).toHaveBeenCalledWith(queued,7,4));
 expect(changed).toHaveBeenCalled();
 const release=screen.getByRole('button',{name:'Giải phóng reservation '+held});expect(release).toBeDisabled();
 fireEvent.click(screen.getByRole('checkbox',{name:new RegExp(held)}));await waitFor(()=>expect(release).toBeEnabled());fireEvent.click(release);
 await waitFor(()=>expect(api.releaseLocalAiHold).toHaveBeenCalledWith(held,7));
});
