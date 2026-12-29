#!/usr/bin/env node
// Allerline reference — executes rubric/checks.json (15 yes/no conditions).
// Usage: npm run checks                 (full run, writes evidence/)
//        npm run checks -- --id V1      (single condition, stdout only)
import { spawn, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { basename, dirname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { gzipSync } from "node:zlib";

const here = dirname(fileURLToPath(import.meta.url));
const packageRoot = resolve(here, "..");
const referenceDir = join(packageRoot, "reference");
const evidenceDir = join(packageRoot, "evidence");
const screenshotsDir = join(evidenceDir, "screenshots");
const checksJsonPath = join(here, "checks.json");
const npmCmd = process.platform === "win32" ? "npm.cmd" : "npm";
const baseEnv = { ...process.env, NO_COLOR: "1", FORCE_COLOR: "0", CI: "1" };

const requireFromReference = createRequire(join(referenceDir, "package.json"));
const { chromium } = requireFromReference("playwright-core");

const args = process.argv.slice(2);
const onlyIds = [];
for (let i = 0; i < args.length; i++) {
  if (args[i] === "--id" && args[i + 1]) {
    onlyIds.push(...args[++i].split(",").map((s) => s.trim().toUpperCase()).filter(Boolean));
  } else if (args[i].startsWith("--id=")) {
    onlyIds.push(...args[i].slice(5).split(",").map((s) => s.trim().toUpperCase()).filter(Boolean));
  }
}
const checksDoc = JSON.parse(readFileSync(checksJsonPath, "utf8"));
const allItems = checksDoc.items;
const selectedIds = onlyIds.length > 0 ? onlyIds : allItems.map((item) => item.id);
const fullRun = onlyIds.length === 0;
const unknown = selectedIds.filter((id) => !allItems.some((item) => item.id === id));
if (unknown.length > 0) {
  console.error("Unknown check id(s): " + unknown.join(", "));
  process.exit(2);
}
if (fullRun) mkdirSync(screenshotsDir, { recursive: true });

/* ---------------- generic helpers ---------------- */

function runNpm(npmArgs, timeout = 300000) {
  return spawnSync(npmCmd, npmArgs, {
    cwd: referenceDir,
    env: baseEnv,
    encoding: "utf8",
    shell: process.platform === "win32",
    timeout,
    maxBuffer: 64 * 1024 * 1024,
  });
}

function walkFiles(dir, result = []) {
  if (!existsSync(dir)) return result;
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    const info = statSync(full);
    if (info.isDirectory()) walkFiles(full, result);
    else result.push(full);
  }
  return result;
}

function findChromium() {
  const candidates = [];
  if (process.env.CHROMIUM_PATH) candidates.push(process.env.CHROMIUM_PATH);
  const local = process.env.LOCALAPPDATA ? join(process.env.LOCALAPPDATA, "ms-playwright") : null;
  if (local && existsSync(local)) {
    const versions = readdirSync(local)
      .filter((name) => /^chromium-\d+$/.test(name))
      .sort((a, b) => parseInt(b.split("-")[1], 10) - parseInt(a.split("-")[1], 10));
    for (const version of versions) {
      const exe = process.platform === "win32"
        ? join(local, version, "chrome-win64", "chrome.exe")
        : process.platform === "darwin"
          ? join(local, version, "chrome-mac", "Google Chrome for Testing.app", "Contents", "MacOS", "Google Chrome for Testing")
          : join(local, version, "chrome-linux64", "chrome");
      if (existsSync(exe)) candidates.push(exe);
    }
    const old = readdirSync(local).filter((name) => /^chromium-\d+$/.test(name)).sort((a, b) => parseInt(b.split("-")[1], 10) - parseInt(a.split("-")[1], 10));
    for (const version of old) {
      for (const sub of ["chrome-win", "chrome-linux"]) {
        const exe = join(local, version, sub, process.platform === "win32" ? "chrome.exe" : "chrome");
        if (existsSync(exe)) candidates.push(exe);
      }
    }
  }
  if (process.platform === "win32") {
    candidates.push(
      "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
      "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
      "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe",
      "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
    );
  } else if (process.platform === "darwin") {
    candidates.push("/Applications/Google Chrome.app/Contents/MacOS/Google Chrome");
  } else {
    candidates.push("/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser");
  }
  for (const candidate of candidates) {
    try {
      if (candidate && existsSync(candidate) && statSync(candidate).isFile()) return candidate;
    } catch {
      /* try next */
    }
  }
  try {
    const fallback = chromium.executablePath();
    if (fallback && existsSync(fallback)) return fallback;
  } catch {
    /* ignore */
  }
  return null;
}

function chromiumLabel(exe) {
  if (!exe) return null;
  const normalized = exe.replace(/\\/g, "/");
  const match = normalized.match(/chromium-(\d+)/);
  return match ? "chromium-" + match[1] : basename(normalized);
}

function startServer() {
  return new Promise((resolvePromise, rejectPromise) => {
    const child = spawn(process.execPath, [join(referenceDir, "scripts", "serve.mjs")], {
      cwd: referenceDir,
      env: { ...process.env, PORT: "0" },
      stdio: ["ignore", "pipe", "pipe"],
    });
    let out = "";
    let err = "";
    const timer = setTimeout(() => {
      child.kill();
      rejectPromise(new Error("static server did not report READY within 15s"));
    }, 15000);
    child.stdout.on("data", (chunk) => {
      out += String(chunk);
      const match = out.match(/READY port=(\d+)/);
      if (match) {
        clearTimeout(timer);
        resolvePromise({ child, port: Number(match[1]) });
      }
    });
    child.stderr.on("data", (chunk) => {
      err += String(chunk);
    });
    child.on("exit", (code) => {
      clearTimeout(timer);
      if (!/READY port=/.test(out)) rejectPromise(new Error("static server exited " + code + ": " + err.slice(0, 300)));
    });
  });
}

/* ---------------- step 1: build (Q1) ---------------- */

const buildRun = runNpm(["run", "build"]);
const buildExit = buildRun.status ?? 1;
const buildOutput = ((buildRun.stdout ?? "") + (buildRun.stderr ?? "")).trim();
const distDir = join(referenceDir, "dist");
const distIndex = join(distDir, "index.html");
const distIndexOk = existsSync(distIndex) && statSync(distIndex).size > 0;
const distFiles = walkFiles(distDir);
const distIndexBytes = existsSync(distIndex) ? statSync(distIndex).size : 0;
const buildOk = buildExit === 0 && distIndexOk;

/* ---------------- step 2: vitest (Q2) ---------------- */

function runTests() {
  const reportPath = join(tmpdir(), "allerline-vitest-" + process.pid + ".json");
  if (existsSync(reportPath)) rmSync(reportPath);
  const run = runNpm(["test", "--", "--reporter=json", "--outputFile=" + reportPath]);
  let report = null;
  if (existsSync(reportPath)) {
    try {
      report = JSON.parse(readFileSync(reportPath, "utf8"));
    } catch {
      report = null;
    }
  }
  const passedTitles = [];
  const failedTitles = [];
  if (report && Array.isArray(report.testResults)) {
    for (const file of report.testResults) {
      for (const assertion of file.assertionResults ?? []) {
        if (assertion.status === "passed") passedTitles.push(assertion.title);
        else failedTitles.push(assertion.title);
      }
    }
  }
  return {
    exitCode: run.status ?? 1,
    reportFound: Boolean(report),
    success: report?.success === true,
    numTotal: report?.numTotalTests ?? 0,
    numPassed: report?.numPassedTests ?? 0,
    numFailed: report?.numFailedTests ?? 0,
    passedTitles,
    failedTitles,
    stderr: ((run.stderr ?? "") + (run.stdout ?? "")).slice(0, 1200),
  };
}

const requiredAssertions = [
  "初始矩阵：总数 17，gluten 列 4，milk 列 5",
  "toggleCell 两次往返恢复初始",
  "Risotto 徽标：无麸质✓ / 无乳✗ / 无坚果✓",
  "exportSummary 恰 6 行且首行为 Scones: gluten, eggs, milk",
  "serialize/parse 往返一致",
  "reset 恢复初始矩阵与 Scones",
];
const testRun = selectedIds.includes("Q2") ? runTests() : null;

/* ---------------- step 3: launch browser + static server ---------------- */

let browser = null;
let server = null;
let baseUrl = "";
let chromiumPath = findChromium();
let launchError = "";
let lighthouseResult = null;
if (selectedIds.some((id) => /^[VF]/.test(id) || id === "Q3" || id === "Q4")) {
  if (!chromiumPath) {
    launchError = "No Chromium/Chrome/Edge executable found; set CHROMIUM_PATH to override.";
  } else if (!buildOk) {
    launchError = "Build unavailable (EXIT=" + buildExit + "); browser checks cannot run.";
  } else {
    try {
      server = await startServer();
      baseUrl = "http://[::1]:" + server.port + "/";
      browser = await chromium.launch({ headless: true, executablePath: chromiumPath, args: ["--no-first-run", "--disable-gpu", "--hide-scrollbars"] });
    } catch (err) {
      launchError = "Could not start browser/static server: " + (err?.message ?? String(err)).slice(0, 300);
    }
  }
}

async function openPage(viewport = { width: 1440, height: 900 }) {
  const context = await browser.newContext({ viewport, deviceScaleFactor: 1, locale: "zh-CN", colorScheme: "light" });
  const page = await context.newPage();
  const consoleErrors = [];
  const pageErrors = [];
  const requestFailures = [];
  page.on("console", (message) => {
    if (message.type() === "error") consoleErrors.push(message.text());
  });
  page.on("pageerror", (error) => pageErrors.push(error.message));
  page.on("requestfailed", (request) => requestFailures.push(request.url() + " " + (request.failure()?.errorText ?? "")));
  await page.goto(baseUrl, { waitUntil: "domcontentloaded" });
  await page.waitForSelector('[data-testid="matrix"]');
  await page.waitForSelector('[data-testid="detail-contains"]');
  await page.waitForSelector('html[data-ready="true"]');
  return { context, page, consoleErrors, pageErrors, requestFailures };
}

async function closePage(handle) {
  await handle.context.close();
}

async function settle(page, ms = 60) {
  await page.waitForTimeout(ms);
}

const cellSel = (dish, allergen) => '[data-cell][data-dish="' + dish + '"][data-allergen="' + allergen + '"]';
const dishSel = (dish) => '[data-dish-select="' + dish + '"]';

async function txt(page, selector) {
  return ((await page.locator(selector).first().textContent()) ?? "").trim();
}

async function stateOf(page) {
  return page.evaluate(() => {
    const q = (selector) => document.querySelector(selector)?.textContent?.trim() ?? null;
    const cols = {};
    for (const element of document.querySelectorAll("[data-col-count]")) cols[element.getAttribute("data-col-count")] = element.textContent.trim();
    const rows = {};
    for (const element of document.querySelectorAll("[data-row-count]")) rows[element.getAttribute("data-row-count")] = element.textContent.trim();
    const selected = [...document.querySelectorAll("[data-dish-select]")].filter((element) => element.getAttribute("aria-pressed") === "true").map((element) => element.textContent.trim());
    const badges = {};
    for (const element of document.querySelectorAll("[data-badge]")) {
      badges[element.getAttribute("data-badge")] = { text: element.textContent.trim(), pass: element.getAttribute("data-pass") };
    }
    return { total: q('[data-total="matrix"]'), cols, rows, selected, badges, detailDish: q('[data-testid="detail-dish"]'), detailContains: q('[data-testid="detail-contains"]') };
  });
}

async function summaryLines(page) {
  const raw = (await page.locator('[data-testid="summary"]').textContent()) ?? "";
  return raw.split("\n");
}

async function maybeShot(page, name, locator) {
  if (!fullRun) return;
  if (locator) await page.locator(locator).first().screenshot({ path: join(screenshotsDir, name) });
  else await page.screenshot({ path: join(screenshotsDir, name) });
}

/* ---------------- browser check implementations ---------------- */

async function checkV1() {
  const measurements = {};
  let ok = true;
  for (const [name, width, height] of [["desktop", 1440, 900], ["tablet", 820, 1180], ["mobile", 390, 844]]) {
    const handle = await openPage({ width, height });
    const metrics = await handle.page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
      bodyScrollWidth: document.body.scrollWidth,
      innerWidth: window.innerWidth,
      innerHeight: window.innerHeight,
      pageHeight: document.documentElement.scrollHeight,
    }));
    const fits = metrics.scrollWidth <= metrics.clientWidth + 1 && metrics.bodyScrollWidth <= metrics.clientWidth + 1;
    measurements[name] = { viewport: width + "x" + height, ...metrics, fits };
    if (!fits) ok = false;
    if (width === 390) {
      measurements.matrixScroll = await handle.page.evaluate(() => {
        const element = document.querySelector('[data-testid="matrix-scroll"]');
        const styles = getComputedStyle(element);
        return {
          scrollWidth: element.scrollWidth,
          clientWidth: element.clientWidth,
          overflowX: styles.overflowX,
          scrollable: element.scrollWidth > element.clientWidth + 4,
          focusableRegion: element.tabIndex >= 0 && element.getAttribute("role") === "region" && Boolean(element.getAttribute("aria-label")),
        };
      });
      if (!(measurements.matrixScroll.scrollable && ["auto", "scroll"].includes(measurements.matrixScroll.overflowX))) ok = false;
      if (fullRun) await handle.page.screenshot({ path: join(screenshotsDir, "layout-mobile-390.png"), fullPage: true });
      await handle.page.locator('[data-testid="matrix-scroll"]').scrollIntoViewIfNeeded();
      if (fullRun) await handle.page.screenshot({ path: join(screenshotsDir, "08-mobile-matrix.png") });
    }
    if (fullRun) await handle.page.screenshot({ path: join(screenshotsDir, "layout-" + name + "-" + width + ".png"), fullPage: true });
    await closePage(handle);
  }
  const m = measurements;
  const actual =
    "page fit: desktop=" + m.desktop.fits + " (" + m.desktop.scrollWidth + "/" + m.desktop.clientWidth + "), tablet=" + m.tablet.fits +
    " (" + m.tablet.scrollWidth + "/" + m.tablet.clientWidth + "), mobile=" + m.mobile.fits + " (" + m.mobile.scrollWidth + "/" + m.mobile.clientWidth + "); 390 matrix-scroll " +
    m.matrixScroll.clientWidth + "→" + m.matrixScroll.scrollWidth + "px overflowX=" + m.matrixScroll.overflowX + " scrollable=" + m.matrixScroll.scrollable;
  return { pass: ok, actual, measured: measurements };
}

async function checkV2() {
  const handle = await openPage();
  const report = await handle.page.evaluate(() => {
    function parseColor(value) {
      const match = value && value.match(/rgba?\(([^)]+)\)/);
      if (!match) return null;
      const parts = match[1].split(/[ ,\/]+/).filter(Boolean).map(Number);
      return { r: parts[0], g: parts[1], b: parts[2], a: parts.length > 3 ? parts[3] : 1 };
    }
    function luminance(color) {
      const channel = (v) => {
        const n = v / 255;
        return n <= 0.03928 ? n / 12.92 : Math.pow((n + 0.055) / 1.055, 2.4);
      };
      return 0.2126 * channel(color.r) + 0.7152 * channel(color.g) + 0.0722 * channel(color.b);
    }
    function ratio(a, b) {
      const la = luminance(a);
      const lb = luminance(b);
      return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
    }
    function blend(fg, bg) {
      const alpha = fg.a;
      return { r: fg.r * alpha + bg.r * (1 - alpha), g: fg.g * alpha + bg.g * (1 - alpha), b: fg.b * alpha + bg.b * (1 - alpha), a: 1 };
    }
    function effectiveBackground(element) {
      const layers = [];
      let node = element;
      while (node && node.nodeType === 1) {
        const color = parseColor(getComputedStyle(node).backgroundColor);
        if (color && color.a > 0) {
          if (color.a >= 0.999) {
            let background = color;
            for (let i = layers.length - 1; i >= 0; i--) background = blend(layers[i], background);
            return background;
          }
          layers.push(color);
        }
        node = node.parentElement;
      }
      let background = { r: 251, g: 247, b: 239, a: 1 };
      for (let i = layers.length - 1; i >= 0; i--) background = blend(layers[i], background);
      return background;
    }
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    const samples = [];
    const failures = [];
    let node;
    while ((node = walker.nextNode())) {
      const raw = node.nodeValue ?? "";
      if (!raw.trim()) continue;
      const element = node.parentElement;
      if (!element) continue;
      if (element.getClientRects().length === 0) continue;
      const styles = getComputedStyle(element);
      if (styles.visibility === "hidden" || styles.display === "none" || parseFloat(styles.opacity) === 0) continue;
      const fgRaw = parseColor(styles.color);
      if (!fgRaw) continue;
      const background = effectiveBackground(element);
      const foreground = fgRaw.a >= 0.999 ? fgRaw : blend(fgRaw, background);
      const contrast = ratio(foreground, background);
      const fontSize = parseFloat(styles.fontSize);
      const fontWeight = parseInt(styles.fontWeight, 10) || 400;
      const large = fontSize >= 24 || (fontSize >= 18.66 && fontWeight >= 700);
      const need = large ? 3 : 4.5;
      const sample = {
        text: raw.trim().slice(0, 32),
        contrast: Math.round(contrast * 100) / 100,
        fontSize,
        fontWeight,
        need,
        color: styles.color,
        background: "rgb(" + Math.round(background.r) + ", " + Math.round(background.g) + ", " + Math.round(background.b) + ")",
      };
      samples.push(sample);
      if (contrast + 1e-6 < need) failures.push(sample);
    }
    const normal = samples.filter((sample) => sample.need === 4.5);
    return {
      textNodesChecked: samples.length,
      normalTextCount: normal.length,
      minNormalContrast: normal.length ? Math.min(...normal.map((sample) => sample.contrast)) : null,
      failures,
    };
  });
  await closePage(handle);
  return {
    pass: report.failures.length === 0 && report.minNormalContrast !== null && report.minNormalContrast >= 4.5,
    actual: "visible text nodes checked=" + report.textNodesChecked + " (normal " + report.normalTextCount + "), min normal contrast=" + report.minNormalContrast + ":1, failures=" + report.failures.length,
    measured: report,
  };
}

async function checkV3() {
  const handle = await openPage();
  const headings = await handle.page.evaluate(() =>
    [...document.querySelectorAll("h1, h2, h3, h4, h5, h6")].map((element) => ({
      level: Number(element.tagName[1]),
      text: (element.textContent ?? "").trim().slice(0, 36),
    })),
  );
  await closePage(handle);
  const h1Count = headings.filter((heading) => heading.level === 1).length;
  const skips = [];
  for (let i = 1; i < headings.length; i++) {
    if (headings[i].level > headings[i - 1].level + 1) skips.push(headings[i - 1].level + "→" + headings[i].level + " at " + headings[i].text);
  }
  const firstIsH1 = headings.length > 0 && headings[0].level === 1;
  return {
    pass: h1Count === 1 && firstIsH1 && skips.length === 0 && headings.some((heading) => heading.level === 2),
    actual: "h1 count=" + h1Count + ", headings=" + headings.length + ", sequence=" + headings.map((heading) => "h" + heading.level).join("→") + ", skips=" + skips.length,
    measured: { h1Count, firstIsH1, headings, skips },
  };
}

async function tabTo(page, selector) {
  for (let presses = 1; presses <= 120; presses++) {
    await page.keyboard.press("Tab");
    const hit = await page.evaluate((target) => Boolean(document.activeElement && document.activeElement.matches(target)), selector);
    if (hit) return presses;
  }
  return -1;
}

async function checkV4() {
  const handle = await openPage();
  const page = handle.page;
  await page.keyboard.press("Tab");
  const targets = [
    { name: "dish button (Scones)", selector: dishSel("scones") },
    { name: "cell button (Scones × gluten)", selector: cellSel("scones", "gluten") },
  ];
  const details = [];
  let ok = true;
  for (const target of targets) {
    const presses = await tabTo(page, target.selector);
    const info = await page.evaluate((selector) => {
      const element = document.activeElement;
      const styles = element ? getComputedStyle(element) : null;
      return {
        activeMatches: Boolean(element && element.matches(selector)),
        focusVisible: Boolean(element && element.matches(":focus-visible")),
        outlineStyle: styles?.outlineStyle ?? null,
        outlineWidth: styles?.outlineWidth ?? null,
        outlineColor: styles?.outlineColor ?? null,
        boxShadow: styles?.boxShadow ?? null,
        tag: element?.tagName ?? null,
        text: element ? (element.textContent ?? "").trim().slice(0, 32) : null,
      };
    }, target.selector);
    const outlinePx = parseFloat(info.outlineWidth ?? "0");
    const visible = info.activeMatches && info.focusVisible && info.outlineStyle !== "none" && outlinePx >= 2 && info.outlineColor !== "rgb(0, 0, 0, 0)";
    if (!visible) ok = false;
    details.push({ name: target.name, presses, visible, ...info });
  }
  if (fullRun) {
    await page.locator(cellSel("scones", "gluten")).evaluate((element) => element.scrollIntoView({ block: "center" }));
    await page.screenshot({ path: join(screenshotsDir, "07-focus-ring.png") });
  }
  await closePage(handle);
  return {
    pass: ok,
    actual: details.map((detail) => detail.name + ": tab presses=" + detail.presses + ", focus-visible=" + detail.focusVisible + ", outline=" + detail.outlineWidth + " " + detail.outlineStyle + " " + detail.outlineColor).join("; "),
    measured: details,
  };
}

async function checkV5() {
  const handle = await openPage();
  const data = await handle.page.evaluate(() => {
    const cells = [...document.querySelectorAll("[data-cell]")].map((element) => ({
      text: (element.textContent ?? "").trim(),
      pressed: element.getAttribute("aria-pressed"),
      label: element.getAttribute("aria-label") ?? "",
    }));
    const badges = [...document.querySelectorAll("[data-badge]")].map((element) => (element.textContent ?? "").trim());
    return {
      totalCells: cells.length,
      checkCells: cells.filter((cell) => cell.text === "✓").length,
      dashCells: cells.filter((cell) => cell.text === "—").length,
      onPressedAndLabeled: cells.filter((cell) => cell.text === "✓" && cell.pressed === "true" && /，当前：含$/.test(cell.label)).length,
      offPressedAndLabeled: cells.filter((cell) => cell.text === "—" && cell.pressed === "false" && /，当前：不含$/.test(cell.label)).length,
      fullyLabeled: cells.filter((cell) => /^.+ 含 .+，当前：(含|不含)$/.test(cell.label)).length,
      badges,
    };
  });
  await closePage(handle);
  const badgesOk = data.badges.length === 3 && data.badges.every((text) => /^(无麸质|无乳|无坚果)[✓✗]$/.test(text));
  const cellsOk =
    data.totalCells === 48 &&
    data.checkCells === 17 &&
    data.dashCells === 31 &&
    data.onPressedAndLabeled === 17 &&
    data.offPressedAndLabeled === 31 &&
    data.fullyLabeled === 48;
  return {
    pass: badgesOk && cellsOk,
    actual: "cells ✓=" + data.checkCells + " / —=" + data.dashCells + ", aria-pressed+label consistent=" + (data.onPressedAndLabeled + data.offPressedAndLabeled) + "/48, badges=[" + data.badges.join(", ") + "]",
    measured: data,
  };
}

async function checkF1() {
  const handle = await openPage();
  const page = handle.page;
  const rows = await page.locator("tr[data-dish]").count();
  const cols = await page.locator("th[data-allergen-col]").count();
  const cells = await page.locator("[data-cell]").count();
  const state = await stateOf(page);
  if (fullRun) await maybeShot(page, "01-initial-matrix.png", ".matrix-panel");
  await closePage(handle);
  const pass =
    rows === 6 && cols === 8 && cells === 48 &&
    state.total === "17" && state.cols.gluten === "4" && state.cols.milk === "5" &&
    state.detailDish === "Scones" && state.detailContains === "含：gluten、eggs、milk" &&
    state.badges["gluten-free"]?.text === "无麸质✗" && state.badges["gluten-free"]?.pass === "false" &&
    state.badges["dairy-free"]?.text === "无乳✗" && state.badges["dairy-free"]?.pass === "false" &&
    state.badges["nut-free"]?.text === "无坚果✓" && state.badges["nut-free"]?.pass === "true" &&
    state.selected.length === 1 && state.selected[0] === "Scones";
  return {
    pass,
    actual: "grid=" + rows + "×" + cols + " (" + cells + " cells), total=" + state.total + ", gluten=" + state.cols.gluten + ", milk=" + state.cols.milk + ", selected=" + state.selected.join(",") + ", detail=" + state.detailContains + ", badges=" + Object.values(state.badges).map((badge) => badge.text).join(" / "),
    measured: { rows, cols, cells, state },
  };
}

async function checkF2() {
  const handle = await openPage();
  const page = handle.page;
  await page.locator(dishSel("lemon-polenta-cake")).click();
  await page.locator(cellSel("lemon-polenta-cake", "nuts")).click();
  await settle(page);
  const off = await stateOf(page);
  if (fullRun) await maybeShot(page, "02-polenta-nuts-off.png", ".matrix-panel");
  await page.locator(cellSel("lemon-polenta-cake", "nuts")).click();
  await settle(page);
  const back = await stateOf(page);
  await closePage(handle);
  const offOk =
    off.rows["lemon-polenta-cake"] === "2" && off.cols.nuts === "0" && off.total === "16" &&
    off.badges["nut-free"]?.text === "无坚果✓" && off.badges["nut-free"]?.pass === "true";
  const backOk = back.rows["lemon-polenta-cake"] === "3" && back.cols.nuts === "1" && back.total === "17" && back.badges["nut-free"]?.text === "无坚果✗";
  return {
    pass: offOk && backOk,
    actual: "after 1st click: row=" + off.rows["lemon-polenta-cake"] + ", nuts col=" + off.cols.nuts + ", total=" + off.total + ", badge=" + off.badges["nut-free"]?.text + "; after 2nd click: row=" + back.rows["lemon-polenta-cake"] + ", nuts col=" + back.cols.nuts + ", total=" + back.total + ", badge=" + back.badges["nut-free"]?.text,
    measured: { off, back },
  };
}

async function checkF3() {
  const handle = await openPage();
  const page = handle.page;
  await page.locator(dishSel("wild-mushroom-risotto")).click();
  await settle(page);
  const selectedByClick = await stateOf(page);
  await page.locator(dishSel("scones")).focus();
  await page.keyboard.press("Enter");
  await settle(page);
  const afterEnter = await stateOf(page);
  await page.locator(dishSel("wild-mushroom-risotto")).focus();
  await page.keyboard.press("Space");
  await settle(page);
  const afterSpace = await stateOf(page);
  if (fullRun) await maybeShot(page, "03-risotto-selected.png", ".matrix-panel");
  await closePage(handle);
  const risottoOk =
    selectedByClick.detailDish === "Wild Mushroom Risotto" &&
    selectedByClick.detailContains === "含：milk、soya" &&
    selectedByClick.badges["gluten-free"]?.text === "无麸质✓" && selectedByClick.badges["gluten-free"]?.pass === "true" &&
    selectedByClick.badges["dairy-free"]?.text === "无乳✗" && selectedByClick.badges["dairy-free"]?.pass === "false" &&
    selectedByClick.badges["nut-free"]?.text === "无坚果✓" && selectedByClick.badges["nut-free"]?.pass === "true" &&
    selectedByClick.selected.join(",") === "Wild Mushroom Risotto";
  const keyboardOk = afterEnter.detailDish === "Scones" && afterSpace.detailDish === "Wild Mushroom Risotto" && afterSpace.selected.join(",") === "Wild Mushroom Risotto";
  return {
    pass: risottoOk && keyboardOk,
    actual: "Risotto detail=" + selectedByClick.detailContains + ", badges=" + Object.values(selectedByClick.badges).map((badge) => badge.text).join(" / ") + "; Enter→" + afterEnter.detailDish + ", Space→" + afterSpace.detailDish,
    measured: { selectedByClick, afterEnter, afterSpace },
  };
}

async function checkF4() {
  const handle = await openPage();
  const page = handle.page;
  await page.locator('[data-action="export"]').click();
  await page.locator('[data-testid="summary"]').waitFor({ state: "visible" });
  const beforeLines = await summaryLines(page);
  await page.locator(cellSel("scones", "gluten")).click();
  await settle(page);
  const state = await stateOf(page);
  const afterLines = await summaryLines(page);
  if (fullRun) await maybeShot(page, "04-scones-gluten-off-summary.png", ".matrix-panel");
  await closePage(handle);
  const pass =
    beforeLines.length === 6 && beforeLines[0] === "Scones: gluten, eggs, milk" &&
    state.cols.gluten === "3" && state.rows.scones === "2" && state.total === "16" &&
    state.badges["gluten-free"]?.text === "无麸质✓" && state.badges["gluten-free"]?.pass === "true" &&
    state.detailContains === "含：eggs、milk" &&
    afterLines.length === 6 && afterLines[0] === "Scones: eggs, milk";
  return {
    pass,
    actual: "summary before=" + beforeLines[0] + " (" + beforeLines.length + " lines); after unchecking Scones·gluten: gluten col=" + state.cols.gluten + ", Scones row=" + state.rows.scones + ", total=" + state.total + ", badge=" + state.badges["gluten-free"]?.text + ", summary line 1=" + afterLines[0],
    measured: { beforeLines, afterLines, state },
  };
}

async function checkF5() {
  const handle = await openPage();
  const page = handle.page;
  await page.locator(dishSel("lemon-polenta-cake")).click();
  await page.locator(cellSel("lemon-polenta-cake", "nuts")).click();
  await settle(page);
  const storedRaw = await page.evaluate(() => window.localStorage.getItem("allerline-matrix"));
  let storedParsed = null;
  try {
    storedParsed = storedRaw ? JSON.parse(storedRaw) : null;
  } catch {
    storedParsed = null;
  }
  await page.reload({ waitUntil: "domcontentloaded" });
  await page.waitForSelector('html[data-ready="true"]');
  const reloaded = await stateOf(page);
  if (fullRun) await maybeShot(page, "05-after-reload.png", ".matrix-panel");
  await page.locator('[data-action="reset"]').click();
  await settle(page);
  const afterReset = await stateOf(page);
  const storageAfterReset = await page.evaluate(() => window.localStorage.getItem("allerline-matrix"));
  const summaryHiddenAfterReset = await page.locator('[data-testid="summary-wrap"]').evaluate((element) => element.hasAttribute("hidden"));
  if (fullRun) await maybeShot(page, "06-after-reset.png", ".matrix-panel");
  await page.reload({ waitUntil: "domcontentloaded" });
  await page.waitForSelector('html[data-ready="true"]');
  const afterSecondReload = await stateOf(page);
  await closePage(handle);
  const storedOk = storedParsed && storedParsed.version === 1 && storedParsed.selected === "lemon-polenta-cake" && storedParsed.matrix["lemon-polenta-cake"].nuts === false;
  const reloadOk =
    reloaded.total === "16" && reloaded.rows["lemon-polenta-cake"] === "2" && reloaded.cols.nuts === "0" &&
    reloaded.detailDish === "Lemon Polenta Cake" && reloaded.selected.join(",") === "Lemon Polenta Cake" &&
    reloaded.badges["nut-free"]?.text === "无坚果✓";
  const resetOk =
    afterReset.total === "17" && afterReset.detailDish === "Scones" && afterReset.detailContains === "含：gluten、eggs、milk" &&
    afterReset.selected.join(",") === "Scones" && storageAfterReset === null && summaryHiddenAfterReset;
  const secondReloadOk = afterSecondReload.total === "17" && afterSecondReload.detailDish === "Scones" && afterSecondReload.selected.join(",") === "Scones";
  return {
    pass: Boolean(storedOk) && reloadOk && resetOk && secondReloadOk,
    actual: "localStorage key stored=" + Boolean(storedOk) + "; after reload: total=" + reloaded.total + ", selected=" + reloaded.selected.join(",") + ", nuts col=" + reloaded.cols.nuts + "; after reset: total=" + afterReset.total + ", selected=" + afterReset.selected.join(",") + ", key=" + storageAfterReset + ", summary hidden=" + summaryHiddenAfterReset + "; after 2nd reload: total=" + afterSecondReload.total + ", selected=" + afterSecondReload.selected.join(","),
    measured: { stored: storedParsed, reloaded, afterReset, storageAfterReset, summaryHiddenAfterReset, afterSecondReload },
  };
}

function checkQ1() {
  return {
    pass: buildOk,
    actual: "npm run build EXIT=" + buildExit + "; dist/index.html=" + (distIndexOk ? distIndexBytes + " bytes" : "missing") + "; dist files=" + distFiles.length + " (build script runs tsc --noEmit before vite build)",
    measured: { exitCode: buildExit, distIndexExists: distIndexOk, distIndexBytes, distFiles: distFiles.length, outputTail: buildOutput.split("\n").slice(-8) },
  };
}

function checkQ2() {
  if (!testRun) return { pass: false, actual: "tests were not executed", measured: null };
  const missing = requiredAssertions.filter((title) => !testRun.passedTitles.includes(title));
  const pass =
    testRun.exitCode === 0 && testRun.reportFound && testRun.success &&
    testRun.numFailed === 0 && testRun.numPassed === testRun.numTotal && testRun.numTotal >= 11 && missing.length === 0;
  return {
    pass,
    actual: "npm test EXIT=" + testRun.exitCode + "; vitest passed=" + testRun.numPassed + "/" + testRun.numTotal + ", failed=" + testRun.numFailed + ", report=" + testRun.reportFound + "; required assertions found " + (requiredAssertions.length - missing.length) + "/" + requiredAssertions.length + "; failed titles=" + testRun.failedTitles.length,
    measured: { ...testRun, missingAssertions: missing },
  };
}

async function checkQ3() {
  let sequences = 0;
  const consoleErrors = [];
  const pageErrors = [];
  const failedRequests = [];
  for (const [name, width, height] of [["desktop", 1440, 900], ["tablet", 820, 1180], ["mobile", 390, 844]]) {
    const handle = await openPage({ width, height });
    const page = handle.page;
    await page.locator(cellSel("lemon-polenta-cake", "nuts")).click();
    await page.locator(dishSel("wild-mushroom-risotto")).click();
    await page.locator('[data-action="export"]').click();
    await page.locator('[data-testid="summary"]').waitFor({ state: "visible" });
    await page.locator(cellSel("scones", "gluten")).click();
    await page.reload({ waitUntil: "domcontentloaded" });
    await page.waitForSelector('html[data-ready="true"]');
    await page.locator('[data-action="reset"]').click();
    await page.waitForTimeout(80);
    consoleErrors.push(...handle.consoleErrors.map((message) => name + ": " + message));
    pageErrors.push(...handle.pageErrors.map((message) => name + ": " + message));
    failedRequests.push(...handle.requestFailures.map((message) => name + ": " + message));
    sequences += 1;
    await closePage(handle);
  }
  return {
    pass: consoleErrors.length === 0 && pageErrors.length === 0,
    actual: sequences + " viewport sequences (load/toggle/select/export/reload/reset) → console errors=" + consoleErrors.length + ", page errors=" + pageErrors.length + ", failed requests=" + failedRequests.length,
    measured: { sequences, consoleErrors, pageErrors, failedRequests },
  };
}

async function checkQ4() {
  try {
    if (browser) {
      await browser.close();
      browser = null;
    }
  } catch {
    /* browser already closed */
  }
  if (!chromiumPath) return { pass: false, actual: "Lighthouse did not run: no Chromium executable found (set CHROMIUM_PATH)", measured: null };
  if (!buildOk) return { pass: false, actual: "Lighthouse did not run: build unavailable (EXIT=" + buildExit + ")", measured: null };
  if (!baseUrl) {
    try {
      server = await startServer();
      baseUrl = "http://[::1]:" + server.port + "/";
    } catch (err) {
      return { pass: false, actual: "Lighthouse did not run: could not start static server: " + (err?.message ?? String(err)), measured: null };
    }
  }
  const reportPath = join(tmpdir(), "allerline-lighthouse-" + process.pid + ".json");
  if (existsSync(reportPath)) rmSync(reportPath);
  const cli = join(referenceDir, "node_modules", "lighthouse", "cli", "index.js");
  if (!existsSync(cli)) return { pass: false, actual: "Lighthouse did not run: lighthouse CLI not installed (run npm ci in reference/)", measured: null };
  const run = spawnSync(
    process.execPath,
    [cli, baseUrl, "--quiet", "--output=json", "--output-path=" + reportPath, "--only-categories=performance", "--form-factor=mobile", "--throttling-method=simulate", "--chrome-flags=--headless=new --no-first-run --disable-gpu --hide-scrollbars"],
    { cwd: referenceDir, env: { ...process.env, CHROME_PATH: chromiumPath, NO_COLOR: "1" }, encoding: "utf8", timeout: 180000, maxBuffer: 64 * 1024 * 1024 },
  );
  if (!existsSync(reportPath)) return { pass: false, actual: "Lighthouse CLI failed: no report written; EXIT=" + (run.status ?? "null") + " " + (((run.stderr ?? "") + (run.stdout ?? "")).slice(-400)), measured: null };
  let lhr;
  try {
    lhr = JSON.parse(readFileSync(reportPath, "utf8"));
  } catch (err) {
    return { pass: false, actual: "could not parse Lighthouse report: " + (err?.message ?? String(err)), measured: null };
  }
  const audits = lhr.audits ?? {};
  const summary = {
    lighthouseVersion: lhr.lighthouseVersion,
    formFactor: lhr.configSettings?.formFactor,
    throttlingMethod: lhr.configSettings?.throttlingMethod,
    performanceScore: Math.round((lhr.categories?.performance?.score ?? 0) * 100),
    lcpMs: Math.round((audits["largest-contentful-paint"]?.numericValue ?? NaN) * 10) / 10,
    cls: Math.round((audits["cumulative-layout-shift"]?.numericValue ?? NaN) * 1000) / 1000,
    tbtMs: audits["total-blocking-time"]?.numericValue ?? null,
    fcpMs: audits["first-contentful-paint"]?.numericValue ?? null,
    speedIndexMs: audits["speed-index"]?.numericValue ?? null,
    longTasksMs: audits["long-tasks"]?.details?.items?.map((item) => Math.round(item.duration)) ?? null,
  };
  lighthouseResult = { ok: true, summary };
  const s = summary;
  const pass = s.performanceScore >= 90 && s.cls < 0.1 && s.lcpMs < 2500 && s.formFactor === "mobile";
  return {
    pass,
    actual: "Lighthouse " + s.lighthouseVersion + " mobile simulated throttling: performance=" + s.performanceScore + ", LCP=" + s.lcpMs + "ms, CLS=" + s.cls + ", TBT=" + s.tbtMs + "ms, FCP=" + s.fcpMs + "ms, longTasks=[" + (s.longTasksMs ?? []).join(",") + "]",
    measured: s,
  };
}

function checkQ5() {
  const htmlPath = join(distDir, "index.html");
  const html = existsSync(htmlPath) ? readFileSync(htmlPath, "utf8") : "";
  const refs = new Set();
  for (const match of html.matchAll(/<script\b[^>]*\bsrc="([^"]+)"/g)) refs.add(match[1]);
  for (const match of html.matchAll(/<link\b[^>]*\brel="modulepreload"[^>]*\bhref="([^"]+)"/g)) refs.add(match[1]);
  for (const match of html.matchAll(/<link\b[^>]*\bhref="([^"]+)"[^>]*\brel="modulepreload"/g)) refs.add(match[1]);
  const firstScreen = [];
  for (const ref of refs) {
    if (!/\.js(\?|$)/.test(ref)) continue;
    const clean = ref.replace(/^\.?\//, "");
    const file = resolve(distDir, clean);
    if (!existsSync(file)) continue;
    if (firstScreen.some((entry) => entry.file === file)) continue;
    const content = readFileSync(file);
    firstScreen.push({ ref, file: relative(packageRoot, file).replace(/\\/g, "/"), rawBytes: content.length, gzipBytes: gzipSync(content, { level: 9 }).length });
  }
  const firstScreenRaw = firstScreen.reduce((sum, entry) => sum + entry.rawBytes, 0);
  const firstScreenGzip = firstScreen.reduce((sum, entry) => sum + entry.gzipBytes, 0);

  const bannedPackages = ["react", "react-dom", "vue", "svelte", "solid-js", "lit", "lit-html", "lit-element", "preact", "alpinejs", "mithril", "@angular/core", "@builder.io/qwik", "ember-source", "aurelia", "backbone", "hyperapp", "htmx.org", "elm", "marko", "@stencil/core"];
  const pkg = JSON.parse(readFileSync(join(referenceDir, "package.json"), "utf8"));
  const runtimeDeps = Object.keys(pkg.dependencies ?? {});
  const allDeclared = [...runtimeDeps, ...Object.keys(pkg.devDependencies ?? {})];
  const bannedDeclared = allDeclared.filter((name) => bannedPackages.includes(name));

  const runtimeMarkers = {
    react: [/react-dom/, /ReactDOM/, /React\.createElement/, /__REACT_DEVTOOLS/],
    vue: [/__VUE__/, /@vue\/runtime/, /vue-router/, /createApp\(/],
    svelte: [/svelte\/internal/, /__svelte/],
    solid: [/solid-js/, /__SOLID__/],
    lit: [/lit-html/, /lit-element/, /__LIT/],
    preact: [/preact\/hooks/, /__PREACT/],
    alpine: [/Alpine\.start/, /x-data/],
    mithril: [/mithril/],
    angular: [/@angular\/core/, /ng-reflect/],
    qwik: [/@builder\.io\/qwik/, /qwikloader/],
    ember: [/ember-source/, /Ember\.Application/],
    aurelia: [/aurelia/],
    backbone: [/backbone\.js/, /Backbone\.Model/],
    hyperapp: [/hyperapp/],
    htmx: [/htmx\.org/, /hx-get/],
    elm: [/elm-runtime/, /Elm\.Main/],
    marko: [/marko\/src/, /__MARKO/],
    stencil: [/@stencil\/core/, /stencil-runtime/],
  };
  const jsFiles = walkFiles(distDir).filter((file) => file.endsWith(".js"));
  const markerHits = [];
  let scannedBytes = 0;
  for (const file of jsFiles) {
    const content = readFileSync(file, "utf8");
    scannedBytes += content.length;
    for (const [name, patterns] of Object.entries(runtimeMarkers)) {
      for (const pattern of patterns) {
        if (pattern.test(content)) markerHits.push({ file: relative(packageRoot, file).replace(/\\/g, "/"), runtime: name, pattern: String(pattern) });
      }
    }
  }

  const checksItemsOk =
    Array.isArray(allItems) && allItems.length === 15 &&
    allItems.every((item) => typeof item.id === "string" && typeof item.category === "string" && typeof item.condition === "string" && typeof item.command === "string" && typeof item.expected === "string") &&
    allItems.every((item) => item.command.includes("npm run checks -- --id " + item.id));
  const budgetOk = firstScreen.length > 0 && firstScreenGzip <= 45 * 1024;
  const pass = budgetOk && bannedDeclared.length === 0 && markerHits.length === 0 && checksItemsOk;
  return {
    pass,
    actual: "first-screen JS=" + firstScreenGzip + " bytes gzip (" + (Math.round((firstScreenGzip / 1024) * 100) / 100) + " KB) from " + firstScreen.length + " asset(s); runtime deps=" + runtimeDeps.join(",") + "; banned declared=" + bannedDeclared.length + "; dist JS files scanned=" + jsFiles.length + " (" + scannedBytes + " bytes), runtime marker hits=" + markerHits.length + "; checks.json items=" + allItems.length + ", per-item commands=" + allItems.filter((item) => item.command.includes("npm run checks -- --id " + item.id)).length,
    measured: { firstScreen, firstScreenRaw, firstScreenGzip, firstScreenGzipKb: Math.round((firstScreenGzip / 1024) * 100) / 100, budgetBytes: 45 * 1024, runtimeDeps, bannedDeclared, jsFilesScanned: jsFiles.length, markerHits, checksJsonItems: allItems.length, checksItemsOk },
  };
}


/* ---------------- run selected checks ---------------- */

const runners = { V1: checkV1, V2: checkV2, V3: checkV3, V4: checkV4, V5: checkV5, F1: checkF1, F2: checkF2, F3: checkF3, F4: checkF4, F5: checkF5, Q1: checkQ1, Q2: checkQ2, Q3: checkQ3, Q4: checkQ4, Q5: checkQ5 };
const browserError = launchError && !browser ? launchError : "";
const results = [];
for (const id of selectedIds) {
  const item = allItems.find((entry) => entry.id === id);
  let outcome;
  if (browserError && /^[VF]/.test(id) || browserError && id === "Q3") {
    outcome = { pass: false, actual: browserError, measured: null };
  } else {
    try {
      outcome = await runners[id]();
    } catch (err) {
      outcome = { pass: false, actual: "runner error: " + (err?.message ?? String(err)).slice(0, 400), measured: null };
    }
  }
  const record = { id, category: item.category, condition: item.condition, expected: item.expected, status: outcome.pass ? "pass" : "fail", actual: outcome.actual, measured: outcome.measured ?? null };
  results.push(record);
  process.stdout.write((outcome.pass ? "PASS " : "FAIL ") + id + " [" + item.category + "] " + outcome.actual + "\n");
  if (!outcome.pass) process.stdout.write("     expected: " + item.expected + "\n");
}

const passCount = results.filter((record) => record.status === "pass").length;
const failCount = results.length - passCount;
process.stdout.write("SUMMARY pass=" + passCount + " fail=" + failCount + " total=" + results.length + (onlyIds.length ? " (filtered)" : "") + "\n");

if (fullRun) {
  const doc = {
    runner: "rubric/run-checks.mjs",
    rubric: "rubric/checks.json",
    generatedAt: new Date().toISOString(),
    node: process.version,
    platform: process.platform,
    chromium: chromiumLabel(chromiumPath),
    overall: failCount === 0 ? "pass" : "fail",
    passed: passCount,
    failed: failCount,
    total: results.length,
    checks: results,
  };
  writeFileSync(join(evidenceDir, "checks.json"), JSON.stringify(doc, null, 2) + "\n");
  const logText = results.map((record) => (record.status === "pass" ? "PASS " : "FAIL ") + record.id + " [" + record.category + "] " + record.actual).join("\n");
  writeFileSync(join(evidenceDir, "checks.log"), logText + "\nSUMMARY pass=" + passCount + " fail=" + failCount + " total=" + results.length + "\n");
  writeFileSync(join(evidenceDir, "build.log"), "$ npm run build\n" + buildOutput + "\nEXIT=" + buildExit + "\n");
  if (testRun) {
    writeFileSync(
      join(evidenceDir, "test-summary.json"),
      JSON.stringify({ command: "npm test -- --reporter=json", exitCode: testRun.exitCode, total: testRun.numTotal, passed: testRun.numPassed, failed: testRun.numFailed, success: testRun.success, requiredAssertions, passedAssertions: requiredAssertions.filter((title) => testRun.passedTitles.includes(title)), failedTitles: testRun.failedTitles }, null, 2) + "\n",
    );
  }
  if (lighthouseResult?.ok) writeFileSync(join(evidenceDir, "lighthouse-summary.json"), JSON.stringify(lighthouseResult.summary, null, 2) + "\n");
}

/* ---------------- cleanup ---------------- */

try {
  if (browser) await browser.close();
} catch {
  /* ignore */
}
try {
  if (server?.child) server.child.kill();
} catch {
  /* ignore */
}

process.exit(failCount === 0 ? 0 : 1);
