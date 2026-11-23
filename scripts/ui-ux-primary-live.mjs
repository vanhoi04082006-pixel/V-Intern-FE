import assert from "node:assert/strict";
import { chromium } from "playwright";

if (process.env.NODE_ENV !== "test" || !process.env.DB_NAME?.startsWith("VIntern_Phase715_") || !process.env.LIVE_PASSWORD) {
  throw new Error("UI-UX browser checks require the disposable V-INTERN QA environment.");
}

const origin = process.env.VINTERN_FE_TEST_ORIGIN ?? "http://localhost:3001";
const entry = process.env.VINTERN_CLASSIC_ROUTES === "1" ? "/interface" : "/";
const root = `${origin}${entry}`;
const browser = await chromium.launch({ channel: process.env.VINTERN_CHROMIUM_CHANNEL || undefined });
try {
  for (const [role, account] of [["admin", "admin"], ["instructor", "instructor"], ["intern", "waiting"]]) {
    const context = await browser.newContext({ reducedMotion: "reduce", viewport: { width: 1440, height: 900 } });
    try {
      const page = await context.newPage();
      const errors = [];
      page.on("pageerror", (error) => errors.push(error.message));
      await page.goto(`${root}#/auth`);
      const form = page.getByRole("form", { name: "Form đăng nhập" });
      await form.locator('input[type="email"]').fill(`${account}@phase715.test`);
      await form.locator('input[type="password"]').fill(process.env.LIVE_PASSWORD);
      await form.locator('button[type="submit"]').click();
      await page.waitForURL(`**/#/${role}/overview`);

      await page.goto(`${root}#/${role}/overview`);
      await page.reload();
      const signout = page.getByRole("button", { name: "Đăng xuất", exact: true }).first();
      await signout.waitFor();
      const response = page.waitForResponse((r) => new URL(r.url()).pathname.endsWith("/auth/logout") && r.request().method() === "POST");
      await signout.click();
      assert.equal((await response).status(), 204);

      await page.goto(`${root}#/${role}/overview`);
      await page.reload();
      await form.waitFor();
      assert.deepEqual(errors, []);
      console.log(`UI-UX ${role}: login, restore and logout passed`);
    } finally {
      await context.close();
    }
  }
} finally {
  await browser.close();
}
