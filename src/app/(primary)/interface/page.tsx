"use client";

import { AnimatePresence, MotionConfig, motion } from "framer-motion";
import dynamic from "next/dynamic";
import { useEffect } from "react";
import { useApp } from "@/ui-ux/lib/store";

function LoadingScreen() {
  return <p role="status" className="p-6">Đang tải trang…</p>;
}

const AppShell = dynamic(() => import("@/ui-ux/components/shell/app-shell"), { loading: LoadingScreen });
const Landing = dynamic(() => import("@/ui-ux/components/landing/landing"), { loading: LoadingScreen });
const AuthScreen = dynamic(() => import("@/ui-ux/components/auth/auth-screen"), { loading: LoadingScreen });
const ApplyPortal = dynamic(() => import("@/ui-ux/components/public/apply-portal"), { loading: LoadingScreen });
const VerifyPortal = dynamic(() => import("@/ui-ux/components/public/verify-portal"), { loading: LoadingScreen });
const PasswordPage = dynamic(() => import("@/ui-ux/components/workspace/account").then((module) => module.PasswordPage), { loading: LoadingScreen });
const GithubInvitation = dynamic(() => import("@/ui-ux/components/workspace/github-invitation").then((module) => module.GithubInvitation), { loading: LoadingScreen });

/* Trang duy nhất "/" — máy trạng thái: landing → auth → app
 * + hai view công khai: apply (ứng tuyển) · verify (tra cứu chứng chỉ).
 * Toàn bộ "điều hướng" diễn ra trong store (SPA một route) + hash routing. */

export default function Page() {
  const view = useApp((s) => s.view);
  const user = useApp((s) => s.user);
  const ready = useApp((s) => s.ready);
  const sessionError = useApp((s) => s.sessionError);
  const hydrate = useApp((s) => s.hydrate);

  // Khôi phục phiên từ refresh cookie và URL sau khi hydrate.
  useEffect(() => {
    hydrate();
  }, [hydrate]);

  // Về đầu trang mỗi khi đổi màn hình lớn
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "instant" });
  }, [view]);

  if (!ready) return <p role="status" className="p-6">Đang kiểm tra phiên đăng nhập…</p>;
  if (sessionError) return <main className="space-y-4 p-6">
    <p role="alert">{sessionError}</p>
    <button className="rounded border border-current px-4 py-2" onClick={() => window.location.reload()}>Thử lại</button>
  </main>;

  return (
    <MotionConfig reducedMotion="user">
      <AnimatePresence mode="wait">
        {(view === "forgot" || view === "change") && <PasswordPage key={view} mode={view} signedIn={Boolean(user)} />}
        {view === "invitation" && <GithubInvitation key="invitation" user={user} />}
        {view === "landing" && (
          <motion.div
            key="landing"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, y: -14 }}
            transition={{ duration: 0.28 }}
          >
            <Landing />
          </motion.div>
        )}
        {view === "apply" && (
          <motion.div
            key="apply"
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -14 }}
            transition={{ duration: 0.28, ease: [0.21, 0.47, 0.32, 0.98] }}
            className="min-h-screen"
          >
            <ApplyPortal />
          </motion.div>
        )}
        {view === "verify" && (
          <motion.div
            key="verify"
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -14 }}
            transition={{ duration: 0.28, ease: [0.21, 0.47, 0.32, 0.98] }}
            className="min-h-screen"
          >
            <VerifyPortal />
          </motion.div>
        )}
        {view === "auth" && (
          <motion.div
            key="auth"
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -14 }}
            transition={{ duration: 0.28, ease: [0.21, 0.47, 0.32, 0.98] }}
          >
            <AuthScreen />
          </motion.div>
        )}
        {view === "app" && (
          <motion.div
            key="app"
            initial={{ opacity: 0, scale: 0.995 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, y: -14 }}
            transition={{ duration: 0.3, ease: [0.21, 0.47, 0.32, 0.98] }}
            className="min-h-screen"
          >
            <AppShell />
          </motion.div>
        )}
      </AnimatePresence>
    </MotionConfig>
  );
}
