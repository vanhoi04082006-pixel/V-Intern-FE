import { request } from "./client";
import * as p from "./parse";
const statuses = [
  "pending",
  "leased",
  "retry",
  "waiting_user",
  "done",
  "failed",
  "review_required",
] as const;
function parseJob(value: unknown) {
  const v = p.record(value);
  return {
    id: p.string(v.id),
    sessionId: p.string(v.sessionId),
    status: p.oneOf(v.status, statuses),
    displayStatus: p.oneOf(v.displayStatus, statuses),
    errorCode: p.nullable(v.errorCode, p.string),
    attempts: p.number(v.attempts),
    updatedAt: p.string(v.updatedAt),
    nextAttemptAt: p.string(v.nextAttemptAt),
    revision: p.string(v.revision),
    displayName: p.string(v.displayName),
    sessionName: p.string(v.sessionName),
    projectName: p.string(v.projectName),
    role: p.oneOf(v.role, ["departing", "joining"]),
    outcome: p.nullable(v.outcome, p.string),
    repositoryUrl: p.nullable(v.repositoryUrl, (raw) => {
      const href = p.string(raw);
      return /^https:\/\/github\.com\/[^/?#]+\/[^/?#]+$/.test(href)
        ? href
        : p.invalid();
    }),
    retryAllowed: p.boolean(v.retryAllowed),
  };
}
function parseReport(value: unknown) {
  const v = p.record(value);
  return {
    items: p.array(v.items, parseJob),
    summary: p.array(v.summary, (raw) => {
      const s = p.record(raw);
      return { status: p.oneOf(s.status, statuses), total: p.number(s.total) };
    }),
    limit: p.number(v.limit),
    total:p.nullable(v.total??null,p.number),page:v.page===undefined?1:p.number(v.page),pageSize:v.pageSize===undefined?p.number(v.limit):p.number(v.pageSize),
  };
}
export type RepositoryAccessItem = ReturnType<typeof parseJob>;
export interface RepositoryAccessFilters{page:number;pageSize:number;search:string;status:string}
const query=(filters?:RepositoryAccessFilters)=>{if(!filters)return '';const q=new URLSearchParams();for(const [key,value]of Object.entries(filters))if(value!=='')q.set(key,String(value));return '?'+q.toString();};
export const ownRepositoryAccess = (signal?: AbortSignal,filters?:RepositoryAccessFilters) =>
  request("/github/me/repository-access"+query(filters), parseReport, { signal });
export const sessionRepositoryAccess = (id: string, signal?: AbortSignal,filters?:RepositoryAccessFilters) =>
  request(
    `/sessions/${encodeURIComponent(id)}/participation/repository-access-jobs`+query(filters),
    parseReport,
    { signal },
  );
export const retryRepositoryAccess = (
  sessionId: string,
  id: string,
  body: { expectedRevision: string; reason: string },
) =>
  request(
    `/sessions/${encodeURIComponent(sessionId)}/participation/repository-access-jobs/${encodeURIComponent(id)}/retry`,
    p.record,
    { method: "POST", body },
  );
export function parseRepositoryAccessDetail(raw:unknown){
 const value=p.record(raw),job=p.record(value.job),history=p.record(value.attempts),business=p.record(value.businessJob);
 const text=(v:unknown)=>p.nullable(v,p.string);
 return {job:{id:p.string(job.id),sessionId:p.string(job.sessionId),status:p.oneOf(job.status,statuses),errorCode:text(job.errorCode),attempts:p.number(job.attempts),createdAt:p.string(job.createdAt),updatedAt:p.string(job.updatedAt),nextAttemptAt:p.string(job.nextAttemptAt)},
  businessJob:{source:p.oneOf(business.source,['repository_access_jobs'] as const),id:p.string(business.id)},parentReplacementId:p.string(value.parentReplacementId),historyScope:p.string(value.historyScope),inferenceScope:p.string(value.inferenceScope),
  attempts:{total:p.number(history.total),page:p.number(history.page),pageSize:p.number(history.pageSize),items:p.array(history.items,rawItem=>{const item=p.record(rawItem);return {id:p.string(item.id),attempt:p.number(item.attempt),status:p.oneOf(item.status,['leased','done','retry','waiting_user','failed','interrupted'] as const),startedAt:text(item.startedAt),completedAt:text(item.completedAt),observedAt:p.string(item.observedAt),legacyObservation:p.boolean(item.legacyObservation),errorCode:text(item.errorCode),outcomeKind:text(item.outcomeKind),nextAttemptAt:text(item.nextAttemptAt),executionDurationMs:p.nullable(item.executionDurationMs,p.number)};})}};
}
export const getRepositoryAccessDetail=(id:string,sessionId:string|undefined,page:number,signal?:AbortSignal,scope?:'admin')=>request(
 (scope==='admin'?'/admin/repository-access-jobs/':sessionId?`/sessions/${encodeURIComponent(sessionId)}/participation/repository-access-jobs/`:'/github/me/repository-access/')+encodeURIComponent(id)+'?page='+page+'&pageSize=25',parseRepositoryAccessDetail,{signal});
