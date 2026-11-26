# Bản đồ route Frontend

Đối chiếu **81 file `src/app/**/page.tsx`** ngày 26/11/2026: **80 file dưới `src/app/(classic)`** (route classic, chỉ bật khi `VINTERN_CLASSIC_ROUTES=1`) và **1 file `src/app/(primary)/interface/page.tsx`** — shell UI-UX đang là giao diện chính.

| Nhóm | Số route | Ghi chú |
|---|---:|---|
| Công khai / auth (classic) | 6 | `/login`, `/forgot-password`, `/change-password`, `/apply`, `/github/invitation`, `/verify` |
| Admin (classic) | 32 | Console quản trị |
| Giảng viên (classic) | 18 | Trong đó `/instructor/classes` là redirect |
| Sinh viên (classic) | 23 | Onboarding + workspace học tập |
| Classic entry | 1 | `/classic` |
| Primary shell | 1 | `/interface` — SPA UI-UX, đích rewrite của mọi route chính |

Tổng: 6 + 32 + 18 + 23 + 1 = **80 classic** + **1 primary** = **81 page source**.

> **Giao diện chính hiện tại là UI-UX.** `next.config.ts` rewrite `/`, `/login`, `/forgot-password`, `/change-password`, `/apply`, `/verify`, `/github/invitation`, `/admin/*`, `/instructor/*`, `/intern/*` về `/interface`; landing và đăng ký do shell UI-UX render (cây classic **không còn** `src/app/page.tsx` hay `(auth)/register`). Cây classic vẫn được giữ để rollback.

Đây là **inventory source**, không phải bằng chứng đã click kiểm thử mọi route. URL có `[id]`/`[code]` cần dữ liệu và quyền thật; không dùng chuỗi placeholder để nghiệm thu.

## 1. Công khai và xác thực (classic — 6 route)

Landing `/` và đăng ký do shell UI-UX đảm nhiệm, không còn trong cây classic. Sáu trang classic còn lại:

| URL | Source | Component chính |
|---|---|---|
| `/login` | [page](../src/app/%28classic%29/%28auth%29/login/page.tsx) | `auth/auth-card`, `auth/auth-tabs`, `auth/login-form` |
| `/forgot-password` | [page](../src/app/%28classic%29/%28auth%29/forgot-password/page.tsx) | `auth/auth-card`, `auth/forgot-password-form` |
| `/change-password` | [page](../src/app/%28classic%29/%28auth%29/change-password/page.tsx) | `auth/change-password` |
| `/apply` | [page](../src/app/%28classic%29/apply/page.tsx) | `applications/public-application` |
| `/github/invitation` | [page](../src/app/%28classic%29/github/invitation/page.tsx) | `auth/workspace-guard`, `product/github-connection`, `shared/data-state` |
| `/verify` | [page](../src/app/%28classic%29/verify/page.tsx) | `product/outcomes` |

## 2. Quản trị viên — 32 route

| URL | Source | Component chính |
|---|---|---|
| `/admin` | [page](../src/app/%28classic%29/admin/page.tsx) | `product/admin-management` |
| `/admin/activity` | [page](../src/app/%28classic%29/admin/activity/page.tsx) | `product/admin-management` |
| `/admin/ai` | [page](../src/app/%28classic%29/admin/ai/page.tsx) | `admin/ai-configuration` |
| `/admin/audit` | [page](../src/app/%28classic%29/admin/audit/page.tsx) | `product/admin-management` |
| `/admin/career-roles` | [page](../src/app/%28classic%29/admin/career-roles/page.tsx) | `admin/career-roles` |
| `/admin/catalogs` | [page](../src/app/%28classic%29/admin/catalogs/page.tsx) | `product/admin-management` |
| `/admin/certificates` | [page](../src/app/%28classic%29/admin/certificates/page.tsx) | `admin/certificate-console` |
| `/admin/communications` | [page](../src/app/%28classic%29/admin/communications/page.tsx) | `admin/communications` |
| `/admin/groups` | [page](../src/app/%28classic%29/admin/groups/page.tsx) | `product/admin-management` |
| `/admin/knowledge` | [page](../src/app/%28classic%29/admin/knowledge/page.tsx) | `admin/knowledge/library` |
| `/admin/knowledge/new` | [page](../src/app/%28classic%29/admin/knowledge/new/page.tsx) | `admin/knowledge/editor` |
| `/admin/knowledge/[code]` | [page](../src/app/%28classic%29/admin/knowledge/%5Bcode%5D/page.tsx) | `admin/knowledge/editor` |
| `/admin/kpi` | [page](../src/app/%28classic%29/admin/kpi/page.tsx) | `admin/kpi-console` |
| `/admin/notifications` | [page](../src/app/%28classic%29/admin/notifications/page.tsx) | `product/outcomes` |
| `/admin/performance` | [page](../src/app/%28classic%29/admin/performance/page.tsx) | `product/member-performance` |
| `/admin/evaluations` | [page](../src/app/%28classic%29/admin/evaluations/page.tsx) | `product/evaluation-management` (ScoreEditor + RevisionModal — admin điều chỉnh điểm đã chốt, spec 14) |
| `/admin/profile` | [page](../src/app/%28classic%29/admin/profile/page.tsx) | `product/outcomes` |
| `/admin/questions` | [page](../src/app/%28classic%29/admin/questions/page.tsx) | `admin/question-bank` |
| `/admin/recruitment-rounds` | [page](../src/app/%28classic%29/admin/recruitment-rounds/page.tsx) | `applications/recruitment-rounds` |
| `/admin/reports` | [page](../src/app/%28classic%29/admin/reports/page.tsx) | `sessions/reports-workspace` |
| `/admin/roles` | [page](../src/app/%28classic%29/admin/roles/page.tsx) | `product/admin-management` |
| `/admin/salary` | [page](../src/app/%28classic%29/admin/salary/page.tsx) | `admin/salary-console` |
| `/admin/services` | [page](../src/app/%28classic%29/admin/services/page.tsx) | `product/admin-management` |
| `/admin/sessions` | [page](../src/app/%28classic%29/admin/sessions/page.tsx) | `admin/sessions` |
| `/admin/sessions/[id]` | [page](../src/app/%28classic%29/admin/sessions/%5Bid%5D/page.tsx) | `sessions/session-overview` |
| `/admin/settings` | [page](../src/app/%28classic%29/admin/settings/page.tsx) | `product/admin-management`, `product/github-connection`, `product/primitives` |
| `/admin/sprints` | [page](../src/app/%28classic%29/admin/sprints/page.tsx) | `sessions/delivery-overview` |
| `/admin/sprints/[id]` | [page](../src/app/%28classic%29/admin/sprints/%5Bid%5D/page.tsx) | `sessions/sprint-workspace`, `product/primitives` |
| `/admin/tasks` | [page](../src/app/%28classic%29/admin/tasks/page.tsx) | `product/sprint-management`, `product/primitives` |
| `/admin/tasks/[id]` | [page](../src/app/%28classic%29/admin/tasks/%5Bid%5D/page.tsx) | `product/intern-work`, `product/primitives` |
| `/admin/templates` | [page](../src/app/%28classic%29/admin/templates/page.tsx) | `admin/templates-manager` |
| `/admin/users` | [page](../src/app/%28classic%29/admin/users/page.tsx) | `product/admin-management` |

## 3. Giảng viên — 18 route

| URL | Source | Component chính |
|---|---|---|
| `/instructor` | [page](../src/app/%28classic%29/instructor/page.tsx) | `sessions/instructor-home` |
| `/instructor/projects` | [page](../src/app/%28classic%29/instructor/projects/page.tsx) | `projects/project-library` |
| `/instructor/projects/[id]` | [page](../src/app/%28classic%29/instructor/projects/%5Bid%5D/page.tsx) | `projects/template-detail` |
| `/instructor/sessions` | [page](../src/app/%28classic%29/instructor/sessions/page.tsx) | `sessions/session-list` |
| `/instructor/sessions/[id]` | [page](../src/app/%28classic%29/instructor/sessions/%5Bid%5D/page.tsx) | `sessions/session-overview` |
| `/instructor/sessions/[id]/setup` | [page](../src/app/%28classic%29/instructor/sessions/%5Bid%5D/setup/page.tsx) | `sessions/session-setup` |
| `/instructor/sprints` | [page](../src/app/%28classic%29/instructor/sprints/page.tsx) | `sessions/delivery-overview` |
| `/instructor/sprints/[id]` | [page](../src/app/%28classic%29/instructor/sprints/%5Bid%5D/page.tsx) | `sessions/sprint-workspace`, `product/primitives` |
| `/instructor/tasks/[id]` | [page](../src/app/%28classic%29/instructor/tasks/%5Bid%5D/page.tsx) | `product/intern-work`, `instructor/instructor-ui` |
| `/instructor/evaluations` | [page](../src/app/%28classic%29/instructor/evaluations/page.tsx) | `product/evaluation-management` |
| `/instructor/performance` | [page](../src/app/%28classic%29/instructor/performance/page.tsx) | `product/member-performance` |
| `/instructor/participation` | [page](../src/app/%28classic%29/instructor/participation/page.tsx) | `participation/instructor` |
| `/instructor/reports` | [page](../src/app/%28classic%29/instructor/reports/page.tsx) | `sessions/reports-workspace` |
| `/instructor/recruitment-rounds` | [page](../src/app/%28classic%29/instructor/recruitment-rounds/page.tsx) | `applications/recruitment-rounds` |
| `/instructor/github` | [page](../src/app/%28classic%29/instructor/github/page.tsx) | `product/github-connection`, `instructor/instructor-ui`, `product/primitives` |
| `/instructor/notifications` | [page](../src/app/%28classic%29/instructor/notifications/page.tsx) | `product/outcomes` |
| `/instructor/profile` | [page](../src/app/%28classic%29/instructor/profile/page.tsx) | `product/outcomes` |
| `/instructor/classes` | [page](../src/app/%28classic%29/instructor/classes/page.tsx) | **Redirect** → `/instructor/projects` |

## 4. Sinh viên — 23 route

| URL | Source | Component chính |
|---|---|---|
| `/intern` | [page](../src/app/%28classic%29/intern/page.tsx) | `auth/workspace-guard`, `intern/intern-workspace`, `intern/intern-workspace-context` |
| `/intern/onboarding` | [page](../src/app/%28classic%29/intern/onboarding/page.tsx) | `intern/onboarding/onboarding-shell`, `welcome-step` |
| `/intern/onboarding/role` | [page](../src/app/%28classic%29/intern/onboarding/role/page.tsx) | `intern/onboarding/onboarding-shell`, `role-selection-step` |
| `/intern/onboarding/interview` | [page](../src/app/%28classic%29/intern/onboarding/interview/page.tsx) | `intern/onboarding/interview-step`, `onboarding-shell` |
| `/intern/onboarding/result` | [page](../src/app/%28classic%29/intern/onboarding/result/page.tsx) | `intern/onboarding/onboarding-shell`, `recruitment-result` |
| `/intern/work` | [page](../src/app/%28classic%29/intern/work/page.tsx) | `product/intern-entry`, `product/intern-work` |
| `/intern/work/[id]` | [page](../src/app/%28classic%29/intern/work/%5Bid%5D/page.tsx) | `product/intern-entry`, `product/intern-work`, `intern/student-ui` |
| `/intern/sprint` | [page](../src/app/%28classic%29/intern/sprint/page.tsx) | `product/intern-entry` |
| `/intern/project` | [page](../src/app/%28classic%29/intern/project/page.tsx) | `product/intern-entry` |
| `/intern/mentor` | [page](../src/app/%28classic%29/intern/mentor/page.tsx) | `product/intern-entry`, `product/mentor` |
| `/intern/evaluations` | [page](../src/app/%28classic%29/intern/evaluations/page.tsx) | `product/intern-entry`, `product/outcomes` |
| `/intern/evaluations/[id]` | [page](../src/app/%28classic%29/intern/evaluations/%5Bid%5D/page.tsx) | `product/intern-entry`, `product/outcomes` |
| `/intern/performance` | [page](../src/app/%28classic%29/intern/performance/page.tsx) | `product/intern-entry`, `product/outcomes` |
| `/intern/kpi` | [page](../src/app/%28classic%29/intern/kpi/page.tsx) | `product/intern-entry`, `product/outcomes` |
| `/intern/kpi/[id]` | [page](../src/app/%28classic%29/intern/kpi/%5Bid%5D/page.tsx) | `product/intern-entry`, `product/outcomes` |
| `/intern/virtual-salary` | [page](../src/app/%28classic%29/intern/virtual-salary/page.tsx) | `product/intern-entry`, `product/outcomes`, `intern/student-outcome-heading` |
| `/intern/certificates` | [page](../src/app/%28classic%29/intern/certificates/page.tsx) | `product/intern-entry`, `product/outcomes` |
| `/intern/certificates/[id]` | [page](../src/app/%28classic%29/intern/certificates/%5Bid%5D/page.tsx) | `product/intern-entry`, `product/outcomes` |
| `/intern/recommendations` | [page](../src/app/%28classic%29/intern/recommendations/page.tsx) | `product/intern-entry`, `product/outcomes` |
| `/intern/participation` | [page](../src/app/%28classic%29/intern/participation/page.tsx) | `participation/student` |
| `/intern/github` | [page](../src/app/%28classic%29/intern/github/page.tsx) | `product/intern-entry`, `intern/student-github` |
| `/intern/notifications` | [page](../src/app/%28classic%29/intern/notifications/page.tsx) | `product/intern-entry`, `product/outcomes` |
| `/intern/profile` | [page](../src/app/%28classic%29/intern/profile/page.tsx) | `product/intern-entry`, `product/outcomes` |

## 5. Shell chính và chế độ classic

| URL | Source | Hành vi |
|---|---|---|
| `/`, `/login`, `/forgot-password`, `/change-password`, `/apply`, `/verify`, `/github/invitation`, `/admin/*`, `/instructor/*`, `/intern/*` | `(primary)/interface/page.tsx` | Rewrite về `/interface`; shell UI-UX điều hướng bằng hash `#/{role}/{route}` |
| `/classic` | `(classic)/classic/page.tsx` | Chỉ dùng khi `VINTERN_CLASSIC_ROUTES=1`; khi đó `/` rewrite về `/classic` |

## 6. Guard và layout (classic)

| Nhánh | Layout/guard | Hành vi |
|---|---|---|
| `(classic)` | `(classic)/layout.tsx` | Layout gốc của cây classic |
| `(classic)/(auth)` | `(classic)/(auth)/layout.tsx` | Form công khai; người đã đăng nhập có thể được chuyển về landing theo vai |
| `(classic)/admin` | `(classic)/admin/layout.tsx` + `WorkspaceGuard` | Chỉ Admin |
| `(classic)/instructor` | `(classic)/instructor/layout.tsx` + `WorkspaceGuard` | Chỉ Giảng viên |
| `(classic)/intern` | `(classic)/intern/layout.tsx` + `InternEntry` | Sinh viên; lifecycle quyết định onboarding/chờ/workspace |
| `(classic)/intern/onboarding` | `(classic)/intern/onboarding/layout.tsx` | Chỉ luồng tuyển dụng, chưa cần assignment |
| Toàn cục | `(classic)/error.tsx`, `loading.tsx`, `not-found.tsx`; `global-error.tsx` | Error boundary, loading, 404 |

`/instructor/classes` chỉ là redirect tương thích. Không thêm màn quản lý lớp hoặc chia sẻ dữ liệu nếu BE không có contract tương ứng — tính năng sharing đã bị gỡ (xem `SPEC-instructor-access.md`).

## 7. Khi thêm hoặc đổi route

1. Xác định vai trò và guard của nhánh.
2. Thêm `page.tsx` mỏng; component nghiệp vụ đặt đúng thư mục.
3. Không bọc lại shell nếu layout đã có.
4. Cập nhật bảng này và test route/permission liên quan.
5. Kiểm tra landing sau đăng nhập, deep link và trạng thái lifecycle.
6. Chạy [quality gate](TESTING.md); route private cần browser check, không chỉ unit test.

Đọc thêm [ARCHITECTURE](ARCHITECTURE.md) và [API-CONTRACTS](API-CONTRACTS.md).
