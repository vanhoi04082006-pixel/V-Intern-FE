/** Stable paths shared by bookmarks, notifications and OAuth callbacks. */
export const workspaceEntryRoutes = {
  "/admin": "overview",
  "/admin/users": "users",
  "/admin/recruitment-rounds": "recruitment",
  "/admin/audit": "audit",
  "/admin/questions": "questions",
  "/admin/templates": "templates",
  "/admin/projects": "projects",
  "/admin/evaluations": "cycles",
  "/admin/knowledge": "knowledge",
  "/admin/catalogs": "catalogs",
  "/admin/certificates": "certificates",
  "/admin/settings": "system",
  "/admin/notifications": "notifications",
  "/admin/activity": "activity",
  "/admin/ai": "ai-config",
  "/admin/cv-monitor": "cv-monitor",
  "/admin/orientation": "orientation",
  "/admin/career-roles": "career-roles",
  "/admin/communications": "communications",
  "/admin/knowledge/new": "knowledge/new",
  "/admin/kpi": "kpi",
  "/admin/performance": "performance",
  "/admin/profile": "profile",
  "/admin/reports": "reports",
  "/admin/roles": "career-roles",
  "/admin/salary": "salary",
  "/admin/services": "system",
  "/admin/sessions": "operations",
  "/admin/sprints": "sprints",
  "/admin/tasks": "grading",
  "/instructor": "overview",
  "/instructor/sessions": "sessions",
  "/instructor/github": "github",
  "/instructor/notifications": "notifications",
  "/instructor/classes": "sessions",
  "/instructor/evaluations": "evaluations",
  "/instructor/participation": "participation",
  "/instructor/performance": "performance",
  "/instructor/profile": "profile",
  "/instructor/projects": "projects",
  "/instructor/templates": "templates",
  "/instructor/recruitment-rounds": "recruitment",
  "/instructor/reports": "reports",
  "/instructor/sprints": "sprints",
  "/intern": "overview",
  "/intern/github": "github",
  "/intern/mentor": "mentor",
  "/intern/evaluations": "evaluations",
  "/intern/kpi": "kpi",
  "/intern/certificates": "certificates",
  "/intern/notifications": "notifications",
  "/intern/onboarding": "recruitment",
  "/intern/onboarding/role": "recruitment",
  "/intern/onboarding/interview": "recruitment",
  "/intern/onboarding/result": "recruitment",
  "/intern/participation": "participation",
  "/intern/performance": "performance",
  "/intern/profile": "profile",
  "/intern/project": "project",
  "/intern/recommendations": "performance",
  "/intern/sprint": "sprint",
  "/intern/virtual-salary": "salary",
  "/intern/work": "work",
} as const;

const detailRoutes: Record<string, string> = {
  "/admin/knowledge": "knowledge", "/admin/sessions": "operations", "/admin/sprints": "sprints", "/admin/tasks": "grading",
  "/admin/projects": "projects", "/admin/templates": "templates", "/admin/cv-monitor": "cv-monitor",
  "/instructor/sessions": "operations", "/instructor/projects": "projects", "/instructor/sprints": "sprints", "/instructor/tasks": "grading",
  "/instructor/templates": "templates",
  "/intern/work": "work", "/intern/certificates": "certificates", "/intern/evaluations": "evaluations", "/intern/kpi": "kpi",
};

export function workspaceEntryRoute(path: string): string | undefined {
  if (Object.hasOwn(workspaceEntryRoutes, path)) return workspaceEntryRoutes[path as keyof typeof workspaceEntryRoutes];
  const match = /^(\/(?:admin|instructor|intern)\/[a-z-]+)\/([a-zA-Z0-9_.-]{1,128})(\/setup)?$/.exec(path);
  if (!match) return undefined;
  const [, collection, id, setup] = match;
  if (setup) return collection === "/instructor/sessions" ? `setup/${id}` : undefined;
  if (!Object.hasOwn(detailRoutes, collection)) return undefined;
  return `${detailRoutes[collection]}/${id}`;
}
