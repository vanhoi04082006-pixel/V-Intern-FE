import { request } from './client';
import { array,boolean,invalid,nullable,number,oneOf,record,string } from './parse';
export const PLANNING_STREAMS=['events','attempts','agents','aiRuns','inferenceReceipts'] as const;
export type PlanningStream=typeof PLANNING_STREAMS[number];
const integer=(raw:unknown)=>{const value=number(raw);return Number.isSafeInteger(value)&&value>=0?value:invalid();};
const date=(raw:unknown)=>{const value=string(raw);return Number.isFinite(Date.parse(value))?value:invalid();};
export function parsePlanningJob(raw:unknown){
 const r=record(raw),j=record(r.job),h=record(r.history),totals=record(h.totals);
 return {job:{id:string(j.id),projectId:string(j.projectId),sessionId:string(j.sessionId),createdById:string(j.createdById),status:oneOf(j.status,['generating','ready','failed','confirmed','cancelled'] as const),createdAt:date(j.createdAt),
  phase:nullable(j.phase,value=>oneOf(value,['queued','claimed','waiting_ai','running','ready','failed','cancelled','review_required'] as const)),attempts:nullable(j.attempts,integer),version:nullable(j.version,integer),availabilityChecks:nullable(j.availabilityChecks,integer),
  startedAt:nullable(j.startedAt,date),completedAt:nullable(j.completedAt,date),deadlineAt:nullable(j.deadlineAt,date),nextAttemptAt:nullable(j.nextAttemptAt,date),heartbeatAt:nullable(j.heartbeatAt,date),leaseUntil:nullable(j.leaseUntil,date),aiRunId:nullable(j.aiRunId,string),errorCode:nullable(j.errorCode,string),originalIntentKnown:boolean(j.originalIntentKnown),canCancel:boolean(j.canCancel),canRetry:boolean(j.canRetry)},
  history:{stream:oneOf(h.stream,PLANNING_STREAMS),page:integer(h.page),pageSize:integer(h.pageSize),total:integer(h.total),totals:Object.fromEntries(PLANNING_STREAMS.map(stream=>[stream,integer(totals[stream])])) as Record<PlanningStream,number>,
   items:array(h.items,raw=>{const item=record(raw);return Object.fromEntries(['id','attemptId','eventType','errorCode','actorId','relatedPlanId','createdAt','attemptNumber','status','startedAt','completedAt','aiRunId','agentId','attempts','updatedAt','deadlineAt','executionId','feature','provider','model','requestId'].filter(key=>Object.hasOwn(item,key)).map(key=>{const value=item[key];if(value!==null&&typeof value!=='string'&&typeof value!=='number')invalid();return [key,value];})) as Record<string,string|number|null>;})},scope:string(r.scope)};
}
export type PlanningJobDetail=ReturnType<typeof parsePlanningJob>;
export type PlanningIntent={action:'cancel'|'retry';requestId:string;version:number|null;reason:string;acknowledgeNewInference?:true};
export const getPlanningJob=(id:string,stream:PlanningStream,page:number,signal?:AbortSignal)=>request('/admin/planning-jobs/'+encodeURIComponent(id)+'?stream='+stream+'&page='+page+'&pageSize=25',parsePlanningJob,{signal});
export const controlPlanningJob=(id:string,body:PlanningIntent)=>request('/admin/planning-jobs/'+encodeURIComponent(id)+'/control',raw=>{const r=record(raw);if(r.automaticPublishPerformed!==false)invalid();return {planId:string(r.planId),status:oneOf(r.status,['cancelled','generating'] as const),phase:oneOf(r.phase,['cancelled','queued'] as const),version:integer(r.version),automaticPublishPerformed:false as const};},{method:'POST',body});
