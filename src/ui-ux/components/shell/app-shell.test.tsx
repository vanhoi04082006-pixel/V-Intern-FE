import { afterAll, beforeAll, beforeEach, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import AppShell from "./app-shell";
import { useApp } from "@/ui-ux/lib/store";

const prevScrollIntoView = Element.prototype.scrollIntoView;
const prevScrollTo = window.scrollTo;
beforeAll(() => {
  Element.prototype.scrollIntoView = vi.fn();
  window.scrollTo = vi.fn();
});
afterAll(() => {
  Element.prototype.scrollIntoView = prevScrollIntoView;
  window.scrollTo = prevScrollTo;
});

const api = vi.hoisted(() => ({
  listNotifications: vi.fn(),
  getUnreadCount: vi.fn(),
  markNotificationsRead: vi.fn(),
  listProjects: vi.fn(),
  listTemplates: vi.fn(),
  listOpSessions: vi.fn(),
  listMyTasks: vi.fn(),
}));

vi.mock("@/ui-ux/lib/api/outcomes", async (actual) => ({
  ...(await actual<typeof import("@/ui-ux/lib/api/outcomes")>()),
  listNotifications: api.listNotifications,
  getUnreadCount: api.getUnreadCount,
  markNotificationsRead: api.markNotificationsRead,
}));

vi.mock("@/ui-ux/lib/api/projects", async (actual) => ({
  ...(await actual<typeof import("@/ui-ux/lib/api/projects")>()),
  listProjects: api.listProjects,
  listTemplates: api.listTemplates,
}));

vi.mock("@/ui-ux/lib/api/operations", async (actual) => ({
  ...(await actual<typeof import("@/ui-ux/lib/api/operations")>()),
  listOpSessions: api.listOpSessions,
}));

vi.mock("@/ui-ux/lib/api/work", async (actual) => ({
  ...(await actual<typeof import("@/ui-ux/lib/api/work")>()),
  listMyTasks: api.listMyTasks,
}));

vi.mock("@/ui-ux/components/staff-ext/projects-library", () => ({
  default: () => <div>ProjectsLibraryMock</div>,
  ProjectDetailPage: ({ id }: { id: string }) => <div>ProjectDetail:{id}</div>,
  TemplateDetailPage: ({ id }: { id: string }) => <div>TemplateDetail:{id}</div>,
}));

vi.mock("@/ui-ux/components/staff/instructor-overview", () => ({
  default: () => <div>InstructorOverviewMock</div>,
}));

vi.mock("@/ui-ux/components/workspace/task-detail", () => ({
  TaskDetail: () => <div>TaskDetailMock</div>,
}));

beforeEach(() => {
  vi.clearAllMocks();
  api.listNotifications.mockResolvedValue([]);
  api.getUnreadCount.mockResolvedValue(0);
  api.markNotificationsRead.mockResolvedValue(0);
  api.listProjects.mockResolvedValue({
    items: [{ id: "p-1", code: "PRJ-01", name: "Mini Notes App", description: "", domainCategory: null, difficulty: "beginner", status: "active", mentorId: null, capacity: null, startDate: null, endDate: null, archivedAt: null, createdAt: null, updatedAt: null, technologies: [] }],
    total: 1,
    page: 1,
    pageSize: 10,
    totalPages: 1,
  });
  api.listTemplates.mockResolvedValue({
    items: [{ id: "t-1", code: "MINI-NOTES-V1", name: "Mẫu ghi chú nhanh", difficulty: "beginner", version: 1, status: "active", category: null, teamSize: 3, sprintCount: 2, techStack: [], summary: null }],
    total: 1,
    totalPages: 1,
  });
  api.listOpSessions.mockResolvedValue({ items: [], total: 0 });
  api.listMyTasks.mockResolvedValue([]);
  useApp.setState({
    view: "app",
    route: "templates/t-1",
    sidebarOpen: false,
    sidebarCollapsed: false,
    user: {
      id: "ins-1",
      name: "Trần Giảng Viên",
      initials: "TG",
      email: "teacher@vintern.edu.vn",
      role: "instructor",
      title: "Giảng viên · Thực tập",
      permissions: ["projects.manage", "sessions.manage", "tasks.manage"],
    },
  });
});

it("toggles desktop sidebar between expanded and icon-only with tooltip", async () => {
  const user = userEvent.setup();
  render(<AppShell />);

  const toggle = screen.getByRole("button", { name: "Thu gọn thanh điều hướng" });
  expect(toggle).toHaveAttribute("aria-expanded", "true");
  expect(screen.getByText("Phiên thực tập")).toBeVisible();

  await user.click(toggle);

  const expandBtn = screen.getByRole("button", { name: "Mở rộng thanh điều hướng" });
  expect(expandBtn).toHaveAttribute("aria-expanded", "false");
  expect(screen.queryByText("Phiên thực tập")).toBeNull();

  const projectsIconBtn = screen.getByRole("button", { name: "Dự án & Mẫu" });
  fireEvent.mouseEnter(projectsIconBtn);
  expect(await screen.findByRole("tooltip")).toHaveTextContent("Dự án & Mẫu");
});

it("integrates 'Quay lại thư viện mẫu' and breadcrumb parent links in the top header", async () => {
  const user = userEvent.setup();
  render(<AppShell />);

  const nav = screen.getByRole("navigation", { name: "Breadcrumb" });
  const backLink = within(nav).getByRole("link", { name: "Quay lại thư viện mẫu" });
  expect(backLink).toBeVisible();
  expect(backLink).toHaveAttribute("href", "/instructor/templates");
  expect(within(nav).getByText("Chi tiết mẫu")).toBeVisible();

  await user.click(backLink);
  expect(useApp.getState().route).toBe("templates");
  await waitFor(() => expect(screen.getByText("ProjectsLibraryMock")).toBeVisible());
});

it("keeps the grading back link reloadable when its internal route has no Next.js pathname", () => {
  useApp.setState({ route: "grading/task-1" });
  render(<AppShell />);
  const nav = screen.getByRole("navigation", { name: "Breadcrumb" });
  expect(within(nav).getByRole("link", { name: "Quay lại danh sách chấm bài" }))
    .toHaveAttribute("href", "/#/instructor/grading");
});

it("connects the ⌘K command palette to live API projects and templates", async () => {
  const user = userEvent.setup();
  render(<AppShell />);

  await user.click(screen.getByRole("button", { name: "Mở bảng lệnh nhanh" }));

  expect(await screen.findByText("Mini Notes App")).toBeVisible();
  expect(await screen.findByText("Mẫu ghi chú nhanh")).toBeVisible();
  expect(api.listProjects).toHaveBeenCalledTimes(1);
  expect(api.listTemplates).toHaveBeenCalledTimes(1);
});
