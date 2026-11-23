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

export type AppView = "landing" | "auth" | "app" | "apply" | "verify";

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
          { key: "sprint", label: "Sprint Board" },
          { key: "mentor", label: "AI Mentor" },
          { key: "github", label: "GitHub" },
        ],
      },
      {
        label: "Tuyển dụng",
        items: [{ key: "recruitment", label: "Phỏng vấn AI" }],
      },
      {
        label: "Năng lực & kết quả",
        items: [
          { key: "evaluations", label: "Đánh giá" },
          { key: "kpi", label: "KPI & Lương ảo" },
          { key: "certificates", label: "Chứng nhận" },
          { key: "performance", label: "Năng lực & Khuyến nghị" },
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
          { key: "operations", label: "Điều phối phiên" },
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
        label: "Trợ lý AI",
        items: [{ key: "ai-plan", label: "Lập kế hoạch AI" }],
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
          { key: "groups", label: "Nhóm & Phân quyền" },
          { key: "recruitment", label: "Vòng tuyển dụng" },
          { key: "audit", label: "Nhật ký hệ thống" },
        ],
      },
      {
        label: "Học tập",
        items: [
          { key: "questions", label: "Ngân hàng câu hỏi" },
          { key: "templates", label: "Mẫu dự án" },
          { key: "projects", label: "Dự án đang chạy" },
          { key: "cycles", label: "Chu kỳ đánh giá" },
          { key: "kpi", label: "KPI & Lương ảo" },
          { key: "knowledge", label: "Thư viện kiến thức" },
          { key: "catalogs", label: "Danh mục & Nghề nghiệp" },
          { key: "certificates", label: "Chứng nhận" },
        ],
      },
      {
        label: "Hệ thống",
        items: [{ key: "system", label: "Vận hành & Cấu hình" }],
      },
      {
        label: "Cá nhân",
        items: [
          { key: "notifications", label: "Thông báo" },
          { key: "profile", label: "Hồ sơ" },
        ],
      },
    ],
  },
};

export function routeLabel(role: Role, key: string): string {
  for (const group of NAV_CONFIG[role].groups) {
    const item = group.items.find((i) => i.key === key);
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
  return NAV_CONFIG[role].groups.some((g) => g.items.some((i) => i.key === key));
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
    const route = raw.split("/")[1] || "overview";
    return { view: "app", route, role };
  }
  const path = window.location.pathname.replace(/\/$/, "");
  if (path === "/apply") return { view: "apply", route: "overview" };
  if (path === "/verify") return { view: "verify", route: "overview" };
  if (path === "/login" || path === "/register") return { view: "auth", route: "overview" };
  const requestedRole = path.slice(1).split("/")[0];
  const section = workspaceEntryRoute(path);
  if (section && (requestedRole === "admin" || requestedRole === "instructor" || requestedRole === "intern")) {
    return { view: "app", route: section, role: requestedRole };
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
 *  /admin/settings?github=connected  → admin "system" (Vận hành & Cấu hình)
 *  /instructor/github?connected=1    → instructor "github"
 *  /intern/github?connected=1        → intern "github" */
function oauthRouteFor(role: Role, pathname: string): string | null {
  const p = pathname.replace(/\/+$/, "").toLowerCase();
  if (p.endsWith("/admin/settings") || p.endsWith("/admin/github"))
    return "system";
  if (p.endsWith("/instructor/github") || p.endsWith("/instructor/settings"))
    return "github";
  if (p.endsWith("/intern/github") || p.endsWith("/intern/settings"))
    return "github";
  // Path lạ nhưng role rõ — vẫn đưa về màn GitHub tương ứng
  if (p.includes("/admin/")) return "system";
  if (p.includes("/instructor/") || p.includes("/intern/")) return "github";
  return null;
}

interface AppState {
  view: AppView;
  user: SessionUser | null;
  route: string;
  sidebarOpen: boolean;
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
  navigate: (route: string) => void;
  setSidebarOpen: (open: boolean) => void;
  /** Xóa cờ OAuth GitHub sau khi màn đích đã hiển thị toast. */
  clearGithubCallback: () => void;
}

/* Cờ giữ trạng thái nội bộ (không phản ánh vào store để tránh render thừa). */
let hydrated = false;
let suppressHash = false;

export const useApp = create<AppState>((set, get) => ({
  view: "landing",
  user: null,
  route: "overview",
  sidebarOpen: false,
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
    } catch { /* Storage may be disabled. */ }
    const location = parseLocation();
    const ghCallback = parseGithubCallback();
    let principal;
    try {
      principal = location?.view === "app" || ghCallback ? await fetchMe() : null;
    } catch (error) {
      set({
        ready: true,
        sessionError: error instanceof ApiError && error.statusCode === 429
          ? "Bạn vừa tải lại nhiều lần. Vui lòng chờ một phút rồi thử lại."
          : "Chưa thể kiểm tra phiên đăng nhập. Vui lòng thử lại.",
      });
      return;
    }
    if (principal?.mustChangePassword && location?.view !== "apply" && location?.view !== "verify") {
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
    if (ghCallback && user) {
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
      const route = h?.role === user.role && canNavigate(user.role, h.route) ? h.route : "overview";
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
          route: p.role === state.user.role && canNavigate(state.user.role, p.route) ? p.route : "overview",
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
    set({ view: "app", user, route: "overview", sidebarOpen: false });
  },

  logout: () => {
    set({ view: "landing", user: null, route: "overview", sidebarOpen: false });
    void endSession();
  },

  navigate: (route) => set({ route, sidebarOpen: false }),

  setSidebarOpen: (open) => set({ sidebarOpen: open }),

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
    if (!hydrated || suppressHash) return;
    const next = buildHash(state.view, state.user, state.route);
    if (window.location.hash !== next || window.location.pathname !== "/") {
      window.history.pushState({}, "", `/${next}`);
    }
  });
}
