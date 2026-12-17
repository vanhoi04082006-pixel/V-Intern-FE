"use client";
import { useCallback,useEffect,useState } from 'react';
import { acknowledgeOperationalAlert,getOperationalAlertCurrent,getOperationalAlertHistory,OPERATIONAL_ALERT_STATES,type OperationalAlertAcknowledgement,type OperationalAlertFilters } from '@/lib/api/operational-alert-history';
import { useResource } from '@/lib/api/use-resource';
import { ErrorState,LoadingState } from '@/components/shared/data-state';
import { InkButton } from '@/ui-ux/components/notebook/reveal';
const labels={firing:'Bật lúc ghi nhận',clear:'Trong ngưỡng lúc ghi nhận',unknown:'Chưa xác nhận',not_applicable:'Không áp dụng'};
function measured(value:number|null,unit:string){if(value===null)return 'Unknown';if(unit==='bytes')return (value/1073741824).toFixed(2)+' GiB';if(unit==='fraction')return (value*100).toFixed(2)+'%';return String(value);}
export function OperationalAlertHistory(){
 const [filters,setFilters]=useState<OperationalAlertFilters>({page:1,pageSize:25,state:'',sourceId:'',search:'',acknowledged:''}),[draft,setDraft]=useState({state:'',sourceId:'',search:'',acknowledged:''});
 const history=useResource(useCallback((signal:AbortSignal)=>getOperationalAlertHistory(filters,signal),[filters])),current=useResource(useCallback((signal:AbortSignal)=>getOperationalAlertCurrent({page:1,pageSize:100,sourceId:filters.sourceId},signal),[filters.sourceId]));
 const [intent,setIntent]=useState<OperationalAlertAcknowledgement|null>(null),[busy,setBusy]=useState(false),[actionError,setActionError]=useState<unknown>(),[notice,setNotice]=useState('');
 const reloadHistory=history.reload,reloadCurrent=current.reload;
 useEffect(()=>{const timer=setInterval(()=>{if(!document.hidden){reloadHistory();reloadCurrent();}},30000);return()=>clearInterval(timer);},[reloadHistory,reloadCurrent]);
 async function acknowledge(eventId:string){const next=intent?.eventId===eventId?intent:{requestId:crypto.randomUUID(),eventId,reason:'investigating' as const};setIntent(next);setBusy(true);setActionError(undefined);setNotice('');try{await acknowledgeOperationalAlert(next);setIntent(null);setNotice('Đã ghi nhận đang điều tra. Trạng thái đo được vẫn giữ nguyên.');reloadHistory();reloadCurrent();}catch(error){setActionError(error);}finally{setBusy(false);}}
 const data=history.data,latest=current.data;
 return <section aria-label="Lịch sử cảnh báo vận hành" className="min-w-0 space-y-3 rounded-lg border border-border p-3">
  <h3 className="font-semibold">Lịch sử cảnh báo vận hành</h3>
  <p className="text-sm text-muted-foreground">Lưu từ SQL Server, phân trang tại Backend và cập nhật mỗi 30 giây. Xác nhận không tự tắt cảnh báo. Các sự kiện dưới đây giữ trạng thái tại thời điểm ghi nhận.</p>
  {latest&&<p className="text-sm">{latest.items.filter(item=>item.state==='unknown').length} nguồn đo chưa xác nhận trong {latest.items.length} quan sát hiện tại đã đọc / {latest.total} quan sát theo bộ lọc nguồn. {latest.items.filter(item=>item.state==='firing').length} đang bật trong phần đã đọc.</p>}
  {data&&<p className="text-sm">{data.total.toLocaleString('vi-VN')} sự kiện theo bộ lọc · Collector {data.monitor.enabled?'đã cấu hình':'chưa cấu hình'} · Gửi cảnh báo ra ngoài: chưa cấu hình.</p>}
  <form className="flex flex-wrap items-end gap-3" onSubmit={event=>{event.preventDefault();setFilters({...filters,...draft,page:1});}}>
   <label className="grid gap-1 text-sm">Tìm nguồn / mã / ID cảnh báo<input className="rounded border border-border bg-background px-2 py-1" maxLength={160} value={draft.search} onChange={event=>setDraft({...draft,search:event.target.value})}/></label>
   <label className="grid gap-1 text-sm">Nguồn collector<input className="rounded border border-border bg-background px-2 py-1" maxLength={64} value={draft.sourceId} onChange={event=>setDraft({...draft,sourceId:event.target.value})}/></label>
   <label className="grid gap-1 text-sm">Trạng thái lúc ghi nhận<select className="rounded border border-border bg-background px-2 py-1" value={draft.state} onChange={event=>setDraft({...draft,state:event.target.value})}><option value="">Tất cả</option>{OPERATIONAL_ALERT_STATES.map(state=><option key={state} value={state}>{labels[state]}</option>)}</select></label>
   <label className="grid gap-1 text-sm">Xác nhận xử lý<select className="rounded border border-border bg-background px-2 py-1" value={draft.acknowledged} onChange={event=>setDraft({...draft,acknowledged:event.target.value})}><option value="">Tất cả</option><option value="false">Chưa xác nhận</option><option value="true">Đã xác nhận</option></select></label>
   <InkButton type="submit" disabled={history.loading}>Lọc lịch sử cảnh báo</InkButton>
  </form>
  {history.loading&&!data&&<LoadingState/>}
  {history.error ? <ErrorState error={history.error} title="Chưa tải được lịch sử cảnh báo" onRetry={reloadHistory}/> : null}
  {current.error ? <ErrorState error={current.error} title="Chưa xác nhận được nguồn đo hiện tại" onRetry={reloadCurrent}/> : null}
  {notice&&<p role="status" className="text-sm">{notice}</p>}{actionError ? <><ErrorState error={actionError} title="Chưa xác nhận được thao tác cảnh báo"/>{intent&&<InkButton disabled={busy} onClick={()=>void acknowledge(intent.eventId)}>Thử lại xác nhận cảnh báo</InkButton>}</> : null}
  {data&&<><div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead><tr><th className="p-2">Nguồn / mã</th><th className="p-2">Trạng thái</th><th className="p-2">Giá trị / ngưỡng</th><th className="p-2">Thời điểm</th><th className="p-2">Xử lý</th></tr></thead><tbody>{data.items.map(item=><tr key={item.id} className="border-t border-border"><td className="p-2"><span>{item.sourceId}</span><br/><code>{item.code}</code></td><td className="p-2">{labels[item.state]}</td><td className="p-2">{measured(item.observedValue,item.unit)} / {measured(item.threshold,item.unit)}</td><td className="p-2">{new Date(item.observedAt).toLocaleString('vi-VN')}</td><td className="p-2">{item.acknowledgementCount>0?`${item.acknowledgementCount} xác nhận`:['firing','unknown'].includes(item.state)?<InkButton disabled={busy||Boolean(actionError&&intent)} onClick={()=>void acknowledge(item.id)}>Ghi nhận đang điều tra</InkButton>:'Không cần xác nhận'}</td></tr>)}</tbody></table></div>
   {data.items.length===0&&<p className="text-sm">Chưa có sự kiện khớp bộ lọc. Thiếu lịch sử không chứng minh hệ thống đang khỏe.</p>}
   <div className="flex items-center gap-3"><InkButton aria-label="Cảnh báo trang trước" disabled={filters.page<=1||history.loading} onClick={()=>setFilters({...filters,page:filters.page-1})}>Trước</InkButton><span className="text-sm">Trang {data.page}</span><InkButton aria-label="Cảnh báo trang sau" disabled={data.page*data.pageSize>=data.total||history.loading} onClick={()=>setFilters({...filters,page:filters.page+1})}>Sau</InkButton></div>
  </>}
 </section>;
}
