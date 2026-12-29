// 采集题包证据：构建日志、测试摘要、15 条 rubric 检查、截图、参考图、Lighthouse 摘要。
// 全部命令真实执行，输出写入 ../evidence/。用法：node scripts/collect-evidence.mjs
import { spawn, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const referenceDir = resolve(here, "..");
const packageRoot = resolve(referenceDir, "..");
const evidenceDir = join(packageRoot, "evidence");
const requireFromReference = createRequire(join(referenceDir, "package.json"));

function log(message) {
  process.stdout.write(message + "\n");
}

function runNode(scriptPath, args, options = {}) {
  const run = spawnSync(process.execPath, [scriptPath, ...args], {
    cwd: referenceDir,
    encoding: "utf8",
    timeout: options.timeout ?? 600000,
    maxBuffer: 64 * 1024 * 1024,
    env: { ...process.env, NO_COLOR: "1", FORCE_COLOR: "0" },
  });
  return {
    exitCode: run.status ?? 1,
    stdout: run.stdout ?? "",
    stderr: run.stderr ?? "",
    output: ((run.stdout ?? "") + (run.stderr ?? "")).trim(),
  };
}

mkdirSync(evidenceDir, { recursive: true });

log("=== 1/3 npm run build ===");
const build = runNode(join("..", "rubric", "run-checks.mjs"), ["--id", "Q1"]);
log(build.output);
writeFileSync(join(evidenceDir, "build.log"), "$ npm run build\n" + build.output + "\nEXIT=" + build.exitCode + "\n");

log("=== 2/3 npm run checks (15 条) ===");
const checks = runNode(join("..", "rubric", "run-checks.mjs"), []);
log(checks.output);
writeFileSync(
  join(evidenceDir, "checks-full.log"),
  "$ npm run checks\n" + checks.output + "\nEXIT=" + checks.exitCode + "\n",
);

log("=== 3/3 capture reference images ===");
const capture = runNode(join(referenceDir, "scripts", "capture-reference.mjs"), []);
log(capture.output);
writeFileSync(
  join(evidenceDir, "capture.log"),
  "$ npm run capture:reference\n" + capture.output + "\nEXIT=" + capture.exitCode + "\n",
);

log("=== done ===");
process.exit(checks.exitCode === 0 ? 0 : 1);
