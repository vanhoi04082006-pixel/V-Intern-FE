"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { request } from "@/lib/api/client";
import { routeLabel } from "@/ui-ux/lib/store";
import type { Role } from "@/ui-ux/lib/types";
import { SystemIcon, systemIconForRoute } from "@/ui-ux/components/icons/system-icons";
import { workspaceGuideHelp, workspaceGuideSteps } from "./workspace-guide-steps";

const readCompletion = (value: unknown) => value as { completedAt: string | null };

type Placement = { highlight?: CSSProperties; card: CSSProperties };
const initialCard: CSSProperties = { left: "50%", bottom: 12, transform: "translateX(-50%)" };

function measurePlacement(anchor: HTMLElement | undefined, card: HTMLElement): Placement {
  const { innerWidth: width, innerHeight: height } = window;
  const margin = 12;
  const fallback = { left: Math.max(margin, (width - card.offsetWidth) / 2), bottom: margin };
  if (!anchor) return { card: fallback };

  const bounds = anchor.getBoundingClientRect();
  const left = Math.max(4, bounds.left);
  const top = Math.max(4, bounds.top);
  const right = Math.min(width - 4, bounds.right);
  const bottom = Math.min(height - 4, bounds.bottom);
  if (right <= left || bottom <= top) return { card: fallback };

  const highlight = { left: left - 3, top: top - 3, width: right - left + 6, height: bottom - top + 6 };
  const fitLeft = Math.max(margin, Math.min(left, width - card.offsetWidth - margin));
  if (right + 2 * margin + card.offsetWidth <= width) {
    return { highlight, card: { left: right + margin, top: Math.max(margin, Math.min(top, height - card.offsetHeight - margin)) } };
  }
  if (top >= card.offsetHeight + 2 * margin) {
    return { highlight, card: { left: fitLeft, bottom: height - top + margin } };
  }
  if (bottom + 2 * margin + card.offsetHeight <= height) {
    return { highlight, card: { left: fitLeft, top: bottom + margin } };
  }
  return { highlight, card: fallback };
}

interface WorkspaceGuideProps {
  userId: string;
  role: Role;
  roleName: string;
  route: string;
  canOpen: (route: string) => boolean;
  onNavigate: (route: string) => void;
}

export function WorkspaceGuide({ userId, role, roleName, route, canOpen, onNavigate }: WorkspaceGuideProps) {
  const [index, setIndex] = useState<number | null>(null);
  const [measured, setMeasured] = useState<{ step: object; placement: Placement } | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const panel = useRef<HTMLElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const replay = useRef<HTMLButtonElement>(null);
  const opener = useRef<HTMLElement | null>(null);
  const checked = useRef(false);
  const key = `vintern:workspace-guide:v1:${userId}`;
  const steps = workspaceGuideSteps[role];
  const total = steps.length + 1;
  const isAdmin = role === "admin";
  const step = index === null ? null : steps[index] ?? workspaceGuideHelp;
  const placement = measured?.step === step ? measured?.placement : undefined;
  const destination = step?.route;
  const pageName = destination ? step?.actionLabel ?? routeLabel(role, destination) : null;
  const menuPath = step?.menuPath ?? pageName;
  const available = !!destination && canOpen(destination);
  const open = step !== null;

  useEffect(() => {
    if (route !== "overview" || checked.current) return;
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      let locallySeen = false;
      try { locallySeen = !!localStorage.getItem(key); } catch { /* Server still records completion. */ }
      try {
        const saved = await request("/auth/workspace-guide", readCompletion, { signal: controller.signal });
        if (locallySeen && !saved.completedAt) {
          await request("/auth/workspace-guide", readCompletion, { method: "POST", signal: controller.signal });
        }
        if (!controller.signal.aborted && !checked.current && !locallySeen && !saved.completedAt) setIndex(current => current ?? 0);
      } catch {
        if (!controller.signal.aborted && !checked.current && !locallySeen) setIndex(current => current ?? 0);
      } finally {
        if (!controller.signal.aborted) checked.current = true;
      }
    }, 500);
    return () => { window.clearTimeout(timer); controller.abort(); };
  }, [key, route]);

  useEffect(() => {
    const element = dialog.current;
    if (!open || !element) return;
    opener.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    element.showModal();
    return () => { if (element.open) element.close(); };
  }, [open]);

  useEffect(() => {
    if (!step) return;
    const visible = (target: string) => [...document.querySelectorAll<HTMLElement>(`[data-guide="${target}"]`)]
      .find(element => element.getClientRects().length > 0);
    const findAnchor = () => visible(step.anchor ?? step.route ?? "menu") ?? (step.route ? visible(step.route) : undefined) ?? visible("menu");
    let frame: number;
    function measure() {
      window.cancelAnimationFrame(frame);
      frame = window.requestAnimationFrame(() => {
        if (panel.current && step) setMeasured({ step, placement: measurePlacement(findAnchor(), panel.current) });
      });
    }
    const anchor = findAnchor();
    if (anchor?.dataset.guide !== "menu") {
      anchor?.scrollIntoView({ block: "nearest", inline: "nearest" });
    }
    heading.current?.focus({ preventScroll: true });
    const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(measure);
    if (panel.current) observer?.observe(panel.current);
    measure();
    window.addEventListener("resize", measure);
    window.addEventListener("scroll", measure, true);
    return () => {
      observer?.disconnect();
      window.cancelAnimationFrame(frame);
      window.removeEventListener("resize", measure);
      window.removeEventListener("scroll", measure, true);
    };
  }, [step]);

  function finish(nextRoute?: string) {
    checked.current = true;
    try { localStorage.setItem(key, new Date().toISOString()); } catch { /* Keep the current visit usable. */ }
    void request("/auth/workspace-guide", readCompletion, { method: "POST" }).catch(() => undefined);
    dialog.current?.close();
    setIndex(null);
    if (nextRoute) onNavigate(nextRoute);
    requestAnimationFrame(() => {
      const focus = nextRoute || !opener.current || opener.current === document.body
        ? document.getElementById("workspace-content")
        : opener.current;
      (focus ?? replay.current)?.focus({ preventScroll: true });
    });
  }

  return <>
    <button type="button" ref={replay} data-guide="help"
      className="focus-ink inline-flex items-center gap-1.5 rounded px-2 py-1 font-semibold text-[var(--royal)] hover:underline"
      onClick={() => setIndex(0)}><SystemIcon name="guide" size={15} /> Xem lại hướng dẫn</button>
    {step && index !== null && (
      <dialog ref={dialog} aria-labelledby="workspace-guide-title" aria-describedby="workspace-guide-copy"
        onCancel={event => { event.preventDefault(); finish(); }}
        className="fixed inset-0 m-0 h-dvh max-h-none w-screen max-w-none overflow-hidden bg-transparent p-0 text-[var(--ink)] backdrop:bg-transparent">
        {placement?.highlight ? (
          <div aria-hidden="true" data-slot="guide-spotlight" className="pointer-events-none fixed rounded-lg outline-2 outline-white"
            style={{ ...placement.highlight, boxShadow: "0 0 0 160vmax rgb(17 24 39 / 0.72)" }} />
        ) : <div aria-hidden="true" className="fixed inset-0 bg-black/70" />}
        <section ref={panel} style={placement?.card ?? initialCard}
          className="fixed z-10 max-h-[calc(100dvh-24px)] w-[min(24rem,calc(100vw-24px))] space-y-3 overflow-y-auto overscroll-contain rounded-xl border-2 border-[var(--ink)] bg-[var(--paper-raised)] p-4 text-left shadow-xl">
          <div className="flex justify-between gap-3 text-xs font-bold text-[var(--ink-soft)]">
            <span>{roleName}{isAdmin && step.chapter ? ` · ${step.chapter}` : ""}</span>
            <span>Bước {index + 1}/{total}</span>
          </div>
          <div className="flex items-start gap-2.5">
            <span className="grid size-9 shrink-0 place-items-center rounded-[9px_11px_9px_11px] border border-[var(--ink)] bg-[var(--blue-mist)] text-[var(--royal)]">
              <SystemIcon name={destination ? systemIconForRoute(destination, role) : "guide"} size={19} />
            </span>
            <h2 ref={heading} tabIndex={-1} id="workspace-guide-title" className="min-w-0 py-1 text-lg font-extrabold">{step.title}</h2>
          </div>
          {isAdmin && <label className="grid gap-1 text-xs font-bold text-[var(--ink-soft)]">
            Chuyển đến bước
            <select value={index} onChange={event => setIndex(Number(event.target.value))}
              className="focus-ink min-h-10 w-full min-w-0 rounded-lg border border-[var(--ink)] bg-[var(--paper)] px-2 text-sm font-medium text-[var(--ink)]">
              {[...steps, workspaceGuideHelp].map((item, position) => <option key={item.title} value={position}>
                {position + 1}. {item.title}
              </option>)}
            </select>
          </label>}
          <div id="workspace-guide-copy" className="space-y-2 text-sm leading-relaxed">
            {menuPath && <p><strong>Trong menu</strong> · {menuPath}</p>}
            {isAdmin
              ? <ol className="list-decimal space-y-2 pl-5 marker:font-semibold marker:text-[var(--royal)]">
                  {step.instructions.map(instruction => <li key={instruction}>{instruction}</li>)}
                </ol>
              : <ul className="list-disc space-y-2 pl-5">
                  {step.instructions.map(instruction => <li key={instruction}>{instruction}</li>)}
                </ul>}
          </div>
          {available && (
            <button type="button" className="focus-ink min-h-11 rounded px-2 text-left text-sm font-bold text-[var(--royal)] underline"
              onClick={() => finish(destination)}>
              Mở {pageName}
            </button>
          )}
          {destination && !available && (
            <p className="text-xs text-[var(--ink-soft)]">Mục này sẽ mở sau khi bạn được phân công dự án.</p>
          )}
          <div className="flex flex-wrap items-center justify-between gap-1 border-t border-[var(--ink)]/20 pt-2 text-sm font-bold">
            <button type="button" className="focus-ink min-h-11 rounded px-2 underline" onClick={() => finish()}>Bỏ qua</button>
            <div className="flex flex-wrap items-center gap-1">
              {index > 0 && <button type="button" className="focus-ink min-h-11 rounded px-2"
                onClick={() => setIndex(index - 1)}>Quay lại</button>}
              <button type="button" className="focus-ink min-h-11 rounded-lg bg-royal px-3 text-royal-foreground"
                onClick={() => index + 1 === total ? finish() : setIndex(index + 1)}>
                {index + 1 === total ? "Hoàn tất" : "Tiếp theo"}
              </button>
            </div>
          </div>
        </section>
      </dialog>
    )}
  </>;
}
