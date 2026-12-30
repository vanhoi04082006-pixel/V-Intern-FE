import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";
import { getTask, listTasks, updateOwnTask, type Task } from "@/lib/api/work";
import { useApp } from "@/ui-ux/lib/store";
import { toast } from "sonner";
import StudentSprint from "./student-sprint";

vi.mock("@/lib/api/work", async original => ({ ...await original<typeof import("@/lib/api/work")>(), listTasks: vi.fn(), getTask: vi.fn(), updateOwnTask: vi.fn() }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() } }));

const current: Task = { id: "current", code: "TASK-10", title: "Làm chức năng mới", description: null, projectId: "project", sprintId: "new", assigneeId: "me", status: "todo", priority: "medium", progress: 0, dueDate: null, storyPoints: null, version: 1, sprint: { id: "new", code: "SP-2", name: "Đợt mới", status: "active" }, workflow: { editable: true, blockedBy: [] } };
const completed: Task = { ...current, id: "completed", title: "Việc đã bàn giao", status: "done", sprintId: "old", sprint: { id: "old", code: "SP-1", name: "Đợt trước", status: "completed" }, workflow: { editable: false, blockedBy: [] } };

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(listTasks).mockImplementation(async query => ({ items: query?.get("page") === "2" ? [completed] : [current], total: 2, page: Number(query?.get("page")), pageSize: 1, totalPages: 2 }));
  vi.mocked(getTask).mockResolvedValue({ ...current, version: 7 });
  vi.mocked(updateOwnTask).mockResolvedValue({ ...current, status: "doing" });
});

it("includes completed work from earlier sprints and every authorized page by default", async () => {
  render(<StudentSprint />);
  const done = await screen.findByRole("article", { name: completed.title });
  expect(within(done).getByRole("link", { name: "Xem kết quả" })).toBeVisible();
  expect(within(done).queryByRole("button", { name: "Bắt đầu" })).toBeNull();
  expect(screen.getByLabelText("Đợt công việc")).toHaveValue("");
  expect(vi.mocked(listTasks).mock.calls.every(([query]) => query?.get("mine") === "true" && query.get("reviewStage") === "all")).toBe(true);
  fireEvent.change(screen.getByLabelText("Đợt công việc"), { target: { value: "new" } });
  expect(screen.queryByRole("article", { name: completed.title })).toBeNull();
  expect(screen.getByRole("article", { name: current.title })).toBeVisible();
});

it("starts a task using its latest server version and reports a saved action", async () => {
  render(<StudentSprint />);
  fireEvent.click(await screen.findByRole("button", { name: "Bắt đầu" }));
  await waitFor(() => expect(updateOwnTask).toHaveBeenCalledWith(current.id, { status: "doing", expectedVersion: 7 }));
  await waitFor(() => expect(toast.success).toHaveBeenCalledWith("Đã bắt đầu TASK-10."));
});

it("explains prerequisites before a blocked start and opens the real submission page for doing work", async () => {
  const blocked = { ...current, workflow: { editable: true, blockedBy: ["TASK-9"] } };
  const doing: Task = { ...current, id: "doing", title: "Việc đang làm", status: "doing" };
  vi.mocked(listTasks).mockResolvedValue({ items: [blocked, doing], total: 2, totalPages: 1, page: 1, pageSize: 50 });
  const navigate = vi.spyOn(useApp.getState(), "navigate").mockImplementation(() => {});
  render(<StudentSprint />);
  fireEvent.click(await screen.findByRole("button", { name: "Bắt đầu" }));
  expect(toast.error).toHaveBeenCalledWith(expect.stringContaining("TASK-9"));
  expect(updateOwnTask).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Nộp bài" }));
  expect(navigate).toHaveBeenCalledWith("work/doing", "/intern/work/doing");
  navigate.mockRestore();
});
