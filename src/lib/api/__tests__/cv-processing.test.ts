import { expect,it } from 'vitest';
import { parseCv,parseCvProcessingDetail,parseCvReviewSignals } from '../cv-processing';

it('preserves SQL bigint timeline identifiers as strings after a persisted CV command',()=>{
 const page={items:[],total:0,page:1,pageSize:25};
 const raw={application:{id:'cv',roundId:'round',roundName:'Round',fullName:'Synthetic',email:'fixture@example.invalid',status:'queued',processingState:'queued',submittedAt:'2026-12-04T00:00:00Z',retryCount:1,workerAttempts:0,processingAttempt:0,version:'0x0000000000000001',canRetry:false,canCancel:true},businessJob:{source:'cv_applications',id:'cv'},links:{timeline:{...page,items:[{sequence:'9223372036854775807',kind:'admin_retry',status:'queued',occurredAt:'2026-12-04T00:00:00Z'}],total:1},domainEvents:page,agents:page,aiRuns:page,inferenceReceipts:page}};
 const parsed=parseCvProcessingDetail(raw);
 expect(parsed.links.timeline.items[0].sequence).toBe('9223372036854775807');
 expect(parsed.application.canCancel).toBe(true);
});
it('keeps review evidence unknown and refuses unsupported confidence or reason values',()=>{
 const signal={recommended:true,reasons:['missing_assessment'],score:null,threshold:60,rubricVersion:5,currentRubricVersion:5,factsConfidence:null,matchConfidence:.55};
 expect(parseCvReviewSignals(signal)).toMatchObject({recommended:true,score:null,matchConfidence:.55});
 expect(()=>parseCvReviewSignals({...signal,matchConfidence:5})).toThrow();
 expect(()=>parseCvReviewSignals({...signal,reasons:['approved_by_ai']})).toThrow();
});
it('preserves revision-scoped priority and rejects fractional or out-of-policy metadata',()=>{
 const row={id:'cv',roundId:'round',roundName:'Round',fullName:'Synthetic',email:'fixture@example.invalid',status:'queued',processingState:'queued',submittedAt:'2026-12-04T00:00:00Z',retryCount:0,workerAttempts:0,processingAttempt:0,version:'0x0000000000000001',revision:3,processingPriority:-10,canAdjustPriority:true};
 expect(parseCv(row)).toMatchObject({revision:3,processingPriority:-10,canAdjustPriority:true});
 for(const patch of [{revision:0},{revision:1.2},{processingPriority:11},{processingPriority:-11},{processingPriority:.2}])expect(()=>parseCv({...row,...patch})).toThrow();
});
