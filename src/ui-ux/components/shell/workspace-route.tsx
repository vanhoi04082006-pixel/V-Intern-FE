"use client";

import { createContext, useContext } from "react";
import type { Role } from "@/ui-ux/lib/types";

export const WorkspaceRouteContext = createContext<{ role: Role; route: string } | null>(null);
export const useWorkspaceRoute = () => useContext(WorkspaceRouteContext);
