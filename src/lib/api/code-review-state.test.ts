import { expect,it } from 'vitest';
import { CODE_REVIEW_STATES,isCodeReviewActive } from './code-review-state';
it('treats queued/offline/processing as active, and terminal outcomes as settled',()=>{
 expect(CODE_REVIEW_STATES).toContain('cancelled');
 for(const status of ['queued','waiting_ai','running'])expect(isCodeReviewActive(status)).toBe(true);
 for(const status of ['failed','cancelled','inconclusive','needs_changes','awaiting_instructor',undefined])expect(isCodeReviewActive(status)).toBe(false);
});
