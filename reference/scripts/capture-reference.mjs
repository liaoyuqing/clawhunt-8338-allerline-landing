// Regenerates the three design-input reference images from the built reference site.
// Usage: npm run build && npm run capture:reference
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, readdirSync } from "node:fs";
import { createRequire } from "node:module";
import { basename, dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const referenceDir = resolve(here, "..");
const packageRoot = resolve(referenceDir, "..");
const assetsDir = join(packageRoot, "assets");
const requireFromReference = createRequire(join(referenceDir, "package.json"));
const { chromium } = requireFromReference("playwright-core");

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
  for (const candidate of candidates) if (candidate && existsSync(candidate)) return candidate;
  return chromium.executablePath();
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
      if (!/READY port=/.test(out)) rejectPromise(new Error("static server exited " + code + ": " + err.slice(0, 300)));
    });
  });
}

if (!existsSync(join(referenceDir, "dist", "index.html"))) {
  console.error("dist/index.html missing — run npm run build first.");
  process.exit(1);
}
mkdirSync(assetsDir, { recursive: true });
const server = await startServer();
const baseUrl = "http://[::1]:" + server.port + "/";
const browser = await chromium.launch({ headless: true, executablePath: findChromium(), args: ["--no-first-run", "--disable-gpu", "--hide-scrollbars"] });
try {
  for (const [width, height, file] of [[1440, 900, "reference-1440.png"], [820, 1180, "reference-820.png"], [390, 844, "reference-390.png"]]) {
    const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1, locale: "zh-CN", colorScheme: "light" });
    const page = await context.newPage();
    await page.goto(baseUrl, { waitUntil: "domcontentloaded" });
    await page.waitForSelector('[data-testid="matrix"]');
    await page.waitForSelector('html[data-ready="true"]');
    await page.screenshot({ path: join(assetsDir, file), fullPage: true });
    const size = page.viewportSize();
    console.log("captured " + file + " viewport=" + size.width + "x" + size.height + " fullPage=true");
    await context.close();
  }
} finally {
  await browser.close();
  server.child.kill();
}
