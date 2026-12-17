import {expect,it} from 'vitest';
import {parseReviewJob} from './code-review-jobs';
const raw={job:{id:'review',submissionId:'submission',taskId:'task',headSha:'a'.repeat(40),status:'queued',requestedById:'student',phase:'queued',attempts:0,version:1,availabilityChecks:0,
 createdAt:'2026-12-05T00:00:00Z',startedAt:null,completedAt:null,deadlineAt:null,nextAttemptAt:null,heartbeatAt:null,leaseUntil:null,errorCode:null,aiRunId:null,provider:null,model:null,rubricVersion:'v1',promptVersion:'v5',canCancel:true,canRetry:false},
 history:{stream:'events',page:1,pageSize:25,total:1,totals:{events:1,attempts:0,agents:0,aiRuns:0,inferenceReceipts:0},items:[{id:'event',eventType:'queued',actorId:'student',createdAt:'2026-12-05T00:00:00Z'}]},scope:'SQL metadata'};
it('parses persisted metadata while omitting private leases and payloads',()=>{
 const r=parseReviewJob({...raw,job:{...raw.job,leaseId:'PRIVATE_CANARY'},history:{...raw.history,items:[{...raw.history.items[0],evidenceJson:'PRIVATE_CANARY'}]}});
 expect(r.job).toMatchObject({phase:'queued',attempts:0,startedAt:null});expect(JSON.stringify(r)).not.toContain('PRIVATE_CANARY');
});
it('preserves unknown legacy counts and rejects malformed metadata',()=>{
 expect(parseReviewJob({...raw,job:{...raw.job,phase:null,attempts:null,version:null,availabilityChecks:null}}).job.attempts).toBeNull();
 for(const field of [{attempts:-1},{createdAt:'invalid'},{status:'invented'},{canCancel:1}])expect(()=>parseReviewJob({...raw,job:{...raw.job,...field}})).toThrow();
});
