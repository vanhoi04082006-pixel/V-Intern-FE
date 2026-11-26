import { expect, it, vi } from "vitest";
import { getSessionParticipation, requestReplacementAdvice } from "./operations";

const request = vi.hoisted(() => vi.fn());
vi.mock("./client", () => ({ request }));

it("groups flat backend incidents and retains the version and AI eligibility", async () => {
  request.mockImplementationOnce((_route, parse) => parse({
    items: [
      { id: "late", internId: "INTERN-A", displayName: "Synthetic", kind: "late", status: "active", deadlineVersion: 3, replacementEligible: true },
      { id: "missing", internId: "intern-a", displayName: "Synthetic", kind: "missing", status: "excused", deadlineVersion: 1, replacementEligible: false },
    ],
    summary: { total: 2, active: 1, registeredPenalty: 5 },
  }));
  const report = await getSessionParticipation("session");
  expect(report.items).toHaveLength(1);
  expect(report.items[0].incidents).toMatchObject([
    { id: "late", deadlineVersion: 3, replacementEligible: true },
    { id: "missing", deadlineVersion: 1, replacementEligible: false },
  ]);
});

it("parses replacement advice with its suggested candidate and evidence", async () => {
  request.mockImplementationOnce((_route, parse) => parse({
    id: "advice-id",
    aiRunId: "ai-run",
    contextHash: "context-hash",
    requiresInstructorApproval: true,
    searchLimited: false,
    advice: {
      candidateId: "candidate-a",
      reason: "Có kinh nghiệm phù hợp với công việc của phiên.",
      evidenceRefs: ["candidate:candidate-a:recruitment"],
      limitations: [],
    },
    candidates: [{
      userId: "candidate-a",
      displayName: "Ứng viên tổng hợp",
      roleCode: "frontend",
      overallScore: 81,
      technicalScore: null,
      strengths: ["Kiểm thử biểu mẫu"],
      weaknesses: [],
      evaluatedAt: null,
      evidenceRef: "candidate:candidate-a:recruitment",
    }],
  }));

  const result = await requestReplacementAdvice("session", "incident");
  expect(result.requiresInstructorApproval).toBe(true);
  expect(result.advice.candidateId).toBe(result.candidates[0].userId);
  expect(result.advice.evidenceRefs).toContain(result.candidates[0].evidenceRef);
  expect(result.candidates[0].technicalScore).toBeNull();
});
