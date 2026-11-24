import { expect, it, vi } from "vitest";
import { getSessionParticipation } from "./operations";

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
