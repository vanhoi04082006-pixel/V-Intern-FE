"use client";

import { create } from "zustand";
import type { Role, SessionUser } from "@/ui-ux/lib/types";
import { fetchMe, logout as endSession, principalToSessionUser } from "./api/auth";
import { getSessionUser, subscribeSession } from "@/lib/auth/session";
import { workspaceEntryRoute } from "./entry-routes";
import { ApiError } from "@/lib/auth/api-client";

/* =====================================================================
 * V-INTERN STORE — bộ máy điều hướng ảo (SPA một route "/").
 * view: landing → auth → app; route là "đường dẫn ảo" theo vai trò.
 * Bổ sung view công khai: apply (ứng tuyển) + verify (tra cứu chứng chỉ).
 *
 * Bản nâng cấp v2:
 *  · Session persistence — localStorage "v-intern-session" (chỉ client,
 *    hydrate() gọi sau mount nên không lệch hydration).
 *  · Hash routing — #/landing · #/auth · #/apply · #/verify · #/{role}/{route};
 *    nút Back/Forward của trình duyệt hoạt động, chia sẻ được đường dẫn sâu.
 * ===================================================================== */

export type AppView = "landing" | "auth" | "app" | "apply" | "verify" | "forgot" | "change" | "invitation";

export const ADMIN_SECTIONS = [
  { key: "library", label: "Nội quy và Thư viện câu hỏi", items: [
    { key: "orientation", label: "Nội quy và bài kiểm tra" }, { key: "questions", label: "Ngân hàng câu hỏi" },
    { key: "knowledge", label: "Thư viện kiến thức" }, { key: "career-roles", label: "Vai trò nghề nghiệp" },
  ] },
  { key: "delivery", label: "Dự án và phiên thực tập", items: [
    { key: "projects", label: "Dự án đang chạy" }, { key: "templates", label: "Mẫu dự án" }, { key: "operations", label: "Phiên thực tập" },
    { key: "sprints", label: "Sprint" }, { key: "grading", label: "Nhiệm vụ và bài nộp" },
  ] },
  { key: "outcomes", label: "Đánh giá và báo cáo", items: [
    { key: "performance", label: "Hiệu suất" }, { key: "reports", label: "Báo cáo" },
    { key: "cycles", label: "Chu kỳ đánh giá" }, { key: "kpi", label: "KPI và lương ảo" }, { key: "certificates", label: "Chứng nhận" },
  ] },
] as const;

export function adminSection(route: string) {
  const [section] = route.split("/");
  const group = ["setup", "manage-session"].includes(section) ? "operations" : section === "salary" ? "kpi" : section;
  return ADMIN_SECTIONS.find(entry => entry.items.some(item => item.key === group));
}

export const STUDENT_SECTIONS = [
  { key: "project", label: "Dự án và công việc", items: [
    { key: "project", label: "Dự án" }, { key: "work", label: "Công việc của tôi" },
    { key: "participation", label: "Hạn nộp và phân công" },
    { key: "github", label: "Kho mã GitHub" },
  ] },
  { key: "performance", label: "Kết quả thực tập", items: [
    { key: "performance", label: "Năng lực và gợi ý" }, { key: "evaluations", label: "Đánh giá" },
    { key: "kpi", label: "KPI và lương ảo" }, { key: "certificates", label: "Chứng nhận" },
  ] },
] as const;

export function studentSection(route: string) {
  const current = route.split("/")[0];
  const section = current === "sprint" ? "work" : current === "salary" ? "kpi" : current;
  return STUDENT_SECTIONS.find(entry => entry.items.some(item => item.key === section));
}

export const NAV_CONFIG: Record<
  Role,
  { groups: { label: string; items: { key: string; label: string; badge?: string }[] }[] }
> = {
  intern: {
    groups: [
      {
        label: "Không gian làm việc",
        items: [
          { key: "overview", label: "Tổng quan" },
          { key: "work", label: "Công việc của tôi" },
          { key: "sprint", label: "Bảng công việc" },
          { key: "project", label: "Dự án và công việc" },
          { key: "participation", label: "Hạn nộp và phân công" },
          { key: "mentor", label: "Trợ lý học tập" },
          { key: "github", label: "GitHub" },
        ],
      },
      {
        label: "Tuyển dụng",
        items: [{ key: "recruitment", label: "Phỏng vấn trực tuyến" }],
      },
      {
        label: "Năng lực & kết quả",
        items: [
          { key: "evaluations", label: "Đánh giá" },
          { key: "kpi", label: "KPI & Lương ảo" },
          { key: "certificates", label: "Chứng nhận" },
          { key: "performance", label: "Năng lực và gợi ý" },
        ],
      },
      {
        label: "Tài khoản",
        items: [
          { key: "notifications", label: "Thông báo" },
          { key: "profile", label: "Hồ sơ" },
        ],
      },
    ],
  },
  instructor: {
    groups: [
      {
        label: "Tổ chức thực tập",
        items: [
          { key: "overview", label: "Tổng quan" },
          { key: "sessions", label: "Phiên thực tập" },
          { key: "recruitment", label: "Hồ sơ CV & lịch tuyển" },
          { key: "sprints", label: "Sprint & Task" },
          { key: "projects", label: "Dự án & Mẫu" },
        ],
      },
      {
        label: "Theo dõi & đánh giá",
        items: [
          { key: "grading", label: "Chấm bài" },
          { key: "evaluations", label: "Chu kỳ đánh giá" },
          { key: "performance", label: "Hiệu suất SV" },
          { key: "reports", label: "Báo cáo" },
        ],
      },
      {
        label: "Trợ lý lập kế hoạch",
        items: [{ key: "ai-plan", label: "Lập kế hoạch tự động" }],
      },
      {
        label: "Cá nhân",
        items: [
          { key: "notifications", label: "Thông báo" },
          { key: "github", label: "GitHub" },
          { key: "profile", label: "Hồ sơ" },
        ],
      },
    ],
  },
  admin: {
    groups: [
      {
        label: "Vận hành",
        items: [
          { key: "overview", label: "Tổng quan" },
          { key: "users", label: "Người dùng" },
          { key: "recruitment", label: "Vòng tuyển dụng" },
          { key: "cv-monitor", label: "Theo dõi xử lý CV" },
          { key: "audit", label: "Nhật ký hệ thống" },
        ],
      },
      {
        label: "Học tập",
        items: [
          ...ADMIN_SECTIONS.map(({ label, items }) => ({ key: items[0].key, label })),
        ],
      },
      {
        label: "Hệ thống",
        items: [
          { key: "system", label: "Vận hành & Cấu hình AI" },
        ],
      },
      {
        label: "Cá nhân",
        items: [
          { key: "notifications", label: "Thông báo" },
          { key: "github", label: "GitHub" },
          { key: "profile", label: "Hồ sơ" },
        ],
      },
    ],
  },
};

export function routeLabel(role: Role, key: string): string {
  const section = key.split("/")[0];
  if (role === "instructor" && (section === "operations" || section === "manage-session")) return "Phiên thực tập";
  if (section === "setup") return "Phân công và công việc";
  if (role === "admin") {
    const label = adminSection(section)?.items.find(item => item.key === section)?.label;
    if (label) return label;
    if (section === "ai-config") return "Cấu hình AI";
  }
  if (role === "instructor" && section === "templates") return "Dự án & Mẫu";
  for (const group of NAV_CONFIG[role].groups) {
    const item = group.items.find((i) => i.key === section);
    if (item) return item.label;
  }
  return key;
}

/** Mọi route hợp lệ của một vai trò (flattened). */
export function routesOf(role: Role): string[] {
  return NAV_CONFIG[role].groups.flatMap((g) => g.items.map((i) => i.key));
}

/** Chuyển tab trái/phải nhanh (giữ trong group hiện tại). */
export function canNavigate(role: Role, key: string) {
  const section = key.split("/")[0];
  if (role !== "intern" && ["manage-session", "setup"].includes(section)) return true;
  if (role === "instructor" && ["participation", "templates", "operations"].includes(section)) return true;
  if (role === "admin" && (adminSection(section) || ["activity", "catalogs", "communications", "ai-config"].includes(section))) return true;
  if (role === "intern" && section === "salary") return true;
  return NAV_CONFIG[role].groups.some((g) => g.items.some((i) => i.key === section));
}

/* ----------------------------- hash helpers ----------------------------- */

const roleFromHash = (h: string): Role | null =>
  h.startsWith("intern/") ? "intern" : h.startsWith("instructor/") ? "instructor" : h.startsWith("admin/") ? "admin" : null;

/** Đọc hash → trạng thái (dùng cho hydrate + sự kiện popstate/hashchange). */
function parseLocation(): { view: AppView; route: string; role?: Role } | null {
  if (typeof window === "undefined") return null;
  const raw = window.location.hash.replace(/^#\/?/, "").replace(/\/$/, "");
  if (raw === "landing") return { view: "landing", route: "overview" };
  if (raw === "auth") return { view: "auth", route: "overview" };
  if (raw === "apply") return { view: "apply", route: "overview" };
  if (raw === "verify") return { view: "verify", route: "overview" };
  // #/{role}/{route} — user được lấy từ localStorage ở caller
  const role = roleFromHash(raw);
  if (role) {
    const route = raw.split("/").slice(1).join("/") || "overview";
    return { view: "app", route, role };
  }
  const path = window.location.pathname.replace(/\/$/, "");
  if (path === "/apply") return { view: "apply", route: "overview" };
  if (path === "/verify") return { view: "verify", route: "overview" };
  if (path === "/forgot-password") return { view: "forgot", route: "overview" };
  if (path === "/change-password") return { view: "change", route: "overview" };
  if (path === "/github/invitation") return { view: "invitation", route: "overview" };
  if (path === "/login") return { view: "auth", route: "overview" };
  const requestedRole = path.slice(1).split("/")[0];
  const section = workspaceEntryRoute(path);
  if (requestedRole === "admin" || requestedRole === "instructor" || requestedRole === "intern") {
    return { view: "app", route: section ?? "not-found", role: requestedRole };
  }
  return null;
}

function buildHash(view: AppView, user: SessionUser | null, route: string): string {
  if (view === "app" && user) return `#/${user.role}/${route}`;
  if (view === "auth") return "#/auth";
  if (view === "apply") return "#/apply";
  if (view === "verify") return "#/verify";
  return "#/landing";
}

/* --------------------- GitHub OAuth callback (BE redirect) --------------------- */

/** Kết quả OAuth GitHub mà BE gắn trên URL khi redirect về FE. */
export type GithubCallback = "connected" | "error" | null;

/** Đọc ?github=connected / ?connected=1 (BE dùng 2 dạng theo role). */
function parseGithubCallback(): GithubCallback {
  if (typeof window === "undefined") return null;
  const search = new URLSearchParams(window.location.search);
  if (search.get("github") === "connected" || search.get("connected") === "1")
    return "connected";
  if (
    search.get("github") === "error" ||
    search.get("connected") === "0" ||
    search.get("error")
  )
    return "error";
  return null;
}

/** Map path BE redirect → route trong NAV_CONFIG của role đó:
 *  /admin/settings?github=connected  → admin "github" (Liên kết + tài khoản repo chung)
 *  /instructor/github?connected=1    → instructor "github"
 *  /intern/github?connected=1        → intern "github" */
function oauthRouteFor(role: Role, pathname: string): string | null {
  const p = pathname.replace(/\/+$/, "").toLowerCase();
  if (p.endsWith("/admin/settings") || p.endsWith("/admin/github"))
    return "github";
  if (p.endsWith("/instructor/github") || p.endsWith("/instructor/settings"))
    return "github";
  if (p.endsWith("/intern/github") || p.endsWith("/intern/settings"))
    return "github";
  // Path lạ nhưng role rõ — vẫn đưa về màn GitHub tương ứng
  if (p.includes("/admin/")) return "github";
  if (p.includes("/instructor/") || p.includes("/intern/")) return "github";
  return null;
}

interface AppState {
  view: AppView;
  user: SessionUser | null;
  route: string;
  sidebarOpen: boolean;
  sidebarCollapsed: boolean;
  /** Kết quả OAuth GitHub từ BE redirect (?github=connected / ?connected=1) —
   *  màn đích tiêu thụ (toast + reload status) rồi gọi clearGithubCallback. */
  githubCallback: GithubCallback;
  ready: boolean;
  sessionError: string | null;
  hydrate: () => Promise<void>;
  /** Vào màn đăng nhập */
  enterAuth: () => void;
  /** Về trang chủ công khai */
  goLanding: () => void;
  /** Cổng ứng tuyển công khai (giữ nguyên phiên nếu đã đăng nhập). */
  goApply: () => void;
  /** Trang tra cứu chứng chỉ công khai. */
  goVerify: () => void;
  /** Đăng nhập thành công */
  login: (user: SessionUser) => void;
  logout: () => void;
  /** Điều hướng trong workspace */
  navigate: (route: string, href?: string) => void;
  setSidebarOpen: (open: boolean) => void;
  setSidebarCollapsed: (collapsed: boolean) => void;
  toggleSidebarCollapsed: () => void;
  /** Xóa cờ OAuth GitHub sau khi màn đích đã hiển thị toast. */
  clearGithubCallback: () => void;
}

/* Cờ giữ trạng thái nội bộ (không phản ánh vào store để tránh render thừa). */
let hydrated = false;
let suppressHash = false;
const SIDEBAR_COLLAPSED_STORAGE_KEY = "v-intern-sidebar-collapsed";

export const useApp = create<AppState>((set, get) => ({
  view: "landing",
  user: null,
  route: "overview",
  sidebarOpen: false,
  sidebarCollapsed: false,
  githubCallback: null,
  ready: false,
  sessionError: null,

  hydrate: async () => {
    if (hydrated) return;
    hydrated = true;
    if (typeof window === "undefined") return;
    // Discard the prototype's persisted auth state on the first visit.
    try {
      window.localStorage.removeItem("v-intern-session");
      window.localStorage.removeItem("v-intern-token");
      if (window.localStorage.getItem(SIDEBAR_COLLAPSED_STORAGE_KEY) === "1") {
        set({ sidebarCollapsed: true });
      }
    } catch { /* Storage may be disabled. */ }
    const location = parseLocation();
    const ghCallback = parseGithubCallback();
    let principal;
    try {
      principal = location?.view === "app" || location?.view === "change" || location?.view === "invitation" || ghCallback ? await fetchMe() : null;
    } catch (error) {
      set({
        ready: true,
        sessionError: error instanceof ApiError && error.statusCode === 429
          ? "Bạn vừa tải lại nhiều lần. Vui lòng chờ một phút rồi thử lại."
          : "Chưa thể kiểm tra phiên đăng nhập. Vui lòng thử lại.",
      });
      return;
    }
    if ((principal?.mustChangePassword || getSessionUser()?.mustChangePassword) && location?.view !== "change" && location?.view !== "apply" && location?.view !== "verify") {
      window.location.replace("/change-password");
      return;
    }
    const user = principal && !principal.mustChangePassword ? principalToSessionUser(principal) : null;
    /* BE redirect về path + query (?github=connected / ?connected=1) — đọc
     * TRƯỚC khi dọn URL; dọn cả path lẫn search về gốc "/" của SPA để
     * refresh/chia sẻ không dính param và hash đẩy về đúng #/{role}/{route}. */
    const ghRoute =
      ghCallback && user ? oauthRouteFor(user.role, window.location.pathname) : null;
    if (ghCallback) {
      window.history.replaceState({}, "", "/");
    }
    const hash = location;
    suppressHash = true;
    if (hash?.view === "forgot" || hash?.view === "change" || hash?.view === "invitation") {
      set({ view: hash.view, user: principal ? principalToSessionUser(principal) : null });
    } else if (ghCallback && user) {
      set({
        view: "app",
        user,
        route: ghRoute && canNavigate(user.role, ghRoute) ? ghRoute : "overview",
        sidebarOpen: false,
        githubCallback: ghCallback,
      });
    } else if (ghCallback) {
      /* Phiên hết hạn giữa chừng OAuth — về đăng nhập, giữ cờ để auth toast. */
      set({ view: "auth", user: null, route: "overview", githubCallback: ghCallback });
    } else if (user) {
      const h = hash?.view === "app" ? hash : null;
      const route = h ? h.role === user.role ? h.route : "forbidden" : "overview";
      if (hash?.view === "apply" || hash?.view === "verify") {
        set({ view: hash.view, user, route: "overview" });
      } else {
        set({ view: "app", user, route });
      }
    } else if (hash?.view === "auth" || hash?.view === "app") {
      set({ view: "auth" });
    } else if (hash?.view === "apply" || hash?.view === "verify") {
      set({ view: hash.view });
    } else {
      set({ view: "landing" });
    }
    set({ ready: true });
    suppressHash = false;
    // Lắng nghe Back/Forward + hashchange của trình duyệt (hash đổi không
    // qua popstate ở một số trường hợp navigate cùng trang).
    const syncHash = () => {
      const state = get();
      const p = parseLocation();
      if (!p) {
        if (window.location.pathname === "/") set({ view: "landing", sidebarOpen: false });
        return;
      }
      suppressHash = true;
      if (p.view === "apply" || p.view === "verify") {
        /* View công khai — giữ nguyên phiên đang đăng nhập. */
        set({ view: p.view, sidebarOpen: false });
      } else if (p.view !== "app" || !state.user) {
        set({ view: p.view === "app" ? "auth" : p.view, route: "overview", sidebarOpen: false });
      } else {
        set({
          view: "app",
          route: p.role === state.user.role ? p.route : "forbidden",
          sidebarOpen: false,
        });
      }
      window.setTimeout(() => (suppressHash = false), 0);
    };
    window.addEventListener("popstate", syncHash);
    window.addEventListener("hashchange", syncHash);
    subscribeSession(() => {
      if (get().user && !getSessionUser()) {
        set((state) => ({ user: null, view: state.view === "app" ? "auth" : state.view, route: "overview", sidebarOpen: false }));
      }
    });
  },

  enterAuth: () => set({ view: get().user ? "app" : "auth", route: "overview" }),
  goLanding: () => set({ view: "landing", route: "overview" }),
  goApply: () => set({ view: "apply", route: "overview", sidebarOpen: false }),
  goVerify: () => set({ view: "verify", route: "overview", sidebarOpen: false }),

  login: (user) => {
    const target = parseLocation();
    const route = target?.role ? target.role === user.role ? target.route : "forbidden" : "overview";
    set({ view: target?.view === "invitation" ? "invitation" : "app", user, route, sidebarOpen: false });
  },

  logout: () => {
    set({ view: "landing", user: null, route: "overview", sidebarOpen: false });
    void endSession();
  },

  navigate: (route, href) => {
    if (!href) {
      set({ route, sidebarOpen: false });
      return;
    }
    if (href !== window.location.pathname + window.location.search + window.location.hash) {
      window.history.pushState({}, "", href);
    }
    const wasSuppressed = suppressHash;
    suppressHash = true;
    try {
      set({ route, sidebarOpen: false });
    } finally {
      suppressHash = wasSuppressed;
    }
    window.scrollTo({ top: 0, behavior: "instant" });
  },

  setSidebarOpen: (open) => set({ sidebarOpen: open }),

  setSidebarCollapsed: (collapsed) => {
    try {
      window.localStorage.setItem(SIDEBAR_COLLAPSED_STORAGE_KEY, collapsed ? "1" : "0");
    } catch { /* Storage may be disabled. */ }
    set({ sidebarCollapsed: collapsed });
  },

  toggleSidebarCollapsed: () => {
    const next = !get().sidebarCollapsed;
    try {
      window.localStorage.setItem(SIDEBAR_COLLAPSED_STORAGE_KEY, next ? "1" : "0");
    } catch { /* Storage may be disabled. */ }
    set({ sidebarCollapsed: next });
  },

  clearGithubCallback: () => set({ githubCallback: null }),
}));

/* Đồng bộ hash mỗi khi view/user/route đổi (trừ khi đang xử lý popstate). */
if (typeof window !== "undefined") {
  useApp.subscribe((state, prev) => {
    if (
      state.view === prev.view &&
      state.route === prev.route &&
      state.user?.id === prev.user?.id
    )
      return;
    if (!hydrated || suppressHash || state.view === "forgot" || state.view === "change" || state.view === "invitation") return;
    if (state.view === "auth" && prev.view === "invitation") return;
    const next = buildHash(state.view, state.user, state.route);
    if (window.location.hash !== next || window.location.pathname !== "/") {
      window.history.pushState({}, "", `/${next}`);
    }
  });
}
