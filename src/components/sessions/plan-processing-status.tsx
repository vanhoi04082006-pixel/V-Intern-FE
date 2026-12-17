import type { PlanProcessing } from '@/lib/api/plan-processing';
const labels={queued:'Đang chờ worker nhận việc',claimed:'Worker đã nhận lease, đang kiểm tra điều kiện',waiting_ai:'Đang chờ AI khả dụng',running:'AI đang tạo bản nháp',ready:'Bản nháp sẵn sàng để giảng viên xem xét',failed:'Tác vụ tạo bản nháp thất bại',cancelled:'Tác vụ tạo bản nháp đã hủy',review_required:'Tác vụ bị gián đoạn; cần đối soát trước khi tạo lại'};
export function PlanProcessingStatus({processing}:{processing?:PlanProcessing|null}){
 if(!processing)return null;
 return <div role="status" aria-label="Trạng thái xử lý kế hoạch" className="space-y-1 rounded border p-3 text-sm [overflow-wrap:anywhere]">
  <p>{labels[processing.phase]}</p>
  {processing.queuePaused===true&&['queued','claimed','waiting_ai'].includes(processing.phase)&&<p>Hàng đợi đang tạm dừng nhận việc mới. Trạng thái được giữ trong hệ thống.</p>}
  <p>Attempt đã dispatch: {processing.attempts??'Chưa ghi nhận'}/3 · Bắt đầu: {processing.startedAt?new Date(processing.startedAt).toLocaleString('vi-VN'):'Chưa ghi nhận'}</p>
  {processing.nextAttemptAt&&<p>Kiểm tra khả dụng tiếp theo: {new Date(processing.nextAttemptAt).toLocaleString('vi-VN')}</p>}
 </div>;
}
