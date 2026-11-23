import { render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { StudentParticipation } from "./student-records";

vi.mock("@/lib/api/participation", () => ({
  ownParticipation: async () => ({ items: [], summary: { total: 0, active: 0, registeredPenalty: 0 }, pageSize: 10 }),
}));
vi.mock("@/lib/api/replacements", () => ({
  ownReplacements: async () => ({
    limit: 50,
    items: [{
      sessionName: "Phiên mẫu",
      projectName: "Dự án mẫu",
      result: {
        replacementId: "replacement-one", approvedAt: "2026-11-23T09:00:00Z",
        reason: "Giảng viên đã xác nhận bàn giao.", transferredTaskIds: ["task-one"], preservedTaskCount: 2,
      },
    }],
  }),
}));

it("shows own replacement decisions separately from the incident list", async () => {
  render(<StudentParticipation />);
  expect(await screen.findByRole("heading", { name: "Dự án mẫu" })).toBeInTheDocument();
  expect(screen.getByText("Giảng viên đã xác nhận bàn giao.")).toBeInTheDocument();
  expect(screen.getByText(/1 nhiệm vụ được bàn giao · 2 bài/)).toBeInTheDocument();
  expect(await screen.findByText("Chưa có sự kiện về hạn nộp")).toBeInTheDocument();
});
