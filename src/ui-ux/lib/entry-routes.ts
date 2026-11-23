/** Stable paths shared by bookmarks, notifications and OAuth callbacks. */
export const workspaceEntryRoutes = {
  "/admin": "overview",
  "/admin/users": "users",
  "/admin/groups": "groups",
  "/admin/recruitment-rounds": "recruitment",
  "/admin/audit": "audit",
  "/admin/questions": "questions",
  "/admin/templates": "templates",
  "/admin/evaluations": "cycles",
  "/admin/knowledge": "knowledge",
  "/admin/catalogs": "catalogs",
  "/admin/certificates": "certificates",
  "/admin/settings": "system",
  "/admin/notifications": "notifications",
  "/instructor": "overview",
  "/instructor/sessions": "sessions",
  "/instructor/github": "github",
  "/instructor/notifications": "notifications",
  "/intern": "overview",
  "/intern/github": "github",
  "/intern/mentor": "mentor",
  "/intern/evaluations": "evaluations",
  "/intern/kpi": "kpi",
  "/intern/certificates": "certificates",
  "/intern/notifications": "notifications",
} as const;

export function workspaceEntryRoute(path: string): string | undefined {
  return Object.hasOwn(workspaceEntryRoutes, path)
    ? workspaceEntryRoutes[path as keyof typeof workspaceEntryRoutes]
    : undefined;
}
