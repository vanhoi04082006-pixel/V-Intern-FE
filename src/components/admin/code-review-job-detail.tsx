'use client';
import {useCallback,useEffect,useRef,useState} from 'react';
import {controlReviewJob,getReviewJob,REVIEW_JOB_STREAMS,type ReviewJobIntent,type ReviewJobStream} from '@/lib/api/code-review-jobs';
import {useResource} from '@/lib/api/use-resource';
import {ErrorState,LoadingState} from '@/components/shared/data-state';
import {InkButton} from '@/ui-ux/components/notebook/reveal';
const date=(s:string|null)=>s?new Date(s).toLocaleString('vi-VN'):'Chưa ghi nhận';
const streams={events:'Timeline',attempts:'Attempt',agents:'Agent Run',aiRuns:'AI Run',inferenceReceipts:'Inference Receipt'};
const phases={queued:'Đang chờ worker',claimed:'Đã nhận lease',collecting:'Thu thập bằng chứng',grading:'Kiểm thử trong runner',waiting_ai:'Chờ AI khả dụng',running:'AI đang kiểm tra',completed:'Hoàn tất',failed:'Lỗi xử lý',cancelled:'Đã hủy',review_required:'Cần đối soát sau gián đoạn'};
export function CodeReviewJobDetail({id,onClose}:{id:string;onClose:()=>void}){
 const [stream,setStream]=useState<ReviewJobStream>('events'),[page,setPage]=useState(1),[reason,setReason]=useState(''),[ack,setAck]=useState(false),[intent,setIntent]=useState<ReviewJobIntent|null>(null),[pending,setPending]=useState(false),[error,setError]=useState<unknown>(),[notice,setNotice]=useState('');
 const active=useRef(false),state=useResource(useCallback((signal:AbortSignal)=>getReviewJob(id,stream,page,signal),[id,stream,page])),reload=state.reload;
 useEffect(()=>{if(intent||pending)return;const timer=setInterval(()=>{if(document.visibilityState==='visible')reload();},10000);return()=>clearInterval(timer);},[intent,pending,reload]);
 async function execute(){if(!intent||active.current)return;active.current=true;setPending(true);setError(undefined);try{const r=await controlReviewJob(id,intent);setNotice(r.status==='queued'?'Đã xếp lại code review; điểm chính thức giữ nguyên.':'Đã hủy code review; kết quả muộn bị chặn.');setIntent(null);reload();}catch(e){setError(e);}finally{active.current=false;setPending(false);}}
 const data=state.data,job=data?.job;
 function prepare(action:ReviewJobIntent['action']){if(!job)return;setError(undefined);setIntent({requestId:crypto.randomUUID(),action,version:job.version,reason:reason.trim(),...(action==='retry'?{acknowledgeNewExecution:true as const}:{})});}
 return <section aria-label={'Code review job '+id} className="space-y-3 rounded border p-3 [overflow-wrap:anywhere]">
  <div className="flex flex-wrap justify-between gap-2"><h4 className="font-bold">Chi tiết code review job</h4><InkButton variant="outline" disabled={pending} onClick={onClose}>Đóng code review job</InkButton></div>
  {notice&&<p role="status">{notice}</p>}
  {state.error?<ErrorState title="Không đọc được code review job" error={state.error} onRetry={reload}/>:!job||!data?<LoadingState/>:<>
   <p className="font-mono text-xs">Business Job: {job.id} · Bài nộp: {job.submissionId} · Task: {job.taskId}</p>
   <p>Trạng thái: {job.status} · Bước xử lý: {job.phase?phases[job.phase]:'Lịch sử cũ chưa rõ'}</p>
   <p>Attempt đã bắt đầu: {job.attempts??'Chưa ghi nhận'}/3 · Kiểm tra AI khả dụng: {job.availabilityChecks??'Chưa ghi nhận'}</p>
   <p>Tạo: {date(job.createdAt)} · Bắt đầu: {date(job.startedAt)} · Hoàn tất: {date(job.completedAt)}</p>
   <p>Heartbeat: {date(job.heartbeatAt)} · Hạn xử lý: {date(job.deadlineAt)} · Thử tiếp: {date(job.nextAttemptAt)}</p>
   <p>Lỗi: {job.errorCode??'Chưa ghi nhận'} · AI Run cuối: {job.aiRunId??'Chưa ghi nhận'} · Provider / model: {job.provider??'Chưa ghi nhận'} / {job.model??'Chưa ghi nhận'}</p>
   <p className="text-sm">Retry chạy lại protected runner và AI bằng ngữ cảnh hiện tại. Lượt có kết quả chưa rõ cần được đối soát trước khi cho phép chạy lại. Điểm chính thức vẫn do giảng viên xác nhận.</p>
   {(job.canCancel||job.canRetry)&&<div className="space-y-2"><label className="grid gap-1">Lý do thao tác code review<textarea className="min-h-24 rounded border bg-transparent p-2" value={reason} maxLength={1000} disabled={pending||intent!==null} onChange={e=>setReason(e.target.value)}/></label>
    {job.canRetry&&<label className="flex items-start gap-2"><input type="checkbox" checked={ack} disabled={pending||intent!==null} onChange={e=>setAck(e.target.checked)}/><span>Tôi đã đối soát và cho phép một lượt runner / inference mới.</span></label>}
    <div className="flex flex-wrap gap-2">{job.canRetry&&<InkButton variant="outline" disabled={pending||intent!==null||reason.trim().length<10||!ack} onClick={()=>prepare('retry')}>Yêu cầu retry code review</InkButton>}{job.canCancel&&<InkButton variant="outline" disabled={pending||intent!==null||reason.trim().length<10} onClick={()=>prepare('cancel')}>Yêu cầu hủy code review</InkButton>}</div>
   </div>}
   {intent&&<section aria-label="Xác nhận thao tác code review" className="space-y-2 rounded border p-3"><p>{intent.action==='retry'?'Cho phép một lượt xử lý mới, giữ nguyên các attempt đã dùng.':'Hủy job và chặn kết quả muộn.'} Thao tác không xác nhận điểm.</p><p>{intent.reason}</p><p className="font-mono text-xs">Mã lệnh: {intent.requestId} · Phiên bản: {intent.version??'Legacy chưa rõ'}</p><div className="flex flex-wrap gap-2"><InkButton variant="outline" disabled={pending} onClick={()=>void execute()}>{pending?'Đang gửi…':error?'Gửi lại cùng lệnh code review':'Xác nhận thao tác code review'}</InkButton><InkButton variant="outline" disabled={pending} onClick={()=>{setIntent(null);setError(undefined);reload();}}>Đóng và đối soát code review</InkButton></div></section>}
   {error?<ErrorState title="Chưa xác nhận kết quả; giữ nguyên mã lệnh khi gửi lại" error={error}/>:null}
   <div className="flex flex-wrap gap-2" aria-label="Luồng lịch sử code review">{REVIEW_JOB_STREAMS.map(s=><InkButton key={s} variant="outline" disabled={pending||intent!==null} aria-pressed={stream===s} onClick={()=>{setStream(s);setPage(1);}}>{streams[s]} ({data.history.totals[s]})</InkButton>)}</div>
   <p>{data.history.total} bản ghi · Trang {data.history.page} · {data.history.pageSize} bản ghi/trang</p>
   <ol className="space-y-2">{data.history.items.map((item,i)=><li key={String(item.id??i)} className="rounded border p-2 text-sm"><dl>{Object.entries(item).map(([key,value])=><div key={key}><dt className="inline font-semibold">{key}: </dt><dd className="inline">{value===null?'Chưa ghi nhận':typeof value==='string'&&/At$/.test(key)?date(value):String(value)}</dd></div>)}</dl></li>)}</ol>
   {!data.history.items.length&&<p>Chưa có quan sát trong luồng này. Lịch sử cũ chưa được ghi nhận vẫn là chưa rõ.</p>}
   <div className="flex flex-wrap gap-2"><InkButton variant="outline" disabled={state.loading||pending||intent!==null||page===1} onClick={()=>setPage(page-1)}>Timeline code review trước</InkButton><InkButton variant="outline" disabled={state.loading||pending||intent!==null||page*data.history.pageSize>=data.history.total} onClick={()=>setPage(page+1)}>Timeline code review tiếp</InkButton><InkButton variant="outline" disabled={state.loading||pending||intent!==null} onClick={reload}>Cập nhật code review job</InkButton></div>
  </>}
 </section>;
}
