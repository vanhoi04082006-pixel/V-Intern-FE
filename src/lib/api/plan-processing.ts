import { boolean,invalid,nullable,number,oneOf,record,string } from './parse';
export function parsePlanProcessing(raw:unknown){
 if(raw===undefined||raw===null)return null;const r=record(raw),attempts=nullable(r.attempts,number);
 if(attempts!==null&&(!Number.isSafeInteger(attempts)||attempts<0||attempts>3))invalid();
 const date=(value:unknown)=>nullable(value,raw=>{const parsed=string(raw);if(!Number.isFinite(Date.parse(parsed)))invalid();return parsed;});
 return {phase:oneOf(r.phase,['queued','claimed','waiting_ai','running','ready','failed','cancelled','review_required'] as const),attempts,
  startedAt:date(r.startedAt),completedAt:date(r.completedAt),deadlineAt:date(r.deadlineAt),nextAttemptAt:date(r.nextAttemptAt),queuePaused:nullable(r.queuePaused,boolean)};
}
export type PlanProcessing=NonNullable<ReturnType<typeof parsePlanProcessing>>;
