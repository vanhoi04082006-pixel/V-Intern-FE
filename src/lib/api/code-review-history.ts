import { request } from './client';
import { array, invalid, nullable, number, oneOf, record, string } from './parse';

import { CODE_REVIEW_STATES, type CodeReviewStatus } from './code-review-state';
export { CODE_REVIEW_STATES, type CodeReviewStatus } from './code-review-state';
const integer=(raw:unknown,minimum=0)=>{const value=number(raw);return Number.isSafeInteger(value)&&value>=minimum?value:invalid();};
const date=(raw:unknown)=>{const value=string(raw);return Number.isFinite(Date.parse(value))?value:invalid();};
export function parseCodeReviewHistory(raw:unknown){
 const r=record(raw);
 return {submissionId:string(r.submissionId),page:integer(r.page,1),pageSize:integer(r.pageSize,1),total:integer(r.total),scope:string(r.scope),
  items:array(r.items,raw=>{const row=record(raw);return {id:string(row.id),submissionId:string(row.submissionId),headSha:string(row.headSha),
   status:oneOf(row.status,CODE_REVIEW_STATES),errorCode:nullable(row.errorCode,string),aiRunId:nullable(row.aiRunId,string),
   model:nullable(row.model,string),provider:nullable(row.provider,string),rubricVersion:string(row.rubricVersion),promptVersion:string(row.promptVersion),
   createdAt:date(row.createdAt),completedAt:nullable(row.completedAt,date)};})};
}
export type CodeReviewHistoryPage=ReturnType<typeof parseCodeReviewHistory>;
export const getCodeReviewHistory=(submissionId:string,page:number,status:CodeReviewStatus|'',signal?:AbortSignal)=>
 request('/submissions/'+encodeURIComponent(submissionId)+'/code-reviews/history?page='+page+'&pageSize=25'+(status?'&status='+encodeURIComponent(status):''),parseCodeReviewHistory,{signal});
