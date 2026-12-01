import type { NextConfig } from "next";
const primaryPaths = [
  "/", "/login", "/forgot-password", "/change-password", "/apply", "/verify",
  "/github/invitation", "/admin/:path*", "/instructor/:path*", "/intern/:path*",
];

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // Bound static generation workers in CI and the project-local qualification sandbox.
  experimental: { cpus: 2 },
  devIndicators: false,
  output: process.env.VINTERN_STANDALONE === "1" ? "standalone" : undefined,
  // Sandbox preview reaches the dev server through the gateway/proxy chain
  // (127.0.0.1:81 -> 3000 -> 3001); without this, Next 16 blocks those
  // cross-origin requests to dev resources (fonts, HMR) as unsafe.
  allowedDevOrigins: ["127.0.0.1", "localhost"],
  async rewrites() {
    return {
      beforeFiles: process.env.VINTERN_CLASSIC_ROUTES === "1"
        ? [{ source: "/", destination: "/classic" }]
        : primaryPaths.map((source) => ({ source, destination: "/interface" })),
    };
  },
  async redirects() {
    // Resolve the legacy alias before the client workspace guard renders.
    return [
      { source: "/admin/logs", destination: "/admin/audit", permanent: false },
      ...(process.env.VINTERN_CLASSIC_ROUTES === "1" ? [] : [{ source: "/classic", destination: "/", permanent: false }]),
    ];
  },
};

export default nextConfig;
