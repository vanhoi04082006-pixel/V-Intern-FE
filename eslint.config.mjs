import nextCoreWebVitals from "eslint-config-next/core-web-vitals";
import nextTypescript from "eslint-config-next/typescript";

/**
 * Flat config chuẩn của Next.js + TypeScript.
 * Không blanket-disable rule chất lượng: nếu lint báo lỗi thì sửa source.
 */
const eslintConfig = [
  ...nextCoreWebVitals,
  ...nextTypescript,
  {
    ignores: [
      "node_modules/**",
      // Project-local vendor tools and their generated audit artifacts.
      ".agents/skills/**",
      ".hallmark/**",
      ".impeccable/**",
      ".next/**",
      ".next-qualification/**",
      ".runtime/**",
      "out/**",
      "build/**",
      "coverage/**",
      "next-env.d.ts",
    ],
  },
];

export default eslintConfig;
