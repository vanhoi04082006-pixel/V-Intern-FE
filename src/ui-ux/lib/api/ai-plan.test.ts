import { expect, it, vi } from "vitest";
import { getAiPlan } from "./ai-plan";

const request = vi.hoisted(() => vi.fn());
vi.mock("./client", () => ({ request }));

it("reads a failed detached plan without treating its error envelope as invalid", async () => {
  request.mockImplementationOnce((_route, parse) => parse({
    planId: "plan-id",
    status: "failed",
    draft: null,
    warnings: [],
    error: { code: "AI_INVALID_RESPONSE", message: "The provider did not return an acceptable plan." },
  }));
  await expect(getAiPlan("plan-id")).resolves.toMatchObject({
    status: "failed", draft: null, error: "The provider did not return an acceptable plan.",
  });
});

it("preserves dependency keys across a persisted draft read", async () => {
  request.mockImplementationOnce((_route, parse) => parse({
    planId: "plan-id",
    status: "ready",
    draft: {
      sprints: [{ name: "Feedback", tasks: [
        { key: "form", title: "Feedback form" },
        { key: "test", title: "Validation tests", dependsOn: ["form"] },
      ] }],
    },
  }));
  const plan = await getAiPlan("plan-id");
  expect(plan.draft?.sprints[0].tasks[1]).toMatchObject({ key: "test", dependsOn: ["form"] });
});
