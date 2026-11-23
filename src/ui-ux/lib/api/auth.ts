"use client";
/* =====================================================================
 * AUTH ADAPTER — khớp contract BE thật (đối chiếu QA tunnel 2026-11-21):
 *  POST /auth/login   {email, password}
 *      → {accessToken, user: {id, email, displayName, status, roles[], permissions[]}}
 *  GET  /auth/me      → principal phẳng {id, email, displayName, status, roles[], permissions[]}
 *  POST /auth/register {fullName, email, password, acceptedTerms:true} → 201 {message?}
 *  POST /auth/logout  (Bearer) → 204, revoke refresh cookie
 *  POST /auth/change-password {currentPassword, newPassword} → 201, clear cookie
 * ===================================================================== */
import { apiFetch, ApiError } from "./api-client";
import { array, record, string } from "./parse";
import { withAuthCookieLock } from "@/lib/auth/cookie-coordination";
import { clearSession, getAccessToken, getSessionGeneration, notifyOtherTabs, setSession } from "@/lib/auth/session";
import { fetchCurrentUser } from "@/lib/auth/auth-service";
export { logout } from "@/lib/auth/auth-service";
import type { Role, SessionUser } from "@/ui-ux/lib/types";

/* ------------------------- principal & mapping ------------------------- */

const ROLES: readonly Role[] = ["intern", "instructor", "admin"];
const ROLE_TITLE: Record<Role, string> = {
  intern: "Sinh viên thực tập",
  instructor: "Giảng viên hướng dẫn",
  admin: "Quản trị hệ thống",
};

/** Principal BE thật: phẳng, roles là mảng, tên là displayName. */
export interface Principal {
  id: string;
  email: string;
  displayName: string;
  status: string;
  roles: Role[];
  permissions: string[];
  mustChangePassword: boolean;
}

/** Principal BE: login trả {user:{...}}, /auth/me trả principal phẳng — chấp nhận cả hai. */
export function parsePrincipal(value: unknown): Principal {
  const v = record(value);
  const inner = v.user !== undefined ? record(v.user) : v;
  const rawRoles = Array.isArray(inner.roles)
    ? inner.roles
    : typeof inner.role === "string"
      ? [inner.role]
      : [];
  const roles = rawRoles.filter((role): role is Role => ROLES.includes(role as Role));
  if (!roles.length) throw new ApiError(403, "ROLE_NOT_SUPPORTED", "Tài khoản chưa có vai trò được hỗ trợ.");
  return {
    id: string(inner.id),
    email: string(inner.email),
    displayName:
      typeof inner.displayName === "string"
        ? inner.displayName
        : typeof inner.fullName === "string"
          ? inner.fullName
          : string(inner.email),
    status: typeof inner.status === "string" ? inner.status : "active",
    roles,
    mustChangePassword: inner.mustChangePassword === true,
    permissions: Array.isArray(v.permissions)
      ? array(v.permissions, string)
      : Array.isArray(inner.permissions)
        ? array(inner.permissions, string)
        : [],
  };
}

function initialsOf(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "V";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function principalToSessionUser(p: Principal): SessionUser {
  const role = p.roles[0];
  return {
    id: p.id,
    email: p.email,
    name: p.displayName,
    role,
    title: ROLE_TITLE[role],
    initials: initialsOf(p.displayName),
    mustChangePassword: p.mustChangePassword,
    permissions: p.permissions,
  };
}

/* ------------------------------ auth flows ------------------------------ */

export interface LoginResult {
  user: SessionUser;
  permissions: string[];
}

export async function login(email: string, password: string): Promise<LoginResult> {
  const generation = getSessionGeneration();
  const body = await withAuthCookieLock(() => apiFetch("/auth/login", {
    method: "POST",
    body: { email, password },
  }));
  const v = record(body);
  const accessToken = string(v.accessToken);
  const principal = parsePrincipal(v.user);
  if (generation !== getSessionGeneration()) throw new ApiError(401, "SESSION_CHANGED", "Phiên đăng nhập đã thay đổi.");
  setSession(accessToken, principal);
  notifyOtherTabs("session-changed");
  return {
    user: principalToSessionUser(principal),
    permissions: principal.permissions,
  };
}

export async function register(name: string, email: string, password: string): Promise<string> {
  const body = await apiFetch("/auth/register", {
    method: "POST",
    body: { fullName: name, email, password, acceptedTerms: true },
  });
  const v = record(body);
  const message =
    typeof v.message === "string"
      ? v.message
      : `Chào ${name.split(" ").at(-1)}! Tài khoản sinh viên đã được tạo. Đăng nhập để bắt đầu hành trình.`;
  return message;
}

/** Đổi mật khẩu (min 12 ký tự) — BE xoá refresh cookie → đăng nhập lại. */
export async function changePassword(
  currentPassword: string,
  newPassword: string,
): Promise<void> {
  await withAuthCookieLock(() => apiFetch("/auth/change-password", {
    method: "POST",
    body: { currentPassword, newPassword },
    token: getAccessToken(),
  }));
  clearSession();
  notifyOtherTabs("logout");
}

export async function fetchMe(): Promise<Principal | null> {
  const user = await fetchCurrentUser();
  return user ? parsePrincipal(user) : null;
}
