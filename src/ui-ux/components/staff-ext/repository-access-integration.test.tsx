import { render,screen,waitFor } from '@testing-library/react';
import { beforeEach,expect,it,vi } from 'vitest';
import { RepoTab } from './instructor-operations';
import StudentGithub from '../student-ext/student-github';
const api=vi.hoisted(()=>({ownRepositoryAccess:vi.fn(),sessionRepositoryAccess:vi.fn(),retryRepositoryAccess:vi.fn(),getGithubStatus:vi.fn(),connectGithub:vi.fn(),disconnectGithub:vi.fn()}));
vi.mock('@/lib/api/repository-access',()=>api);
vi.mock('@/ui-ux/lib/api/github',()=>api);
vi.mock('@/ui-ux/lib/store',()=>({useApp:(select:(state:unknown)=>unknown)=>select({githubCallback:null,clearGithubCallback:()=>{}})}));
beforeEach(()=>{vi.clearAllMocks();const report={items:[],summary:[],total:0,page:1,pageSize:25,limit:25};api.ownRepositoryAccess.mockResolvedValue(report);api.sessionRepositoryAccess.mockResolvedValue(report);api.getGithubStatus.mockResolvedValue({connected:false,configured:false});});
it('uses the scoped domain report in the actual Instructor repository tab instead of a hardcoded retry revision',async()=>{
 render(<RepoTab sessionId="session-fixture"/>);expect(await screen.findByRole('region',{name:'Quyền GitHub sau bàn giao'})).toBeInTheDocument();
 await waitFor(()=>expect(api.sessionRepositoryAccess).toHaveBeenCalledWith('session-fixture',expect.any(AbortSignal),{page:1,pageSize:25,status:'',search:''}));expect(api.ownRepositoryAccess).not.toHaveBeenCalled();
});
it('renders Student reconciliation outcomes through the typed shared report without claiming rows are permission grants',async()=>{
 render(<StudentGithub/>);await screen.findByText('Chưa có lượt đối chiếu quyền sau bàn giao.');expect(api.ownRepositoryAccess).toHaveBeenCalledWith(expect.any(AbortSignal),{page:1,pageSize:25,status:'',search:''});
 expect(screen.queryByText(/Các kho bài nộp bạn được cấp quyền/)).not.toBeInTheDocument();expect(api.sessionRepositoryAccess).not.toHaveBeenCalled();
});
