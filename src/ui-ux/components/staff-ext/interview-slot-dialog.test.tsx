import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { InterviewSlotDialog } from "./interview-slot-dialog";

const api = vi.hoisted(() => ({ createInterviewSlot: vi.fn(), listCareerRoleOptions: vi.fn() }));
vi.mock("@/ui-ux/lib/api/recruitment", () => api);

const round = { id: "round-one", opensAt: "2030-01-01T00:00:00Z" };

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(Date, "now").mockReturnValue(Date.parse("2029-12-30T12:00:00Z"));
  api.listCareerRoleOptions.mockResolvedValue([{ code: "frontend", label: "Frontend" }]);
  api.createInterviewSlot.mockResolvedValue({});
});
afterEach(() => vi.restoreAllMocks());

it("uses Vietnam wall time and derives the end date across midnight", async () => {
  const onCreated = vi.fn();
  render(<InterviewSlotDialog round={round} onCreated={onCreated} onClose={vi.fn()} />);
  await screen.findByRole("option", { name: "Frontend" });
  fireEvent.change(screen.getByLabelText("Ngày phỏng vấn"), { target: { value: "2030-01-02" } });
  fireEvent.change(screen.getByLabelText("Giờ bắt đầu"), { target: { value: "23:30" } });
  fireEvent.change(screen.getByLabelText("Thời lượng"), { target: { value: "90" } });
  expect(screen.getByRole("status")).toHaveTextContent("Kết thúc lúc");
  expect(screen.getByRole("status")).toHaveTextContent("01:00");
  fireEvent.click(screen.getByRole("button", { name: "Thêm khung giờ", exact: true }));
  await waitFor(() => expect(onCreated).toHaveBeenCalledOnce());
  expect(api.createInterviewSlot).toHaveBeenCalledExactlyOnceWith("round-one", {
    roleCode: "frontend",
    startsAt: "2030-01-02T16:30:00.000Z",
    endsAt: "2030-01-02T18:00:00.000Z",
    timezone: "Asia/Ho_Chi_Minh",
    capacity: 5,
  });
});

it("keeps the form open and explains a slot before the round opens", async () => {
  render(<InterviewSlotDialog round={round} onCreated={vi.fn()} onClose={vi.fn()} />);
  await screen.findByRole("option", { name: "Frontend" });
  fireEvent.change(screen.getByLabelText("Ngày phỏng vấn"), { target: { value: "2030-01-01" } });
  fireEvent.change(screen.getByLabelText("Giờ bắt đầu"), { target: { value: "06:30" } });
  fireEvent.click(screen.getByRole("button", { name: "Thêm khung giờ", exact: true }));
  expect(await screen.findByRole("alert")).toHaveTextContent("Chọn giờ phỏng vấn sau giờ bắt đầu nhận hồ sơ");
  expect(api.createInterviewSlot).not.toHaveBeenCalled();
});

it("honors the advanced timezone and rejects a nonexistent daylight-saving time", async () => {
  render(<InterviewSlotDialog round={round} onCreated={vi.fn()} onClose={vi.fn()} />);
  await screen.findByRole("option", { name: "Frontend" });
  fireEvent.click(screen.getByText(/Đổi múi giờ/));
  fireEvent.change(screen.getByLabelText("Múi giờ (IANA)"), { target: { value: "America/New_York" } });
  fireEvent.change(screen.getByLabelText("Ngày phỏng vấn"), { target: { value: "2030-03-10" } });
  fireEvent.change(screen.getByLabelText("Giờ bắt đầu"), { target: { value: "02:30" } });
  fireEvent.click(screen.getByRole("button", { name: "Thêm khung giờ", exact: true }));
  expect(await screen.findByRole("alert")).toHaveTextContent("Kiểm tra ngày, giờ bắt đầu và múi giờ");
  expect(api.createInterviewSlot).not.toHaveBeenCalled();
  fireEvent.change(screen.getByLabelText("Giờ bắt đầu"), { target: { value: "03:30" } });
  fireEvent.click(screen.getByRole("button", { name: "Thêm khung giờ", exact: true }));
  await waitFor(() => expect(api.createInterviewSlot).toHaveBeenCalledExactlyOnceWith("round-one", expect.objectContaining({
    timezone: "America/New_York", startsAt: "2030-03-10T07:30:00.000Z", endsAt: "2030-03-10T08:30:00.000Z",
  })));
});
