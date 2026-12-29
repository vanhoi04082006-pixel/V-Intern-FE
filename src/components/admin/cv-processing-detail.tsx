"use client";
import { useCallback,useEffect,useRef,useState } from 'react';
import { commandCvProcessing,getCvProcessingDetail,prioritizeCvProcessing } from '@/lib/api/cv-processing';
import { useResource } from '@/lib/api/use-resource';
import { ErrorState,LoadingState } from '@/components/shared/data-state';
import { InkButton } from '@/ui-ux/components/notebook/reveal';
import { StaffPageHeader } from '@/ui-ux/components/staff/staff-kit';
import { InkBadge, SketchCard } from '@/ui-ux/components/notebook/ui';

export const cvDate=(date:string|null)=>date?new Date(date).toLocaleString('vi-VN'):'Chưa có dữ liệu';
const cvStates:Record<string,string>={unverified:'Chờ xác minh email',queued:'Chờ phân tích CV',waiting_for_ai:'Chờ kết nối dịch vụ phân tích',analyzing:'Đang phân tích CV',retry_wait:'Chờ xử lý lại',needs_information:'Cần bổ sung',waitlisted:'Danh sách chờ',booked:'Đã xếp lịch',cv_rejected:'CV dưới ngưỡng',failed:'Lỗi xử lý',cancelled:'Đã hủy',deferred:'Tạm hoãn'};
export const cvState=(state:string)=>cvStates[state]??state;
const cvErrors: Record<string, string> = {
 AI_PROVIDER_TIMEOUT: 'AI không phản hồi trong thời hạn',
 AI_PROVIDER_UNAVAILABLE: 'Dịch vụ AI chưa khả dụng',
 AI_PROVIDER_RATE_LIMITED: 'Dịch vụ AI đang giới hạn số yêu cầu',
 AI_INVALID_RESPONSE: 'Kết quả AI không đúng định dạng',
 WAITING_FOR_AI: 'Đang chờ dịch vụ AI sẵn sàng',
 APPLICATION_LEASE_EXPIRED: 'Lượt xử lý bị gián đoạn trước khi hoàn tất',
 ROUND_CLOSED: 'Đợt tuyển đã đóng',
 CV_ADMIN_CANCELLED: 'Quản trị viên đã dừng xử lý',
};
export const cvErrorLabel = (code: string) => cvErrors[code] ?? 'Xem mã lỗi để tra cứu';
const reviewReasons={missing_assessment:'Chưa đủ bằng chứng để tính điểm',near_threshold:'Điểm CV sát ngưỡng công bố (trong khoảng 10 điểm)',low_facts_confidence:'Kết quả phân tích CV còn thiếu chắc chắn',low_match_confidence:'Kết quả ghép vị trí còn thiếu chắc chắn',stale_rubric:'Cần đối chiếu lại bộ tiêu chí đang công bố'};
const eventLabels: Record<string, string> = {
 submitted:'Đã nhận hồ sơ', verified:'Đã xác minh email', email_reverified:'Đã xác minh lại email', needs_information:'Đã yêu cầu bổ sung CV',
 queued:'Đã xếp hàng phân tích', retry_scheduled:'Đã lên lịch xử lý lại', analyzing:'Bắt đầu phân tích CV', completed:'Đã xử lý xong',
 failed:'Xử lý gặp lỗi', booked:'Đã xếp lịch phỏng vấn', waitlisted:'Đã đưa vào danh sách chờ', cancelled:'Đã hủy xử lý',
};
export function CvProcessingDetail({id,onClose,onChanged}:{id:string;onClose?:()=>void;onChanged?:()=>void}){
 type Intent={requestId:string;version:string}&({action:'retry'|'cancel'}|{action:'priority';revision:number;priority:number});
 const [page,setPage]=useState(1),[intent,setIntent]=useState<Intent|null>(null),[pending,setPending]=useState(false),[error,setError]=useState<unknown>(),[priority,setPriority]=useState('0');
 const inFlight=useRef(false);
 const state=useResource(useCallback((signal:AbortSignal)=>getCvProcessingDetail(id,page,signal),[id,page]));
 const {loading,reload}=state;
 useEffect(()=>{if(loading||pending||intent)return;const timer=setInterval(()=>{if(document.visibilityState==='visible')reload();},10000);return()=>clearInterval(timer);},[loading,pending,intent,reload]);
 async function execute(){
  if(!intent||inFlight.current)return;
  inFlight.current=true;setPending(true);setError(undefined);
  try{if(intent.action==='priority')await prioritizeCvProcessing(id,{requestId:intent.requestId,version:intent.version,revision:intent.revision,priority:intent.priority});else await commandCvProcessing(id,intent.action,{requestId:intent.requestId,version:intent.version});setIntent(null);reload();onChanged?.();}
  catch(e){setError(e);}finally{inFlight.current=false;setPending(false);}
 }
 const data=state.data,cv=data?.application;
 return <section className="space-y-5" aria-label={'Chi tiết xử lý CV '+id}>
  <div className="flex flex-wrap items-center justify-between gap-2">{onClose
   ? <><h3 className="font-extrabold">Chi tiết xử lý CV</h3><InkButton variant="outline" disabled={pending} onClick={onClose}>Đóng chi tiết CV</InkButton></>
   : <StaffPageHeader eyebrow="Tuyển dụng" title="Chi tiết xử lý CV" actions={<a href="/admin/cv-monitor" className="focus-ink rounded-lg border border-current/20 px-3 py-2 text-sm font-semibold">Về danh sách CV</a>} />}
  </div>
  {state.error?<ErrorState title="Không tải được chi tiết CV" error={state.error} onRetry={reload}/>:!data||!cv?<LoadingState/>:<>
   <SketchCard hover={false} className="space-y-4 p-5">
    <div className="flex flex-wrap items-center justify-between gap-3"><h2 className="text-xl font-bold">{cv.fullName}</h2><InkBadge tone={cv.processingState==='failed'?'red':'blue'}>{cvState(cv.processingState)}</InkBadge></div>
    <dl className="grid gap-3 text-sm sm:grid-cols-3">{[['Đã nộp',cvDate(cv.submittedAt)],['Xử lý xong',cvDate(cv.processingCompletedAt)],['Số lần thử lại',cv.retryCount]] .map(([label,value])=><div key={label} className="rounded-lg bg-[var(--paper)] p-3"><dt className="text-xs text-[var(--ink-soft)]">{label}</dt><dd className="mt-1 font-semibold">{value}</dd></div>)}</dl>
    {cv.errorCode && <p role="status" className="rounded-lg border border-[var(--warning)]/30 bg-[var(--gold-soft)] p-3 text-sm">{cvErrorLabel(cv.errorCode)}{cv.canRetry ? '. Có thể yêu cầu xử lý lại.' : '.'}</p>}
   </SketchCard>
   <details className="p-4"><summary className="font-semibold">Thông tin kỹ thuật của hồ sơ</summary><div className="mt-3 space-y-2 text-sm">
    <p className="break-all font-mono text-xs">Business Job: {data.businessJob.source} / {data.businessJob.id}</p>
    <p>Bước xử lý · {cv.processingStage??'Chưa có dữ liệu'}</p>
    <p>Dịch vụ phân tích · {cv.aiAgent??'Chưa có dữ liệu'} · Mô hình · {cv.aiModel??'Chưa có dữ liệu'}</p>
    <p>Lượt hiện tại · {cv.workerAttempts} · Tổng lượt xử lý · {cv.processingAttempt} · Bản CV · {cv.revision??'Chưa có dữ liệu'}</p>
    <p>Độ ưu tiên · {cv.processingPriority??'Chưa có dữ liệu'}. Thời gian chờ được cộng vào ưu tiên trong cùng nhóm dịch vụ khả dụng. Thứ tự hòa dùng thời điểm vào hàng đợi.</p>
    {cv.errorCode && <p className="break-all font-mono text-xs">{cv.errorCode}</p>}
   </div></details>
   {cv.canAdjustPriority&&cv.revision!==null&&<div className="flex flex-wrap items-end gap-2"><label className="grid gap-1 text-sm">Độ ưu tiên xử lý CV mới<input className="min-h-11 w-28 rounded border bg-transparent p-2" type="number" min={-10} max={10} value={priority} onChange={e=>setPriority(e.target.value)}/></label><InkButton variant="outline" disabled={pending||loading||!!intent||priority===''||!Number.isInteger(Number(priority))||Number(priority)<-10||Number(priority)>10} onClick={()=>setIntent({action:'priority',requestId:crypto.randomUUID(),version:cv.version,revision:cv.revision!,priority:Number(priority)})}>Yêu cầu đổi ưu tiên CV</InkButton></div>}
   {cv.reviewSignals?.recommended&&<section aria-label="CV cần người có chuyên môn xem xét" className="space-y-2 rounded border-2 border-[var(--warning)] p-3">
    <h2 className="font-bold">Đề nghị người có chuyên môn xem xét</h2>
    <ul className="list-disc pl-5">{cv.reviewSignals.reasons.map(reason=><li key={reason}>{reviewReasons[reason]}</li>)}</ul>
    <p>Điểm CV: {cv.reviewSignals.score??'Chưa xác định'} · Ngưỡng đã công bố: {cv.reviewSignals.threshold??'Chưa có dữ liệu'} · Rubric báo cáo: {cv.reviewSignals.rubricVersion??'Chưa có dữ liệu'} · Rubric hiện tại: {cv.reviewSignals.currentRubricVersion??'Chưa có dữ liệu'}</p>
    <p className="text-sm">Confidence phân tích: {cv.reviewSignals.factsConfidence??'Chưa có dữ liệu'} · Ghép vị trí: {cv.reviewSignals.matchConfidence??'Chưa có dữ liệu'}. Đây là giá trị do AI trả về, chưa phải xác suất chính xác đã được kiểm chứng.</p>
    <p className="text-sm">Mở hồ sơ trong nghiệp vụ vòng tuyển dụng để đối chiếu CV và rubric. Cảnh báo này không đổi điểm, ngưỡng hoặc quyết định tuyển dụng và không xác nhận hồ sơ đã được human review.</p>
   </section>}
   <div className="flex flex-wrap gap-2">{cv.canRetry&&<InkButton variant="outline" disabled={pending||loading||!!intent} onClick={()=>setIntent({action:'retry',requestId:crypto.randomUUID(),version:cv.version})}>Yêu cầu xử lý lại CV</InkButton>}{cv.canCancel&&<InkButton variant="outline" disabled={pending||loading||!!intent} onClick={()=>setIntent({action:'cancel',requestId:crypto.randomUUID(),version:cv.version})}>Yêu cầu hủy xử lý CV</InkButton>}</div>
   {!cv.canRetry&&!cv.canCancel&&<p>Trạng thái hiện tại không cho phép retry/cancel xử lý CV. Với hồ sơ đã xếp lịch, dùng nghiệp vụ quản lý lịch.</p>}
   {intent&&<div className="space-y-2 rounded border p-3"><p>{intent.action==='priority'?`Xác nhận ưu tiên ${intent.priority} cho revision ${intent.revision}. Chỉ áp dụng khi CV vẫn đang chờ; bản CV mới đặt lại ưu tiên về 0.`:intent.action==='retry'?'Xác nhận đưa CV vào hàng đợi xử lý lại bằng các checkpoint hợp lệ.':'Xác nhận hủy xử lý CV. Worker cũ sẽ không thể ghi kết quả nghiệp vụ sau khi hủy.'}</p><p className="text-caption">Thao tác được kiểm tra phiên bản, quyền và ghi Audit Log.</p>
    <InkButton variant="outline" disabled={pending} onClick={()=>void execute()}>{pending?'Đang gửi…':error?'Gửi lại cùng lệnh':intent.action==='priority'?'Xác nhận ưu tiên CV':intent.action==='retry'?'Xác nhận xử lý lại':'Xác nhận hủy CV'}</InkButton>
    <InkButton variant="outline" disabled={pending} onClick={()=>{setIntent(null);setError(undefined);reload();onChanged?.();}}>Bỏ chọn và cập nhật trạng thái</InkButton>
   </div>}
   {error?<ErrorState title="Chưa xác nhận được kết quả lệnh CV; có thể gửi lại cùng lệnh hoặc cập nhật trạng thái" error={error}/>:null}
   <p className="text-sm text-[var(--ink-soft)]">Lịch sử hiển thị tối đa 25 bản ghi mỗi nhóm trong một trang.</p>
   {(Object.entries(data.links) as Array<[keyof typeof data.links,(typeof data.links)['timeline']]>).map(([key,stream])=><details key={key} open={key==='timeline'||key==='domainEvents'} className="space-y-3 p-4" aria-label={key}>
    <summary className="font-semibold">{{timeline:'Lịch sử xử lý',domainEvents:'Hành trình hồ sơ',agents:'Các lượt phân tích tự động',aiRuns:'Các lượt sử dụng dịch vụ AI',inferenceReceipts:'Biên nhận từ dịch vụ AI'}[key]} ({stream.total})</summary>
    {!stream.items.length?<p className="text-sm">Không có bản ghi trong trang này.</p>:<ol className="space-y-2">{stream.items.map((entry,index)=><li className="break-words rounded border p-2 text-sm" key={entry.id??entry.sequence??index}>
     <p className="text-xs text-[var(--ink-soft)]">{cvDate(entry.occurredAt)}</p><p className="mt-1 font-semibold">{eventLabels[entry.kind??''] || cvState(entry.status??'') || 'Cập nhật hồ sơ'}</p>
     {entry.message&&<p className="mt-1">{entry.message}</p>}
     <details className="mt-2 p-2 text-xs"><summary>Thông tin kỹ thuật</summary><div className="mt-2 space-y-1 break-all">
      <p>{entry.kind??entry.agentId??entry.feature??'Receipt'} · {entry.stage}</p><p>{entry.errorCode} {entry.model}</p>
      {entry.processingPriority!==null&&entry.processingPriority!==undefined&&<p>Độ ưu tiên lúc ghi nhận · {entry.processingPriority}</p>}
      {entry.workerAttempts!==null&&<p>Lượt dịch vụ · {entry.workerAttempts} · Lượt xử lý · {entry.processingAttempt}</p>}
      {entry.id&&<p>ID · {entry.id}</p>}{entry.aiRunId&&<p>AI Run · {entry.aiRunId}</p>}{entry.requestId&&<p>Request · {entry.requestId}</p>}
     </div></details>
    </li>)}</ol>}
   </details>)}
   <div className="flex flex-wrap gap-2"><InkButton variant="outline" disabled={loading||pending||page===1} onClick={()=>setPage(page-1)}>Lịch sử trước</InkButton><span>Trang lịch sử {page}</span><InkButton variant="outline" disabled={loading||pending||Object.values(data.links).every(s=>page*s.pageSize>=s.total)} onClick={()=>setPage(page+1)}>Lịch sử tiếp</InkButton><InkButton variant="outline" disabled={loading||pending} onClick={reload}>Cập nhật chi tiết CV</InkButton></div>
  </>}
 </section>;
}
