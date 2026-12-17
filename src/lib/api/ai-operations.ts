import { request } from './client';
import { boolean,nullable,number,oneOf,record,string } from './parse';
export function parseAiOperations(raw:unknown){
 const r=record(raw),p=record(r.provider),runs=record(r.runs),agents=record(r.agents),latency=record(r.latency),budget=record(r.budget);
 const count=(v:unknown)=>v===undefined||v===null?null:number(v);
 return {windowDays:number(r.windowDays),provider:{configured:boolean(p.configured),credentialsPresent:boolean(p.credentialsPresent),credentialsRequired:p.credentialsRequired!==false,simulated:p.simulated===true,name:nullable(p.name,string),capabilityStatus:oneOf(p.capabilityStatus,['not_runtime_verified'] as const)},
  executionMode:oneOf(r.executionMode,['off','shadow','enforce'] as const),requests:count(runs.requests),succeeded:count(runs.succeeded),failed:count(runs.failed),active:count(agents.active),queued:count(agents.queued),staleLeases:count(agents.staleLeases),p95Ms:count(latency.p95Ms),
  budgetStatus:string(budget.status),unknownReservations:count(budget.unknownReservations),streaming:boolean(r.streaming)};
}
export type AiOperations=ReturnType<typeof parseAiOperations>;
export const getAiOperations=(signal?:AbortSignal)=>request('/admin/ai-operations',parseAiOperations,{signal});
