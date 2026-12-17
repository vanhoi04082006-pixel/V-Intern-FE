import { request } from './client';
import { array,boolean,invalid,nullable,number,oneOf,record,string } from './parse';
import {parseLocalResources} from './local-resource-metrics';
import {parseOperationsAlerts} from './operations-alerts';
export function parseLocalAi(raw:unknown){
 const r=record(raw),host=record(r.host),http=record(host.http),control=r.control?record(r.control):null;
 const count=(v:unknown)=>nullable(v??null,number);
 const gpu=host.gpu==null?null:record(host.gpu);
 const cardinality=(value:unknown)=>{const n=number(value);return Number.isSafeInteger(n)&&n>=0?n:invalid();};
 const online= http.onlineUsers==null?null:record(http.onlineUsers);
 const onlineActivity=online?{estimate:nullable(online.estimate,cardinality),trackedLowerBound:cardinality(online.trackedLowerBound),saturated:boolean(online.saturated),scope:oneOf(online.scope,['api_process'] as const),windowMs:cardinality(online.windowMs),observedForMs:number(online.observedForMs)}:null;
 const httpErrorRate=count(http.errorRate);if(httpErrorRate!==null&&(httpErrorRate<0||httpErrorRate>1))invalid();
 if(onlineActivity&&(onlineActivity.windowMs<1000||onlineActivity.windowMs>3600000||onlineActivity.observedForMs<0||onlineActivity.observedForMs>onlineActivity.windowMs||onlineActivity.saturated&&onlineActivity.estimate!==null||!onlineActivity.saturated&&onlineActivity.estimate!==onlineActivity.trackedLowerBound))invalid();
 return {enabled:boolean(r.enabled),runtime:string(r.runtime),checkedAt:nullable(r.checkedAt??null,string),alerts:parseOperationsAlerts(r.alerts),
  models:nullable(r.availableModels??null,v=>array(v,x=>{const m=record(x);return {name:nullable(m.name,string),sizeBytes:count(m.sizeBytes)};})),
  loaded:nullable(r.loadedModels??null,v=>array(v,x=>{const m=record(x);return {name:nullable(m.name,string),vramBytes:count(m.vramBytes)};})),
  jobs:nullable(r.jobs??null,v=>array(v,x=>{const j=record(x);return {status:string(j.status),count:number(j.count),heldReservations:count(j.heldReservations)};})),
  recent:r.recent?array(r.recent,x=>{const j=record(x);return {id:string(j.id),feature:string(j.feature),model:string(j.model),status:string(j.status),errorCode:nullable(j.errorCode??null,string),capacityHeld:boolean(j.capacityHeld)};}):[],
  control:control?{paused:boolean(control.paused),version:number(control.version),globalLimit:number(control.globalLimit),modelLimit:control.modelLimit===undefined?null:number(control.modelLimit),featureLimit:control.featureLimit===undefined?null:number(control.featureLimit),queueLimit:number(control.queueLimit)}:null,
  host:{...parseLocalResources(host),ramTotalBytes:number(host.ramTotalBytes),ramFreeBytes:number(host.ramFreeBytes),apiRssBytes:number(host.apiRssBytes),cpuPercent:count(host.cpuPercent),onlineUsers:count(host.onlineUsers),onlineActivity,activeConnections:nullable(http.activeConnections??null,cardinality),gpuPercent:count(host.gpuPercent),vramUsedBytes:count(host.vramUsedBytes),vramTotalBytes:count(host.vramTotalBytes),gpu:gpu?{status:oneOf(gpu.status,['available','not_configured','unavailable'] as const),source:nullable(gpu.source,string),sampledAt:nullable(gpu.sampledAt,string),errorCode:nullable(gpu.errorCode,string)}:null,activeRequests:number(http.activeRequests),rps:number(http.requestsPerSecondSinceStart),httpErrorRate,p50Ms:count(http.p50Ms),p95Ms:count(http.p95Ms),p99Ms:count(http.p99Ms)}};
}
export const getLocalAi=(signal?:AbortSignal)=>request('/admin/ai-operations/local',parseLocalAi,{signal});
export interface LocalAiJobFilters { id?:string;status?:string;model?:string;agentId?:string;feature?:string;offset?:number }
export const getLocalAiJobs=(filters:LocalAiJobFilters,signal?:AbortSignal)=>{
 const query=new URLSearchParams();for(const [key,value] of Object.entries(filters))if(value!==undefined&&value!=='')query.set(key,String(value));
 return request('/admin/ai-operations/local/jobs?'+query,raw=>{const r=record(raw);return {offset:number(r.offset),limit:number(r.limit),nextOffset:nullable(r.nextOffset,number),items:array(r.items,raw=>{const j=record(raw);return {id:string(j.id),agentId:nullable(j.agentId??null,string),feature:string(j.feature),model:string(j.model),status:string(j.status),priority:number(j.priority),capacityHeld:boolean(j.capacityHeld),errorCode:nullable(j.errorCode??null,string),createdAt:string(j.createdAt),startedAt:nullable(j.startedAt??null,string),completedAt:nullable(j.completedAt??null,string)};})};},{signal});
};
export const prioritizeLocalAi=(jobId:string,version:number,priority:number)=>request('/admin/ai-operations/local/control',record,{method:'POST',body:{action:'priority',jobId,version,priority}});
export const changeLocalAi=(action:'pause'|'resume',version:number)=>request('/admin/ai-operations/local/control',record,{method:'POST',body:{action,version}});
export const setLocalAiLimits=(version:number,limits:{globalLimit:number;modelLimit:number;featureLimit:number;queueLimit:number})=>request('/admin/ai-operations/local/control',record,{method:'POST',body:{action:'limits',version,...limits}});
export const cancelLocalAi=(jobId:string,version:number)=>request('/admin/ai-operations/local/control',record,{method:'POST',body:{action:'cancel',jobId,version}});
export const releaseLocalAiHold=(jobId:string,version:number)=>request('/admin/ai-operations/local/control',record,{method:'POST',body:{action:'release_hold',jobId,version,confirmProviderStopped:true}});
export const testLocalAi=()=>request('/admin/ai-operations/local/test',raw=>{const r=record(raw);return {ok:boolean(r.ok),simulated:boolean(r.simulated),runId:string(r.runId),latencyMs:number(r.latencyMs)};},{method:'POST'});
