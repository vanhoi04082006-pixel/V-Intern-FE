"use client";
import { useCallback,useEffect,useState } from 'react';
import { getCvProcessing,type CvFilters } from '@/lib/api/cv-processing';
import { useResource } from '@/lib/api/use-resource';
import { ErrorState,LoadingState } from '@/components/shared/data-state';
import { SketchCard } from '@/ui-ux/components/notebook/ui';
import { InkButton } from '@/ui-ux/components/notebook/reveal';
import { cvDate,cvErrorLabel,cvState } from './cv-processing-detail';

const empty={search:'',status:'',roundId:'',from:'',to:''};
export function CvProcessingMonitor(){
 const [form,setForm]=useState(empty),[filters,setFilters]=useState<CvFilters>({...empty,page:1,pageSize:25});
 const state=useResource(useCallback((signal:AbortSignal)=>getCvProcessing(filters,signal),[filters]));
 const {loading,reload}=state;
 const filterStatus=(status:string)=>{
  setForm(current=>({...current,status}));
  setFilters(current=>({...current,status,page:1}));
 };
 useEffect(()=>{if(loading)return;const timer=setInterval(()=>{if(document.visibilityState==='visible')reload();},10000);return()=>clearInterval(timer);},[loading,reload]);
 return <SketchCard as="section" hover={false} className="space-y-4 p-5" aria-label="CV Processing Monitor">
  <h2 className="text-base font-extrabold">CV Processing Monitor</h2>
  <p className="text-sm text-[var(--ink-soft)]">Toàn bộ hồ sơ từ SQL Server, phân trang tại Backend. Tự cập nhật mỗi 10 giây khi trang đang mở. Thời điểm chưa được ghi nhận hiển thị Chưa có dữ liệu.</p>
  {state.data&&<><dl className="grid grid-cols-2 gap-3 md:grid-cols-4" aria-label="Thống kê toàn hệ thống CV">
   {([['total','Tổng CV'],['queued','Đang chờ'],['processing','Đang xử lý'],['completed','Hoàn thành xử lý CV'],['failed','Lỗi xử lý'],['waitingForAi','Chờ AI khả dụng'],['cancelled','Đã hủy'],['other','Trạng thái khác']] as const).map(([key,label])=><div key={key}><dt className="text-caption text-[var(--ink-soft)]">{label}</dt><dd className="text-lg font-bold">{state.data!.summary[key].toLocaleString('vi-VN')}</dd></div>)}
  </dl><p className="text-caption">Thống kê toàn hệ thống độc lập bộ lọc. Hoàn thành gồm đã xếp lịch hoặc CV dưới ngưỡng; quyết định tuyển dụng do nghiệp vụ tuyển dụng quản lý. Trạng thái khác gồm chưa xác minh, cần bổ sung, danh sách chờ, tạm hoãn.</p></>}
  <div className="flex flex-wrap gap-2" aria-label="Lọc nhanh tình trạng CV">
   {([['','Tất cả'],['analyzing','Đang xử lý'],['failed','Lỗi xử lý'],['retry_wait','Chờ thử lại'],['waiting_for_ai','Chờ AI']] as const).map(([status,label])=>
    <InkButton key={status} type="button" size="sm" variant={filters.status===status?'royal':'outline'} aria-pressed={filters.status===status} onClick={()=>filterStatus(status)}>{label}</InkButton>)}
  </div>
  <form className="flex flex-wrap items-end gap-3" onSubmit={e=>{e.preventDefault();setFilters({...form,page:1,pageSize:filters.pageSize});}}>
   <label className="grid gap-1 text-sm">Tìm CV / tên / email<input className="min-h-11 rounded border bg-transparent p-2" maxLength={160} value={form.search} onChange={e=>setForm({...form,search:e.target.value})}/></label>
   <label className="grid gap-1 text-sm">Trạng thái CV<select className="min-h-11 rounded border bg-[var(--paper)] p-2" value={form.status} onChange={e=>setForm({...form,status:e.target.value})}><option value="">Tất cả</option>{['unverified','queued','waiting_for_ai','analyzing','retry_wait','needs_information','waitlisted','booked','cv_rejected','failed','cancelled','deferred'].map(s=><option key={s} value={s}>{cvState(s)}</option>)}</select></label>
   <label className="grid gap-1 text-sm">Đợt tuyển ID<input className="min-h-11 rounded border bg-transparent p-2" value={form.roundId} onChange={e=>setForm({...form,roundId:e.target.value})} placeholder="UUID"/></label>
   {(['from','to'] as const).map(key=><label key={key} className="grid gap-1 text-sm">{key==='from'?'Nộp từ (UTC)':'Nộp đến (UTC)'}<input className="min-h-11 rounded border bg-transparent p-2" placeholder="2026-12-04T00:00:00Z" value={form[key]} onChange={e=>setForm({...form,[key]:e.target.value})}/></label>)}
   <label className="grid gap-1 text-sm">CV mỗi trang<select className="min-h-11 rounded border bg-[var(--paper)] p-2" value={filters.pageSize} onChange={e=>setFilters({...filters,page:1,pageSize:Number(e.target.value)})}>{[10,25,50,100].map(n=><option key={n}>{n}</option>)}</select></label>
   <InkButton type="submit" variant="outline">Lọc CV</InkButton>
  </form>
  {state.error?<ErrorState title="Không tải được CV" error={state.error} onRetry={reload}/>:state.loading&&!state.data?<LoadingState/>:state.data?<>
   <p className="text-sm" role="status">{state.data.total.toLocaleString('vi-VN')} CV khớp bộ lọc · Trang {state.data.page}/{Math.max(1,Math.ceil(state.data.total/state.data.pageSize))} · Cập nhật {cvDate(state.data.checkedAt)}{loading?' · Đang cập nhật…':''}</p>
   {!state.data.items.length?<p>Không có CV trong trang đã lọc.</p>:<div className="overflow-x-auto" role="region" aria-label="Danh sách toàn bộ CV" tabIndex={0}><table className="ink-table min-w-[900px]"><thead><tr>{['Ứng viên / CV ID','Trạng thái / bước','Thời gian','Agent / model','Retry / lỗi','Chi tiết'].map(label=><th scope="col" key={label}>{label}</th>)}</tr></thead><tbody>{state.data.items.map(cv=><tr key={cv.id}>
    <td><strong>{cv.fullName}</strong><p>{cv.email}</p><p className="break-all font-mono text-xs">{cv.id}</p><p>{cv.roundName}</p></td>
    <td>{cvState(cv.processingState)}<p>{cv.processingStage??'Chưa có dữ liệu'}</p></td>
    <td className="text-xs">Nộp: {cvDate(cv.submittedAt)}<p>Bắt đầu: {cvDate(cv.processingStartedAt)}</p><p>Kết thúc: {cvDate(cv.processingCompletedAt)}</p></td>
    <td>{cv.aiAgent??'Chưa ghi nhận Agent'}<p>{cv.aiModel??'Chưa ghi nhận model'}</p><p>{cv.aiFeature}</p></td>
    <td>{cv.retryCount} lần thử lại{cv.errorCode ? <><p className="font-semibold">{cvErrorLabel(cv.errorCode)}</p><p className="font-mono text-xs">{cv.errorCode}</p></> : <p>—</p>}</td>
    <td><a className="focus-ink inline-flex rounded-xl border border-[var(--ink)] px-3 py-2 font-semibold hover:bg-[var(--blue-mist)]"
     href={`/#/admin/ai-config/${encodeURIComponent(cv.id)}`} target="_blank" rel="noopener" aria-label={`Chi tiết CV ${cv.id} (tab mới)`}>Chi tiết</a></td>
   </tr>)}</tbody></table></div>}
   <div className="flex flex-wrap gap-2"><InkButton variant="outline" disabled={loading||filters.page===1} onClick={()=>setFilters({...filters,page:filters.page-1})}>Trang CV trước</InkButton><InkButton variant="outline" disabled={loading||filters.page*filters.pageSize>=state.data.total} onClick={()=>setFilters({...filters,page:filters.page+1})}>Trang CV tiếp</InkButton><InkButton variant="outline" disabled={loading} onClick={reload}>Cập nhật CV</InkButton></div>
  </>:null}
 </SketchCard>;
}
