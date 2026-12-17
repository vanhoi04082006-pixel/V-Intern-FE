import {request} from './client';
import {array,boolean,invalid,nullable,number,oneOf,record,string} from './parse';
import {CODE_REVIEW_STATES} from './code-review-state';
export const REVIEW_JOB_STREAMS=['events','attempts','agents','aiRuns','inferenceReceipts'] as const;
export type ReviewJobStream=typeof REVIEW_JOB_STREAMS[number];
const integer=(raw:unknown)=>{const n=number(raw);return Number.isSafeInteger(n)&&n>=0?n:invalid();};
const date=(raw:unknown)=>{const s=string(raw);return Number.isFinite(Date.parse(s))?s:invalid();};
export function parseReviewJob(raw:unknown){
 const r=record(raw),j=record(r.job),h=record(r.history),totals=record(h.totals);
 return {job:{id:string(j.id),submissionId:string(j.submissionId),taskId:string(j.taskId),headSha:string(j.headSha),status:oneOf(j.status,CODE_REVIEW_STATES),requestedById:nullable(j.requestedById,string),
  phase:nullable(j.phase,v=>oneOf(v,['queued','claimed','collecting','grading','waiting_ai','running','completed','failed','cancelled','review_required'] as const)),attempts:nullable(j.attempts,integer),version:nullable(j.version,integer),availabilityChecks:nullable(j.availabilityChecks,integer),
  createdAt:date(j.createdAt),startedAt:nullable(j.startedAt,date),completedAt:nullable(j.completedAt,date),deadlineAt:nullable(j.deadlineAt,date),nextAttemptAt:nullable(j.nextAttemptAt,date),heartbeatAt:nullable(j.heartbeatAt,date),leaseUntil:nullable(j.leaseUntil,date),
  errorCode:nullable(j.errorCode,string),aiRunId:nullable(j.aiRunId,string),provider:nullable(j.provider,string),model:nullable(j.model,string),rubricVersion:string(j.rubricVersion),promptVersion:string(j.promptVersion),canRetry:boolean(j.canRetry),canCancel:boolean(j.canCancel)},
  history:{stream:oneOf(h.stream,REVIEW_JOB_STREAMS),page:integer(h.page),pageSize:integer(h.pageSize),total:integer(h.total),
   totals:Object.fromEntries(REVIEW_JOB_STREAMS.map(k=>[k,integer(totals[k])])) as Record<ReviewJobStream,number>,
   items:array(h.items,raw=>{const item=record(raw);return Object.fromEntries(['id','attemptId','actorId','eventType','errorCode','createdAt','attemptNumber','status','startedAt','completedAt','agentId','attempts','updatedAt','deadlineAt','executionId','feature','provider','model','requestId','aiRunId'].filter(k=>Object.hasOwn(item,k)).map(k=>{const value=item[k];if(value!==null&&typeof value!=='string'&&typeof value!=='number')invalid();return [k,value];})) as Record<string,string|number|null>;})},scope:string(r.scope)};
}
export type ReviewJobIntent={requestId:string;action:'retry'|'cancel';version:number|null;reason:string;acknowledgeNewExecution?:true};
export const getReviewJob=(id:string,stream:ReviewJobStream,page:number,signal?:AbortSignal)=>request('/admin/code-review-jobs/'+encodeURIComponent(id)+'?stream='+stream+'&page='+page+'&pageSize=25',parseReviewJob,{signal});
export const controlReviewJob=(id:string,body:ReviewJobIntent)=>request('/admin/code-review-jobs/'+encodeURIComponent(id)+'/control',raw=>{const r=record(raw);if(r.officialGradeChanged!==false)invalid();return {reviewId:string(r.reviewId),status:oneOf(r.status,['queued','cancelled'] as const),version:integer(r.version),officialGradeChanged:false as const};},{method:'POST',body});
