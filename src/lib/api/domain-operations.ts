import { request } from './client';
import { array, boolean, invalid, nullable, number, oneOf, record, string } from './parse';

export const DOMAIN_QUEUES = ['cv', 'mail', 'repository_access', 'participation', 'repository_sync', 'learning_alerts', 'admission_no_show', 'knowledge_recovery', 'telemetry_export', 'planning', 'code_review', 'interview_speech', 'interview_evaluation'] as const;
const integer = (raw: unknown, min = 0, max = 2147483647) => { const value = number(raw); return Number.isSafeInteger(value) && value >= min && value <= max ? value : invalid(); };
const date = (raw: unknown) => { const value = string(raw); return /^\d{4}-\d{2}-\d{2}T.*Z$/.test(value) && Number.isFinite(Date.parse(value)) ? value : invalid(); };
const queue = (raw: unknown) => oneOf(raw, DOMAIN_QUEUES);
export function parseDomainWorkers(raw: unknown) {
  const r = record(raw);
  return { total: integer(r.total, 0, Number.MAX_SAFE_INTEGER), page: integer(r.page, 1), pageSize: integer(r.pageSize, 1, 100), observedAt: date(r.observedAt), heartbeatDefinition: string(r.heartbeatDefinition), startupConfigurationRequired: boolean(r.startupConfigurationRequired),
    queues: array(r.queues, rawQueue => { const q = record(rawQueue); return { key: queue(q.key), paused: boolean(q.paused), concurrencyLimit: nullable(q.concurrencyLimit, v => integer(v, 1, 64)), version: integer(q.version), updatedAt: date(q.updatedAt), managed: boolean(q.managed), concurrencyManaged: boolean(q.concurrencyManaged), appliesTo: oneOf(q.appliesTo, ['new_claims_only'] as const) }; }),
    items: array(r.items, rawWorker => { const w = record(rawWorker); return { id: string(w.id), instanceId: string(w.instanceId), queueKey: queue(w.queueKey), protocolVersion: integer(w.protocolVersion, 1, 1), enabled: boolean(w.enabled), localLimit: integer(w.localLimit, 1, 64), activeClaims: nullable(w.activeClaims, v => integer(v)), suspended: boolean(w.suspended), stopping: boolean(w.stopping), version: integer(w.version), registeredAt: date(w.registeredAt), heartbeatAt: date(w.heartbeatAt), lastTickAt: nullable(w.lastTickAt, date), availability: oneOf(w.availability, ['unknown', 'offline', 'disabled', 'stopping', 'suspended', 'busy', 'idle'] as const) }; }),
  };
}
export type WorkerFilters = { page: number; pageSize: number; queue: string; search: string; availability: string };
export type WorkerIntent = { queue: typeof DOMAIN_QUEUES[number]; version: number } & (
  { action: 'pause' | 'resume' } | { action: 'concurrency'; limit: number | null } | { action: 'suspend_worker' | 'resume_worker'; workerId: string }
);
export type WorkerCommand = WorkerIntent & { requestId: string };
function query(raw: Record<string, string | number>) { const q = new URLSearchParams(); for (const [key, value] of Object.entries(raw)) if (value !== '') q.set(key, String(value)); return q.toString(); }
export const getDomainWorkers = (filters: WorkerFilters, signal?: AbortSignal) => request('/admin/domain-operations?' + query(filters), parseDomainWorkers, { signal });
export const changeDomainWorkers = (intent: WorkerCommand) => request('/admin/domain-operations/control', raw => { const r = record(raw); return { queue: queue(r.queue), version: integer(r.version), appliesTo: oneOf(r.appliesTo, ['new_claims_only'] as const) }; }, { method: 'POST', body: intent });
export const getDomainWorkerHistory = (filters: { queue: string; page: number; pageSize: number }, signal?: AbortSignal) => request('/admin/domain-operations/history?' + query(filters), raw => {
  const r = record(raw); return { total: integer(r.total, 0, Number.MAX_SAFE_INTEGER), page: integer(r.page, 1), pageSize: integer(r.pageSize, 1, 100), items: array(r.items, value => { const item = record(value); return { requestId: string(item.requestId), actorId: string(item.actorId), queueKey: queue(item.queueKey), workerId: nullable(item.workerId, string), action: oneOf(item.action, ['pause', 'resume', 'concurrency', 'suspend_worker', 'resume_worker'] as const), createdAt: date(item.createdAt) }; }) };
}, { signal });
