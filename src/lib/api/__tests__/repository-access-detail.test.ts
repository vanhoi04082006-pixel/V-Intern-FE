import { expect,it } from 'vitest';
import { parseRepositoryAccessDetail } from '../repository-access';
it('retains explicit unknown legacy history values and refuses an invented execution state',()=>{
 const raw={job:{id:'job',sessionId:'session',status:'retry',errorCode:null,attempts:2,createdAt:'2026-12-04T00:00:00Z',updatedAt:'2026-12-04T00:00:00Z',nextAttemptAt:'2026-12-04T00:00:00Z'},businessJob:{source:'repository_access_jobs',id:'job'},parentReplacementId:'replacement',historyScope:'Observed receipts',inferenceScope:'No direct inference',attempts:{total:1,page:1,pageSize:25,items:[{id:'receipt',attempt:1,status:'interrupted',startedAt:null,completedAt:'2026-12-04T00:00:00Z',observedAt:'2026-12-04T00:00:00Z',legacyObservation:true,errorCode:'LEASE_EXPIRED',outcomeKind:null,nextAttemptAt:null,executionDurationMs:null}]}};
 expect(parseRepositoryAccessDetail(raw).attempts.items[0]).toMatchObject({startedAt:null,executionDurationMs:null,legacyObservation:true});
 raw.attempts.items[0].status='assumed_success';expect(()=>parseRepositoryAccessDetail(raw)).toThrow();
});
