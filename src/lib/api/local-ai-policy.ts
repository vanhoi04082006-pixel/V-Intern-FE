import { request } from './client';
import { array,boolean,number,record,string } from './parse';
export interface LocalAiPolicy {version:number;endpoint:string;model:string;modelMap:Record<string,string>;timeoutMs:number;contextTokens:number;maxOutputTokens:number;keepAliveSeconds:number;maxRetries:number}
function parsePolicy(raw:unknown):LocalAiPolicy {
 const p=record(raw),map=record(p.modelMap);
 return {version:number(p.version),endpoint:string(p.endpoint),model:string(p.model),modelMap:Object.fromEntries(Object.entries(map).map(([k,v])=>[k,string(v)])),timeoutMs:number(p.timeoutMs),contextTokens:number(p.contextTokens),maxOutputTokens:number(p.maxOutputTokens),keepAliveSeconds:number(p.keepAliveSeconds),maxRetries:number(p.maxRetries)};
}
export const getLocalAiPolicy=(signal?:AbortSignal)=>request('/admin/ai-operations/local/configuration',raw=>{const r=record(raw);return {policy:parsePolicy(r.policy),source:string(r.source),invalid:boolean(r.invalid),activeVersion:number(r.activeVersion),selectedProvider:string(r.selectedProvider),modelKeys:array(r.modelKeys,string)};},{signal});
export const saveLocalAiPolicy=(policy:LocalAiPolicy)=>request('/admin/ai-operations/local/configuration',raw=>{const r=record(raw);return {policy:parsePolicy(r.policy),appliesAfterRestart:boolean(r.appliesAfterRestart)};},{method:'POST',body:policy});
export const checkLocalAiPolicyModel=(policy:LocalAiPolicy)=>request('/admin/ai-operations/local/configuration/check',raw=>{const r=record(raw);return {model:string(r.model),capabilities:array(r.capabilities,string),documentImages:boolean(r.documentImages)};},{method:'POST',body:policy});
