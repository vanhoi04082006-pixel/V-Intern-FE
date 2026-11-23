import { expect, it, vi } from "vitest";
import { listRoundApplications } from "./recruitment";

const request = vi.hoisted(() => vi.fn());
vi.mock("./client", () => ({ request }));

it("lists candidate records using the page parameter accepted by Nest", async () => {
  request.mockImplementationOnce((_route, parse) => parse({
    items: [{ id: "cv-id", fullName: "Ứng viên QA", email: "qa@example.test", status: "booked" }],
    total: 1, page: 1, pageSize: 25,
  }));

  await expect(listRoundApplications("round-id")).resolves.toEqual([
    expect.objectContaining({ id: "cv-id", fullName: "Ứng viên QA", status: "booked" }),
  ]);
  expect(request).toHaveBeenCalledWith("/recruitment-rounds/round-id/applications?page=1", expect.any(Function));
});
