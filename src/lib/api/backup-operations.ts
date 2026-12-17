import { request } from './client';
import { array, boolean, invalid, nullable, number, oneOf, record, string } from './parse';
export const BACKUP_HEALTH = ['healthy','stale','failed','unknown'] as const;
const integer=(raw:unknown,min=0,max=Number.MAX_SAFE_INTEGER)=>{const n=number(raw);return Number.isSafeInteger(n)&&n>=min&&n<=max?n:invalid();};
const date=(raw:unknown)=>{const value=string(raw);return /^\d{4}-\d{2}-\d{2}T.*Z$/.test(value)&&Number.isFinite(Date.parse(value))?value:invalid();};
const uuid=(raw:unknown)=>{const value=string(raw);return /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(value)?value:invalid();};
const hash=(raw:unknown)=>{const value=string(raw);return /^[a-f0-9]{64}$/.test(value)?value:invalid();};
const alertCodes=['BACKUP_STALE','BACKUP_LAST_ATTEMPT_FAILED','BACKUP_ATTEMPT_UNAVAILABLE','BACKUP_VERIFICATION_BUDGET','BACKUP_MISSING','BACKUP_INTEGRITY_FAILED','BACKUP_INSPECTOR_UNAVAILABLE'] as const;
export function parseBackupHistory(raw:unknown){
  const r=record(raw),m=record(r.monitor);
  return {total:integer(r.total),page:integer(r.page,1),pageSize:integer(r.pageSize,1,100),observedAt:date(r.observedAt),
    monitor:{enabled:boolean(m.enabled),running:boolean(m.running),intervalSeconds:integer(m.intervalSeconds,1,3600),lastScanAt:nullable(m.lastScanAt,date),errorCode:nullable(m.errorCode,string),scope:string(m.scope)},
    items:array(r.items,value=>{const row=record(value);return {id:uuid(row.id),sourceId:uuid(row.sourceId),sourceLabel:string(row.sourceLabel),configurationHash:hash(row.configurationHash),manifestHash:hash(row.manifestHash),observedAt:date(row.observedAt),
      health:oneOf(row.health,BACKUP_HEALTH),integrity:oneOf(row.integrity,['VERIFIED','FAILED','NOT VERIFIED'] as const),bundleCreatedAt:nullable(row.bundleCreatedAt,date),ageMs:nullable(row.ageMs,v=>integer(v)),maxAgeMs:integer(row.maxAgeMs,1),verifiedBytes:nullable(row.verifiedBytes,v=>integer(v)),sqlArtifactIncluded:nullable(row.sqlArtifactIncluded,boolean),
      sqlRestore:oneOf(row.sqlRestore,['NOT VERIFIED'] as const),offHostCopy:oneOf(row.offHostCopy,['NOT VERIFIED'] as const),acknowledgementCount:integer(row.acknowledgementCount),
      alerts:array(row.alerts,value=>{const a=record(value);return {code:oneOf(a.code,alertCodes),severity:oneOf(a.severity,['warning','error'] as const)};})};}),
  };
}
export type BackupHistory=ReturnType<typeof parseBackupHistory>;
export type BackupFilters={page:number;pageSize:number;health:string;search:string;sourceId:string};
export const getBackupHistory=(filters:BackupFilters,signal?:AbortSignal)=>{
  const query=new URLSearchParams();Object.entries(filters).forEach(([key,value])=>{if(value!=='')query.set(key,String(value));});
  return request('/admin/backup-operations/history?'+query,parseBackupHistory,{signal});
};
export type BackupAcknowledgement={requestId:string;observationId:string;reason:'investigating'|'maintenance'|'false_alarm'};
export const acknowledgeBackup=(body:BackupAcknowledgement)=>request('/admin/backup-operations/acknowledge',raw=>{
  const r=record(raw);if(r.changesHealth!==false)invalid();return {requestId:uuid(r.requestId),observationId:uuid(r.observationId),reason:oneOf(r.reason,['investigating','maintenance','false_alarm'] as const),changesHealth:false as const};
},{method:'POST',body});
