import { expect, it, vi } from "vitest";
import { getMyAiRecommendations, refreshMyAiRecommendations } from "./student-extra";

const request = vi.hoisted(() => vi.fn());
vi.mock("./client", () => ({ request }));

it.each([getMyAiRecommendations, refreshMyAiRecommendations])(
  "reads the persisted backend recommendation envelope via %p",
  async (load) => {
    request.mockImplementationOnce((_route, parse) => parse({
      id: "snapshot-id",
      createdAt: "2026-11-24T11:45:00.000Z",
      reused: true,
      recommendations: {
        summary: "Kết quả tổng hợp",
        recommendations: [{
          title: "Theo dõi công việc",
          reason: "Số nhiệm vụ hoàn thành hiện là 0.",
          actions: ["Chọn một nhiệm vụ nhỏ"],
          evidenceMetricCodes: ["completedTaskCount"],
        }],
      },
    }));
    await expect(load()).resolves.toMatchObject({
      generatedAt: "2026-11-24T11:45:00.000Z",
      reused: true,
      items: [{
        title: "Theo dõi công việc",
        message: "Số nhiệm vụ hoàn thành hiện là 0.",
        actions: ["Chọn một nhiệm vụ nhỏ"],
        evidenceMetricCodes: ["completedTaskCount"],
      }],
    });
  },
);
