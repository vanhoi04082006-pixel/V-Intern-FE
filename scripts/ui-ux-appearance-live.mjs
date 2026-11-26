import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { chromium, expect as playwrightExpect } from "@playwright/test";

const origin = new URL(process.env.VINTERN_FE_TEST_ORIGIN ?? "http://localhost:3001");
const password = process.env.LIVE_PASSWORD;
if (process.env.NODE_ENV !== "test"
    || !process.env.DB_NAME?.startsWith("VIntern_Phase715_")
    || !password
    || !["localhost", "127.0.0.1", "[::1]"].includes(origin.hostname)) {
  throw new Error("Use the local disposable V-INTERN UI/API QA environment.");
}

const evidence = process.env.VINTERN_VISUAL_EVIDENCE;
if (evidence) await mkdir(evidence, { recursive: true });
const widths = [375, 768, 1024, 1440, 1920];
const themes = ["light", "dark"];
const entry = process.env.VINTERN_CLASSIC_ROUTES === "1" ? "/interface" : "";
const route = (path, hash) => new URL(entry ? entry + hash : path, origin).href;
const roles = [["admin", "admin"], ["instructor", "instructor"], ["intern", process.env.VINTERN_VISUAL_INTERN_ACCOUNT || "waiting"]];
const publicPages = [
  ["landing", "/", "#/landing"],
  ["login", "/login", "#/auth"],
  ["application", "/apply", "#/apply"],
  ["certificate", "/verify", "#/verify"],
];

const expect = playwrightExpect.configure({ timeout: 12_000 });
const browser = await chromium.launch({ channel: process.env.VINTERN_CHROMIUM_CHANNEL || undefined });
const failures = [];
const checks = [];

function observeErrors(page, area) {
  page.on("pageerror", (error) => failures.push({ area, error: error.message }));
  page.on("console", (message) => {
    if (message.type() === "error" && !message.text().startsWith("Failed to load resource:")) {
      failures.push({ area, error: message.text() });
    }
  });
}

function luminance(hex) {
  const match = /^#([\da-f]{3}|[\da-f]{6})$/i.exec(hex);
  assert.ok(match, "Expected a solid sRGB token: " + hex);
  const value = match[1];
  const channels = value.length === 3 ? Array.from(value, (digit) => digit.repeat(2)) : value.match(/../g);
  const rgb = channels.map((component) => parseInt(component, 16) / 255);
  const [r, g, b] = rgb.map((v) => v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

async function checkTheme(page, theme) {
  await expect(page.locator("html")).toHaveClass(new RegExp("\\b" + theme + "\\b"));
  await expect(page.getByRole("radio", { name: theme === "dark" ? /Tối/ : /Sáng/ })).toBeChecked();
  const names = ["paper", "card", "muted", "ink-faint", "chalk", "chalk-soft", "coal", "royal", "primary-foreground"];
  const values = await page.evaluate((tokens) => {
    const style = getComputedStyle(document.documentElement);
    return Object.fromEntries(tokens.map((token) => [token, style.getPropertyValue("--" + token).trim()]));
  }, names);
  const pairs = [
    ["ink-faint", "paper"], ["ink-faint", "card"], ["ink-faint", "muted"],
    ["chalk", "coal"], ["chalk-soft", "coal"], ["primary-foreground", "royal"],
  ];
  for (const [foreground, background] of pairs) {
    const a = luminance(values[foreground]);
    const b = luminance(values[background]);
    const ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
    assert.ok(ratio >= 4.5, foreground + " on " + background + " in " + theme + ": " + ratio.toFixed(2));
  }
}

async function inspect(page, area, theme, width, screenshot = false) {
  try {
    await expect(page.getByRole("main").getByRole("heading", { level: 1 }).first()).toBeVisible();
    if (area === "landing") {
      const headings = page.locator("#for-students article h3");
      await expect(headings).toHaveCount(2);
      for (const heading of await headings.all()) {
        const { foreground, background, title } = await heading.evaluate((element) => {
          const canvas = document.createElement("canvas");
          canvas.width = canvas.height = 1;
          const context = canvas.getContext("2d");
          const layers = [];
          for (let node = element; node; node = node.parentElement) layers.unshift(getComputedStyle(node).backgroundColor);
          const paint = (value) => {
            context.fillStyle = value;
            context.fillRect(0, 0, 1, 1);
          };
          const pixel = () => "#" + Array.from(context.getImageData(0, 0, 1, 1).data.slice(0, 3), (channel) => channel.toString(16).padStart(2, "0")).join("");
          paint("white");
          layers.forEach(paint);
          const background = pixel();
          paint(getComputedStyle(element).color);
          return { foreground: pixel(), background, title: element.textContent };
        });
        const textLight = luminance(foreground);
        const surfaceLight = luminance(background);
        const ratio = (Math.max(textLight, surfaceLight) + 0.05) / (Math.min(textLight, surfaceLight) + 0.05);
        assert.ok(ratio >= 4.5, `${title}: ${ratio.toFixed(2)} contrast in ${theme}`);
      }
    }
    await expect(page.locator('main :is(.skeleton-pencil, .skeleton-pencil-block, [aria-busy="true"]):visible')).toHaveCount(0);
    const layout = await page.evaluate(() => {
      const viewport = window.innerWidth;
      const overflow = document.documentElement.scrollWidth - viewport;
      const elements = overflow > 2 ? Array.from(document.querySelectorAll("main *"))
        .map((element) => ({ element, bounds: element.getBoundingClientRect() }))
        .filter(({ bounds }) => bounds.width > 0 && bounds.right > viewport + 2)
        .sort((a, b) => b.bounds.right - a.bounds.right)
        .slice(0, 5)
        .map(({ element, bounds }) => ({
          tag: element.tagName,
          className: element.getAttribute("class")?.slice(0, 120),
          right: Math.round(bounds.right),
        })) : [];
      return { overflow, elements };
    });
    assert.ok(layout.overflow <= 2, "Document overflow: " + JSON.stringify(layout));
    if (evidence && screenshot) {
      await page.screenshot({ path: join(evidence, area + "-" + theme + "-" + width + ".jpg"), quality: 75, animations: "disabled" });
    }
    checks.push({ area, theme, width });
  } catch (error) {
    failures.push({ area, theme, width, error: String(error.message).split("\n")[0] });
  }
}

const mobileMenu = (page) => page.getByRole("button", { name: "Mở menu", exact: true });
const drawer = (page) => page.getByRole("dialog", { name: "Menu điều hướng" });
const nav = (page) => page.getByRole("navigation", { name: "Điều hướng chính", exact: true });
async function openNav(page, width) {
  if (width < 1024) await mobileMenu(page).click();
  await expect(nav(page)).toBeVisible();
}

try {
  const publicContext = await browser.newContext({ colorScheme: "dark", reducedMotion: "reduce" });
  try {
    const page = await publicContext.newPage();
    observeErrors(page, "public");
    await page.goto(route("/", "#/landing"));
    await checkTheme(page, "dark");
    await page.getByRole("radio", { name: /Tối/ }).press("ArrowLeft");
    await checkTheme(page, "light");
    await page.reload();
    await checkTheme(page, "light");
    for (const theme of themes) {
      for (const [area, path, hash] of publicPages) {
        await page.goto(route(path, hash));
        await page.getByRole("radio", { name: theme === "dark" ? /Tối/ : /Sáng/ }).click();
        await checkTheme(page, theme);
        for (const width of widths) {
          await page.setViewportSize({ width, height: width < 1024 ? 850 : 950 });
          await inspect(page, area, theme, width, width === 375 || width === 1440);
        }
      }
    }
  } finally {
    await publicContext.close();
  }

  for (const [role, account] of roles) {
    const context = await browser.newContext({ viewport: { width: 1440, height: 950 }, reducedMotion: "reduce", colorScheme: "light" });
    try {
      const page = await context.newPage();
      observeErrors(page, role);
      await page.goto(route("/login", "#/auth"));
      const form = page.getByRole("form", { name: "Form đăng nhập" });
      await form.locator('input[type="email"]').fill(account + "@phase715.test");
      await form.locator('input[type="password"]').fill(password);
      const loginResponse = page.waitForResponse((response) => response.request().method() === "POST"
        && new URL(response.url()).pathname.endsWith("/auth/login"));
      await form.locator('button[type="submit"]').click();
      assert.equal((await loginResponse).status(), 200, "Login failed for " + role);
      await expect(page.locator('[data-workspace-route="overview"]')).toBeVisible({ timeout: 40_000 });
      const skip = page.getByRole("link", { name: "Chuyển đến nội dung chính" });
      await skip.press("Enter");
      await expect(page.locator("#workspace-content")).toBeFocused();
      const labels = await nav(page).getByRole("button").evaluateAll((buttons) => buttons
        .filter((button) => !button.disabled).map((button) => button.querySelector("span")?.textContent.trim()).filter(Boolean));

      for (const theme of themes) {
        await page.getByRole("radio", { name: theme === "dark" ? /Tối/ : /Sáng/ }).click();
        await checkTheme(page, theme);
        for (const width of widths) {
          await page.setViewportSize({ width, height: width < 1024 ? 850 : 950 });
          if (width === 375) {
            const menu = mobileMenu(page);
            await menu.press("Enter");
            await expect(drawer(page)).toBeVisible();
            await expect(drawer(page).locator(":focus")).toHaveCount(1);
            await page.keyboard.press("Escape");
            await expect(drawer(page)).not.toBeVisible();
            await expect(menu).toBeFocused();
          }
          for (const label of labels) {
            await openNav(page, width);
            await nav(page).getByRole("button").filter({ has: page.getByText(label, { exact: true }) }).click();
            if (width < 1024) await expect(drawer(page)).not.toBeVisible();
            const url = new URL(page.url());
            const segment = url.hash.startsWith("#/") ? url.hash.slice(2) : url.pathname.slice(1);
            const view = segment.split("/").slice(1).join("/");
            await expect(page.locator("[data-workspace-route]").filter({ visible: true })).toHaveAttribute("data-workspace-route", view);
            await inspect(page, role + "-" + view.replaceAll("/", "-"), theme, width,
              label === "Tổng quan" && (width === 375 || width === 1440));
          }
        }
      }
    } finally {
      await context.close();
    }
  }
} catch (error) {
  failures.push({ area: "harness", error: error.message });
} finally {
  await browser.close();
  if (evidence) await writeFile(join(evidence, "results.json"), JSON.stringify({ checks, failures }, null, 2));
  console.log("Primary UI theme and responsive assertions:", checks.length, "pass,", failures.length, "failures");
}

assert.deepEqual(failures, []);
