import { request } from "./client";
import * as p from "./parse";
export const rubricKeys = [
  "functional",
  "quality",
  "testing",
  "errors",
  "security",
  "dod",
] as const;
export type ReviewRubric = Record<(typeof rubricKeys)[number], number>;
function parseSubmission(value: unknown) {
  const v = p.record(value);
  return {
    id: p.string(v.id),
    taskId: p.string(v.taskId),
    internId: p.string(v.internId),
    prUrl: p.string(v.prUrl),
    summary: p.string(v.summary),
    status: p.oneOf(v.status, ["submitted", "approved", "rework", "ai_rework", "withdrawn"]),
    score: p.nullable(v.score, p.number),
    ...(v.baseScore === undefined ? {} : { baseScore: p.nullable(v.baseScore, p.number) }),
    ...(v.latePenalty === undefined ? {} : { latePenalty: p.nullable(v.latePenalty, p.number) }),
    ...(v.participationIncidentId === undefined ? {} : { participationIncidentId: p.nullable(v.participationIncidentId, p.string) }),
    feedback: p.nullable(v.feedback, p.string),
    headSha: p.nullable(v.headSha ?? null, p.string),
    ...(v.sourceRef === undefined ? {} : { sourceRef: p.nullable(v.sourceRef, p.string) }),
    ...(v.sourceKind === undefined ? {} : { sourceKind: p.nullable(v.sourceKind, value => p.oneOf(value, ['pull', 'commit', 'branch'])) }),
    ...(v.observedHeadSha === undefined ? {} : { observedHeadSha: p.nullable(v.observedHeadSha, p.string) }),
    ...(v.sourceChangedAt === undefined ? {} : { sourceChangedAt: p.nullable(v.sourceChangedAt, p.string) }),
    submittedAt: p.string(v.submittedAt),
  };
}
export type TaskSubmission = ReturnType<typeof parseSubmission>;
export const listSubmissions = (taskId: string, signal?: AbortSignal) =>
  request(
    `/tasks/${taskId}/submissions`,
    (value) => p.array(value, parseSubmission),
    { signal },
  );
export const submitCode = (
  taskId: string,
  body: { prUrl: string; summary: string; version: number; ref?: string },
) =>
  request(`/tasks/${taskId}/submissions`, parseSubmission, {
    method: "POST",
    body,
  });
export const withdrawCode = (id: string) =>
  request(`/submissions/${id}/withdraw`, parseSubmission, { method: "POST" });
export const confirmCodeReview = (
  id: string,
  body: {
    rubric: ReviewRubric;
    feedback: string;
    taskVersion: number;
    confirmedLatePenalty?: number;
  },
) =>
  request(`/submissions/${id}/review`, parseSubmission, {
    method: "POST",
    body,
  });
function parseCodeReviews(value: unknown) {
  return p.array(value, (item) => {
    const v = p.record(item);
    return {
      id: p.string(v.id),
      headSha: p.string(v.headSha),
      status: p.oneOf(v.status, [
        "queued",
        "waiting_ai",
        "running",
        "awaiting_instructor",
        "needs_changes",
        "inconclusive",
        "failed",
        "cancelled",
      ]),
      model: p.nullable(v.model, p.string),
      inputHash: p.nullable(v.inputHash, p.string),
      errorCode: p.nullable(v.errorCode, p.string),
      result: p.nullable(v.result, (result) => {
        const r = p.record(result),
          rawRubric = p.record(r.rubric);
        const rubric = Object.fromEntries(
          rubricKeys.map((key) => [key, p.number(rawRubric[key])]),
        ) as ReviewRubric;
        return {
          score: p.number(r.score),
          rubric,
          summary: p.string(r.summary),
          limitations: p.array(r.limitations, p.string),
          findings: p.array(r.findings, (finding) => {
            const f = p.record(finding);
            return {
              file: p.string(f.file),
              line: p.number(f.line),
              message: p.string(f.message),
              severity: p.string(f.severity),
            };
          }),
        };
      }),
      evidence: p.nullable(v.evidence, (value) => {
        const e = p.record(value),
          tests = e.trustedTests ? p.record(e.trustedTests) : null;
        return {
          complete: p.boolean(e.complete),
          warnings: p.array(e.warnings, p.string),
          tests: tests
            ? {
                status: p.string(tests.status),
                passed: p.number(tests.passed),
                failed: p.number(tests.failed),
                summary: p.string(tests.summary),
                executionTimeMs: p.nullable(tests.executionTimeMs ?? null, p.number),
                score: p.nullable(tests.score ?? null, p.number),
                checks: tests.checks === undefined ? [] : p.array(tests.checks, raw => { const c = p.record(raw); return { name: p.string(c.name), passed: p.boolean(c.passed), log: p.string(c.log) }; }),
              }
            : null,
        };
      }),
    };
  });
}
export const listCodeReviews = (id: string, signal?: AbortSignal) =>
  request(`/submissions/${id}/code-reviews`, parseCodeReviews, { signal });
export const runCodeReview = (id: string) =>
  request(`/submissions/${id}/code-reviews`, parseCodeReviews, {
    method: "POST",
  });
