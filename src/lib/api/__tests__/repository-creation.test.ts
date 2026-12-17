import { expect,it } from 'vitest';
import { parseRepositoryCreation } from '../repository-creation';
it('preserves unknown repository identity/history timestamps and rejects invented creation states',()=>{
 const raw={repository:{sessionId:'session',ownerLogin:'fixture',repoName:'synthetic',repoId:null,status:'failed',creationState:'legacy_unknown',creationRetryCount:0,nextCreationAttemptAt:null,updatedAt:'2026-12-04T00:00:00Z',version:'0x0000000000000001',errorCode:null,canAuthorize:true,busy:false},attempts:{total:0,page:1,pageSize:25,items:[]},historyScope:'Unknown legacy history',resolutionScope:'No automatic POST'};
 expect(parseRepositoryCreation(raw).repository).toMatchObject({repoId:null,creationState:'legacy_unknown',nextCreationAttemptAt:null});raw.repository.creationState='safe_to_replay';expect(()=>parseRepositoryCreation(raw)).toThrow();
});
