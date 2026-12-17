import { notificationOutcome, notificationOutcomeLabels } from '@/lib/notification-presentation';

export function NotificationOutcome({ type }: { type?: string | null }) {
  const outcome = notificationOutcome(type);
  if (!outcome) return null;
  return <span data-outcome={outcome} className={`inline-flex rounded-md border px-2 py-1 text-xs font-bold ${outcome === 'needs_changes' ? 'border-[var(--danger)] bg-[color-mix(in_srgb,var(--danger)_10%,transparent)] text-[var(--danger)]' : outcome === 'approved' ? 'border-[var(--success)] text-[var(--success)]' : 'border-current text-[var(--ink-soft)]'}`}>
    {outcome === 'needs_changes' && <span aria-hidden="true" className="mr-1">⚠</span>}{notificationOutcomeLabels[outcome]}
  </span>;
}
