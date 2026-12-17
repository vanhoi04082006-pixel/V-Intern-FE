import { expect,it } from 'vitest';
import { parsePlanningJob } from '../planning-jobs';
it('keeps unknown historical counts/timestamps null and rejects invented lifecycle/progress fields',()=>{
 const job={id:'plan',projectId:'project',sessionId:'session',createdById:'owner',status:'generating',createdAt:'2026-12-04T00:00:00Z',phase:null,attempts:null,version:null,availabilityChecks:null,startedAt:null,completedAt:null,deadlineAt:null,nextAttemptAt:null,heartbeatAt:null,leaseUntil:null,aiRunId:null,errorCode:null,originalIntentKnown:false,canCancel:true,canRetry:false};
 const raw={job,history:{stream:'events',page:1,pageSize:25,total:0,totals:{events:0,attempts:0,agents:0,aiRuns:0,inferenceReceipts:0},items:[]},scope:'Observed metadata'};
 expect(parsePlanningJob(raw).job).toMatchObject({attempts:null,startedAt:null,phase:null});
 expect(()=>parsePlanningJob({...raw,job:{...job,status:'inference_verified'}})).toThrow();
 expect(()=>parsePlanningJob({...raw,job:{...job,attempts:1.5}})).toThrow();
});
