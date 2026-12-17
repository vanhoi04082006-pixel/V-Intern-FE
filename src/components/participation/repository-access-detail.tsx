"use client";
import { useCallback,useEffect,useState } from 'react';
import { getRepositoryAccessDetail } from '@/lib/api/repository-access';
import { useResource } from '@/lib/api/use-resource';
import { ErrorState,LoadingState } from '@/components/shared/data-state';
import { btn } from '@/components/product/primitives';
const date=(value:string|null)=>value?new Date(value).toLocaleString('vi-VN'):'Chưa có dữ liệu';
const labels={leased:'Đang xử lý',done:'Đã đối chiếu',retry:'Chờ thử lại',waiting_user:'Chờ người dùng',failed:'Thất bại',interrupted:'Lease bị gián đoạn'};
export function RepositoryAccessDetail({id,sessionId,onClose,admin=false}:{id:string;sessionId?:string;onClose:()=>void;admin?:boolean}){
 const [page,setPage]=useState(1);
 const state=useResource(useCallback((signal:AbortSignal)=>admin?getRepositoryAccessDetail(id,sessionId,page,signal,'admin'):getRepositoryAccessDetail(id,sessionId,page,signal),[id,sessionId,page,admin]));
 const reload=state.reload;
 useEffect(()=>{const timer=setInterval(()=>{if(document.visibilityState==='visible')reload();},10000);return()=>clearInterval(timer);},[reload]);
 const data=state.data;
 return <section className="space-y-3 rounded border p-4" aria-label={'Timeline quyền repository '+id}>
  <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="font-bold">Timeline đối chiếu quyền repository</h3><button className={btn('secondary')} onClick={onClose}>Đóng timeline repository</button></div>
  {state.error?<ErrorState title="Không tải được lịch sử repository" error={state.error} onRetry={reload}/>:!data?<LoadingState/>:<>
   <p className="break-all font-mono text-xs">Business Job: {data.businessJob.source} / {data.businessJob.id}</p><p className="break-all text-sm">Bàn giao liên quan: {data.parentReplacementId}</p>
   <p className="text-sm">Trạng thái: {data.job.status} · Lỗi: {data.job.errorCode??'Chưa ghi nhận'} · Retry counter nghiệp vụ: {data.job.attempts}</p>
   <p className="text-sm">Mỗi attempt là lượt claim thực tế được lưu trong SQL. Counter có thể được đặt lại theo chính sách nhưng không xóa receipt. Quan sát legacy không có thời điểm bắt đầu giả. Lượt mất lease không chứng minh mutation ngoài hệ thống đã thất bại.</p>
   <p className="text-sm">Đối chiếu repository không gọi inference AI trực tiếp. Quyết định bàn giao thuộc workflow riêng.</p>
   <p role="status">{data.attempts.total} attempt đã ghi nhận · Trang {data.attempts.page}/{Math.max(1,Math.ceil(data.attempts.total/data.attempts.pageSize))}</p>
   <ol className="space-y-2">{data.attempts.items.map(attempt=><li key={attempt.id} className="rounded border p-3 text-sm"><strong>{labels[attempt.status]} · Counter {attempt.attempt}</strong><p>Bắt đầu: {date(attempt.startedAt)} · Kết thúc: {date(attempt.completedAt)}</p><p>Quan sát: {date(attempt.observedAt)} · Thời gian thực thi: {attempt.executionDurationMs===null?'Chưa đo':attempt.executionDurationMs+' ms'}</p><p>{attempt.errorCode??'Chưa ghi nhận lỗi'} · {attempt.outcomeKind??'Chưa có kết quả'}</p>{attempt.nextAttemptAt&&<p>Thử lại sau: {date(attempt.nextAttemptAt)}</p>}{attempt.legacyObservation&&<p>Quan sát legacy; không có bằng chứng về thời điểm bắt đầu.</p>}<p className="break-all font-mono text-xs">Receipt: {attempt.id}</p></li>)}</ol>
   {!data.attempts.items.length&&<p>Không có receipt trong trang này. Lịch sử trước khi bật theo dõi có thể chưa được ghi nhận.</p>}
   <div className="flex flex-wrap gap-2"><button className={btn('secondary')} disabled={state.loading||page===1} onClick={()=>setPage(page-1)}>Attempt repository trước</button><button className={btn('secondary')} disabled={state.loading||page*data.attempts.pageSize>=data.attempts.total} onClick={()=>setPage(page+1)}>Attempt repository tiếp</button><button className={btn('secondary')} disabled={state.loading} onClick={reload}>Cập nhật attempt repository</button></div>
  </>}
 </section>;
}
