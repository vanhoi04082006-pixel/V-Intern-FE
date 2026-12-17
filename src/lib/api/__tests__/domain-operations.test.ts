import { expect, it } from 'vitest';
import { parseDomainWorkers } from '../domain-operations';

const fixture = () => ({ items: [{ id: '00000000-0000-4000-8000-000000000001', instanceId: '00000000-0000-4000-8000-000000000002', queueKey: 'cv', protocolVersion: 1, enabled: true, localLimit: 2, activeClaims: null, suspended: false, stopping: false, version: 0, registeredAt: '2026-12-04T00:00:00Z', heartbeatAt: '2026-12-04T00:00:00Z', lastTickAt: null, availability: 'unknown' }], queues: [{ key: 'cv', paused: false, concurrencyLimit: null, version: 0, updatedAt: '2026-12-04T00:00:00Z', managed: true, concurrencyManaged: true, appliesTo: 'new_claims_only' }], total: 1, page: 1, pageSize: 25, observedAt: '2026-12-04T00:00:00Z', heartbeatDefinition: 'SQL heartbeat within 45 seconds', startupConfigurationRequired: true });
it('preserves unknown counters and unconfigured limits rather than converting them into zero', () => {
  const result = parseDomainWorkers(fixture()); expect(result.items[0].activeClaims).toBeNull(); expect(result.queues[0].concurrencyLimit).toBeNull();
});
it('rejects invalid worker states, dates and unsafe operational versions', () => {
  for (const patch of [{ version: -1 }, { activeClaims: -1 }, { availability: 'healthy' }, { heartbeatAt: 'yesterday' }, { localLimit: 65 }]) {
    const raw = fixture(); Object.assign(raw.items[0], patch); expect(() => parseDomainWorkers(raw)).toThrow();
  }
});
it('accepts the speech worker capability and preserves its SQL concurrency limit', () => {
  const original = fixture(), raw = { ...original, items: original.items.map(item => ({ ...item, queueKey: 'interview_speech' })),
    queues: original.queues.map(queue => ({ ...queue, key: 'interview_speech', concurrencyLimit: 1 })) };
  const parsed = parseDomainWorkers(raw); expect(parsed.items[0].queueKey).toBe('interview_speech');
  expect(parsed.queues[0]).toMatchObject({ key: 'interview_speech', managed: true, concurrencyManaged: true, concurrencyLimit: 1 });
});
