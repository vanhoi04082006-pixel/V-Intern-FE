import assert from "node:assert/strict";
import { chromium } from "playwright";
import { unzipSync } from "fflate";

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
      const authStatuses = [];
      page.on("response", response => {
        const endpoint = new URL(response.url()).pathname;
        if (endpoint.startsWith("/api/v1/auth/")) authStatuses.push(`${response.request().method()} ${endpoint} ${response.status()}`);
      });
      await page.goto(`${root}#/auth`);
      const form = page.getByRole("form", { name: "Form đăng nhập" });
      await form.locator('input[type="email"]').fill(`${account}@phase715.test`);
      await form.locator('input[type="password"]').fill(process.env.LIVE_PASSWORD);
      await form.locator('button[type="submit"]').click();
      await page.waitForURL(`**/#/${role}/overview`);

      const signout = page.getByRole("button", { name: "Đăng xuất", exact: true }).first();
      const expectWorkspace = async () => {
        try {
          await signout.waitFor();
        } catch (error) {
          throw new Error(`${role} workspace did not restore after ${authStatuses.join(", ")}`, { cause: error });
        }
      };
      await page.goto(`${root}#/${role}/overview`);
      await expectWorkspace();
      await page.reload();
      await expectWorkspace();
      if (role === "instructor") {
        await page.goto(`${root}#/instructor/projects`);
        const library = page.getByRole("link", { name: "Thư viện mẫu", exact: true });
        await library.waitFor();
        assert.equal(await library.getAttribute("aria-current"), "page");
        const search = page.getByRole("textbox", { name: "Tìm mẫu dự án" });
        await search.fill("MINI-NOTES-V1");
        await page.getByRole("button", { name: "Tìm mẫu", exact: true }).click();
        const card = page.locator("article").filter({ hasText: "MINI-NOTES-V1" });
        const authBeforeDetail = authStatuses.length;
        await card.getByRole("link", { name: "Chi tiết", exact: true }).click();
        await page.waitForURL(url => /\/instructor\/templates\/[a-f0-9-]+$/i.test(url.hash || url.pathname));
        const guide = page.locator("#workspace-content");
        await guide.getByRole("heading", { name: "Tổng quan và phạm vi" }).waitFor();
        await guide.getByRole("heading", { name: "Kế hoạch Sprint và nhiệm vụ" }).waitFor();
        assert.equal(await guide.getByRole("heading", { level: 1 }).count(), 1);
        assert.equal(await page.getByRole("dialog").count(), 0);
        assert.equal(authStatuses.length, authBeforeDetail);
        await page.reload();
        await guide.getByRole("heading", { name: "Kế hoạch Sprint và nhiệm vụ" }).waitFor();
        const downloadEvent = page.waitForEvent("download");
        await guide.getByRole("button", { name: "Tải bộ khởi tạo ZIP" }).click();
        const download = await downloadEvent;
        const chunks = [];
        for await (const chunk of await download.createReadStream()) chunks.push(chunk);
        const files = Object.keys(unzipSync(Buffer.concat(chunks))).sort();
        assert.deepEqual(files, ["README.md", "data/sample.json", "demo.cjs", "package.json", "src/model.cjs", "test/acceptance.test.cjs"]);
        await guide.getByRole("link", { name: "Quay lại thư viện mẫu" }).click();
        await page.getByRole("heading", { name: "Dự án & Thư viện mẫu" }).waitFor();
      }
      const response = page.waitForResponse((r) => new URL(r.url()).pathname.endsWith("/auth/logout") && r.request().method() === "POST");
      await signout.click();
      assert.equal((await response).status(), 204);

      await page.goto(`${root}#/${role}/overview`);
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
