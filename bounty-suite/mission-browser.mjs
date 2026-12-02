import assert from "node:assert/strict";
import { once } from "node:events";
import { mkdtempSync, mkdirSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chromium, expect } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { setTimeout as delay } from "node:timers/promises";

const origin = "http://127.0.0.1:4188";
const dir = process.env.BEAVER_CASE_DIR;
assert.equal(await (await fetch(origin+"/api/case")).json(), null);
assert.deepEqual(readdirSync(dir), []);
let browser;
try {
  browser = await chromium.launch({ channel: process.env.BEAVER_BROWSER ?? "chrome" });
  const ctx = await browser.newContext({
    viewport: { width: 1440, height: 960 },
    deviceScaleFactor: 1,
  });
  const external = [],
    errors = [];
  await ctx.route("**/*", (route) => {
    if (new URL(route.request().url()).origin === origin) return route.continue();
    external.push(route.request().url());
    return route.abort();
  });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(origin);
  await page.getByRole("button", { name: "Open synthetic investigation" }).click();
  await expect(page.locator(".inspector h2")).toHaveText("Catalog API");
  await expect(page.locator("#network canvas").first()).toBeVisible();
  const navigate = async (name) => {
    await page.getByRole("navigation").getByRole("link", { name, exact: false }).click();
    await expect(page.locator("h1")).toHaveText(name);
  };
  for (const lens of ["Organisation", "Scope", "Evidence", "History", "Technology"]) {
    await page.locator(".lensbar").getByRole("button", { name: lens, exact: true }).click();
    await expect(page.locator(".lensbar .chosen")).toHaveText(lens);
  }
  await page.getByRole("button", { name: "Focus neighbours" }).click();
  await page.getByRole("button", { name: "Expand all" }).click();
  await page.getByLabel("Find an asset").fill("reference-mcp");
  await page.getByLabel("Find an asset").press("Enter");
  await expect(page.locator(".inspector h2")).toHaveText("Reference MCP");
  await page.getByLabel("Find an asset").fill("catalog-api");
  await page.getByLabel("Find an asset").press("Enter");
  await page.getByLabel("Assistant capability").selectOption("question-generator");
  await page.getByLabel("Assistant evidence").selectOption("note-api");
  await page.getByRole("button", { name: "Request proposal" }).click();
  await expect(page.locator(".statement")).toContainText("public exposure");
  await page
    .getByPlaceholder("Reason for decision")
    .fill("Compare the manual note with the service register.");
  await page.getByRole("button", { name: "Accept", exact: true }).click();
  await page.getByLabel("Assistant evidence").selectOption("reg-api");
  await page.getByLabel("Assistant capability").selectOption("contradiction-identifier");
  await page.getByRole("button", {name:"Request proposal"}).click();
  await page.getByPlaceholder("Reason for decision").fill("Disposable test: retain source disagreement.");
  await page.getByRole("button", {name:"Reject",exact:true}).click();
  await navigate("Questions");
  await expect(page.locator("table")).toContainText("Was the reported public exposure");
  await navigate("Reports");
  await page.getByRole("button", { name: "Save local draft" }).click();
  await expect(page.locator("output")).toContainText("Saved");
  const before = await (await fetch(origin+"/api/case")).json();
  const service = "gui/"+process.getuid()+"/com.blackmath88.little-beaver-test";
  const pid = () => execFileSync("launchctl",["print",service],{encoding:"utf8"}).match(/\bpid = (\d+)/)?.[1];
  const oldPid = pid();
  assert.ok(oldPid);
  execFileSync("launchctl",["kill","SIGKILL",service]);
  let restored;
  for (let i=0;i<40;i++) {
    await delay(500);
    try { if (pid() !== oldPid) { restored = await (await fetch(origin+"/api/case")).json(); if(restored) break; } } catch {}
  }
  assert.deepEqual(restored, before);
  assert.ok(pid() && pid() !== oldPid);
  assert.ok(readdirSync(dir).includes("report.json"));
  console.log("Crash recovery: PID",oldPid,"to",pid(),"same projection, generation, journal and saved draft.");
  await page.reload();
  await navigate("Journal");
  await expect(page.locator("table")).toContainText("review");
  await navigate("Assets");
  await page.getByRole("button", { name: "Catalog API", exact: true }).click();
  await page.getByLabel("Assistant evidence").selectOption("reg-api");
  await expect(page.locator(".inspector h2")).toHaveText("Catalog API");
  const screenshots = process.env.BEAVER_SCREENSHOTS;
  if (screenshots) mkdirSync(screenshots, { recursive: true });
  await page.locator("output").evaluate((el) => {
    el.value = "";
  });
  if (screenshots) await page.screenshot({ path: join(screenshots, "desktop.png") });
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.locator("#network")).toBeVisible();
  assert.ok(
    await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
    "Mobile should fit the viewport",
  );
  if (screenshots) await page.screenshot({ path: join(screenshots, "mobile.png"), fullPage: true });
  await page.reload();
  await expect(page.locator(".inspector")).toContainText("Was the reported public exposure");
  await navigate("Authority");
  await expect(page.getByText("reed-workbench · revision 1")).toBeVisible();
  await page.getByLabel("Preview subject").selectOption("paperworks");
  await page.getByRole("button", { name: "Preview admission" }).click();
  await expect(page.getByText("Denied · Subject outside active scope")).toBeVisible();
  await navigate("Capabilities");
  await page.getByLabel("Source tool").selectOption("garak");
  await page.getByLabel("Recorded subject").selectOption("catalog-api");
  await page.getByLabel("Run ID", { exact: true }).fill("browser-fixture");
  await page.getByLabel("Exporter version").fill("synthetic-1");
  await page.getByLabel("Captured at (local)").fill("2026-12-01T14:00");
  await page.getByLabel("Tool recording file").setInputFiles("specimens/tools/garak.jsonl");
  await page.getByRole("button", { name: "Import tool recording" }).click();
  await expect(page.locator("output")).toContainText("Tool recording imported");
  await navigate("Evidence");
  await expect(page.locator("table")).toContainText("2/3 passed");
  await navigate("Cases");
  page.once("dialog", (d) => d.accept());
  await page.getByRole("button", { name: "Delete case…" }).click();
  await expect(page.getByText("Open synthetic investigation")).toBeVisible();
  await page.reload();
  await expect(page.getByText("Open synthetic investigation")).toBeVisible();
  assert.deepEqual(readdirSync(dir), []);
  await page.getByLabel("Synthetic engagement").selectOption("intake");
  await page.getByRole("button", { name: "Open synthetic investigation" }).click();
  await navigate("Authority");
  await expect(page.getByText("reed-intake · revision 1")).toBeVisible();
  await page.getByRole("button", { name: "Preview admission" }).click();
  await expect(page.getByText("Denied · Unsupported or prohibited operation")).toBeVisible();
  await page.setViewportSize({width:1440,height:960});
  await page.screenshot({path:join(screenshots,"authority.png")});
  await navigate("Cases");
  page.once("dialog", d=>d.accept());
  await page.getByRole("button",{name:"Delete case…"}).click();
  await expect(page.getByText("Open synthetic investigation")).toBeVisible();
  assert.deepEqual(readdirSync(dir),[]);
  assert.deepEqual(errors,[]);
  assert.deepEqual(external,[]);
  console.log("Deployed browser workflow passed. No off-origin requests or page exceptions. Disposable cases and draft erased.");
} finally { await browser?.close(); }
