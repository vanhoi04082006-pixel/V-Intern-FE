import { request } from './client';
import { array,nullable,number,record,string } from './parse';
export function getWorkflowJobs(filters:{source:string;id:string;status:string;page?:number},signal?:AbortSignal){
 const q=new URLSearchParams();for(const [key,value]of Object.entries(filters))if(String(value).trim())q.set(key,String(value).trim());
 return request('/admin/ai-operations/jobs'+(q.size?'?'+q.toString():''),raw=>{const r=record(raw);return {checkedAt:string(r.checkedAt),page:number(r.page),pageSize:number(r.pageSize),total:nullable(r.total,number),knownTotal:number(r.knownTotal),sources:array(r.sources,x=>{const s=record(x);return {source:string(s.source),status:string(s.status)};}),items:array(r.items,x=>{const j=record(x);return {id:string(j.id),source:string(j.source),entityId:nullable(j.entityId??null,string),status:string(j.status),createdAt:nullable(j.createdAt??null,string),errorCode:nullable(j.errorCode??null,string)};})};},{signal});
}
