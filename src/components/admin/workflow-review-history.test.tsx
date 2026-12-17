import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { WorkflowJobs } from './workflow-jobs';
const api=vi.hoisted(()=>({get:vi.fn()}));
vi.mock('@/lib/api/workflow-jobs',()=>({getWorkflowJobs:api.get}));
vi.mock('./code-review-history',()=>({CodeReviewHistory:({submissionId,onClose}:{submissionId:string;onClose:()=>void})=><section>Authorized submission history: {submissionId}<button onClick={onClose}>Close fixture history</button></section>}));
it('opens review history using the related submission identity and closes it independently of the registry',async()=>{
 api.get.mockResolvedValue({checkedAt:'2026-12-04T00:00:00Z',total:1,knownTotal:1,page:1,pageSize:25,sources:[{source:'review',status:'available',total:1}],
  items:[{source:'review',id:'review-id',entityId:'submission-id',status:'failed',errorCode:'AI_PROVIDER_TIMEOUT'}]});
 render(<WorkflowJobs/>);fireEvent.click(await screen.findByRole('button',{name:'Lịch sử review review-id'}));
 expect(screen.getByText('Authorized submission history: submission-id')).toBeInTheDocument();
 fireEvent.click(screen.getByRole('button',{name:'Close fixture history'}));expect(screen.queryByText('Authorized submission history: submission-id')).not.toBeInTheDocument();
 expect(screen.getByRole('button',{name:'Lịch sử review review-id'})).toBeInTheDocument();
});
