"use client";

import { AnimatePresence, motion } from "framer-motion";
import { Content as DrawerContent } from "@radix-ui/react-dialog";
import { VX } from "@/ui-ux/components/icons/v-icons";
import { useEffect, useRef, useState, type MouseEvent } from "react";
import { Stagger, StaggerItem } from "@/ui-ux/components/notebook/reveal";
import { InkBadge } from "@/ui-ux/components/notebook/ui";
import {
  VArrowLeft,
  VBell,
  VBook,
  VListTodo,
  VLogo,
  VLogoMark,
  VLogout,
  VMenu,
  VPanelLeft,
  VSearch,
  VShapes,
  VUser,
  VUsers,
} from "@/ui-ux/components/icons/v-icons";
import {
  ShellNotifContext,
  notifRouteFor,
  useShellNotif,
  useShellNotifications,
} from "@/ui-ux/components/shared/bell-utils";
import { NotificationBell } from "@/ui-ux/components/shared/notification-bell";
import { ThemeToggle } from "@/ui-ux/components/shared/theme-toggle";
import { listOpSessions, type SessionListItem } from "@/ui-ux/lib/api/operations";
import { listProjects, listTemplates, type Project } from "@/ui-ux/lib/api/projects";
import { listMyTasks } from "@/ui-ux/lib/api/work";
import type { Task } from "@/ui-ux/lib/types";
type ProjectTemplate = Awaited<ReturnType<typeof listTemplates>>["items"][number];
import { cn } from "@/ui-ux/lib/utils";
import { workspaceEntryRoute } from "@/ui-ux/lib/entry-routes";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/ui-ux/components/ui/command";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogOverlay,
  DialogPortal,
  DialogTitle,
  DialogTrigger,
} from "@/ui-ux/components/ui/dialog";
import { ADMIN_SECTIONS, NAV_CONFIG, adminSection, canNavigate, routeLabel, studentSection, useApp } from "@/ui-ux/lib/store";
import { taskStatuses } from "@/lib/api/work";
import type { InternState, Role, SessionUser } from "@/ui-ux/lib/types";

import StudentOverview from "@/ui-ux/components/student/student-overview";
import StudentSprint from "@/ui-ux/components/student/student-sprint";
import StudentMentor from "@/ui-ux/components/student/student-mentor";
import StudentGithub from "@/ui-ux/components/student-ext/student-github";
import StudentPerformance from "@/ui-ux/components/student-ext/student-performance";
import StudentEvaluations from "@/ui-ux/components/student/student-evaluations";
import StudentKpi from "@/ui-ux/components/student/student-kpi";
import StudentCertificates from "@/ui-ux/components/student/student-certificates";
import StudentNotifications from "@/ui-ux/components/student/student-notifications";
import InstructorOverview from "@/ui-ux/components/staff/instructor-overview";
import InstructorSessions from "@/ui-ux/components/staff/instructor-sessions";
import InstructorSprints from "@/ui-ux/components/staff/instructor-sprints";
import InstructorReports from "@/ui-ux/components/staff/instructor-reports";
import InstructorOperations from "@/ui-ux/components/staff-ext/instructor-operations";
import StaffGithub from "@/ui-ux/components/staff-ext/staff-github";
import InstructorEvaluation from "@/ui-ux/components/staff-ext/instructor-evaluation";
import InstructorPerformance from "@/ui-ux/components/staff-ext/instructor-performance";
import InstructorAiPlan from "@/ui-ux/components/staff-ext/instructor-ai-plan";
import ProjectsLibrary, { ProjectDetailPage, TemplateDetailPage } from "@/ui-ux/components/staff-ext/projects-library";
import AdminOverview from "@/ui-ux/components/staff/admin-overview";
import AdminUsers from "@/ui-ux/components/staff/admin-users";
import AdminQuestions from "@/ui-ux/components/staff/admin-questions";
import AdminRecruitment from "@/ui-ux/components/staff-ext/admin-recruitment";
import { RecruitmentApplicationRecord, RecruitmentCandidateList, RecruitmentCandidateRecord } from "@/ui-ux/components/staff-ext/recruitment-records";
import { CvProcessingDetail } from "@/components/admin/cv-processing-detail";
import AdminEvaluation from "@/ui-ux/components/staff-ext/admin-evaluation";
import AdminKpi from "@/ui-ux/components/staff-ext/admin-kpi";
import AdminKnowledge from "@/ui-ux/components/staff-ext/admin-knowledge";
import AdminCatalogs from "@/ui-ux/components/staff-ext/admin-catalogs";
import AdminCertificates from "@/ui-ux/components/staff-ext/admin-certificates";
import AdminSystem from "@/ui-ux/components/staff-ext/admin-system";
import AdminAudit from "@/ui-ux/components/staff-ext/admin-audit";
import StaffNotifications from "@/ui-ux/components/staff/staff-notifications";
import { EmptyState } from "@/ui-ux/components/staff/staff-kit";
import StudentRecruitment from "@/ui-ux/components/student-ext/student-recruitment";
import { AccountProfile } from "@/ui-ux/components/workspace/account";
import { AdminOrientation, StudentOrientation } from "@/ui-ux/components/workspace/orientation";
import { CvProcessingMonitor } from "@/components/admin/cv-processing-monitor";
import { WorkspaceGuide } from "./workspace-guide";
import { WorkspaceRouteContext } from "./workspace-route";
import { SystemIcon, systemIconForRoute, type SystemIconName } from "@/ui-ux/components/icons/system-icons";
import { SessionSetup } from "@/ui-ux/components/workspace/session-setup";
import { SprintDetail } from "@/ui-ux/components/workspace/sprint-detail";
import { StudentCertificateDetail, StudentEvaluationDetail, StudentKpiDetail, StudentParticipation, StudentProject } from "@/ui-ux/components/workspace/student-records";
import { TaskDetail } from "@/ui-ux/components/workspace/task-detail";
import { TaskList } from "@/ui-ux/components/workspace/task-list";

const searchAliases: Record<string, string> = {
  "cv-monitor": "cv ho so ung vien xu ly ho so",
  recruitment: "tuyen dung ung vien phong van lich hen cv",
  orientation: "noi quy trac nghiem kiem tra quiz",
  users: "tai khoan sinh vien giang vien nguoi dung",
  questions: "ngan hang de cau hoi phỏng vấn",
  audit: "lich su thao tac nhat ky audit log",
  projects: "du an kho ma project",
  operations: "dot phien dieu phoi phan cong thuc tap",
  "career-roles": "vi tri nghe nghiep chuc danh vai tro",
  "ai-config": "ai api key ollama gemini chatgpt token chi phi",
  system: "may cham runner webhook ket noi he thong backup sao luu",
};

const normalizeSearch = (raw: string) => raw.toLowerCase().normalize("NFD")
  .replace(/\p{M}+/gu, "").replace(/đ/g, "d").replace(/[^\p{L}\p{N}]+/gu, " ").trim();

function searchScore(value: string, query: string, keywords: string[] = []) {
  const words = normalizeSearch(query).split(" ").filter(Boolean);
  const label = normalizeSearch(value);
  const complete = normalizeSearch(`${value} ${keywords.join(" ")}`);
  if (words.every(word => label.includes(word))) return 1;
  return words.every(word => complete.includes(word)) ? 0.65 : 0;
}

const ROLE_LABEL: Record<Role, string> = {
  intern: "Sinh viên",
  instructor: "Giảng viên",
  admin: "Quản trị viên",
};

const ROLE_ICON: Record<Role, SystemIconName> = {
  intern: "student",
  instructor: "tasks",
  admin: "shield",
};

/* Badge trạng thái sinh viên cho thẻ người dùng sidebar. */
const INTERN_STATE_META: Record<InternState, { label: string; tone: string }> = {
  active: { label: "Đang thực tập", tone: "blue" },
  waiting: { label: "Chờ phân công", tone: "amber" },
  finished: { label: "Hoàn thành", tone: "green" },
};

/* Các route khóa với sinh viên "chờ phân công". */
const WAITING_BLOCKED_KEYS = ["work", "sprint", "mentor", "evaluations", "kpi", "salary", "certificates"];

function isRouteAvailable(user: SessionUser, key: string): boolean {
  return !(user.role === "intern" && user.internState === "waiting" && WAITING_BLOCKED_KEYS.includes(key));
}

function workspaceHref(role: Role, targetRoute: string): string {
  const path = `/${role}/${targetRoute}`;
  if (typeof window !== "undefined" && window.location.pathname === "/interface") {
    return `/interface#${path}`;
  }
  return workspaceEntryRoute(path) === targetRoute ? path : `/#${path}`;
}

interface BreadcrumbMeta {
  isDetail: boolean;
  parentRoute?: string;
  parentHref?: string;
  parentLabel?: string;
  backLabel?: string;
  currentLabel: string;
}

function resolveBreadcrumb(role: Role, route: string): BreadcrumbMeta {
  const [section, id, ...segments] = route.split("/");
  if (role === "intern" && section === "work" && id === "filter") return { isDetail: false, currentLabel: routeLabel(role, section) };
  if (section === "recruitment" && role !== "intern" && id) {
    const currentLabel = id === "round" ? "Chi tiết đợt tuyển" : id === "candidates" ? "Hồ sơ phỏng vấn" : "Hồ sơ ứng viên";
    const parentRoute = id === "application" && segments[0] ? `recruitment/round/${segments[0]}`
      : id === "candidate" ? "recruitment/candidates" : "recruitment";
    const parentLabel = id === "candidate" ? "Hồ sơ phỏng vấn" : id === "application" ? "Chi tiết đợt tuyển" : routeLabel(role, "recruitment");
    return { isDetail: true, parentRoute, parentHref: workspaceHref(role, parentRoute), parentLabel, backLabel: parentLabel, currentLabel };
  }
  if (["ai-config", "cv-monitor"].includes(section) && id) {
    return { isDetail: true, parentRoute: "cv-monitor", parentHref: workspaceHref(role, "cv-monitor"),
      parentLabel: "Theo dõi xử lý CV", backLabel: "Theo dõi xử lý CV", currentLabel: "Chi tiết xử lý CV" };
  }
  const isRunningProjects = section === "projects" && id === "running";
  if (!id || isRunningProjects || (section === "operations" && id === "active") || (section === "users" && ["admin", "instructor", "intern"].includes(id))) {
    return {
      isDetail: false,
      currentLabel: routeLabel(role, route),
    };
  }

  switch (section) {
    case "templates": {
      const parentRoute = "templates";
      return {
        isDetail: true,
        parentRoute,
        parentHref: workspaceHref(role, parentRoute),
        parentLabel: role === "instructor" ? "Dự án & Mẫu" : "Mẫu dự án",
        backLabel: "Quay lại thư viện mẫu",
        currentLabel: "Chi tiết mẫu",
      };
    }
    case "projects": {
      const parentRoute = role === "instructor" ? "projects/running" : "projects";
      return {
        isDetail: true,
        parentRoute,
        parentHref: workspaceHref(role, parentRoute),
        parentLabel: role === "instructor" ? "Dự án & Mẫu" : "Dự án đang chạy",
        backLabel: "Quay lại danh sách dự án",
        currentLabel: "Chi tiết dự án",
      };
    }
    case "sprints":
      return {
        isDetail: true,
        parentRoute: "sprints",
        parentHref: workspaceHref(role, "sprints"),
        parentLabel: routeLabel(role, "sprints"),
        backLabel: "Quay lại danh sách Sprint",
        currentLabel: "Chi tiết Sprint",
      };
    case "work":
      return {
        isDetail: true,
        parentRoute: "work",
        parentHref: workspaceHref(role, "work"),
        parentLabel: "Công việc của tôi",
        backLabel: "Quay lại công việc",
        currentLabel: "Chi tiết công việc",
      };
    case "grading":
      return {
        isDetail: true,
        parentRoute: "grading",
        parentHref: workspaceHref(role, "grading"),
        parentLabel: routeLabel(role, "grading"),
        backLabel: "Quay lại danh sách chấm bài",
        currentLabel: "Chi tiết bài nộp",
      };
    case "setup":
    case "operations":
    case "manage-session": {
      const parentRoute = role === "admin" ? "operations" : "sessions";
      return {
        isDetail: true,
        parentRoute,
        parentHref: workspaceHref(role, parentRoute),
        parentLabel: routeLabel(role, parentRoute),
        backLabel: "Quay lại phiên thực tập",
        currentLabel: section === "setup" ? "Thiết lập phiên" : "Chi tiết phiên",
      };
    }
    case "evaluations":
      return {
        isDetail: true,
        parentRoute: "evaluations",
        parentHref: workspaceHref(role, "evaluations"),
        parentLabel: "Đánh giá",
        backLabel: "Quay lại đánh giá",
        currentLabel: "Chi tiết đánh giá",
      };
    case "kpi":
      return {
        isDetail: true,
        parentRoute: "kpi",
        parentHref: workspaceHref(role, "kpi"),
        parentLabel: "KPI & Lương ảo",
        backLabel: "Quay lại KPI",
        currentLabel: "Chi tiết KPI",
      };
    case "certificates":
      return {
        isDetail: true,
        parentRoute: "certificates",
        parentHref: workspaceHref(role, "certificates"),
        parentLabel: "Chứng nhận",
        backLabel: "Quay lại chứng nhận",
        currentLabel: "Chi tiết chứng nhận",
      };
    case "knowledge":
      return {
        isDetail: true,
        parentRoute: "knowledge",
        parentHref: workspaceHref(role, "knowledge"),
        parentLabel: "Thư viện kiến thức",
        backLabel: "Quay lại thư viện kiến thức",
        currentLabel: "Chi tiết tài liệu",
      };
    default:
      return {
        isDetail: false,
        currentLabel: routeLabel(role, route),
      };
  }
}

/* Tooltip nổi cố định bên phải item khi sidebar đang ở chế độ icon-only,
   không bị cắt bởi overflow-y-auto của <nav>. */
function SidebarTooltip({
  label,
  sub,
  enabled,
  children,
}: {
  label: string;
  sub?: string;
  enabled: boolean;
  children: React.ReactNode;
}) {
  const anchorRef = useRef<HTMLDivElement>(null);
  const [coords, setCoords] = useState<{ top: number; left: number } | null>(null);

  if (!enabled) return <>{children}</>;

  const show = () => {
    const rect = anchorRef.current?.getBoundingClientRect();
    if (!rect) return;
    setCoords({ top: rect.top + rect.height / 2, left: rect.right + 10 });
  };
  const hide = () => setCoords(null);

  return (
    <div
      ref={anchorRef}
      onMouseEnter={show}
      onMouseLeave={hide}
      onFocus={show}
      onBlur={hide}
      className="relative"
    >
      {children}
      {coords && (
        <div
          role="tooltip"
          style={{ top: coords.top, left: coords.left }}
          className="pointer-events-none fixed z-50 -translate-y-1/2 whitespace-nowrap rounded-[8px_10px_8px_10px] border-2 border-[var(--ink)] bg-[var(--paper-raised)] px-2.5 py-1.5 text-left shadow-ink-3"
        >
          <p className="text-[0.76rem] font-bold leading-tight text-[var(--ink)]">{label}</p>
          {sub && <p className="mt-0.5 text-[0.65rem] text-[var(--ink-soft)]">{sub}</p>}
        </div>
      )}
    </div>
  );
}

/* =====================================================================
 * SIDEBAR — dùng chung desktop (hỗ trợ thu gọn icon-only) & drawer mobile.
 * ===================================================================== */
function SidebarContent({
  collapsed = false,
  onToggleCollapse,
}: {
  collapsed?: boolean;
  onToggleCollapse?: () => void;
}) {
  const user = useApp((s) => s.user)!;
  const route = useApp((s) => s.route);
  const navigate = useApp((s) => s.navigate);
  const { unreadCount } = useShellNotif();
  const groups: typeof NAV_CONFIG.intern.groups = user.role === "intern" ? [
    { label: "Hành trình", items: [{ key: "overview", label: "Tổng quan" }, { key: "recruitment", label: "Phỏng vấn trực tuyến" }, { key: "project", label: "Dự án và công việc" }, { key: "performance", label: "Kết quả thực tập" }, { key: "mentor", label: "Trợ lý học tập" }] },
    { label: "Tài khoản", items: [{ key: "notifications", label: "Thông báo" }, { key: "profile", label: "Hồ sơ" }] },
  ] : NAV_CONFIG[user.role].groups;
  const roleIcon = ROLE_ICON[user.role];
  const stateMeta =
    user.role === "intern" && user.internState ? INTERN_STATE_META[user.internState] : null;
  const roleSubtitle =
    user.role === "intern" && user.internState === "waiting"
      ? "Đang chờ phân công"
      : user.role === "intern" && user.internState === "finished"
        ? "Kỳ thực tập đã hoàn thành"
        : user.title.split("·")[1]?.trim() ?? "Không gian làm việc";

  return (
    <div data-slot="sidebar-content" className="flex h-full min-h-0 flex-col">
      {/* Logo + nút thu gọn + nhãn vai trò */}
      <div
        className={cn(
          "border-b-2 border-dashed border-[color-mix(in_srgb,var(--ink)_22%,transparent)] pb-4 pt-5",
          collapsed ? "px-2" : "px-4",
        )}
      >
        <div className={cn("flex items-center", collapsed ? "flex-col gap-2.5" : "justify-between gap-2")}>
          <SidebarTooltip label="V-Intern · Về Tổng quan" enabled={collapsed}>
            <button
              type="button"
              onClick={() => navigate("overview")}
              className="focus-ink block text-left transition-transform "
              aria-label="V-Intern — về Tổng quan"
            >
              {collapsed ? (
                <VLogoMark size={24} className="text-[var(--ink)]" />
              ) : (
                <VLogo size={26} className="text-[var(--ink)]" />
              )}
            </button>
          </SidebarTooltip>

          {onToggleCollapse && (
            <SidebarTooltip
              label={collapsed ? "Mở rộng thanh điều hướng" : "Thu gọn thanh điều hướng"}
              enabled={collapsed}
            >
              <button
                type="button"
                onClick={onToggleCollapse}
                aria-label={collapsed ? "Mở rộng thanh điều hướng" : "Thu gọn thanh điều hướng"}
                aria-expanded={!collapsed}
                title={collapsed ? "Mở rộng thanh điều hướng" : "Thu gọn thanh điều hướng"}
                className="focus-ink grid size-8 shrink-0 place-items-center rounded-[8px_10px_8px_10px] border-2 border-[color-mix(in_srgb,var(--ink)_35%,transparent)] bg-[var(--paper-raised)] text-[var(--ink-soft)] transition-all hover:border-[var(--ink)] hover:bg-[var(--blue-mist)] hover:text-[var(--ink)]"
              >
                <VPanelLeft size={16} />
              </button>
            </SidebarTooltip>
          )}
        </div>

        {collapsed ? (
          <div className="mt-3 flex justify-center">
            <SidebarTooltip label={ROLE_LABEL[user.role]} sub={roleSubtitle} enabled>
              <span
                tabIndex={0}
                aria-label={`${ROLE_LABEL[user.role]} — ${roleSubtitle}`}
                className="focus-ink grid h-8 w-8 place-items-center rounded-md border-2 border-[var(--ink)] bg-[var(--blue-mist)] text-[var(--royal)]"
              >
                <SystemIcon name={roleIcon} size={15} />
              </span>
            </SidebarTooltip>
          </div>
        ) : (
          <div className="mt-3 flex items-center gap-2">
            <span className="grid h-7 w-7 place-items-center rounded-md border-2 border-[var(--ink)] bg-[var(--blue-mist)] text-[var(--royal)]">
              <SystemIcon name={roleIcon} size={15} />
            </span>
            <div className="min-w-0 leading-tight">
              <p className="truncate text-[0.8rem] font-bold">{ROLE_LABEL[user.role]}</p>
              <p className="truncate text-[0.68rem] text-[var(--ink-soft)]">{roleSubtitle}</p>
            </div>
          </div>
        )}
      </div>

      {/* Điều hướng nhóm — stagger entrance (tôn trọng reduced-motion) */}
      <nav
        className={cn(user.role === "intern" ? "min-h-0 overflow-y-auto py-3 [scrollbar-width:thin]" : "flex-1 overflow-y-auto py-4 [scrollbar-width:thin]", collapsed ? "px-2" : "px-3")}
        aria-label="Điều hướng chính"
        data-guide="menu"
      >
        <Stagger>
          {groups.map((group, groupIndex) => (
            <StaggerItem key={group.label} className="mb-4">
              {collapsed ? (
                groupIndex > 0 && (
                  <div
                    aria-hidden="true"
                    className="mx-2 mb-2.5 border-t-2 border-dashed border-[color-mix(in_srgb,var(--ink)_20%,transparent)]"
                  />
                )
              ) : (
                <p className="eyebrow mb-1.5 px-2 !text-[0.62rem]">{group.label}</p>
              )}
              <ul className="space-y-1">
                {group.items.map((item) => {
                  const section = route.split("/")[0];
                  const active =
                    section === item.key ||
                    (user.role === "intern" && studentSection(route)?.key === item.key) ||
                    (user.role === "instructor" && item.key === "sessions" && ["operations", "manage-session", "setup"].includes(section)) ||
                    (user.role === "instructor" && section === "templates" && item.key === "projects") ||
                    (user.role === "admin" && (adminSection(route)?.items[0].key === item.key ||
                      (item.key === "system" && ["system", "ai-config", "communications"].includes(section))));
                  const available = isRouteAvailable(user, item.key);
                  const unreadSub =
                    item.key === "notifications" && unreadCount > 0
                      ? `${unreadCount} chưa đọc`
                      : undefined;
                  return (
                    <li key={item.key}>
                      <SidebarTooltip
                        label={item.label}
                        sub={!available ? "Chưa khả dụng — cần dự án được phân công" : unreadSub}
                        enabled={collapsed}
                      >
                        <button
                          type="button"
                          disabled={!available}
                          onClick={() => navigate(item.key)}
                          data-guide={item.key}
                          aria-current={active ? "page" : undefined}
                          aria-label={collapsed ? item.label : undefined}
                          title={!collapsed ? (available ? item.label : "Chưa khả dụng — cần dự án được phân công") : undefined}
                          className={cn(
                            "focus-ink relative flex min-h-11 w-full items-center rounded-[9px_11px_9px_11px] text-left text-[0.85rem] font-semibold transition-all",
                            collapsed ? "justify-center px-0" : "gap-2.5 px-3",
                            active
                              ? "nav-marker glow-ring border-2 border-[var(--ink)]"
                              : available
                                ? "hover:-translate-y-px hover:bg-[var(--blue-mist)]"
                                : "cursor-not-allowed opacity-35",
                          )}
                        >
                          <SystemIcon name={systemIconForRoute(item.key, user.role, "menu")} size={20} className="shrink-0" />
                          {!collapsed && <span className={cn("min-w-0 flex-1", user.role === "admin" ? "py-1 leading-snug" : "truncate")}>{item.label}</span>}
                          {!collapsed && item.badge && (
                            <InkBadge tone="neutral" className="shrink-0 px-1.5 py-0 text-[0.58rem]">
                              {item.badge}
                            </InkBadge>
                          )}
                          {!collapsed && item.key === "notifications" && unreadCount > 0 && (
                            <InkBadge
                              key={unreadCount}
                              tone="blue"
                              dot
                              className="animate-pop-in shrink-0 px-1.5 py-0 tabular text-[0.58rem]"
                            >
                              {unreadCount > 99 ? "99+" : String(unreadCount)}
                            </InkBadge>
                          )}
                          {collapsed && item.key === "notifications" && unreadCount > 0 && (
                            <span
                              aria-label={`${unreadCount} thông báo chưa đọc`}
                              className="absolute right-1.5 top-1.5 grid min-w-[16px] place-items-center rounded-full border border-[var(--ink)] bg-[var(--royal)] px-1 text-[9px] font-bold tabular text-white dark:text-[#101018]"
                            >
                              {unreadCount > 9 ? "9+" : unreadCount}
                            </span>
                          )}
                        </button>
                      </SidebarTooltip>
                    </li>
                  );
                })}
              </ul>
            </StaggerItem>
          ))}
        </Stagger>
      </nav>

      {/* Ghi chú chờ phân công + thẻ người dùng */}
      <div
        className={cn(
          "border-t-2 border-dashed border-[color-mix(in_srgb,var(--ink)_22%,transparent)]",
          collapsed ? "p-2" : "p-3",
        )}
      >
        {!collapsed && user.role === "intern" && user.internState === "waiting" && (
          <div className="ants-border mb-2.5 rounded-[10px] bg-[var(--paper-raised)] px-3 py-2.5">
            <p className="font-hand text-[0.82rem] leading-snug text-[var(--ink-soft)]">
              Đang chờ phân công dự án — Công việc, Sprint, Đánh giá, KPI & Chứng nhận sẽ mở ngay
              khi bạn được gán vào nhóm ✎
            </p>
          </div>
        )}
        {collapsed ? (
          <div className="flex justify-center">
            <SidebarTooltip
              label={user.name}
              sub={`${ROLE_LABEL[user.role]}${stateMeta ? ` · ${stateMeta.label}` : ""}`}
              enabled
            >
              <button
                type="button"
                onClick={() => navigate("profile")}
                aria-label={`Hồ sơ của ${user.name}`}
                className="focus-ink grid h-10 w-10 place-items-center rounded-full border-2 border-[var(--ink)] bg-[var(--royal)] text-xs font-extrabold text-white shadow-ink-2 transition-transform hover:-translate-y-0.5 dark:text-[#101018]"
              >
                {user.initials}
              </button>
            </SidebarTooltip>
          </div>
        ) : (
          <div className="sticker-pop flex items-center gap-2.5 rounded-[10px] border-2 border-[var(--ink)] bg-[var(--paper-raised)] p-2.5 shadow-ink-2">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full border-2 border-[var(--ink)] bg-[var(--royal)] text-xs font-extrabold text-white dark:text-[#101018]">
              {user.initials}
            </span>
            <div className="min-w-0 flex-1 leading-tight">
              <p className="truncate text-[0.8rem] font-bold">{user.name}</p>
              <div className="mt-1 flex flex-wrap items-center gap-1.5">
                <InkBadge tone="neutral" className="px-1.5 py-0 text-[0.56rem]">
                  {ROLE_LABEL[user.role]}
                </InkBadge>
                {stateMeta && (
                  <InkBadge tone={stateMeta.tone} dot className="px-1.5 py-0 text-[0.56rem]">
                    {stateMeta.label}
                  </InkBadge>
                )}
              </div>
              <p className="mt-1 truncate text-[0.66rem] text-[var(--ink-soft)]">{user.email}</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

/* =====================================================================
 * TOPBAR — breadcrumb + chip hệ thống + bảng lệnh + chuông + theme.
 * ===================================================================== */
function MobileNavigation({ onOpenPalette }: { onOpenPalette: () => void }) {
  const open = useApp((s) => s.sidebarOpen);
  const setOpen = useApp((s) => s.setSidebarOpen);
  const openPaletteOnClose = useRef(false);

  useEffect(() => {
    const desktop = window.matchMedia("(min-width: 64rem)");
    const closeOnDesktop = (event: MediaQueryListEvent) => {
      if (event.matches) setOpen(false);
    };
    desktop.addEventListener("change", closeOnDesktop);
    return () => desktop.removeEventListener("change", closeOnDesktop);
  }, [setOpen]);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <button
          type="button"
          aria-label="Mở menu"
          data-guide="menu"
          className="focus-ink grid size-10 shrink-0 place-items-center rounded-full border-2 border-[var(--ink)] bg-[var(--paper-raised)] shadow-ink-2 lg:hidden"
        >
          <VMenu size={18} />
        </button>
      </DialogTrigger>
      <DialogPortal>
        <DialogOverlay className="lg:hidden" />
        <DrawerContent
          className="no-print fixed inset-y-0 left-0 z-50 flex w-70 max-w-full flex-col border-r-2 border-[var(--ink)] bg-[var(--sidebar)] text-[var(--sidebar-foreground)] shadow-ink-6 data-[state=open]:animate-in data-[state=open]:slide-in-from-left data-[state=closed]:animate-out data-[state=closed]:slide-out-to-left lg:hidden"
          aria-describedby={undefined}
          onCloseAutoFocus={(event) => {
            if (!openPaletteOnClose.current) return;
            openPaletteOnClose.current = false;
            event.preventDefault();
            onOpenPalette();
          }}
        >
          <DialogTitle className="sr-only">Menu điều hướng</DialogTitle>
          <div className="flex shrink-0 items-center gap-2 border-b-2 border-dashed border-[color-mix(in_srgb,var(--ink)_22%,transparent)] px-3 pb-3 pt-4">
            <button
              type="button"
              onClick={() => {
                openPaletteOnClose.current = true;
                setOpen(false);
              }}
              aria-label="Mở bảng lệnh nhanh"
              className="focus-ink inline-flex h-9 min-w-0 flex-1 items-center gap-2 rounded-full border-2 border-dashed border-[color-mix(in_srgb,var(--ink)_35%,transparent)] px-3 text-[0.75rem] font-semibold text-[var(--ink-soft)] transition-colors hover:border-[var(--ink)] hover:text-[var(--ink)]"
            >
              <VSearch size={14} />
              <span className="truncate">Tìm nhanh…</span>
            </button>
            <NotificationBell />
            <DialogClose asChild>
              <button
                type="button"
                aria-label="Đóng menu"
                className="focus-ink grid size-9 shrink-0 place-items-center rounded-full border-2 border-[var(--ink)] bg-[var(--paper-raised)]"
              >
                <VX size={16} />
              </button>
            </DialogClose>
          </div>
          <div className="min-h-0 flex-1">
            <SidebarContent />
          </div>
        </DrawerContent>
      </DialogPortal>
    </Dialog>
  );
}

function Topbar({ onOpenPalette }: { onOpenPalette: () => void }) {
  const user = useApp((s) => s.user)!;
  const route = useApp((s) => s.route);
  const navigate = useApp((s) => s.navigate);
  const logout = useApp((s) => s.logout);
  const breadcrumb = resolveBreadcrumb(user.role, route);
  const showOverviewBack = !breadcrumb.isDetail && route !== "overview";

  return (
    <header data-slot="workspace-topbar" className="no-print sticky top-0 z-40 flex h-16 items-center gap-2 border-b-2 border-[var(--ink)] bg-[var(--paper)] px-3 sm:px-4">
      <MobileNavigation onOpenPalette={onOpenPalette} />

      {/* Nút quay lại cạnh logo + Breadcrumb điều hướng phân cấp */}
      <nav aria-label="Breadcrumb" className="flex min-w-0 flex-1 items-center gap-2">
        {breadcrumb.isDetail && breadcrumb.parentHref && breadcrumb.parentRoute && breadcrumb.backLabel && (
          <a
            href={breadcrumb.parentHref}
            onClick={(event) => {
              if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
              event.preventDefault();
              navigate(breadcrumb.parentRoute!, breadcrumb.parentHref);
            }}
            aria-label={breadcrumb.backLabel}
            className="focus-ink inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full border-2 border-[var(--ink)] bg-[var(--paper-raised)] px-2.5 text-[0.74rem] font-bold text-[var(--ink)] shadow-ink-2 transition-all hover:-translate-y-0.5 hover:bg-[var(--blue-mist)]"
          >
            <VArrowLeft size={14} className="shrink-0" />
            <span className="hidden md:inline">{breadcrumb.backLabel}</span>
          </a>
        )}
        {showOverviewBack && (
          <button
            type="button"
            onClick={() => navigate("overview")}
            aria-label="Quay lại Tổng quan"
            title="Quay lại Tổng quan"
            className="focus-ink grid h-8 w-8 shrink-0 place-items-center rounded-full border-2 border-[var(--ink)] bg-[var(--paper-raised)] text-[var(--ink)] shadow-ink-2 transition-all hover:-translate-y-0.5 hover:bg-[var(--blue-mist)]"
          >
            <VArrowLeft size={14} />
          </button>
        )}

        <ol className="flex min-w-0 items-center gap-1.5 text-[0.78rem] text-[var(--ink-soft)]">
          <li className="hidden shrink-0 sm:flex">
            <button
              type="button"
              onClick={() => navigate("overview")}
              className="focus-ink inline-flex items-center gap-1.5 rounded px-1 py-0.5 font-semibold text-[var(--ink-soft)] transition-colors hover:text-[var(--ink)]"
            >
              <VLogoMark size={15} className="text-[var(--ink)]" aria-hidden="true" />
              <span>V-Intern</span>
            </button>
          </li>
          <li aria-hidden="true" className="hidden sm:inline">/</li>
          <li className="hidden shrink-0 sm:inline">
            <button
              type="button"
              onClick={() => navigate("overview")}
              className="focus-ink rounded px-1 py-0.5 transition-colors hover:text-[var(--ink)]"
            >
              {ROLE_LABEL[user.role]}
            </button>
          </li>
          <li aria-hidden="true" className="hidden sm:inline">/</li>
          {breadcrumb.isDetail && breadcrumb.parentHref && breadcrumb.parentRoute ? (
            <>
              <li className="hidden shrink-0 md:inline">
                <a
                  href={breadcrumb.parentHref}
                  onClick={(event) => {
                    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
                    event.preventDefault();
                    navigate(breadcrumb.parentRoute!, breadcrumb.parentHref);
                  }}
                  className="focus-ink rounded px-1 py-0.5 transition-colors hover:text-[var(--ink)] hover:underline"
                >
                  {breadcrumb.parentLabel}
                </a>
              </li>
              <li aria-hidden="true" className="hidden md:inline">/</li>
              <li aria-current="page" className="truncate font-bold text-[var(--ink)]">
                {breadcrumb.currentLabel}
              </li>
            </>
          ) : (
            <li aria-current="page" className="truncate font-bold text-[var(--ink)]">
              {breadcrumb.currentLabel}
            </li>
          )}
        </ol>
      </nav>

      <div className="flex shrink-0 items-center gap-2">
        {/* Bảng lệnh ⌘K */}
        <button
          type="button"
          onClick={onOpenPalette}
          aria-label="Mở bảng lệnh nhanh"
          aria-keyshortcuts="Control+K"
          title="Tìm kiếm & mở nhanh — ⌘K hoặc /"
          className="focus-ink hidden h-10 items-center gap-2 rounded-full border-2 border-[var(--ink)] bg-[var(--paper-raised)] px-3.5 text-[var(--ink)] shadow-ink-2 transition-all hover:-translate-y-0.5 hover:bg-[var(--blue-mist)] sm:inline-flex"
        >
          <VSearch size={16} />
          <span className="hidden text-[0.75rem] font-semibold text-[var(--ink-soft)] md:inline">
            Tìm nhanh…
          </span>
          <kbd className="hidden rounded-md border-2 border-[color-mix(in_srgb,var(--ink)_45%,transparent)] px-1.5 py-px font-geist-mono text-[0.62rem] font-bold text-[var(--ink-soft)] sm:inline-block">
            ⌘K
          </kbd>
        </button>

        <ThemeToggle />
        <NotificationBell />
        <button
          type="button"
          onClick={logout}
          aria-label="Đăng xuất"
          title="Đăng xuất"
          className="focus-ink inline-flex h-10 items-center gap-2 rounded-full border-2 border-[var(--ink)] bg-[var(--paper-raised)] px-3 text-[0.78rem] font-bold text-[var(--ink)] shadow-ink-2 transition-all hover:-translate-y-0.5 hover:bg-[var(--note-pink)] hover:text-[var(--note-pink-ink)]"
        >
          <VLogout size={16} />
          <span className="hidden md:inline">Đăng xuất</span>
        </button>
      </div>
    </header>
  );
}

/* =====================================================================
 * COMMAND PALETTE — ⌘K / Ctrl+K / "/" (cmdk trong Dialog notebook).
 * ===================================================================== */
const SEARCH_TARGET_TAGS = ["INPUT", "TEXTAREA", "SELECT"];

function isTypingTarget(target: EventTarget | null): boolean {
  return (
    target instanceof HTMLElement &&
    (SEARCH_TARGET_TAGS.includes(target.tagName) || target.isContentEditable)
  );
}

/* Style dùng chung cho các nhóm & item trong palette (merge đè base shadcn). */
const PALETTE_GROUP_CLS =
  "[&_[cmdk-group-heading]]:font-hand [&_[cmdk-group-heading]]:text-[0.72rem] [&_[cmdk-group-heading]]:tracking-wide [&_[cmdk-group-heading]]:text-[var(--ink-soft)]";
const PALETTE_ITEM_CLS =
  "gap-2.5 rounded-[9px_11px_9px_11px] px-3 py-2.5 text-[0.85rem] font-semibold data-[selected=true]:bg-[var(--blue-mist)] data-[selected=true]:text-[var(--ink)]";

function CommandPalette({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const user = useApp((s) => s.user)!;
  const route = useApp((s) => s.route);
  const navigate = useApp((s) => s.navigate);
  const sidebarOpen = useApp((s) => s.sidebarOpen);
  const logout = useApp((s) => s.logout);
  const goLanding = useApp((s) => s.goLanding);
  const { items: notifItems, unreadCount, markRead } = useShellNotif();
  const groups = user.role === "admin" ? [
    ...NAV_CONFIG.admin.groups,
    ...ADMIN_SECTIONS.map(group => ({ label: group.label, items: [...group.items].slice(1) })),
    { label: "Vận hành & Cấu hình AI", items: [{ key: "ai-config", label: "Cấu hình AI" }] },
  ] : NAV_CONFIG[user.role].groups;
  const unreadLabel = unreadCount > 99 ? "99+" : String(unreadCount);
  const [search, setSearch] = useState("");
  const query = search.trim();

  const [liveData, setLiveData] = useState<{
    loading: boolean;
    projects: Project[];
    templates: ProjectTemplate[];
    sessions: SessionListItem[];
    tasks: Task[];
  }>({ loading: false, projects: [], templates: [], sessions: [], tasks: [] });

  useEffect(() => {
    if (!open) return;
    let cancelled = false;

    const load = async () => {
      await Promise.resolve();
      if (cancelled) return;
      setLiveData((prev) => ({ ...prev, loading: true }));

      if (user.role === "intern") {
        if (user.internState === "waiting") {
          if (!cancelled) setLiveData({ loading: false, projects: [], templates: [], sessions: [], tasks: [] });
          return;
        }
        const tasksRes = await listMyTasks().catch(() => [] as Task[]);
        if (!cancelled) {
          setLiveData({ loading: false, projects: [], templates: [], sessions: [], tasks: tasksRes.slice(0, 12) });
        }
        return;
      }

      const [projRes, tplRes, sesRes] = await Promise.allSettled([
        listProjects({ page: 1, pageSize: 10, q: query || undefined }),
        listTemplates({ page: 1, pageSize: 10, search: query || undefined }),
        listOpSessions({ page: 1, pageSize: 10, q: query || undefined }),
      ]);
      if (cancelled) return;
      setLiveData({
        loading: false,
        projects: projRes.status === "fulfilled" ? projRes.value.items : [],
        templates: tplRes.status === "fulfilled" ? tplRes.value.items : [],
        sessions: sesRes.status === "fulfilled" ? sesRes.value.items : [],
        tasks: [],
      });
    };

    const timer = window.setTimeout(() => void load(), query ? 260 : 0);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [open, query, user.role, user.internState]);

  /* ⌘K / Ctrl+K bật–tắt · "/" mở khi con trỏ không đang ở ô nhập */
  useEffect(() => {
    if (sidebarOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        onOpenChange(!open);
        return;
      }
      if (e.key === "/" && !isTypingTarget(e.target)) {
        e.preventDefault();
        onOpenChange(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onOpenChange, sidebarOpen]);

  const close = () => { setSearch(""); onOpenChange(false); };
  const go = (key: string) => {
    navigate(key);
    close();
  };
  const goHref = (key: string) => {
    navigate(key, workspaceHref(user.role, key));
    close();
  };

  return (
    <Dialog open={open} onOpenChange={next => { if (!next) setSearch(""); onOpenChange(next); }}>
      <DialogContent
        showCloseButton={false}
        className="top-[12%] translate-y-0 gap-0 overflow-hidden rounded-[14px_18px_14px_18px] border-2 border-[var(--ink)] bg-[var(--paper)] p-0 shadow-ink-6 sm:max-w-[34rem]"
      >
        <DialogHeader className="sr-only">
          <DialogTitle>Bảng lệnh nhanh</DialogTitle>
          <DialogDescription>
            Tìm trang, dự án, mẫu dự án, nhiệm vụ theo vai trò {ROLE_LABEL[user.role]} và các thao tác nhanh của V-Intern.
          </DialogDescription>
        </DialogHeader>

        <Command
          filter={searchScore}
          className="bg-transparent text-[var(--ink)] rounded-none
            [&_[data-slot=command-input-wrapper]]:h-12 [&_[data-slot=command-input-wrapper]]:gap-2.5
            [&_[data-slot=command-input-wrapper]]:border-b-2 [&_[data-slot=command-input-wrapper]]:border-[var(--ink)]
            [&_[data-slot=command-input-wrapper]]:bg-[var(--paper-raised)] [&_[data-slot=command-input-wrapper]]:px-4
            [&_[data-slot=command-input]]:text-[0.92rem]"
        >
          <CommandInput value={search} onValueChange={setSearch} placeholder="Tìm CV, người dùng, nội quy, dự án…" />
          <CommandList className="max-h-[min(24rem,62vh)] p-1.5">
            <CommandEmpty className="py-8 font-hand text-[0.95rem] text-[var(--ink-soft)]">
              {liveData.loading ? "Đang tìm dữ liệu từ hệ thống…" : "Không tìm thấy kết quả — thử gõ từ khóa khác nhé ✎"}
            </CommandEmpty>

            {/* Dữ liệu thực tế từ API theo vai trò */}
            {liveData.tasks.length > 0 && (
              <CommandGroup heading="Nhiệm vụ của tôi" className={PALETTE_GROUP_CLS}>
                {liveData.tasks.map((task) => (
                  <CommandItem
                    key={task.id}
                    value={`task ${task.code} ${task.title} ${task.sprint}`}
                    onSelect={() => goHref(`work/${encodeURIComponent(task.id)}`)}
                    className={PALETTE_ITEM_CLS}
                  >
                    <VListTodo size={17} />
                    <span className="min-w-0 flex-1 truncate">{task.title}</span>
                    <span className="ml-auto shrink-0 font-geist-mono text-[0.65rem] text-[var(--ink-soft)]">
                      {task.code}
                    </span>
                  </CommandItem>
                ))}
              </CommandGroup>
            )}

            {liveData.projects.length > 0 && (
              <CommandGroup heading="Dự án đang chạy" className={PALETTE_GROUP_CLS}>
                {liveData.projects.map((proj) => (
                  <CommandItem
                    key={proj.id}
                    value={`project dự án ${proj.code} ${proj.name}`}
                    onSelect={() => goHref(`projects/${encodeURIComponent(proj.id)}`)}
                    className={PALETTE_ITEM_CLS}
                  >
                    <VShapes size={17} />
                    <span className="min-w-0 flex-1 truncate">{proj.name}</span>
                    <span className="ml-auto shrink-0 font-geist-mono text-[0.65rem] text-[var(--ink-soft)]">
                      {proj.code}
                    </span>
                  </CommandItem>
                ))}
              </CommandGroup>
            )}

            {liveData.templates.length > 0 && (
              <CommandGroup heading="Mẫu dự án" className={PALETTE_GROUP_CLS}>
                {liveData.templates.map((tpl) => (
                  <CommandItem
                    key={tpl.id}
                    value={`template mẫu ${tpl.code} ${tpl.name}`}
                    onSelect={() => goHref(`templates/${encodeURIComponent(tpl.id)}`)}
                    className={PALETTE_ITEM_CLS}
                  >
                    <VBook size={17} />
                    <span className="min-w-0 flex-1 truncate">{tpl.name}</span>
                    <span className="ml-auto shrink-0 font-geist-mono text-[0.65rem] text-[var(--ink-soft)]">
                      {tpl.code}
                    </span>
                  </CommandItem>
                ))}
              </CommandGroup>
            )}

            {liveData.sessions.length > 0 && (
              <CommandGroup heading="Phiên thực tập" className={PALETTE_GROUP_CLS}>
                {liveData.sessions.map((ses) => (
                  <CommandItem
                    key={ses.id}
                    value={`session phiên ${ses.code} ${ses.name}`}
                    onSelect={() =>
                      goHref(
                        user.role === "admin"
                          ? `operations/${encodeURIComponent(ses.id)}`
                          : `manage-session/${encodeURIComponent(ses.id)}`,
                      )
                    }
                    className={PALETTE_ITEM_CLS}
                  >
                    <VUsers size={17} />
                    <span className="min-w-0 flex-1 truncate">{ses.name}</span>
                    <span className="ml-auto shrink-0 font-geist-mono text-[0.65rem] text-[var(--ink-soft)]">
                      {ses.code}
                    </span>
                  </CommandItem>
                ))}
              </CommandGroup>
            )}

            {notifItems.length > 0 && (
              <CommandGroup heading="Thông báo gần đây" className={PALETTE_GROUP_CLS}>
                {notifItems.slice(0, 4).map((notif) => (
                  <CommandItem
                    key={notif.id}
                    value={`thông báo notification ${notif.title} ${notif.category}`}
                    onSelect={() => {
                      markRead(notif.id);
                      const target = notifRouteFor(user.role, notif.category);
                      go(target ?? "notifications");
                    }}
                    className={PALETTE_ITEM_CLS}
                  >
                    <VBell size={17} />
                    <span className="min-w-0 flex-1 truncate">{notif.title}</span>
                    {!notif.read && (
                      <span className="ml-auto shrink-0 font-hand text-[0.65rem] text-[var(--royal)]">
                        mới
                      </span>
                    )}
                  </CommandItem>
                ))}
              </CommandGroup>
            )}

            {/* Điều hướng — toàn bộ route của vai trò hiện tại */}
            {groups.map((group) => (
              <CommandGroup key={group.label} heading={`Điều hướng · ${group.label}`} className={PALETTE_GROUP_CLS}>
                {group.items.map((item) => {
                  const available = isRouteAvailable(user, item.key);
                  return (
                    <CommandItem
                      key={item.key}
                      value={item.label}
                      keywords={[item.key, searchAliases[item.key] ?? ""]}
                      disabled={!available}
                      onSelect={() => available && goHref(item.key)}
                      className={PALETTE_ITEM_CLS}
                    >
                      <SystemIcon name={systemIconForRoute(item.key, user.role)} size={17} />
                      <span className="min-w-0 flex-1 truncate">{item.label}</span>
                      {route === item.key && (
                        <span className="ml-auto shrink-0 font-hand text-[0.65rem] text-[var(--royal)]">
                          đang xem
                        </span>
                      )}
                      {item.key === "notifications" && unreadCount > 0 && (
                        <span className="ml-auto grid min-w-[18px] shrink-0 place-items-center rounded-full border border-[var(--ink)] bg-[var(--royal)] px-1 text-[0.6rem] font-bold tabular text-white dark:text-[#101018]">
                          {unreadLabel}
                        </span>
                      )}
                      {!available && (
                        <span className="ml-auto shrink-0 text-[0.62rem] text-[var(--ink-faint)]">
                          chờ phân công
                        </span>
                      )}
                    </CommandItem>
                  );
                })}
              </CommandGroup>
            ))}

            {/* Tài khoản */}
            <CommandGroup heading="Tài khoản" className={PALETTE_GROUP_CLS}>
              <CommandItem value="hồ sơ profile cá nhân" onSelect={() => go("profile")} className={PALETTE_ITEM_CLS}>
                <VUser size={17} />
                <span className="min-w-0 flex-1 truncate">Hồ sơ cá nhân</span>
              </CommandItem>
              <CommandItem value="thông báo notifications hộp thư" onSelect={() => go("notifications")} className={PALETTE_ITEM_CLS}>
                <VBell size={17} />
                <span className="min-w-0 flex-1 truncate">Hộp thư thông báo</span>
                {unreadCount > 0 && (
                  <span className="ml-auto grid min-w-[18px] shrink-0 place-items-center rounded-full border border-[var(--ink)] bg-[var(--royal)] px-1 text-[0.6rem] font-bold tabular text-white dark:text-[#101018]">
                    {unreadLabel}
                  </span>
                )}
              </CommandItem>
              <CommandItem
                value="đăng xuất logout"
                onSelect={() => {
                  close();
                  logout();
                }}
                className={PALETTE_ITEM_CLS}
              >
                <VLogout size={17} />
                <span className="min-w-0 flex-1 truncate">Đăng xuất</span>
              </CommandItem>
            </CommandGroup>

            {/* Trang chủ công khai */}
            <CommandGroup heading="Trang chủ công khai" className={PALETTE_GROUP_CLS}>
              <CommandItem
                value="trang chủ công khai landing v-intern"
                onSelect={() => {
                  close();
                  goLanding();
                }}
                className={PALETTE_ITEM_CLS}
              >
                <VLogoMark size={17} />
                <span className="min-w-0 flex-1 truncate">Về trang chủ công khai</span>
              </CommandItem>
            </CommandGroup>
          </CommandList>

          <p className="flex items-center justify-center gap-2 border-t-2 border-dashed border-[color-mix(in_srgb,var(--ink)_25%,transparent)] px-4 py-2 text-[0.65rem] text-[var(--ink-soft)]">
            <kbd className="rounded border border-[var(--ink-soft)] px-1 font-geist-mono text-[0.58rem]">esc</kbd>
            đóng
            <span aria-hidden="true">·</span>
            <kbd className="rounded border border-[var(--ink-soft)] px-1 font-geist-mono text-[0.58rem]">↵</kbd>
            mở trang
          </p>
        </Command>
      </DialogContent>
    </Dialog>
  );
}


function WorkspacePage({ user, route, orientationChecked = false }: { user: SessionUser; route: string; orientationChecked?: boolean }) {
  const { role, permissions = [] } = user;
  const [section, id, ...rest] = route.split("/");
  const denied = <EmptyState title="Bạn chưa có quyền mở trang này" note="Kiểm tra vai trò đang đăng nhập hoặc liên hệ quản trị viên." />;
  const missing = <EmptyState title="Không tìm thấy trang" note="Hãy mở mục tương ứng từ menu." />;
  if (section === "forbidden") return denied;
  if (role === "intern" && section === "work" && id === "filter") {
    const status = rest.length === 1 ? taskStatuses.find(value => value === rest[0]) : undefined;
    if (!status) return missing;
    if (!isRouteAvailable(user, section)) return denied;
    return <StudentOrientation showLink><StudentSprint initialStatus={status} /></StudentOrientation>;
  }
  if (section === "overview" && id === "sprint" && role === "instructor" && rest.length === 2) {
    return canNavigate(role, section) ? <InstructorOverview initialSessionId={rest[0]} initialSprintId={rest[1]} /> : missing;
  }
  if (section === "sprints" && id === "board" && role !== "intern" && (rest.length === 1 || rest.length === 2)) {
    return canNavigate(role, section) ? <InstructorSprints initialSessionId={rest[0]} initialSprintId={rest[1]} /> : missing;
  }
  if (section === "recruitment" && role !== "intern" && id) {
    const canReviewInterviews = permissions.includes("recruitment.view");
    const canManageApplications = permissions.includes("applications.manage");
    if (id === "candidates" && !rest.length) return canReviewInterviews ? <RecruitmentCandidateList /> : denied;
    if (id === "candidate" && rest.length === 1) return canReviewInterviews ? <RecruitmentCandidateRecord key={rest[0]} id={rest[0]} /> : denied;
    if (id === "round" && rest.length === 1) return canManageApplications ? <AdminRecruitment key={rest[0]} initialRoundId={rest[0]} /> : denied;
    if (id === "application" && rest.length === 2) return canManageApplications
      ? <RecruitmentApplicationRecord key={rest[1]} roundId={rest[0]} id={rest[1]} canReviewInterviews={canReviewInterviews} /> : denied;
    return missing;
  }
  if (["ai-config", "cv-monitor"].includes(section) && role === "admin" && id && !rest.length) {
    return permissions.includes("applications.manage") ? <CvProcessingDetail key={id} id={id} /> : denied;
  }
  if (rest.length || !canNavigate(role, route)) return missing;
  if (role === "intern" && !orientationChecked && ["project", ...WAITING_BLOCKED_KEYS].includes(section)) {
    return <StudentOrientation showLink><WorkspacePage user={user} route={route} orientationChecked /></StudentOrientation>;
  }
  if (!isRouteAvailable(user, section)) return denied;
  if (section === "profile" && !id) return <AccountProfile user={user} />;
  if (role === "intern") {
    switch (section) {
      case "overview": return !id ? <StudentOverview /> : missing;
      case "work": return id ? <TaskDetail id={id} role={role} canReview={false} /> : <StudentSprint />;
      case "sprint": return !id ? <StudentSprint /> : missing;
      case "project": return !id ? <StudentProject /> : missing;
      case "participation": return !id ? <StudentParticipation /> : missing;
      case "mentor": return !id ? <StudentMentor /> : missing;
      case "github": return !id ? <StudentGithub /> : missing;
      case "recruitment": return !id ? <StudentRecruitment /> : missing;
      case "evaluations": return id ? <StudentEvaluationDetail id={id} /> : <StudentEvaluations />;
      case "kpi": return id ? <StudentKpiDetail id={id} /> : <StudentKpi />;
      case "salary": return !id ? <StudentKpi initialTab="salary" /> : missing;
      case "certificates": return id ? <StudentCertificateDetail id={id} /> : <StudentCertificates />;
      case "performance": return !id ? <StudentPerformance /> : missing;
      case "notifications": return !id ? <StudentNotifications /> : missing;
      default: return missing;
    }
  }
  const canReview = permissions.includes("tasks.manage") && permissions.includes("evaluations.manage");
  switch (section) {
    case "setup": return id ? <SessionSetup id={id} role={role} permissions={permissions} /> : missing;
    case "manage-session": return id ? <InstructorOperations initialId={id} /> : missing;
    case "sessions": return role === "instructor" ? <InstructorOperations initialId={id} /> : !id ? <InstructorSessions /> : missing;
    case "operations": return id && id !== "active"
      ? role === "instructor" ? <InstructorOperations initialId={id} /> : <SessionSetup id={id} role={role} permissions={permissions} />
      : <InstructorOperations status={id === "active" ? "active" : undefined} />;
    case "sprints": return id ? <SprintDetail id={id} role={role} permissions={permissions} /> : <InstructorSprints />;
    case "grading": return id ? <TaskDetail id={id} role={role} canReview={canReview} canManage={permissions.includes("tasks.manage")} /> : <TaskList role={role} grading={role === "instructor"} />;
    case "projects":
      return id && id !== "running" ? <ProjectDetailPage id={id} role={role} /> :
        <ProjectsLibrary initialTab={id === "running" ? "projects" : undefined} />;
    case "templates": return id ? <TemplateDetailPage id={id} role={role} /> : <ProjectsLibrary initialTab="templates" />;
    case "knowledge": return <AdminKnowledge initialCode={id} />;
  }
  if (role === "admin" && section === "users" && (id === "intern" || id === "instructor" || id === "admin")) return <AdminUsers initialRole={id} />;
  if (id) return missing;
  switch (section) {
    case "overview": return role === "admin" ? <AdminOverview /> : <InstructorOverview />;
    case "participation": return <InstructorOperations initialTab="participation" />;
    case "evaluations": return <InstructorEvaluation />;
    case "performance": return permissions.includes("performance.view") ? <InstructorPerformance /> : denied;
    case "ai-plan": return permissions.includes("sprints.manage") ? <InstructorAiPlan /> : denied;
    case "reports": return permissions.includes("performance.view") ? <InstructorReports /> : denied;
    case "recruitment": return permissions.includes("applications.manage") ? <AdminRecruitment />
      : permissions.includes("recruitment.view") ? <RecruitmentCandidateList /> : denied;
    case "notifications": return <StaffNotifications />;
    case "github": return <StaffGithub repositoryAdmin={role === "admin"} />;
    case "users": return <AdminUsers />;
    case "orientation": return permissions.includes("settings.update") ? <AdminOrientation /> : denied;
    case "cv-monitor": return permissions.includes("applications.manage") ? <CvProcessingMonitor /> : denied;
    case "audit": return <AdminAudit />;
    case "activity": return <AdminAudit initialTab="activity" />;
    case "questions": return <AdminQuestions />;
    case "cycles": return <AdminEvaluation />;
    case "kpi": return <AdminKpi />;
    case "salary": return <AdminKpi initialTab="salary" />;
    case "catalogs":
    case "career-roles": return <AdminCatalogs initialTab="roles" rolesOnly />;
    case "certificates": return <AdminCertificates />;
    case "system": return <AdminSystem />;
    case "ai-config": return <AdminSystem initialTab="config" />;
    case "communications": return <AdminSystem initialTab="mail" />;
    default: return missing;
  }
}

function AdminSectionNavigation({ route, onNavigate }: { route: string; onNavigate: (route: string) => void }) {
  const section = adminSection(route);
  if (!section) return null;
  const current = route.split("/")[0];
  const active = ["manage-session", "setup"].includes(current) ? "operations" : current === "salary" ? "kpi" : current;
  return <nav aria-label={section.label} data-slot="admin-section-nav" className="mb-5 rounded-2xl border border-[var(--ink)]/20 bg-[var(--paper-raised)] p-3">
    <p className="mb-2 px-2 text-xs font-bold text-[var(--ink-soft)]">{section.label}</p>
    <ul className="flex flex-wrap gap-1.5">
      {section.items.map(item => <li key={item.key}>
        <a href={workspaceHref("admin", item.key)} aria-current={active === item.key ? "page" : undefined}
          className="focus-ink inline-flex min-h-10 items-center rounded-lg px-3 py-2 text-left text-sm font-semibold hover:bg-[var(--blue-mist)] aria-[current=page]:bg-[var(--royal)] aria-[current=page]:text-royal-foreground"
          onClick={event => {
            if (event.button !== 0 || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
            event.preventDefault();
            onNavigate(item.key);
          }}><SystemIcon name={systemIconForRoute(item.key, "admin")} size={17} className="mr-2 shrink-0" />{item.label}</a>
      </li>)}
    </ul>
  </nav>;
}

function StudentSectionNavigation({ route, user }: { route: string; user: SessionUser }) {
  const group = studentSection(route);
  if (!group) return null;
  const current = route.split("/")[0] === "sprint" ? "work" : route.split("/")[0];
  return <nav aria-label={group.label} className="student-section-nav">
    <ul>{group.items.map(item => {
      const active = current === item.key || (current === "salary" && item.key === "kpi");
      return <li key={item.key}>{isRouteAvailable(user, item.key) ? <a href={workspaceHref("intern", item.key)} aria-current={active ? "page" : undefined} className="focus-ink">
        <SystemIcon name={systemIconForRoute(item.key, "intern")} size={17} />{item.label}
      </a> : <span aria-disabled="true" title="Mở khi có phân công">{item.label}</span>}</li>;
    })}</ul>
  </nav>;
}

export default function AppShell() {
  const user = useApp((s) => s.user);
  const route = useApp((s) => s.route);
  const navigate = useApp((s) => s.navigate);
  const sidebarCollapsed = useApp((s) => s.sidebarCollapsed);
  const toggleSidebarCollapsed = useApp((s) => s.toggleSidebarCollapsed);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const mainRef = useRef<HTMLElement>(null);

  /* Nguồn dữ liệu thông báo duy nhất của shell — chuông & badge sidebar
     cùng đọc từ context này (poll 45s + server-persisted read state). */
  const notif = useShellNotifications(user);

  /* Khi đăng xuất, AnimatePresence giữ shell cũ trong lúc mờ dần —
     user khi đó là null, trả về null thay vì crash đọc user.role. */
  if (!user) return null;

  function followWorkspaceLink(event: MouseEvent<HTMLElement>) {
    if (event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || !(event.target instanceof Element)) return;
    const link = event.target.closest<HTMLAnchorElement>("a[href]");
    if (!link || link.hasAttribute("download") || (link.target && link.target !== "_self")) return;
    const url = new URL(link.href, window.location.href);
    if (url.origin !== window.location.origin) return;
    const hashPrefix = `#/${user!.role}/`;
    const next = url.hash.startsWith(hashPrefix) ? url.hash.slice(hashPrefix.length)
      : url.pathname.startsWith(`/${user!.role}/`) ? workspaceEntryRoute(url.pathname) : undefined;
    if (!next) return;
    event.preventDefault();
    navigate(next, url.pathname + url.search + url.hash);
  }

  return (
    <ShellNotifContext.Provider value={notif}>
      <div
        className="workspace-ui flex min-h-screen bg-[var(--paper)] text-[var(--ink)]"
        data-role={user.role}
        data-current-section={route.split("/")[0]}
      >
        <a
          href="#workspace-content"
          className="sr-only-focusable focus-ink fixed left-4 top-2 z-50 rounded border-2 border-ink bg-raised px-3 py-2"
          onClick={(event) => {
            event.preventDefault();
            mainRef.current?.focus();
          }}
        >
          Chuyển đến nội dung chính
        </a>
        {/* Sidebar desktop (thu gọn icon-only hoặc mở rộng) */}
        <aside
          className={cn(
            "no-print fixed inset-y-0 left-0 z-40 hidden border-r-2 border-[var(--ink)] bg-[var(--sidebar)] transition-[width] duration-200 motion-reduce:transition-none lg:block",
            sidebarCollapsed ? "w-[4.5rem]" : "w-60",
          )}
        >
          <div className={cn("h-full pt-0", sidebarCollapsed ? "pl-0" : "pl-2")}>
            <SidebarContent collapsed={sidebarCollapsed} onToggleCollapse={toggleSidebarCollapsed} />
          </div>
        </aside>

        {/* Vùng nội dung */}
        <div
          className={cn(
            "flex min-w-0 flex-1 flex-col lg:transition-[padding] lg:duration-200 motion-reduce:transition-none",
            sidebarCollapsed ? "lg:pl-[4.5rem]" : "lg:pl-60",
          )}
        >
          <Topbar onOpenPalette={() => setPaletteOpen(true)} />
          <main
            ref={mainRef}
            id="workspace-content"
            tabIndex={-1}
            onClick={followWorkspaceLink}
            className={cn(
              "mx-auto w-full flex-1 scroll-mt-16 px-4 py-6 sm:px-6 lg:px-8",
              user.role === "intern" && route === "mentor" ? "max-w-none" : sidebarCollapsed ? "max-w-[84rem]" : "max-w-[76rem]",
            )}
          >
            {user.role === "intern" && <StudentSectionNavigation route={route} user={user} />}
            <AnimatePresence initial={false}>
              <motion.div
                key={`${user.role}-${route}`}
                data-workspace-route={route}
                initial={false}
                animate={{ opacity: 1 }}
                transition={{ duration: 0 }}
              >
                {/* Lật trang: class re-key theo route, không đụng transform
                    của motion.div cha (chuyển trang vẫn fade mượt). */}
                {user.role === "admin" && !route.includes("/") && <AdminSectionNavigation route={route}
                  onNavigate={target => navigate(target, workspaceHref(user.role, target))} />}
                <WorkspaceRouteContext.Provider value={{ role: user.role, route }}>
                  <WorkspacePage user={user} route={route} />
                </WorkspaceRouteContext.Provider>
              </motion.div>
            </AnimatePresence>
          </main>
          <footer className="no-print mt-auto border-t-2 border-dashed border-[color-mix(in_srgb,var(--ink)_22%,transparent)] px-6 py-3 text-center text-[0.7rem] text-[var(--ink-soft)]">
            <span>V-Intern · Sổ tay hành trình</span>{" "}
            <WorkspaceGuide
              key={`${user.id}-${user.role}`}
              userId={user.id}
              role={user.role}
              roleName={ROLE_LABEL[user.role]}
              route={route}
              canOpen={target => isRouteAvailable(user, target)}
              onNavigate={target => navigate(target, workspaceHref(user.role, target))}
            />
          </footer>
        </div>

        <CommandPalette open={paletteOpen} onOpenChange={setPaletteOpen} />
      </div>
    </ShellNotifContext.Provider>
  );
}
