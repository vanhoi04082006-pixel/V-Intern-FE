import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { ThemeProvider } from "next-themes";
import { Toaster } from "@/ui-ux/components/ui/sonner";
import { AiSimulationNotice } from '@/components/shared/ai-simulation-notice';
import "./globals.css";

/* Journey Notebook typography: Be Vietnam Pro cho nội dung đọc,
   Patrick Hand cho ghi chú viết tay, JetBrains Mono cho mã/label. */
const beVietnam = localFont({
  src: [
    { path: '../fonts/BeVietnamPro-Light.ttf', weight: '300' },
    { path: '../fonts/BeVietnamPro-Regular.ttf', weight: '400' },
    { path: '../fonts/BeVietnamPro-Medium.ttf', weight: '500' },
    { path: '../fonts/BeVietnamPro-SemiBold.ttf', weight: '600' },
    { path: '../fonts/BeVietnamPro-Bold.ttf', weight: '700' },
    { path: '../fonts/BeVietnamPro-ExtraBold.ttf', weight: '800' },
  ],
  variable: "--font-be-vietnam",
  display: "swap",
});

const patrickHand = localFont({
  src: "./fonts/patrick-hand-regular.ttf",
  variable: "--font-patrick-hand",
  weight: "400",
  display: "swap",
});

const jetbrains = localFont({
  src: '../fonts/JetBrainsMono[wght].ttf',
  variable: "--font-jetbrains",
  weight: '400 700',
  display: "swap",
});

const configuredAppUrl = process.env.NEXT_PUBLIC_APP_URL ?? "";
const appUrl = URL.canParse(configuredAppUrl) ? new URL(configuredAppUrl) : null;
const metadataBase = appUrl && ["http:", "https:"].includes(appUrl.protocol) ? new URL(appUrl.origin) : undefined;

export const metadata: Metadata = {
  metadataBase,
  title: "V-Intern — Nền tảng thực tập ảo với AI",
  description:
    "V-Intern hỗ trợ sinh viên thực tập qua dự án phần mềm và giảng viên theo dõi, hướng dẫn, đánh giá kết quả.",
  keywords: [
    "V-Intern",
    "thực tập ảo",
    "virtual internship",
    "AI",
    "sinh viên",
    "dự án thực tế",
    "AI Mentor",
  ],
  authors: [{ name: "V-Intern" }],
  icons: { icon: { url: "/ui-ux/v-intern-icon.svg", type: "image/svg+xml", sizes: "any" } },
  openGraph: {
    title: "V-Intern — Nền tảng thực tập ảo với AI",
    description:
      "Kỹ năng thật. Dự án thật. Tương lai của bạn. — Nền tảng thực tập ảo thế hệ mới cho sinh viên CNTT.",
    siteName: "V-Intern",
    type: "website",
    images: metadataBase ? ["/ui-ux/images/og-notebook.png"] : undefined,
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#fbfaf4" },
    { media: "(prefers-color-scheme: dark)", color: "#131318" },
  ],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="vi"
      suppressHydrationWarning
      className={`${beVietnam.variable} ${patrickHand.variable} ${jetbrains.variable}`}
    >
      <body className="antialiased bg-background text-foreground">
        <ThemeProvider
          attribute="class"
          defaultTheme="system"
          storageKey="v-intern-theme"
          disableTransitionOnChange
        >
          <AiSimulationNotice />
          {children}
          <Toaster position="top-right" richColors closeButton />
        </ThemeProvider>
      </body>
    </html>
  );
}
