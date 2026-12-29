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
const sourceNames: Record<string,string> = {
 cv:'Hồ sơ CV', interview_meeting:'Buổi phỏng vấn', interview_evaluation:'Chấm phỏng vấn',
 agent:'Yêu cầu AI', review:'Chấm bài nộp', mail:'Gửi email', repository_access:'Quyền kho mã',
 repository_creation:'Tạo kho mã', generation:'Lập kế hoạch', notification:'Thông báo', telemetry:'Số liệu vận hành',
};
const statusNames: Record<string,string> = {
 queued:'Đang chờ', pending:'Đang chờ', waiting_ai:'Chờ kết nối AI', waiting_for_ai:'Chờ kết nối AI',
 running:'Đang xử lý', completed:'Đã hoàn thành', succeeded:'Thành công', failed:'Gặp lỗi', cancelled:'Đã hủy',
 needs_information:'Cần bổ sung thông tin', awaiting_instructor:'Chờ giảng viên duyệt', needs_changes:'Cần chỉnh sửa',
 expired:'Đã hết hạn', read:'Đã đọc', unread:'Chưa đọc', in_progress:'Đang thực hiện',
};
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
  <p className="text-sm text-[var(--ink-soft)]">Tìm yêu cầu theo nhóm, trạng thái hoặc mã ghi nhận. Mở chi tiết nếu cần xem các bước xử lý.</p>
  <form className="flex flex-wrap items-end gap-3" onSubmit={e=>{e.preventDefault();setFilters({...form,page:1});}}>
   <label className="text-sm">Loại yêu cầu<select aria-label="Nguồn job nghiệp vụ" className="ml-2 min-h-11 rounded border p-2" value={form.source} onChange={e=>setForm({...form,source:e.target.value})}><option value="">Tất cả</option>{Object.entries(sourceNames).map(([key,label])=><option key={key} value={key}>{label}</option>)}</select></label>
   <label className="text-sm">Mã yêu cầu hoặc hồ sơ<input className="ml-2 min-h-11 rounded border p-2" value={form.id} onChange={e=>setForm({...form,id:e.target.value})} /></label>
   <label className="text-sm">Trạng thái<input aria-label="Trạng thái yêu cầu" list="workflow-job-statuses" className="ml-2 min-h-11 rounded border p-2" value={form.status} onChange={e=>setForm({...form,status:e.target.value})} /></label>
   <datalist id="workflow-job-statuses">{Object.entries(statusNames).map(([key,label])=><option key={key} value={key}>{label}</option>)}</datalist>
   <InkButton variant="outline" type="submit" disabled={state.loading}>Lọc yêu cầu</InkButton>
  </form>
  {state.loading&&!state.data?<LoadingState/>:state.error?<ErrorState title="Không tải được job nghiệp vụ" error={state.error} onRetry={state.reload}/>:state.data?<>
   <p className="text-caption text-[var(--ink-soft)]">Trang {state.data.page} · {state.data.pageSize} bản ghi/trang. Tổng: {state.data.total===null?'Chưa có đủ dữ liệu; đã đọc '+state.data.knownTotal:state.data.total}. Kiểm tra {new Date(state.data.checkedAt).toLocaleString('vi-VN')}.</p>
   {state.data.sources.filter(s=>s.status!=='available').map(s=><p key={s.source} role="alert">Chưa lấy được dữ liệu của nhóm {sourceNames[s.source] ?? s.source}.</p>)}
   {!state.data.items.length ? <p>Không tìm thấy yêu cầu phù hợp.</p> :
    <div className="overflow-x-auto rounded-lg border border-[var(--ink)]/25" role="region" aria-label="Danh sách job nghiệp vụ" tabIndex={0}>
     <table className="ink-table min-w-[640px]">
      <thead><tr>{['Loại yêu cầu','Trạng thái','Thông tin kỹ thuật','Lịch sử xử lý'].map(label=><th key={label} scope="col">{label}</th>)}</tr></thead>
      <tbody>{state.data.items.map(j=><tr key={j.source+j.id}>
       <td>{sourceNames[j.source] ?? j.source}</td>
       <td>{statusNames[j.status] ?? 'Xem trạng thái nguồn'}</td>
       <td><details><summary className="cursor-pointer font-semibold">Mã ghi nhận</summary>
        <p className="break-all font-mono text-xs">{j.id}</p>
        {j.entityId && <p className="break-all text-xs">Hồ sơ {j.entityId}</p>}
        <p className="break-all text-xs">{j.status}{j.errorCode && ` · ${j.errorCode}`}</p>
       </details></td>
       <td>{j.source==='interview_meeting'?<InkButton variant="outline" aria-label={'Lịch sử tín hiệu meeting '+j.id} onClick={()=>setMeetingId(j.id)}>Lịch sử phỏng vấn</InkButton>
        :j.source==='interview_evaluation'?<InkButton variant="outline" aria-label={'Lịch sử chấm phỏng vấn '+j.id} onClick={()=>setEvaluationId(j.id)}>Lịch sử chấm</InkButton>
        :j.source==='repository_access'?<InkButton variant="outline" aria-label={'Timeline repository job '+j.id} onClick={()=>setRepositoryId(j.id)}>Chi tiết</InkButton>
        :j.source==='repository_creation'?<InkButton variant="outline" aria-label={'Đối soát tạo repository '+j.id} onClick={()=>setCreationId(j.id)}>Đối soát</InkButton>
        :j.source==='generation'?<InkButton variant="outline" aria-label={'Planning job '+j.id} onClick={()=>setPlanningId(j.id)}>Chi tiết kế hoạch</InkButton>
        :j.source==='review'&&j.entityId?<InkButton variant="outline" aria-label={'Lịch sử review '+j.id} onClick={()=>setReviewSubmissionId(j.entityId)}>Lịch sử chấm bài</InkButton>:'—'}</td>
      </tr>)}</tbody>
     </table>
    </div>}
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
