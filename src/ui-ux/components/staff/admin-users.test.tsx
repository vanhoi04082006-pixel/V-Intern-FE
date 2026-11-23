import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";
import AdminUsers from "./admin-users";

const request = vi.hoisted(() => vi.fn());
vi.mock("@/ui-ux/lib/api/client", () => ({ request }));
vi.mock("@/ui-ux/lib/store", () => ({
  useApp: (select: (state: { user: { permissions: string[] } }) => unknown) =>
    select({ user: { permissions: ["users.update"] } }),
}));

const original = {
  id: "student-1",
  displayName: "Sinh viên mẫu",
  username: "sinh-vien-mau",
  email: "student@example.test",
  status: "active",
  createdAt: "2026-11-23T09:00:00Z",
  lastLoginAt: null,
};

beforeEach(() => {
  request.mockReset();
  let user = { ...original };
  request.mockImplementation(async (path: string, parse: (value: unknown) => unknown, options?: {
    method?: string;
    body?: { displayName: string; username: string };
  }) => {
    if (path === "/users/student-1") {
      if (options?.method === "PATCH") user = { ...user, ...options.body };
      return parse(user);
    }
    const query = new URLSearchParams(path.split("?")[1]);
    const page = Number(query.get("page"));
    const pageSize = Number(query.get("pageSize"));
    return parse({
      data: page === 1 ? [user] : [{ ...user, id: "student-next", displayName: "Sinh viên trang sau" }],
      meta: { page, pageSize, total: 104, totalPages: Math.ceil(104 / pageSize) },
    });
  });
});

it("uses backend totals, sends search and status to the backend, and resets to page one when filtering", async () => {
  render(<AdminUsers />);
  await screen.findByText("Sinh viên mẫu");
  expect(screen.getByText("104 tài khoản")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Trang sau" }));
  await screen.findByText("Sinh viên trang sau");
  expect(request).toHaveBeenCalledWith("/users?page=2&pageSize=8", expect.any(Function));

  const search = screen.getByRole("searchbox", { name: /Tìm người dùng/ });
  search.focus();
  fireEvent.change(search, { target: { value: "  student@example.test  " } });
  await waitFor(() => expect(request).toHaveBeenCalledWith(
    "/users?page=1&pageSize=8&q=student%40example.test", expect.any(Function),
  ));
  expect(search).toHaveFocus();
  fireEvent.click(screen.getByRole("button", { name: "Bị khóa" }));
  await waitFor(() => expect(request).toHaveBeenCalledWith(
    "/users?page=1&pageSize=8&q=student%40example.test&status=locked", expect.any(Function),
  ));
});

it("edits profile fields through the existing PATCH contract and refreshes persisted values", async () => {
  render(<AdminUsers />);
  const actions = await screen.findByRole("button", { name: "Thao tác với tài khoản Sinh viên mẫu" });
  fireEvent.keyDown(actions, { key: "ArrowDown" });
  fireEvent.click(await screen.findByRole("menuitem", { name: "Xem hồ sơ" }));
  fireEvent.click(await screen.findByRole("button", { name: "Chỉnh sửa hồ sơ" }));
  fireEvent.change(screen.getByLabelText("Họ và tên"), { target: { value: "Sinh viên cập nhật" } });
  fireEvent.change(screen.getByLabelText("Tên đăng nhập"), { target: { value: "sinh-vien-da-sua" } });
  fireEvent.click(screen.getByRole("button", { name: "Lưu hồ sơ" }));

  await waitFor(() => expect(request).toHaveBeenCalledWith("/users/student-1", expect.any(Function), {
    method: "PATCH", body: { displayName: "Sinh viên cập nhật", username: "sinh-vien-da-sua" },
  }));
  await screen.findByText("sinh-vien-da-sua");
  expect(await screen.findByText("Sinh viên cập nhật", { selector: "td p span" })).toBeInTheDocument();
});
