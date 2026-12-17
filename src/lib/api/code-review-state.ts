export const CODE_REVIEW_STATES=['queued','waiting_ai','running','awaiting_instructor','needs_changes','inconclusive','failed','cancelled'] as const;
export type CodeReviewStatus=typeof CODE_REVIEW_STATES[number];
export const isCodeReviewActive=(status:string|undefined)=>status==='queued'||status==='waiting_ai'||status==='running';
