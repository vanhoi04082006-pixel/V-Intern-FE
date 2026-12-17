"use client";
import { useCallback,useEffect,useState } from 'react';
import { acknowledgeBackup,BACKUP_HEALTH,getBackupHistory,type BackupAcknowledgement,type BackupFilters } from '@/lib/api/backup-operations';
import { useResource } from '@/lib/api/use-resource';
import { ErrorState,LoadingState } from '@/components/shared/data-state';
import { SketchCard } from '@/ui-ux/components/notebook/ui';
import { InkButton } from '@/ui-ux/components/notebook/reveal';
const labels={healthy:'Trong ngưỡng lúc kiểm tra',stale:'Backup quá hạn',failed:'Kiểm tra thất bại',unknown:'Chưa đủ dữ liệu'};
const when=(value:string|null)=>value?new Date(value).toLocaleString('vi-VN'):'Chưa có dữ liệu';
export function BackupOperations(){
  const [filters,setFilters]=useState<BackupFilters>({page:1,pageSize:25,health:'',search:'',sourceId:''});
  const [draft,setDraft]=useState({health:'',search:'',sourceId:''});
  const state=useResource(useCallback((signal:AbortSignal)=>getBackupHistory(filters,signal),[filters]));
  const [intent,setIntent]=useState<BackupAcknowledgement|null>(null),[busy,setBusy]=useState(false),[actionError,setActionError]=useState<unknown>(),[notice,setNotice]=useState('');
  const reload=state.reload;
  useEffect(()=>{const timer=setInterval(()=>{if(!document.hidden)reload();},30000);return()=>clearInterval(timer);},[reload]);
  async function acknowledge(id:string){
    const next=intent?.observationId===id?intent:{requestId:crypto.randomUUID(),observationId:id,reason:'investigating' as const};
    setIntent(next);setBusy(true);setActionError(undefined);setNotice('');
    try{await acknowledgeBackup(next);setNotice('Đã ghi nhận đang điều tra. Kết quả kiểm tra backup được giữ nguyên.');setIntent(null);reload();}
    catch(error){setActionError(error);}finally{setBusy(false);}
  }
  const d=state.data;
  return <SketchCard as="section" hover={false} className="min-w-0 space-y-4 p-5" aria-label="Giám sát backup">
    <h2 className="text-base font-extrabold">Giám sát backup</h2>
    <p className="text-sm text-muted-foreground">Lịch sử kiểm tra từ SQL Server, phân trang tại Backend. Tự cập nhật mỗi 30 giây khi trang đang mở.</p>
    {d&&<><p className="text-sm">Nguồn kiểm tra: {d.monitor.enabled?'Đã cấu hình':'Chưa cấu hình'} · {d.monitor.running?'Đang kiểm tra':'Đang chờ'} · Lần quét hoàn tất: {when(d.monitor.lastScanAt)}.</p>
      {d.monitor.errorCode&&<p role="status">Nguồn kiểm tra hiện không khả dụng: {d.monitor.errorCode}. Kết quả cũ không xác nhận tình trạng hiện tại.</p>}
      <p className="text-sm text-muted-foreground">{d.total.toLocaleString('vi-VN')} quan sát theo bộ lọc. Kết quả dưới đây là tại thời điểm kiểm tra; lần quan sát quá 15 phút không chứng minh backup hiện còn khỏe.</p></>}
    <form className="flex flex-wrap items-end gap-3" onSubmit={e=>{e.preventDefault();setFilters({...filters,...draft,page:1});}}>
      <label className="grid gap-1 text-sm">Tìm nguồn / ID quan sát<input className="min-h-11 rounded border bg-transparent p-2" maxLength={80} value={draft.search} onChange={e=>setDraft({...draft,search:e.target.value})}/></label>
      <label className="grid gap-1 text-sm">Kết quả backup<select className="min-h-11 rounded border bg-[var(--paper)] p-2" value={draft.health} onChange={e=>setDraft({...draft,health:e.target.value})}><option value="">Tất cả</option>{BACKUP_HEALTH.map(value=><option key={value} value={value}>{labels[value]}</option>)}</select></label>
      <label className="grid gap-1 text-sm">Source ID<input className="min-h-11 rounded border bg-transparent p-2" maxLength={36} value={draft.sourceId} onChange={e=>setDraft({...draft,sourceId:e.target.value})} placeholder="UUID"/></label>
      <InkButton type="submit" variant="outline" disabled={state.loading||busy}>Lọc lịch sử backup</InkButton>
    </form>
    {state.loading&&!d?<LoadingState/>:state.error?<ErrorState title="Không đọc được lịch sử backup" error={state.error} onRetry={reload}/>:d&&<>
      {d.items.length===0?<p>Chưa có quan sát backup trong bộ lọc này. Chưa có bằng chứng để xác nhận backup thành công.</p>:<><p className="text-xs text-muted-foreground md:hidden">Vuốt ngang trong bảng để xem đầy đủ thời điểm, bằng chứng và thao tác.</p><div className="max-w-full overflow-x-auto" role="region" aria-label="Bảng lịch sử backup cuộn ngang" tabIndex={0}><table className="w-full min-w-[52rem] text-left text-sm"><caption className="sr-only">Lịch sử kiểm tra backup</caption>
        <thead><tr>{['Nguồn / quan sát','Thời điểm / kết quả','Bằng chứng','Xử lý'].map(label=><th key={label} scope="col" className="p-2">{label}</th>)}</tr></thead>
        <tbody>{d.items.map(row=><tr key={row.id} className="border-t border-border">
          <td className="p-2 align-top"><strong>{row.sourceLabel}</strong><p className="break-all text-xs">{row.sourceId}</p><p className="break-all text-xs">Quan sát {row.id}</p></td>
          <td className="p-2 align-top"><p>{when(row.observedAt)}</p><strong>{labels[row.health]}</strong><p>Toàn vẹn bundle: {row.integrity}</p>{Date.parse(d.observedAt)-Date.parse(row.observedAt)>900000&&<p className="font-semibold">Quan sát cũ — cần kiểm tra mới</p>}{row.alerts.map(alert=><p key={alert.code} className="break-all">{alert.code}</p>)}</td>
          <td className="max-w-xs p-2 align-top"><p>Bundle: {when(row.bundleCreatedAt)}</p><p>{row.verifiedBytes===null?'Chưa đo dung lượng':`${row.verifiedBytes.toLocaleString('vi-VN')} byte đã kiểm tra`}</p><p>SQL BAK: {row.sqlArtifactIncluded===null?'Chưa xác minh':row.sqlArtifactIncluded?'Có trong bundle':'Không có trong bundle'}</p><p>SQL restore / off-host: Chưa xác minh trong quan sát này</p><details><summary className="cursor-pointer">Hash bằng chứng</summary><p className="break-all">Manifest {row.manifestHash}</p><p className="break-all">Cấu hình {row.configurationHash}</p></details></td>
          <td className="p-2 align-top"><p>{row.acknowledgementCount} xác nhận xử lý</p>{row.health!=='healthy'&&<InkButton variant="outline" disabled={busy||state.loading} onClick={()=>void acknowledge(row.id)}>{busy&&intent?.observationId===row.id?'Đang ghi nhận…':actionError&&intent?.observationId===row.id?'Thử lại xác nhận':'Đánh dấu đang điều tra'}</InkButton>}</td>
        </tr>)}</tbody></table></div></>}
      <nav aria-label="Phân trang lịch sử backup" className="flex flex-wrap items-center gap-3"><InkButton variant="outline" disabled={state.loading||filters.page===1} onClick={()=>setFilters({...filters,page:filters.page-1})}>Backup trang trước</InkButton><span>Trang {d.page} / {Math.max(1,Math.ceil(d.total/d.pageSize))}</span><InkButton variant="outline" disabled={state.loading||d.page*d.pageSize>=d.total} onClick={()=>setFilters({...filters,page:filters.page+1})}>Backup trang sau</InkButton></nav>
    </>}
    {notice&&<p role="status">{notice}</p>}{actionError?<ErrorState title="Chưa xác nhận được thao tác backup" error={actionError} onRetry={()=>{if(intent)void acknowledge(intent.observationId);}}/>:null}
    <p className="text-xs text-muted-foreground">Phạm vi: toàn vẹn và độ mới của artifact. Restore SQL, bản sao trên máy độc lập, khóa khôi phục và RPO/RTO cần bằng chứng riêng. Xác nhận xử lý không đóng cảnh báo hoặc đổi kết quả.</p>
    <InkButton variant="outline" disabled={state.loading||busy} onClick={reload}>Cập nhật backup</InkButton>
  </SketchCard>;
}
