import type {parseOperationsAlerts} from '@/lib/api/operations-alerts';
type Alerts=ReturnType<typeof parseOperationsAlerts>;
const labels={HOST_RAM_LOW:'RAM máy chủ API còn dưới ngưỡng',PROJECT_DISK_LOW:'Ổ lưu trữ dự án còn dưới ngưỡng',SQL_POOL_WAITERS:'Có request đang chờ SQL connection',HTTP_SERVER_FAILURES:'Tỷ lệ request lỗi vượt ngưỡng',LOCAL_AI_UNAVAILABLE:'AI local không khả dụng'};
function measured(value:number|null,unit:string){
 if(value===null)return 'Unknown';
 if(unit==='bytes')return `${(value/1073741824).toFixed(2)} GiB`;
 if(unit==='fraction')return `${(value*100).toFixed(2)}%`;
 if(unit==='availability')return value===1?'Khả dụng':'Không khả dụng';
 return String(value);
}
export function OperationalAlerts({data}:{data:Alerts|undefined}){
 if(!data)return <section aria-label="Cảnh báo vận hành"><h3 className="font-semibold">Cảnh báo vận hành</h3><p className="text-sm text-muted-foreground">Chưa có nguồn đánh giá cảnh báo.</p></section>;
 const firing=data.checks.filter(row=>row.state==='firing'),unknown=data.checks.filter(row=>row.state==='unknown'),clear=data.checks.filter(row=>row.state==='clear'),excluded=data.checks.filter(row=>row.state==='not_applicable');
 return <section aria-label="Cảnh báo vận hành" className="space-y-2 rounded-lg border border-border p-3"><h3 className="font-semibold">Cảnh báo vận hành</h3>
  <p className="text-sm">{firing.length} cảnh báo đang bật · {clear.length} kiểm tra trong ngưỡng · {unknown.length} kiểm tra chưa đủ dữ liệu · {excluded.length} không áp dụng.</p>
  {firing.length>0&&<ul className="list-inside list-disc space-y-1">{firing.map(row=><li key={row.code}><strong>{row.severity==='critical'?'Lỗi':'Cảnh báo'}: {labels[row.code]}</strong><span className="text-sm"> · Đo được {measured(row.observedValue,row.unit)} · Ngưỡng {measured(row.threshold,row.unit)}</span></li>)}</ul>}
  {unknown.length>0&&<p className="text-sm text-muted-foreground">Chưa đủ dữ liệu: {unknown.map(row=>labels[row.code]).join('; ')}.</p>}
  <p className="text-sm text-muted-foreground">Chính sách {data.policyVersion}: RAM dưới 1 GiB; ổ dự án dưới 2 GiB; SQL có connection chờ; request lỗi từ 5% với ít nhất 100 request hoàn tất. Tỷ lệ lỗi gồm HTTP 5xx và request đóng sớm, tính từ lúc tiến trình API chạy. AI mô phỏng hoặc provider khác không xác nhận sức khỏe Ollama.</p>
  <p className="text-sm text-muted-foreground">Mẫu {new Date(data.observedAt).toLocaleString('vi-VN')}. Đây là ảnh chụp hiện tại của tiến trình API; lịch sử SQL nằm trong phần Lịch sử cảnh báo vận hành khi collector được cấu hình. Chưa cấu hình gửi thông báo ra ngoài.</p>
 </section>;
}
