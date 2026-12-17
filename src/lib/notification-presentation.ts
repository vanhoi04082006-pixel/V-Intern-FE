/** Outcome comes from a persisted server event, never from AI text or score guessing. */
export function notificationOutcome(type?: string | null): 'needs_changes' | 'approved' | 'pending' | null {
  if (type === 'task.ai_review.needs_changes' || type === 'task.reviewed.rework') return 'needs_changes';
  if (type === 'task.reviewed.approved') return 'approved';
  if (type === 'task.ai_review.awaiting_instructor' || type === 'task.ai_review.inconclusive') return 'pending';
  return null;
}
export const notificationOutcomeLabels = { needs_changes: 'Cần sửa và nộp lại', approved: 'Giảng viên đã duyệt', pending: 'Chưa có kết quả chính thức' };
