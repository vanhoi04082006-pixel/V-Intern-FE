import type { ReactNode, SVGProps } from "react";

export type SystemIconName = "home" | "overview" | "users" | "recruitment" | "cv" | "history" | "library" | "projects"
  | "sessions" | "sprints" | "tasks" | "reports" | "performance" | "cycles" | "kpi" | "certificate"
  | "settings" | "notifications" | "github" | "profile" | "questions" | "knowledge" | "careers" | "templates"
  | "rules" | "status" | "ai" | "mail" | "maintenance" | "interview" | "mentor" | "deadline" | "planning"
  | "search" | "document" | "wallet" | "camera" | "microphone" | "guide" | "student" | "shield" | "chat";

// All symbols use the same 24-unit grid, rounded strokes and one translucent surface.
const drawings: Record<SystemIconName, ReactNode> = {
  home: <><path d="M4 10v10h16V10L12 3Z" fill="currentColor" fillOpacity=".12" /><path d="m2 12 10-9 10 9M10 20v-6h4v6" /></>,
  overview: <><path d="M4 4h3M4 4v3M4 20h16" /><path d="M6 20v-5h2.5v5M11 20V9h2.5v11M16 20v-8h2.5v8" fill="currentColor" fillOpacity=".12" /></>,
  users: <><circle cx="9" cy="8" r="3" fill="currentColor" fillOpacity=".12" /><path d="M3 20v-2a6 6 0 0 1 12 0v2ZM16 5a3 3 0 0 1 0 6M18 14a5 5 0 0 1 3 4v2" /></>,
  recruitment: <><rect x="3" y="6" width="18" height="15" rx="3" fill="currentColor" fillOpacity=".1" /><path d="M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2M3 11a28 28 0 0 0 18 0M10 11v3h4v-3" /></>,
  cv: <><path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h6M14 3l5 5h-5Z" fill="currentColor" fillOpacity=".1" /><circle cx="17" cy="16" r="4" /><path d="m20 19 2 3M8 8h2M8 12h3M8 16h1M19 8v3" /></>,
  history: <><path d="M4 8a9 9 0 1 1-1 7M3 3v5h5" /><path d="M12 7v5l3 2" /><circle cx="12" cy="12" r="1" fill="currentColor" stroke="none" /></>,
  library: <><rect x="3" y="4" width="5" height="16" rx="1.5" fill="currentColor" fillOpacity=".12" /><rect x="8" y="4" width="5" height="16" rx="1.5" /><path d="m15 5 4-1 3 15-4 1ZM5.5 8v1M10.5 8v1M5 17h1M10 17h1" /></>,
  projects: <><rect x="3" y="3" width="8" height="8" rx="2" fill="currentColor" fillOpacity=".12" /><rect x="13" y="13" width="8" height="8" rx="2" fill="currentColor" fillOpacity=".12" /><path d="M15 3h4a2 2 0 0 1 2 2v4M3 15v4a2 2 0 0 0 2 2h4M11 7h4M7 11v4" /></>,
  sessions: <><rect x="3" y="4" width="18" height="17" rx="3" fill="currentColor" fillOpacity=".1" /><path d="M7 2v4M17 2v4M3 10h18M7 14h3M7 17h3m4-2 2 2 3-4" /></>,
  sprints: <><rect x="3" y="4" width="18" height="16" rx="3" /><path d="M9 4v16M15 4v16M6 8v3M12 8v6M18 8v9" /><path d="M3 4h6v16H3Z" fill="currentColor" fillOpacity=".1" stroke="none" /></>,
  tasks: <><path d="M9 4H6a2 2 0 0 0-2 2v14a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1V6a2 2 0 0 0-2-2h-3" /><rect x="9" y="2" width="6" height="5" rx="1.5" fill="currentColor" fillOpacity=".12" /><path d="m8 14 3 3 5-6" /></>,
  reports: <><path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9l-6-6ZM14 3v6h6" /><path d="M8 17v-4M12 17v-6M16 17v-2" /></>,
  performance: <><path d="M3 4v16h18M6 15l5-5 4 3 6-8M17 5h4v4" /><path d="M6 20v-5l5-5 4 3 6-8v15Z" fill="currentColor" fillOpacity=".1" stroke="none" /></>,
  cycles: <><path d="M4 8a9 9 0 0 1 15-3l2 3M21 3v5h-5M20 16a9 9 0 0 1-15 3l-2-3M3 21v-5h5" /><path d="m8 12 3 3 5-6" /></>,
  kpi: <><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="5" fill="currentColor" fillOpacity=".1" /><path d="m12 12 7-7M16 3h5v5" /></>,
  certificate: <><rect x="3" y="3" width="18" height="14" rx="2" /><path d="M7 7h10M7 10h4M9 17v5l3-2 3 2v-5" /><circle cx="12" cy="15" r="3" fill="currentColor" fillOpacity=".16" /></>,
  settings: <><path d="m9 3-1 3-3 1v3l-2 2 2 2v3l3 1 1 3h6l1-3 3-1v-3l2-2-2-2V7l-3-1-1-3Z" /><circle cx="12" cy="12" r="3.5" fill="currentColor" fillOpacity=".12" /></>,
  notifications: <><path d="M5 10a7 7 0 0 1 14 0v5l2 3H3l2-3ZM9 21h6" fill="currentColor" fillOpacity=".1" /><path d="M10 3V2h4v1" /></>,
  github: <><circle cx="6" cy="5" r="2" fill="currentColor" fillOpacity=".12" /><circle cx="6" cy="19" r="2" fill="currentColor" fillOpacity=".12" /><circle cx="18" cy="6" r="2" /><path d="M6 7v10M18 8v3a4 4 0 0 1-4 4h-4a4 4 0 0 0-4 2" /></>,
  profile: <><rect x="3" y="3" width="18" height="18" rx="4" /><circle cx="12" cy="9" r="3" fill="currentColor" fillOpacity=".12" /><path d="M6 21v-2a6 6 0 0 1 12 0v2" /></>,
  questions: <><path d="M5 3h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-5l-5 3v-3H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z" fill="currentColor" fillOpacity=".1" /><path d="M9 8a3 3 0 0 1 6 0c0 2-3 2-3 4M12 15h.01" /></>,
  knowledge: <><path d="M12 5v16M3 4a14 14 0 0 1 9 1 14 14 0 0 1 9-1v15a14 14 0 0 0-9 2 14 14 0 0 0-9-2Z" /><path d="M6 8h3M6 12h3M15 8h3M15 12h3" /></>,
  careers: <><circle cx="12" cy="6" r="3" fill="currentColor" fillOpacity=".12" /><path d="M7 15a5 5 0 0 1 10 0M4 21v-4h16v4M12 17v4" /></>,
  templates: <><rect x="7" y="7" width="14" height="14" rx="3" fill="currentColor" fillOpacity=".1" /><path d="M17 7V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h2M11 11h6M11 15h4" /></>,
  rules: <><path d="M12 3a19 19 0 0 0 8 3v5c0 4.5-3.5 8-8 10-4.5-2-8-5.5-8-10V6a19 19 0 0 0 8-3Z" fill="currentColor" fillOpacity=".12" /><path d="m8.5 12 2.3 2.3 4.7-5" /></>,
  status: <><rect x="3" y="4" width="18" height="16" rx="3" fill="currentColor" fillOpacity=".1" /><path d="M6 12h3l2-4 2.5 7 1.5-3h3" /></>,
  ai: <><rect x="6" y="6" width="12" height="12" rx="3" fill="currentColor" fillOpacity=".12" /><path d="M9 3v3M15 3v3M9 18v3M15 18v3M3 9h3M3 15h3M18 9h3M18 15h3M12 9v6M9 12h6" /></>,
  mail: <><rect x="3" y="5" width="18" height="14" rx="3" fill="currentColor" fillOpacity=".12" /><path d="m4 7 8 6 8-6" /></>,
  maintenance: <><path d="M12 4H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-6H4" fill="currentColor" fillOpacity=".1" /><path d="M8 16h3M12 7h8m-3-3 3 3-3 3" /></>,
  interview: <><rect x="3" y="4" width="18" height="14" rx="3" fill="currentColor" fillOpacity=".12" /><path d="M9 21h6m-3-3v3M7.5 14c0-1.5 1.3-2.5 3-2.5s3 1 3 2.5M16 8h2m-2 3h2" /><circle cx="10.5" cy="8.5" r="1.5" /></>,
  mentor: <><path d="M7 4h10a4 4 0 0 1 4 4v5a4 4 0 0 1-4 4h-5l-4 3v-3H7a4 4 0 0 1-4-4V8a4 4 0 0 1 4-4Z" fill="currentColor" fillOpacity=".12" /><path d="M12 7v6M9 10h6M17.5 12.5v3m-1.5-1.5h3" /></>,
  deadline: <><circle cx="12" cy="12" r="9" fill="currentColor" fillOpacity=".12" /><path d="M12 7v5l3 2M12 3v1M20 12h1M12 20v1M3 12h1" /></>,
  planning: <><rect x="4" y="5" width="16" height="15" rx="3" fill="currentColor" fillOpacity=".12" /><path d="M8 3v4m8-4v4M4 10h16m-12 6 3-3 3 2 3-2" /></>,
  search: <><circle cx="10.5" cy="10.5" r="6" fill="currentColor" fillOpacity=".12" /><path d="m15 15 5 5" /></>,
  document: <><path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9Zm0 0v6h6" fill="currentColor" fillOpacity=".1" /><path d="M8 13h8m-8 4h6" /></>,
  wallet: <><path d="M20 10V7a2 2 0 0 0-2-2H6a3 3 0 0 0-3 3v10a2 2 0 0 0 2 2h13a2 2 0 0 0 2-2v-2H15a3 3 0 0 1 0-6Z" fill="currentColor" fillOpacity=".12" /><path d="M15 10h6v6h-6" /><circle cx="16" cy="13" r=".7" fill="currentColor" /></>,
  camera: <><rect x="3" y="6" width="12" height="12" rx="3" fill="currentColor" fillOpacity=".12" /><path d="m15 10 5-3a1 1 0 0 1 1 1v8a1 1 0 0 1-1 1l-5-3" /></>,
  microphone: <><rect x="9" y="3" width="6" height="12" rx="3" fill="currentColor" fillOpacity=".12" /><path d="M6 11v1a6 6 0 0 0 12 0v-1m-6 7v3m-3 0h6" /></>,
  guide: <><path d="M12 5a12 12 0 0 0-9-1v15a12 12 0 0 1 9 1 12 12 0 0 1 9-1V4a12 12 0 0 0-9 1v15" fill="currentColor" fillOpacity=".12" /><path d="m8 8 .7 1.5L10 10l-1.3.5L8 12l-.7-1.5L6 10l1.3-.5Zm7 1h3m-3 4h3" /></>,
  student: <><path d="m2 9 10-5 10 5-10 5Zm5 3v4c0 2 10 2 10 0v-4m3-2v7" fill="currentColor" fillOpacity=".12" /></>,
  shield: <path d="M12 3a19 19 0 0 0 8 3v5c0 4.5-3.5 8-8 10-4.5-2-8-5.5-8-10V6a19 19 0 0 0 8-3Z" fill="currentColor" fillOpacity=".12" />,
  chat: <><path d="M6 4h12a3 3 0 0 1 3 3v8a3 3 0 0 1-3 3h-6l-5 3v-3H6a3 3 0 0 1-3-3V7a3 3 0 0 1 3-3Z" fill="currentColor" fillOpacity=".12" /><path d="M7 9h10m-10 4h7" /></>,
};

const routeIcons: Record<string, SystemIconName> = {
  overview: "overview", users: "users", recruitment: "recruitment", "cv-monitor": "cv", audit: "history", activity: "history",
  orientation: "rules", questions: "questions", knowledge: "knowledge", "career-roles": "careers", catalogs: "careers",
  projects: "projects", templates: "templates", operations: "sessions", sessions: "sessions", setup: "sessions", "manage-session": "sessions",
  sprints: "sprints", grading: "tasks", performance: "performance", reports: "reports", cycles: "cycles",
  kpi: "kpi", salary: "kpi", certificates: "certificate", system: "settings", "ai-config": "ai", communications: "mail",
  notifications: "notifications", github: "github", profile: "profile", project: "projects", work: "tasks",
  sprint: "sprints", participation: "deadline", mentor: "mentor", evaluations: "cycles", "ai-plan": "planning",
};

export function systemIconForRoute(route: string, role: string, surface: "page" | "menu" = "page"): SystemIconName {
  const section = route.split("/")[0];
  if (section === "recruitment" && role === "intern") return "interview";
  if (section === "recruitment" && route.startsWith("recruitment/candidat")) return "interview";
  if (surface === "menu" && section === "overview") return "home";
  if (surface === "menu" && section === "orientation" && role === "admin") return "library";
  return routeIcons[section] ?? "document";
}

type SystemIconProps = SVGProps<SVGSVGElement> & { name: SystemIconName; size?: number | string; strokeWidth?: number };

export function SystemIcon({ name, size = 24, strokeWidth = 1.7, ...props }: SystemIconProps) {
  return <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth={strokeWidth}
    strokeLinecap="round" strokeLinejoin="round" data-system-icon={name} aria-hidden="true" focusable="false" {...props}>
    {drawings[name]}
  </svg>;
}

export function SystemPageIcon({ name }: { name: SystemIconName }) {
  return <span data-slot="page-icon" className="grid size-11 shrink-0 place-items-center rounded-[12px_14px_11px_13px] border-2 border-[var(--ink)] bg-[var(--blue-mist)] text-[var(--royal)]">
    <SystemIcon name={name} size={22} />
  </span>;
}
