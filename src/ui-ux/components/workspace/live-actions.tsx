"use client";

import { useRef, useState } from "react";
import { toast } from "sonner";
import { ApiError } from "@/lib/auth/api-client";
import { cn } from "@/ui-ux/lib/utils";

export function useLiveAction(reload?: () => void) {
  const pending = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run(operation: () => Promise<unknown>, success: string) {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    setError(null);
    try {
      await operation();
      reload?.();
      toast.success(success);
    } catch (failure) {
      const details = failure instanceof ApiError && failure.code === "VALIDATION_ERROR" && Array.isArray(failure.details)
        ? failure.details.filter((detail): detail is string => typeof detail === "string").slice(0, 8).map(detail => detail.slice(0, 240))
        : [];
      const blocked = failure instanceof ApiError && failure.code === "TASK_DEPENDENCIES_PENDING" && typeof failure.details === "object" && failure.details !== null && "blockedBy" in failure.details
        && Array.isArray(failure.details.blockedBy) ? failure.details.blockedBy.filter((code): code is string => typeof code === "string").join(", ") : "";
      const message = failure instanceof Error
        ? [failure.message, ...details].join(" · ")
        : "Không thực hiện được thao tác. Vui lòng thử lại.";
      const feedback = blocked ? `${message} Đang chờ ${blocked}.` : message;
      setError(feedback);
      toast.error(feedback);
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  return { busy, error, run };
}

export function ActionError({ message }: { message: string | null }) {
  return message && <p role="alert" className="rounded-lg border border-current bg-[var(--paper-raised)] p-3 text-sm text-[var(--danger)]">{message}</p>;
}

export function InkLink({ className, ...props }: React.ComponentPropsWithoutRef<"a"> & { href: string }) {
  return <a data-slot="ink-link" {...props} className={cn("focus-ink inline-flex min-h-11 w-fit items-center rounded-full border-2 border-[var(--ink)] bg-[var(--paper-raised)] px-4 text-sm font-bold hover:bg-[var(--blue-mist)]", className)} />;
}

export const selectStyle = "focus-ink min-h-11 rounded-lg border-2 border-[var(--ink)] bg-[var(--paper-raised)] px-3 py-2 text-sm";
