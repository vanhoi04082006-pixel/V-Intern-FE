import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { THEME_BOOTSTRAP } from "@/lib/theme";
import { ToastProvider } from "@/components/shared/toast";
import { PreviewGate } from "@/components/shared/preview-gate";
import { AiSimulationNotice } from '@/components/shared/ai-simulation-notice';
import "./globals.css";

const geistMono = localFont({
  src: "./fonts/geistmono.ttf",
  variable: "--font-geist-mono",
  weight: "100 900",
  display: "swap",
  preload: false,
});

/* Journey Notebook typography: Be Vietnam Pro for reading, Patrick Hand for
   handwritten notes, Geist Mono for labels. Workspace keeps Be Vietnam Pro. */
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

export const metadata: Metadata = {
  title: "V-Intern - Nền tảng thực tập ảo với AI",
  description:
    "V-Intern là nền tảng thực tập ảo ứng dụng AI, mô phỏng môi trường làm việc thực tế giúp sinh viên trải nghiệm quy trình phát triển phần mềm chuyên nghiệp, kết nối sinh viên - giảng viên - doanh nghiệp.",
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
    title: "V-Intern - Nền tảng thực tập ảo với AI",
    description:
      "Kỹ năng thật. Dự án thật. Tương lai của bạn. - Nền tảng thực tập ảo thế hệ mới cho sinh viên CNTT.",
    siteName: "V-Intern",
    type: "website",
    images: [
      {
        url: "/images/og-notebook.png",
        width: 1200,
        height: 630,
        alt: "Trang sổ tay V-Intern: nền giấy ô ly kem với các nét vẽ tay mực xanh — mũi tên cong, ngôi sao, nét lượn và hai mẩu băng dính dán xéo.",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "V-Intern - Nền tảng thực tập ảo với AI",
    description:
      "Kỹ năng thật. Dự án thật. Tương lai của bạn. - Nền tảng thực tập ảo thế hệ mới cho sinh viên CNTT.",
    images: ["/images/og-notebook.png"],
  },
};

/* Journey Notebook theme color: giấy kem sáng / bảng đen tối (Next 16 dùng
   viewport export cho themeColor — metadata.themeColor đã bị deprecate). */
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
    <html lang="vi" data-scroll-behavior="smooth" suppressHydrationWarning className={`${geistMono.variable} ${beVietnam.variable} ${patrickHand.variable} ${jetbrains.variable}`}>
      <head>
        {/* Apply the stored theme before first paint — no flash of the wrong palette. */}
        <script dangerouslySetInnerHTML={{ __html: THEME_BOOTSTRAP }} />
      </head>
      <body className="antialiased bg-background text-foreground">
        {/* Toast feedback toàn cục (Section 8): mount một lần ở root; mọi
            client component lấy API qua useToast() — không Provider thì
            no-op an toàn. */}
        <ToastProvider>
          <AiSimulationNotice />
          {children}
          {/* Preview switcher (Section 10): chỉ hiện ở dev/preview deploy —
              production build loại khỏi bundle qua PreviewGate. */}
          <PreviewGate />
        </ToastProvider>
      </body>
    </html>
  );
}
