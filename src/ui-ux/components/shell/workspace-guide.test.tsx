import { afterAll, beforeAll, beforeEach, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { canNavigate } from "@/ui-ux/lib/store";
import type { Role } from "@/ui-ux/lib/types";
import { WorkspaceGuide } from "./workspace-guide";
import { workspaceGuideSteps } from "./workspace-guide-steps";

const request = vi.hoisted(() => vi.fn());
vi.mock("@/lib/api/client", () => ({ request }));

const dialogApi = HTMLDialogElement.prototype;
const savedMethods = Object.getOwnPropertyDescriptors(dialogApi);

beforeAll(() => {
  Object.defineProperties(dialogApi, {
    showModal: { configurable: true, value(this: HTMLDialogElement) { this.setAttribute("open", ""); } },
    close: { configurable: true, value(this: HTMLDialogElement) { this.removeAttribute("open"); } },
  });
});

afterAll(() => {
  for (const method of ["showModal", "close"]) {
    if (savedMethods[method]) Object.defineProperty(dialogApi, method, savedMethods[method]);
    else Reflect.deleteProperty(dialogApi, method);
  }
});

beforeEach(() => {
  localStorage.clear();
  request.mockReset().mockResolvedValue({ completedAt: null });
});

const roleNames: Record<Role, string> = { intern: "Sinh viên", instructor: "Giảng viên", admin: "Quản trị viên" };

function renderGuide(role: Role, path = "recruitment", canOpen: (route: string) => boolean = () => true) {
  const onNavigate = vi.fn();
  render(<>
    <main id="workspace-content" tabIndex={-1} />
    <WorkspaceGuide userId="user" role={role} roleName={roleNames[role]} route={path} canOpen={canOpen} onNavigate={onNavigate} />
  </>);
  return { onNavigate, user: userEvent.setup() };
}

it.each([
  { role: "intern", first: "Bắt đầu từ Tổng quan", detail: "Vào phòng phỏng vấn", button: "Mở Phỏng vấn trực tuyến", route: "recruitment", advances: 1 },
  { role: "instructor", first: "Xem việc cần xử lý", detail: "Duyệt bài và xác nhận điểm", button: "Mở Chấm bài", route: "grading", advances: 5 },
  { role: "admin", first: "Bắt đầu từ Tổng quan", detail: "Liên kết GitHub và chọn tài khoản tạo kho", button: "Mở GitHub", route: "github", advances: 2 },
] as const)("opens the relevant page from the $role guide", async ({ role, first, detail, button, route, advances }) => {
  expect(workspaceGuideSteps[role].length).toBeGreaterThan(6);
  for (const step of workspaceGuideSteps[role]) {
    expect(step.route && canNavigate(role, step.route)).toBe(true);
  }
  const { user, onNavigate } = renderGuide(role);
  await user.click(screen.getByRole("button", { name: "Xem lại hướng dẫn" }));
  expect(screen.getByRole("dialog", { name: first })).toBeVisible();
  for (let index = 0; index < advances; index++) {
    await user.click(screen.getByRole("button", { name: "Tiếp theo" }));
  }
  const dialog = screen.getByRole("dialog", { name: detail });
  expect(within(dialog).getByRole("heading")).toHaveFocus();
  await user.click(within(dialog).getByRole("button", { name: button }));
  expect(onNavigate).toHaveBeenCalledExactlyOnceWith(route);
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  await waitFor(() => expect(screen.getByRole("main")).toHaveFocus());
});

it("shows the tour once on overview and allows going back, skipping and replaying", async () => {
  const { user } = renderGuide("intern", "overview");
  const firstStep = "Bắt đầu từ Tổng quan";
  const replay = screen.getByRole("button", { name: "Xem lại hướng dẫn" });
  expect(await screen.findByRole("dialog", { name: firstStep })).toBeVisible();
  await user.click(screen.getByRole("button", { name: "Tiếp theo" }));
  expect(screen.getByRole("dialog", { name: "Vào phòng phỏng vấn" })).toBeVisible();
  await user.click(screen.getByRole("button", { name: "Quay lại" }));
  expect(screen.getByRole("dialog", { name: firstStep })).toBeVisible();
  await user.click(screen.getByRole("button", { name: "Bỏ qua" }));
  expect(localStorage.getItem("vintern:workspace-guide:v1:user")).toBeTruthy();
  expect(request).toHaveBeenCalledWith("/auth/workspace-guide", expect.any(Function), { method: "POST" });
  await user.click(replay);
  fireEvent(screen.getByRole("dialog", { name: firstStep }), new Event("cancel", { cancelable: true }));
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  await waitFor(() => expect(replay).toHaveFocus());
});

it("explains the student step even when the corresponding workspace page is locked", async () => {
  const { user, onNavigate } = renderGuide("intern", "project", route => route !== "sprint");
  await user.click(screen.getByRole("button", { name: "Xem lại hướng dẫn" }));
  for (let index = 0; index < 3; index++) {
    await user.click(screen.getByRole("button", { name: "Tiếp theo" }));
  }
  const dialog = screen.getByRole("dialog", { name: "Xem việc cần làm trong đợt" });
  expect(dialog).toHaveTextContent("Bảng công việc");
  expect(dialog).toHaveTextContent("Mục này sẽ mở sau khi bạn được phân công dự án.");
  expect(within(dialog).queryByRole("button", { name: "Mở Bảng công việc" })).not.toBeInTheDocument();
  expect(onNavigate).not.toHaveBeenCalled();
});

it("keeps an existing completion and offers the updated guide on demand", async () => {
  request.mockResolvedValue({ completedAt: "2026-12-20T15:00:00Z" });
  const { user } = renderGuide("admin", "overview");
  await waitFor(() => expect(request).toHaveBeenCalledWith("/auth/workspace-guide", expect.any(Function), expect.any(Object)));
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: "Xem lại hướng dẫn" }));
  expect(screen.getByRole("dialog", { name: "Bắt đầu từ Tổng quan" })).toHaveTextContent(`Bước 1/${workspaceGuideSteps.admin.length + 1}`);
});

it("lets an admin jump to a setup step and open its actual workspace page", async () => {
  const { user, onNavigate } = renderGuide("admin");
  await user.click(screen.getByRole("button", { name: "Xem lại hướng dẫn" }));
  await user.selectOptions(
    screen.getByRole("combobox", { name: "Chuyển đến bước" }),
    screen.getByRole("option", { name: /Chuẩn bị nội quy trước khi giao dự án/ }),
  );
  const step = screen.getByRole("dialog", { name: "Chuẩn bị nội quy trước khi giao dự án" });
  expect(step).toHaveTextContent("Nội quy và Thư viện câu hỏi → Nội quy và bài kiểm tra");
  expect(step).toHaveTextContent("Lưu nội quy");
  await user.click(within(step).getByRole("button", { name: "Mở Nội quy và bài kiểm tra" }));
  expect(onNavigate).toHaveBeenCalledExactlyOnceWith("orientation");
});
