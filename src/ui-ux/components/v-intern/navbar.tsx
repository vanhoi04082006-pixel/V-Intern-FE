"use client";

import { useEffect, useRef, useState } from "react";
import { Logo } from "@/ui-ux/components/v-intern/logo";
import { ThemeToggle } from "@/ui-ux/components/shared/theme-toggle";
import { LiquidButton } from "@/ui-ux/components/animate-ui/buttons/liquid";
import { useApp } from "@/ui-ux/lib/store";
import {
  IconArrowRight,
  IconAward,
  IconMenu,
  IconSend,
  IconX,
} from "@/ui-ux/components/v-intern/icons";

const NAV_LINKS = [
  { label: "Nền tảng", href: "#platform" },
  { label: "Cách hoạt động", href: "#how-it-works" },
  { label: "Dành cho sinh viên", href: "#for-students" },
  { label: "Dành cho giảng viên", href: "#for-instructors" },
];

export function Navbar() {
  const [open, setOpen] = useState(false);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const enterAuth = useApp((s) => s.enterAuth);
  const goApply = useApp((s) => s.goApply);
  const goVerify = useApp((s) => s.goVerify);

  // Menu mobile đóng bằng Escape và trả focus về nút bật/tắt — cùng hợp đồng
  // bàn phím với drawer của workspace (tiêu chí responsive + a11y).
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setOpen(false);
      menuButtonRef.current?.focus();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <header className="sticky top-0 z-50 w-full border-b-2 border-ink/10 bg-paper/90 backdrop-blur-md">
      <nav
        aria-label="Điều hướng chính"
        className="mx-auto flex h-[72px] max-w-7xl items-center justify-between px-4 md:px-6 lg:px-8"
      >
        <div className="flex items-center gap-10">
          <a
            href="#platform"
            className="flex min-h-11 items-center rounded-lg transition-transform hover:-rotate-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue focus-visible:ring-offset-2 focus-visible:ring-offset-paper"
            aria-label="V-Intern - Về đầu trang"
          >
            <Logo />
          </a>

          <ul className="hidden items-center gap-1.5 xl:flex">
            {NAV_LINKS.map((link) => (
              <li key={link.href}>
                <a
                  href={link.href}
                  className="inline-flex min-h-11 items-center rounded-lg px-3 py-1 text-sm font-semibold text-ink-soft transition-colors hover:text-blue focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue focus-visible:ring-offset-2 focus-visible:ring-offset-paper"
                >
                  <span className="marker">{link.label}</span>
                </a>
              </li>
            ))}
          </ul>
        </div>

        <div className="hidden items-center gap-3 xl:flex">
          <ThemeToggle />
          {/* Hai nút hành chính công khai — ứng tuyển & tra cứu chứng chỉ */}
          <button
            type="button"
            onClick={goApply}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border-2 border-ink/15 bg-blue-mist px-3 py-1 text-sm font-bold text-ink transition-all hover:-translate-y-0.5 hover:border-blue hover:text-blue focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue focus-visible:ring-offset-2 focus-visible:ring-offset-paper"
          >
            <IconSend className="h-4 w-4" aria-hidden="true" />
            Ứng tuyển
          </button>
          <button
            type="button"
            onClick={goVerify}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border-2 border-ink/15 bg-raised px-3 py-1 text-sm font-bold text-ink transition-all hover:-translate-y-0.5 hover:border-blue hover:text-blue focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue focus-visible:ring-offset-2 focus-visible:ring-offset-paper"
          >
            <IconAward className="h-4 w-4" aria-hidden="true" />
            Tra chứng chỉ
          </button>
          <LiquidButton
            delay="0.35s"
            onClick={enterAuth}
            className="group inline-flex h-11 items-center gap-2 rounded-xl border-2 border-ink bg-royal px-5 text-sm font-bold text-royal-foreground shadow-ink-4 hover:shadow-ink-6 active:shadow-ink-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue focus-visible:ring-offset-2 focus-visible:ring-offset-paper [--liquid-button-background-color:var(--royal)] [--liquid-button-color:var(--ink)] hover:text-paper"
          >
            Bắt đầu
            <IconArrowRight
              className="h-4 w-4 transition-transform group-hover:translate-x-0.5"
              aria-hidden="true"
            />
          </LiquidButton>
        </div>

        <div className="flex items-center gap-2 xl:hidden">
          <ThemeToggle />
          <button
            ref={menuButtonRef}
            type="button"
            className="inline-flex h-11 w-11 items-center justify-center rounded-xl border-2 border-ink/15 bg-raised text-ink transition-colors hover:border-blue hover:text-blue focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue focus-visible:ring-offset-2 focus-visible:ring-offset-paper"
            aria-label={open ? "Đóng menu" : "Mở menu"}
            aria-expanded={open}
            aria-controls="mobile-menu"
            onClick={() => setOpen((v) => !v)}
          >
            {open ? (
              <IconX className="h-5 w-5" aria-hidden="true" />
            ) : (
              <IconMenu className="h-5 w-5" aria-hidden="true" />
            )}
          </button>
        </div>
      </nav>

      {open ? (
        <div
          id="mobile-menu"
          className="border-t-2 border-dashed border-ink/15 bg-paper/95 backdrop-blur-md xl:hidden"
        >
          <ul className="mx-auto max-w-7xl space-y-1 px-4 py-4 md:px-6">
            {NAV_LINKS.map((link) => (
              <li key={link.href}>
                <a
                  href={link.href}
                  onClick={() => setOpen(false)}
                  className="flex min-h-11 items-center rounded-xl border-2 border-transparent px-4 text-sm font-semibold text-ink transition-colors hover:border-blue hover:bg-blue-mist hover:text-blue focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue focus-visible:ring-offset-2 focus-visible:ring-offset-paper"
                >
                  {link.label}
                </a>
              </li>
            ))}
          </ul>
          {/* Hai nút hành chính công khai — đặt cạnh nhau cho dễ bấm trên mobile */}
          <div className="mx-auto grid max-w-7xl grid-cols-2 gap-3 px-4 pt-2 md:px-6">
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                goApply();
              }}
              className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl border-2 border-ink/15 bg-blue-mist px-3 py-1 text-sm font-bold text-ink transition-colors hover:border-blue hover:text-blue focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue focus-visible:ring-offset-2 focus-visible:ring-offset-paper"
            >
              <IconSend className="h-4 w-4" aria-hidden="true" />
              Ứng tuyển ngay
            </button>
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                goVerify();
              }}
              className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl border-2 border-ink/15 bg-raised px-3 py-1 text-sm font-bold text-ink transition-colors hover:border-blue hover:text-blue focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue focus-visible:ring-offset-2 focus-visible:ring-offset-paper"
            >
              <IconAward className="h-4 w-4" aria-hidden="true" />
              Tra cứu chứng chỉ
            </button>
          </div>
          <div className="mx-auto flex max-w-7xl flex-col px-4 pb-5 pt-4 md:px-6">
          <button
            type="button"
            onClick={() => {
              setOpen(false);
              enterAuth();
            }}
            className="inline-flex h-12 items-center justify-center gap-2 rounded-xl border-2 border-ink bg-royal text-sm font-bold text-royal-foreground shadow-ink-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue focus-visible:ring-offset-2 focus-visible:ring-offset-paper"
          >
            Bắt đầu
            <IconArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
          </div>
        </div>
      ) : null}
    </header>
  );
}
