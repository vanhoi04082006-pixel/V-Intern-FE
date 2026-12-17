"use client";
import { useCallback, useEffect, useState } from 'react';
import { changeDomainWorkers, DOMAIN_QUEUES, getDomainWorkerHistory, getDomainWorkers, type WorkerCommand, type WorkerFilters, type WorkerIntent } from '@/lib/api/domain-operations';
import { useResource } from '@/lib/api/use-resource';
import { ErrorState, LoadingState } from '@/components/shared/data-state';
import { SketchCard } from '@/ui-ux/components/notebook/ui';
import { InkButton } from '@/ui-ux/components/notebook/reveal';
import { cvDate } from './cv-processing-detail';

const states = { unknown: 'Chưa có dữ liệu', offline: 'Mất heartbeat', disabled: 'Polling tắt trong cấu hình khởi động', stopping: 'Đang dừng', suspended: 'Tạm ngừng nhận việc', busy: 'Có tick đang chạy', idle: 'Không có tick đang chạy' };
const actions = { pause: 'Tạm dừng queue', resume: 'Tiếp tục queue', concurrency: 'Đổi giới hạn nhận việc toàn hệ thống', suspend_worker: 'Ngừng nhận việc worker', resume_worker: 'Cho worker nhận việc' };
export function DomainWorkerOperations() {
  const [form, setForm] = useState({ queue: '', search: '', availability: '' });
  const [filters, setFilters] = useState<WorkerFilters>({ ...form, page: 1, pageSize: 25 });
  const [historyPage, setHistoryPage] = useState(1), [limits, setLimits] = useState<Record<string, string>>({});
  const [intent, setIntent] = useState<WorkerCommand | null>(null), [saving, setSaving] = useState(false), [error, setError] = useState<string | null>(null);
  const state = useResource(useCallback((signal: AbortSignal) => getDomainWorkers(filters, signal), [filters]));
  const history = useResource(useCallback((signal: AbortSignal) => getDomainWorkerHistory({ queue: filters.queue, page: historyPage, pageSize: 10 }, signal), [filters.queue, historyPage]));
  const { reload, loading } = state, historyReload = history.reload;
  useEffect(() => {
    const timer = setInterval(() => { if (document.visibilityState === 'visible' && !saving) { reload(); historyReload(); } }, 10000);
    return () => clearInterval(timer);
  }, [reload, historyReload, saving]);
  function prepare(command: WorkerIntent) {
    setError(null); setIntent({ ...command, requestId: crypto.randomUUID() });
  }
  async function confirm() {
    if (!intent || saving) return; setSaving(true); setError(null);
    try { await changeDomainWorkers(intent); setIntent(null); reload(); historyReload(); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Không xác nhận được kết quả. Gửi lại giữ nguyên mã yêu cầu để đối soát.'); }
    finally { setSaving(false); }
  }
  return <SketchCard as="section" hover={false} className="space-y-4 p-5" aria-label="Domain Worker Operations">
    <h2 className="text-base font-extrabold">Worker và điều khiển queue</h2>
    <p className="text-sm">Heartbeat được ghi trong SQL; còn mới trong 45 giây chỉ chứng minh process có liên lạc, không chứng minh job đang tiến triển. Tự cập nhật mỗi 10 giây. Chỉ hiển thị worker đã tích hợp giao thức điều hành.</p>
    <p className="text-caption">Lệnh chỉ tác động đến lượt nhận việc mới. Việc đã chạy tiếp tục theo lease và quyền nghiệp vụ. Bật polling vẫn cần cấu hình khởi động; giới hạn mới không tăng trần concurrency của từng process.</p>
    {state.data && <div className="space-y-2" aria-label="Điều khiển queue nghiệp vụ">{state.data.queues.map(q => <div key={q.key} className="flex flex-wrap items-center gap-3 rounded border p-3">
      <strong>{q.key}</strong>{q.managed ? <><span>{q.paused ? 'Đã tạm dừng queue' : 'Queue nhận việc mới'}</span><InkButton variant="outline" disabled={saving || intent !== null} onClick={() => prepare({ queue: q.key, action: q.paused ? 'resume' : 'pause', version: q.version })}>{q.paused ? 'Tiếp tục queue ' : 'Tạm dừng queue '}{q.key}</InkButton>
        {q.concurrencyManaged && <><span>Giới hạn toàn hệ thống: {q.concurrencyLimit ?? 'Chưa đặt'}</span><label className="grid gap-1 text-sm">Giới hạn {q.key === 'cv' ? 'CV' : q.key} mới (để trống để bỏ override)<input type="number" min={1} max={64} className="min-h-11 w-40 rounded border bg-transparent p-2" value={limits[q.key] ?? ''} onChange={e => setLimits(previous => ({ ...previous, [q.key]: e.target.value }))} /></label><InkButton variant="outline" disabled={saving || intent !== null || (limits[q.key] ?? '') !== '' && (!Number.isInteger(Number(limits[q.key])) || Number(limits[q.key]) < 1 || Number(limits[q.key]) > 64)} onClick={() => prepare({ queue: q.key, action: 'concurrency', version: q.version, limit: (limits[q.key] ?? '') === '' ? null : Number(limits[q.key]) })}>Áp dụng giới hạn {q.key === 'cv' ? 'CV' : q.key}</InkButton></>}
      </> : <span>Chưa tích hợp điều khiển queue</span>}</div>)}</div>}
    <form className="flex flex-wrap items-end gap-3" onSubmit={e => { e.preventDefault(); setFilters({ ...form, page: 1, pageSize: filters.pageSize }); setHistoryPage(1); }}>
      <label className="grid gap-1 text-sm">Queue worker<select className="min-h-11 rounded border bg-[var(--paper)] p-2" value={form.queue} onChange={e => setForm({ ...form, queue: e.target.value })}><option value="">Tất cả</option>{DOMAIN_QUEUES.map(q => <option key={q}>{q}</option>)}</select></label>
      <label className="grid gap-1 text-sm">Tìm worker / process ID<input className="min-h-11 rounded border bg-transparent p-2" maxLength={80} value={form.search} onChange={e => setForm({ ...form, search: e.target.value })} /></label>
      <label className="grid gap-1 text-sm">Trạng thái worker<select className="min-h-11 rounded border bg-[var(--paper)] p-2" value={form.availability} onChange={e => setForm({ ...form, availability: e.target.value })}><option value="">Tất cả</option>{Object.entries(states).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></label>
      <InkButton type="submit" variant="outline">Lọc worker</InkButton>
    </form>
    {state.error ? <ErrorState title="Không tải được worker" error={state.error} onRetry={reload} /> : !state.data ? <LoadingState /> : <>
      <p role="status">{state.data.total} worker khớp bộ lọc · Trang {state.data.page}/{Math.max(1, Math.ceil(state.data.total / state.data.pageSize))} · Quan sát SQL {cvDate(state.data.observedAt)}</p>
      <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Danh sách worker"><table className="ink-table min-w-[850px]"><thead><tr>{['Worker / process', 'Queue / trạng thái', 'Hoạt động quan sát', 'Heartbeat / tick', 'Điều khiển'].map(label => <th scope="col" key={label}>{label}</th>)}</tr></thead><tbody>{state.data.items.map(w => <tr key={w.id}>
        <td className="break-all font-mono text-xs">{w.id}<p>{w.instanceId}</p></td><td>{w.queueKey}<p>{states[w.availability]}</p></td>
        <td>{w.activeClaims === null ? 'Chưa đo tick đang chạy' : `${w.activeClaims} tick đang chạy`}<p>Trần local: {w.localLimit}</p></td><td>{cvDate(w.heartbeatAt)}<p>Tick cuối: {cvDate(w.lastTickAt)}</p></td>
        <td>{state.data!.queues.find(q => q.key === w.queueKey)?.managed && <InkButton variant="outline" disabled={saving || intent !== null} onClick={() => prepare({ queue: w.queueKey, action: w.suspended ? 'resume_worker' : 'suspend_worker', workerId: w.id, version: w.version })} aria-label={(w.suspended ? 'Cho worker nhận việc ' : 'Ngừng nhận việc worker ') + w.id}>{w.suspended ? 'Nhận việc' : 'Ngừng nhận việc'}</InkButton>}</td>
      </tr>)}</tbody></table>{!state.data.items.length && <p>Không có worker khớp bộ lọc.</p>}</div>
      <div className="flex flex-wrap gap-2"><InkButton variant="outline" disabled={loading || filters.page === 1} onClick={() => setFilters({ ...filters, page: filters.page - 1 })}>Trang worker trước</InkButton><InkButton variant="outline" disabled={loading || filters.page * filters.pageSize >= state.data.total} onClick={() => setFilters({ ...filters, page: filters.page + 1 })}>Trang worker tiếp</InkButton><InkButton variant="outline" disabled={loading} onClick={reload}>Cập nhật worker</InkButton></div>
    </>}
    {intent && <div role="region" aria-label="Xác nhận điều khiển worker" className="space-y-2 rounded border p-4"><strong>{actions[intent.action]} · {intent.queue}</strong><p className="break-all text-sm">{'workerId' in intent ? intent.workerId : intent.action === 'concurrency' ? `Giới hạn mới: ${intent.limit ?? 'Bỏ override'}` : 'Chỉ dừng hoặc tiếp tục nhận việc mới.'}</p><p className="break-all text-xs">Mã yêu cầu: {intent.requestId} · Phiên bản dự kiến: {intent.version}</p><p>Không hủy việc đang chạy; không gửi lại email, tạo repository hoặc chốt điểm.</p>{error && <p role="alert">{error}</p>}<div className="flex gap-2"><InkButton variant="outline" disabled={saving} onClick={() => void confirm()}>{saving ? 'Đang gửi…' : 'Xác nhận điều khiển'}</InkButton><InkButton variant="outline" disabled={saving} onClick={() => { setIntent(null); setError(null); }}>Đóng xác nhận</InkButton></div></div>}
    <details><summary className="cursor-pointer font-bold">Lịch sử điều khiển và Audit Log</summary>{history.error ? <ErrorState title="Không tải được lịch sử worker" error={history.error} onRetry={historyReload} /> : !history.data ? <LoadingState /> : <div className="space-y-2"><p>{history.data.total} lệnh đã lưu · Trang {history.data.page}</p><ul>{history.data.items.map(item => <li key={item.requestId} className="break-all border-b py-2 text-sm">{cvDate(item.createdAt)} · {actions[item.action]} · {item.queueKey}<p>Worker: {item.workerId ?? 'Toàn queue'} · Người thực hiện: {item.actorId}</p><p className="font-mono text-xs">{item.requestId}</p></li>)}</ul><div className="flex gap-2"><InkButton variant="outline" disabled={history.loading || historyPage === 1} onClick={() => setHistoryPage(historyPage - 1)}>Lịch sử worker trước</InkButton><InkButton variant="outline" disabled={history.loading || historyPage * 10 >= history.data.total} onClick={() => setHistoryPage(historyPage + 1)}>Lịch sử worker tiếp</InkButton></div></div>}</details>
  </SketchCard>;
}
