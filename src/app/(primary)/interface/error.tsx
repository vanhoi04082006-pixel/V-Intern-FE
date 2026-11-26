"use client";

import Link from "next/link";

export default function InterfaceError({ error }: { error: Error & { digest?: string } }) {
  return (
    <main className="mx-auto grid min-h-dvh max-w-xl place-items-center px-4 py-12">
      <section className="sketch-card space-y-4 p-6">
        <h1 className="text-xl font-bold">Không thể mở trang này</h1>
        <p role="alert" className="text-ink-soft">Tải lại trang để khôi phục kết nối.</p>
        {error.digest && <p className="text-sm text-ink-soft">Mã lỗi <code>{error.digest}</code></p>}
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="focus-ink rounded-lg border-2 border-ink bg-royal px-4 py-2 font-semibold text-royal-foreground"
          >
            Tải lại
          </button>
          <Link href="/" className="focus-ink rounded-lg border-2 border-ink px-4 py-2 font-semibold">
            Về trang chủ
          </Link>
        </div>
      </section>
    </main>
  );
}
