import { fireEvent,render,screen } from '@testing-library/react';
import { expect,it,vi } from 'vitest';
import { WorkflowJobs } from '../workflow-jobs';
import { getWorkflowJobs } from '@/lib/api/workflow-jobs';
vi.mock('../interview-evaluation-detail',()=>({InterviewEvaluationDetail:({id}:{id:string})=><section aria-label="Interview evaluation detail">{id}</section>}));
vi.mock('../interview-meeting-timeline',()=>({InterviewMeetingTimeline:({id}:{id:string})=><section aria-label="Meeting timeline">{id}</section>}));
vi.mock('@/lib/api/workflow-jobs',()=>({getWorkflowJobs:vi.fn(async()=>({checkedAt:'2026-12-04T00:00:00Z',total:1,knownTotal:1,page:1,pageSize:25,sources:[{source:'repository_access',status:'available'}],items:[{source:'repository_access',id:'repository-job',entityId:'replacement-id',status:'retry',createdAt:'2026-12-04T00:00:00Z',errorCode:'GITHUB_API_UNAVAILABLE'}]}))}));
vi.mock('@/components/participation/repository-access-detail',()=>({RepositoryAccessDetail:({id,admin}:{id:string;admin:boolean})=><section aria-label="Admin repository timeline">{id} · {admin?'Admin authority':'Owner authority'}</section>}));
it('opens repository business-attempt history through the Admin capability from the real paged registry',async()=>{
 render(<WorkflowJobs/>);fireEvent.click(await screen.findByRole('button',{name:'Timeline repository job repository-job'}));expect(screen.getByRole('region',{name:'Admin repository timeline'})).toHaveTextContent('repository-job · Admin authority');
});
it('opens the interview evaluation journal from its domain registry row',async()=>{
 vi.mocked(getWorkflowJobs).mockResolvedValueOnce({checkedAt:'2026-12-08T00:00:00Z',total:1,knownTotal:1,page:1,pageSize:25,sources:[{source:'interview_evaluation',status:'available'}],items:[{source:'interview_evaluation',id:'interview-job',entityId:'interview-job',status:'evaluation_failed',createdAt:'2026-12-08T00:00:00Z',errorCode:'AI_PROVIDER_TIMEOUT'}]});
 render(<WorkflowJobs/>);expect(screen.getByRole('combobox',{name:'Nguồn job nghiệp vụ'})).toBeInTheDocument();fireEvent.click(await screen.findByRole('button',{name:'Lịch sử chấm phỏng vấn interview-job'}));expect(screen.getByRole('region',{name:'Interview evaluation detail'})).toHaveTextContent('interview-job');
});

it('opens and closes the timeline for a live meeting before evaluation has started',async()=>{
 vi.mocked(getWorkflowJobs).mockResolvedValueOnce({checkedAt:'2026-12-15T00:00:00Z',total:1,knownTotal:1,page:1,pageSize:25,
  sources:[{source:'interview_meeting',status:'available'}],items:[{source:'interview_meeting',id:'session',entityId:'meeting',status:'active',createdAt:'2026-12-15T00:00:00Z',errorCode:null}]});
 render(<WorkflowJobs/>);
 fireEvent.click(await screen.findByRole('button',{name:'Lịch sử tín hiệu meeting session'}));
 expect(screen.getByRole('region',{name:'Meeting timeline'})).toHaveTextContent('session');
 fireEvent.click(screen.getByRole('button',{name:'Đóng lịch sử meeting'}));
 expect(screen.queryByRole('region',{name:'Meeting timeline'})).not.toBeInTheDocument();
});
