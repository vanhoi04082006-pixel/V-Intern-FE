import {render,screen,within} from '@testing-library/react';
import {expect,it} from 'vitest';
import {OperationalAlerts} from '../operational-alerts';
import {parseOperationsAlerts} from '@/lib/api/operations-alerts';
const checks=[
 {code:'HOST_RAM_LOW',state:'firing',severity:'warning',observedValue:536870912,threshold:1073741824,unit:'bytes',window:'point_in_time'},
 {code:'PROJECT_DISK_LOW',state:'clear',severity:'warning',observedValue:3221225472,threshold:2147483648,unit:'bytes',window:'point_in_time'},
 {code:'SQL_POOL_WAITERS',state:'clear',severity:'warning',observedValue:0,threshold:0,unit:'acquisitions',window:'point_in_time'},
 {code:'HTTP_SERVER_FAILURES',state:'unknown',severity:'warning',observedValue:null,threshold:.05,unit:'fraction',window:'since_process_start'},
 {code:'LOCAL_AI_UNAVAILABLE',state:'not_applicable',severity:'critical',observedValue:null,threshold:1,unit:'availability',window:'runtime_probe'},
];
const sample=(rows=checks)=>parseOperationsAlerts({policyVersion:'local-operations-v1',scope:'api_process_snapshot',observedAt:'2026-12-06T00:00:00Z',checks:rows});
it('shows measured alerts and unavailable checks without claiming global health',()=>{
 render(<OperationalAlerts data={sample()}/>);const region=screen.getByRole('region',{name:'Cảnh báo vận hành'});
 expect(within(region).getByText(/1 cảnh báo đang bật · 2 kiểm tra trong ngưỡng · 1 kiểm tra chưa đủ dữ liệu · 1 không áp dụng/)).toBeInTheDocument();
 expect(within(region).getByText(/Đo được 0.50 GiB · Ngưỡng 1.00 GiB/)).toBeInTheDocument();
 expect(within(region).getByText(/Chưa đủ dữ liệu: Tỷ lệ request lỗi/)).toBeInTheDocument();
 expect(within(region).getByText(/lịch sử SQL nằm trong phần Lịch sử cảnh báo vận hành khi collector được cấu hình/)).toBeInTheDocument();
 expect(within(region).queryByText(/chưa có lịch sử cảnh báo/)).not.toBeInTheDocument();
});
it('replaces a recovered alert on the next actual snapshot',()=>{
 const view=render(<OperationalAlerts data={sample()}/>);
 view.rerender(<OperationalAlerts data={sample(checks.map(row=>row.code==='HOST_RAM_LOW'?{...row,state:'clear',observedValue:2147483648}:row))}/>);
 expect(screen.queryByRole('list')).not.toBeInTheDocument();expect(screen.getByText(/0 cảnh báo đang bật · 3 kiểm tra trong ngưỡng · 1 kiểm tra chưa đủ dữ liệu/)).toBeInTheDocument();
});
it('uses an explicit missing-source message for older or unavailable API responses',()=>{
 render(<OperationalAlerts data={null}/>);expect(screen.getByText('Chưa có nguồn đánh giá cảnh báo.')).toBeInTheDocument();expect(screen.queryByText(/0 cảnh báo/)).not.toBeInTheDocument();
});
