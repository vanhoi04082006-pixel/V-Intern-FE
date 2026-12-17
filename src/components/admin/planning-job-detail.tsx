"use client";
import { useCallback,useEffect,useRef,useState } from 'react';
import { controlPlanningJob,getPlanningJob,PLANNING_STREAMS,type PlanningIntent,type PlanningStream } from '@/lib/api/planning-jobs';
import { useResource } from '@/lib/api/use-resource';
import { ErrorState,LoadingState } from '@/components/shared/data-state';
import { InkButton } from '@/ui-ux/components/notebook/reveal';
const dates=(value:string|null)=>value?new Date(value).toLocaleString('vi-VN'):'Chưa ghi nhận';
const streams={events:'Timeline',attempts:'Attempt',agents:'Agent Run',aiRuns:'AI Run',inferenceReceipts:'Inference Receipt'};
const phases={queued:'Đang chờ worker',claimed:'Đã nhận lease, chưa dispatch',waiting_ai:'Đang chờ AI khả dụng',running:'Đang tạo bản nháp',ready:'Bản nháp sẵn sàng',failed:'Thất bại',cancelled:'Đã hủy',review_required:'Cần đối soát sau gián đoạn'};
export function PlanningJobDetail({id,onClose}:{id:string;onClose:()=>void}){
 const [stream,setStream]=useState<PlanningStream>('events'),[page,setPage]=useState(1),[reason,setReason]=useState(''),[ack,setAck]=useState(false),[intent,setIntent]=useState<PlanningIntent|null>(null),[pending,setPending]=useState(false),[error,setError]=useState<unknown>(),[notice,setNotice]=useState('');
 const active=useRef(false),state=useResource(useCallback((signal:AbortSignal)=>getPlanningJob(id,stream,page,signal),[id,stream,page])),reload=state.reload;
 useEffect(()=>{if(intent||pending)return;const timer=setInterval(()=>{if(document.visibilityState==='visible')reload();},10000);return()=>clearInterval(timer);},[intent,pending,reload]);
 async function execute(){if(!intent||active.current)return;active.current=true;setPending(true);setError(undefined);try{const result=await controlPlanningJob(id,intent);setNotice(result.status==='cancelled'?'Đã hủy job; kết quả muộn bị chặn bởi lease và trạng thái SQL.':'Đã xếp lại bản nháp với ngữ cảnh và quyền hiện tại; chưa xuất bản task.');setIntent(null);reload();}catch(cause){setError(cause);}finally{active.current=false;setPending(false);}}
 const data=state.data,job=data?.job;
 function prepare(action:PlanningIntent['action']){if(!job)return;setError(undefined);setIntent({requestId:crypto.randomUUID(),action,version:job.version,reason:reason.trim(),...(action==='retry'?{acknowledgeNewInference:true as const}:{})});}
 return <section aria-label={'Planning job '+id} className="space-y-3 rounded border p-4 [overflow-wrap:anywhere]">
  <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="font-bold">Theo dõi bản nháp kế hoạch</h3><InkButton variant="outline" disabled={pending} onClick={onClose}>Đóng planning job</InkButton></div>
  {notice&&<p role="status">{notice}</p>}
  {state.error?<ErrorState title="Không đọc được planning job" error={state.error} onRetry={reload}/>:!data||!job?<LoadingState/>:<>
   <p className="font-mono text-xs">Business Job: {job.id} · Project: {job.projectId} · Session: {job.sessionId}</p>
   <p>Trạng thái: {job.status} · Bước xử lý: {job.phase?phases[job.phase]:'Lịch sử trước khi bật theo dõi chưa rõ'}</p>
   <p>Attempt đã dispatch: {job.attempts??'Chưa có dữ liệu'}/3 · Kiểm tra AI khả dụng: {job.availabilityChecks??'Chưa có dữ liệu'}</p>
   <p>Nộp: {dates(job.createdAt)} · Bắt đầu: {dates(job.startedAt)} · Hoàn tất: {dates(job.completedAt)}</p>
   <p>Hạn xử lý: {dates(job.deadlineAt)} · Backoff tiếp: {dates(job.nextAttemptAt)} · Heartbeat: {dates(job.heartbeatAt)}</p>
   <p>Lỗi: {job.errorCode??'Chưa ghi nhận'} · AI Run cuối: {job.aiRunId??'Chưa ghi nhận'}</p>
   <p className="text-sm">Retry chỉ tạo lại bản nháp sau kiểm tra quyền, ngữ cảnh và số lượt còn lại. Giảng viên vẫn phải xem xét rồi xác nhận xuất bản. Dữ liệu cũ không có intent gốc không được tự replay.</p>
   {(job.canRetry||job.canCancel)&&<div className="space-y-2"><label className="grid gap-1 text-sm">Lý do thao tác planning<textarea className="min-h-24 rounded border bg-transparent p-2" disabled={pending||intent!==null} maxLength={1000} value={reason} onChange={event=>setReason(event.target.value)}/></label>
    {job.canRetry&&<label className="flex items-start gap-2 text-sm"><input type="checkbox" disabled={pending||intent!==null} checked={ack} onChange={event=>setAck(event.target.checked)}/><span>Tôi đã xem xét và cho phép lượt inference mới từ ngữ cảnh hiện tại.</span></label>}
    <div className="flex flex-wrap gap-2">{job.canCancel&&<InkButton variant="outline" disabled={pending||intent!==null||reason.trim().length<10} onClick={()=>prepare('cancel')}>Yêu cầu hủy planning job</InkButton>}{job.canRetry&&<InkButton variant="outline" disabled={pending||intent!==null||!ack||reason.trim().length<10} onClick={()=>prepare('retry')}>Yêu cầu retry planning job</InkButton>}</div>
   </div>}
   {intent&&<section aria-label="Xác nhận thao tác planning" className="space-y-2 rounded border p-3"><p>{intent.action==='retry'?'Tạo lại bản nháp; giữ nguyên số lần thử đã dùng, tối đa 3 attempt.':'Hủy job và ngăn lưu kết quả muộn.'} Thao tác không xuất bản task hoặc xác nhận điểm.</p><p>{intent.reason}</p><p className="font-mono text-xs">Mã lệnh: {intent.requestId} · Phiên bản: {intent.version??'Legacy chưa có phiên bản'}</p><div className="flex flex-wrap gap-2"><InkButton variant="outline" disabled={pending} onClick={()=>void execute()}>{pending?'Đang gửi…':error?'Gửi lại cùng lệnh planning':'Xác nhận thao tác planning'}</InkButton><InkButton variant="outline" disabled={pending} onClick={()=>{setIntent(null);setError(undefined);reload();}}>Đóng và đối soát planning</InkButton></div></section>}
   {error?<ErrorState title="Chưa xác nhận kết quả; giữ nguyên mã lệnh khi gửi lại" error={error}/>:null}
   <div className="flex flex-wrap gap-2" aria-label="Luồng lịch sử planning">{PLANNING_STREAMS.map(value=><InkButton key={value} variant="outline" disabled={pending||intent!==null} aria-pressed={stream===value} onClick={()=>{setStream(value);setPage(1);}}>{streams[value]} ({data.history.totals[value]})</InkButton>)}</div>
   <p>{data.history.total} bản ghi · Trang {data.history.page} · 25 bản ghi/trang</p>
   <ol className="space-y-2">{data.history.items.map((item,index)=><li key={String(item.id??index)} className="rounded border p-3 text-sm"><dl className="grid gap-1">{Object.entries(item).map(([key,value])=><div key={key}><dt className="inline font-semibold">{key}: </dt><dd className="inline">{value===null?'Chưa ghi nhận':typeof value==='string'&&/At$/.test(key)?dates(value):String(value)}</dd></div>)}</dl></li>)}</ol>
   {!data.history.items.length&&<p>Chưa có bản ghi trong luồng này; không suy diễn lịch sử cũ có 0 lần thực thi.</p>}
   <div className="flex flex-wrap gap-2"><InkButton variant="outline" disabled={state.loading||pending||intent!==null||page===1} onClick={()=>setPage(page-1)}>Lịch sử planning trước</InkButton><InkButton variant="outline" disabled={state.loading||pending||intent!==null||page*25>=data.history.total} onClick={()=>setPage(page+1)}>Lịch sử planning tiếp</InkButton><InkButton variant="outline" disabled={state.loading||pending||intent!==null} onClick={reload}>Cập nhật planning job</InkButton></div>
  </>}
 </section>;
}
