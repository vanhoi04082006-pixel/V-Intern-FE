import { expect, it, vi } from "vitest";
import { draftSprintPlan, getAiPlan } from "./ai-plan";

const request = vi.hoisted(() => vi.fn());
vi.mock("./client", () => ({ request }));

it("keeps task-specific guides and outputs available for instructor review", async () => {
  request.mockImplementationOnce((_route, parse) => parse({
    templateVersion: 2,
    draft: { sprints: [{ name: "Nền tảng", tasks: [
      { title: "API", documentation: "1. Tạo danh sách.\n2. Kiểm tra 401.", expectedOutput: "API và test" },
      { title: "UI", documentation: "1. Hiển thị danh sách.\n2. Kiểm tra trạng thái rỗng." },
      { title: "Bản nháp cũ" },
    ] }] },
  }));
  const plan = await draftSprintPlan({ projectId: "project", sessionId: "session" });
  expect(plan.sprints[0].tasks[0]).toMatchObject({ documentation: "1. Tạo danh sách.\n2. Kiểm tra 401.", expectedOutput: "API và test" });
  expect(plan.sprints[0].tasks[1]).toMatchObject({ documentation: "1. Hiển thị danh sách.\n2. Kiểm tra trạng thái rỗng." });
  expect(plan.sprints[0].tasks[2]).toMatchObject({ documentation: null, expectedOutput: null });
  expect(plan.raw.sprints).toBeDefined();
});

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
    templateVersion: 2,
    draft: {
      sprints: [{ name: "Feedback", tasks: [
        { key: "form", title: "Feedback form" },
        { key: "test", title: "Validation tests", dependsOn: ["form"] },
      ] }],
    },
  }));
  const plan = await getAiPlan("plan-id");
  expect(plan.draft?.sprints[0].tasks[1]).toMatchObject({ key: "test", dependsOn: ["form"] });
  expect(plan.draft?.templateVersion).toBe(2);
});
