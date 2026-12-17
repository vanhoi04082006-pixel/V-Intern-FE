import { request } from './client';
import { array,boolean,nullable,number,record,string,oneOf,invalid } from './parse';

export interface CvFilters {page:number;pageSize:number;search:string;status:string;roundId:string;from:string;to:string}
const text=(value:unknown)=>nullable(value??null,string);
const integer=(value:unknown,min:number,max:number)=>{const n=number(value);return Number.isSafeInteger(n)&&n>=min&&n<=max?n:invalid();};
export function parseCvReviewSignals(raw:unknown){
 const r=record(raw),bounded=(value:unknown,min:number,max:number)=>nullable(value,v=>{const n=number(v);return n>=min&&n<=max?n:invalid();});
 return {recommended:boolean(r.recommended),reasons:array(r.reasons,v=>oneOf(v,['missing_assessment','near_threshold','low_facts_confidence','low_match_confidence','stale_rubric'] as const)),score:bounded(r.score,0,100),threshold:bounded(r.threshold,1,100),rubricVersion:bounded(r.rubricVersion,1,2147483647),currentRubricVersion:bounded(r.currentRubricVersion,1,2147483647),factsConfidence:bounded(r.factsConfidence,0,1),matchConfidence:bounded(r.matchConfidence,0,1)};
}
export function parseCv(raw:unknown){
 const r=record(raw);
 return {id:string(r.id),roundId:string(r.roundId),roundName:string(r.roundName),fullName:string(r.fullName),email:string(r.email),
  status:string(r.status),processingState:string(r.processingState),processingStage:text(r.processingStage),submittedAt:string(r.submittedAt),
  processingStartedAt:text(r.processingStartedAt),processingCompletedAt:text(r.processingCompletedAt),leaseUntil:text(r.leaseUntil),
  aiAgent:text(r.aiAgent),aiModel:text(r.aiModel),aiFeature:text(r.aiFeature),aiProvider:text(r.aiProvider),errorCode:text(r.errorCode),
  retryCount:number(r.retryCount),workerAttempts:number(r.workerAttempts),processingAttempt:number(r.processingAttempt),version:string(r.version),
  canRetry:r.canRetry===undefined?false:boolean(r.canRetry),canCancel:r.canCancel===undefined?false:boolean(r.canCancel),
  revision:r.revision===undefined?null:integer(r.revision,1,2147483647),processingPriority:r.processingPriority===undefined?null:integer(r.processingPriority,-10,10),
  canAdjustPriority:r.canAdjustPriority===undefined?false:boolean(r.canAdjustPriority),
  reviewSignals:r.reviewSignals===undefined||r.reviewSignals===null?null:parseCvReviewSignals(r.reviewSignals)};
}
export type CvRecord=ReturnType<typeof parseCv>;
export function getCvProcessing(filters:CvFilters,signal?:AbortSignal){
 const query=new URLSearchParams();for(const [key,value]of Object.entries(filters))if(value!=='')query.set(key,String(value));
 return request('/admin/cv-processing?'+query,raw=>{
  const r=record(raw),s=record(r.summary);
  return {items:array(r.items,parseCv),total:number(r.total),page:number(r.page),pageSize:number(r.pageSize),checkedAt:string(r.checkedAt),
   summary:{total:number(s.total),queued:number(s.queued),processing:number(s.processing),completed:number(s.completed),failed:number(s.failed),waitingForAi:number(s.waitingForAi),cancelled:number(s.cancelled),other:number(s.other)}};
 },{signal});
}
const parseHistory=(raw:unknown)=>{
 const r=record(raw);
 return {id:text(r.id),sequence:r.sequence===undefined?null:string(r.sequence),kind:text(r.kind),status:text(r.status),stage:text(r.stage),
  errorCode:text(r.errorCode),agentId:text(r.agentId),feature:text(r.feature),model:text(r.model),aiRunId:text(r.aiRunId),requestId:text(r.requestId),
  occurredAt:text(r.occurredAt??r.createdAt),workerAttempts:r.workerAttempts===undefined?null:number(r.workerAttempts),
  processingAttempt:r.processingAttempt===undefined?null:number(r.processingAttempt),processingPriority:r.processingPriority===undefined||r.processingPriority===null?null:integer(r.processingPriority,-10,10),message:text(r.message)};
};
function historyPage(raw:unknown){const r=record(raw);return {items:array(r.items,parseHistory),total:number(r.total),page:number(r.page),pageSize:number(r.pageSize)};}
export function parseCvProcessingDetail(raw:unknown){
  const r=record(raw),j=record(r.businessJob),links=record(r.links);
  return {application:parseCv(r.application),businessJob:{source:string(j.source),id:string(j.id)},
   links:{timeline:historyPage(links.timeline),domainEvents:historyPage(links.domainEvents),agents:historyPage(links.agents),aiRuns:historyPage(links.aiRuns),inferenceReceipts:historyPage(links.inferenceReceipts)}};
}
export function getCvProcessingDetail(id:string,page:number,signal?:AbortSignal){
 return request('/admin/cv-processing/'+encodeURIComponent(id)+'?page='+page,parseCvProcessingDetail,{signal});
}
export const commandCvProcessing=(id:string,action:'retry'|'cancel',intent:{requestId:string;version:string})=>
 request('/admin/cv-processing/'+encodeURIComponent(id)+'/'+action,raw=>{const r=record(raw);return {id:string(r.id),status:string(r.status)};},{method:'POST',body:intent});
export const prioritizeCvProcessing=(id:string,intent:{requestId:string;version:string;revision:number;priority:number})=>
 request('/admin/cv-processing/'+encodeURIComponent(id)+'/priority',raw=>{const r=record(raw);return {id:string(r.id),status:string(r.status),revision:integer(r.revision,1,2147483647),priority:integer(r.priority,-10,10)};},{method:'POST',body:intent});
