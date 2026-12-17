"use client";
import { useCallback,useEffect,useState } from 'react';
import { RepositoryAccessDetail } from '@/components/participation/repository-access-detail';
import { RepositoryCreationDetail } from './repository-creation-detail';
import { PlanningJobDetail } from './planning-job-detail';
import { CodeReviewHistory } from './code-review-history';
import { InterviewEvaluationDetail } from './interview-evaluation-detail';
import { InterviewMeetingTimeline } from './interview-meeting-timeline';
import { getWorkflowJobs } from '@/lib/api/workflow-jobs';
import { useResource } from '@/lib/api/use-resource';
import { ErrorState,LoadingState } from '@/components/shared/data-state';
import { SketchCard } from '@/ui-ux/components/notebook/ui';
import { InkButton } from '@/ui-ux/components/notebook/reveal';
export function WorkflowJobs(){
 const [form,setForm]=useState({source:'',id:'',status:''}),[filters,setFilters]=useState({...form,page:1});
 const state=useResource(useCallback((signal:AbortSignal)=>getWorkflowJobs(filters,signal),[filters]));
 const [repositoryId,setRepositoryId]=useState<string|null>(null),reload=state.reload;
 const [creationId,setCreationId]=useState<string|null>(null);
 const [planningId,setPlanningId]=useState<string|null>(null);
 const [reviewSubmissionId,setReviewSubmissionId]=useState<string|null>(null);
 const [evaluationId,setEvaluationId]=useState<string|null>(null);
 const [meetingId,setMeetingId]=useState<string|null>(null);
 useEffect(()=>{const timer=setInterval(()=>{if(document.visibilityState==='visible')reload();},10000);return()=>clearInterval(timer);},[reload]);
 return <SketchCard as="section" hover={false} className="space-y-4 p-5"><h2 className="font-extrabold">Theo dõi xử lý nghiệp vụ</h2>
  <p className="text-sm text-[var(--ink-soft)]">Đọc hàng đợi và bản ghi bền vững hiện có của CV, Agent, review code và email. Giữ nguyên trạng thái nguồn; kết quả nghiệp vụ không phải kết quả inference.</p>
  <form className="flex flex-wrap items-end gap-3" onSubmit={e=>{e.preventDefault();setFilters({...form,page:1});}}>
   <label className="text-sm">Nguồn<select aria-label="Nguồn job nghiệp vụ" className="ml-2 min-h-11 rounded border p-2" value={form.source} onChange={e=>setForm({...form,source:e.target.value})}><option value="">Tất cả</option>{['cv','interview_meeting','interview_evaluation','agent','review','mail','repository_access','repository_creation','generation','notification','telemetry'].map(s=><option key={s}>{s}</option>)}</select></label>
   <label className="text-sm">Job / hồ sơ / user ID<input className="ml-2 min-h-11 rounded border p-2" value={form.id} onChange={e=>setForm({...form,id:e.target.value})} placeholder="UUID" /></label>
   <label className="text-sm">Trạng thái nguồn<input className="ml-2 min-h-11 rounded border p-2" value={form.status} onChange={e=>setForm({...form,status:e.target.value})} placeholder="Ví dụ: queued" /></label>
   <InkButton variant="outline" type="submit" disabled={state.loading}>Lọc job nghiệp vụ</InkButton>
  </form>
  {state.loading&&!state.data?<LoadingState/>:state.error?<ErrorState title="Không tải được job nghiệp vụ" error={state.error} onRetry={state.reload}/>:state.data?<>
   <p className="text-caption text-[var(--ink-soft)]">Trang {state.data.page} · {state.data.pageSize} bản ghi/trang. Tổng: {state.data.total===null?'Chưa có đủ dữ liệu; đã đọc '+state.data.knownTotal:state.data.total}. Kiểm tra {new Date(state.data.checkedAt).toLocaleString('vi-VN')}.</p>
   {state.data.sources.filter(s=>s.status!=='available').map(s=><p key={s.source} role="alert">Chưa đọc được nguồn {s.source}; không coi nguồn này có 0 job.</p>)}
   {!state.data.items.length?<p>Không có bản ghi trong phần dữ liệu đã đọc theo bộ lọc này.</p>:<div className="overflow-x-auto" role="region" aria-label="Danh sách job nghiệp vụ" tabIndex={0}><table className="ink-table min-w-[640px]"><thead><tr>{['Job','Nguồn','Hồ sơ liên quan','Trạng thái nguồn','Mã lỗi','Timeline'].map(label=><th key={label} scope="col">{label}</th>)}</tr></thead><tbody>{state.data.items.map(j=><tr key={j.source+j.id}><td className="break-all font-mono text-xs">{j.id}</td><td>{j.source}</td><td className="break-all font-mono text-xs">{j.entityId??'—'}</td><td>{j.status}</td><td>{j.errorCode??'—'}</td><td>{j.source==='interview_meeting'?<InkButton variant="outline" aria-label={'Lịch sử tín hiệu meeting '+j.id} onClick={()=>setMeetingId(j.id)}>Lịch sử meeting</InkButton>:j.source==='interview_evaluation'?<InkButton variant="outline" aria-label={'Lịch sử chấm phỏng vấn '+j.id} onClick={()=>setEvaluationId(j.id)}>Lịch sử chấm</InkButton>:j.source==='repository_access'?<InkButton variant="outline" aria-label={'Timeline repository job '+j.id} onClick={()=>setRepositoryId(j.id)}>Chi tiết</InkButton>:j.source==='repository_creation'?<InkButton variant="outline" aria-label={'Đối soát tạo repository '+j.id} onClick={()=>setCreationId(j.id)}>Đối soát</InkButton>:j.source==='generation'?<InkButton variant="outline" aria-label={'Planning job '+j.id} onClick={()=>setPlanningId(j.id)}>Chi tiết planning</InkButton>:j.source==='review'&&j.entityId?<InkButton variant="outline" aria-label={'Lịch sử review '+j.id} onClick={()=>setReviewSubmissionId(j.entityId)}>Lịch sử review</InkButton>:'—'}</td></tr>)}</tbody></table></div>}
   <div className="flex gap-2"><InkButton variant="outline" disabled={state.loading||filters.page===1} onClick={()=>setFilters({...filters,page:filters.page-1})}>Trang job trước</InkButton><InkButton variant="outline" disabled={state.loading||filters.page*state.data.pageSize>=state.data.knownTotal} onClick={()=>setFilters({...filters,page:filters.page+1})}>Trang job tiếp</InkButton></div>
  </>:null}
  <InkButton variant="outline" disabled={state.loading} onClick={state.reload}>Cập nhật job nghiệp vụ</InkButton>
  {repositoryId&&<RepositoryAccessDetail key={repositoryId} admin id={repositoryId} onClose={()=>setRepositoryId(null)}/>}
  {creationId&&<RepositoryCreationDetail key={creationId} id={creationId} onClose={()=>setCreationId(null)}/>}
  {planningId&&<PlanningJobDetail key={planningId} id={planningId} onClose={()=>setPlanningId(null)}/>}
  {reviewSubmissionId&&<CodeReviewHistory key={reviewSubmissionId} submissionId={reviewSubmissionId} onClose={()=>setReviewSubmissionId(null)}/>}
  {evaluationId&&<InterviewEvaluationDetail key={evaluationId} id={evaluationId} onClose={()=>setEvaluationId(null)}/>}
  {meetingId&&<section className="space-y-2" aria-label="Giám sát meeting"><InkButton variant="outline" onClick={()=>setMeetingId(null)}>Đóng lịch sử meeting</InkButton><InterviewMeetingTimeline key={meetingId} id={meetingId}/></section>}
 </SketchCard>;
}
