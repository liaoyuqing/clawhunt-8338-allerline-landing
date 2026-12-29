# Allerline 题包 · B1 Visual Coding · SaaS 落地页 · 专家

一道完整的「SaaS 落地页 · Visual Coding 网站开发 · 专家」评测题包：**原始需求 + 输入素材 + 参考成品 + 验收 rubric** 四部分齐全，全部放在本仓库。

| 部分 | 目录 | 内容 |
| --- | --- | --- |
| 1. 原始需求 | [brief/](brief/) | `requirement-v1.md`（结构与文案）、`requirement-v2.md`（矩阵交互、明细、徽标、导出、持久化）、`requirement-v3.md`（适配、无障碍、性能预算与交付形态）。三版按时间演进、累积生效。 |
| 2. 输入素材 | [assets/](assets/) | 参考图 `reference-1440.png` / `reference-820.png` / `reference-390.png`、设计令牌 `design-tokens.json`、菜单数据 `matrix.json`、套餐 `plans.json`、评价 `stories.json`、文案 `copy.json`、图标 `icons/`（品牌标 + 3 枚功能图标 + 8 枚过敏原图标）。 |
| 3. 参考成品 | [reference/](reference/) | 可运行完整代码：`index.html`、`src/app.ts`、`src/matrix.ts`、`src/styles.css`、`tests/matrix.test.ts`、`scripts/serve.mjs`、`scripts/capture-reference.mjs`、`vite.config.ts`、`tsconfig.json`、`package.json`、`package-lock.json`。含构建与启动说明。 |
| 4. 验收 rubric | [rubric/](rubric/) | `rubric.md`（人读，15 条二元条件）、`checks.json`（机器可读，15 条含命令与预期）、`run-checks.mjs`（逐条执行的检查脚本）。 |
| 证据 | [evidence/](evidence/) | 真实构建日志、测试摘要、Lighthouse 摘要、15 条检查结果与截图。 |
| 来源与授权 | [PROVENANCE.md](PROVENANCE.md) | 逐文件来源、许可证、训练/评测/改写授权；第三方组件清单见 [THIRD_PARTY.md](THIRD_PARTY.md)。 |

## 题目一句话

给前端工程师一份 SaaS 落地页的真实委托（三轮需求 + 参考图 + 菜单数据），要求交付一个**可运行、可交互、可渲染**的单页落地页：核心是可编辑的 6×8 过敏原矩阵，点格子切换含/不含，行/列/总计数与「无麸质/无乳/无坚果」徽标实时联动，可导出 6 行菜单摘要，本机持久化且可重置。

## 难度来源（不是靠堆长度）

- **多源约束收敛**：文案、套餐、评价、图标、矩阵数据分散在 6 个 JSON/资源文件里，一致性需要人工核对。
- **一处改动、多处派生**：任一单元格变化要同时驱动 8 个列计数、6 个行计数、1 个总计、3 枚徽标、1 段明细、1 份 6 行摘要——派生逻辑必须抽成纯函数才可测。
- **无障碍不是加个 aria 就行**：表格需 `caption`/`scope`，48 个单元格需 `aria-pressed` + 「当前：含/不含」`aria-label`，状态不能只靠颜色，还要有 ✓/— 符号。
- **窄屏与宽表的矛盾**：390px 下页面自身不得横滚，但 6×8 表格必须可横滚且首列吸顶。
- **可判定的性能预算**：首屏 JS gzip ≤ 45 KB、禁用框架运行时 0、移动端 Lighthouse ≥ 90 且 CLS < 0.1。

## 参考成品技术栈

VanJS 1.5.5（`vanjs-core`，运行时唯一依赖）+ Vite 6.4.6 + TypeScript 5.9.3 + 原生 CSS（约 1200 行手写，无框架）。零外部字体/图片/脚本请求，图标全部内联 SVG。

## 快速开始（参考成品）

环境：Node 22 LTS、npm 11；需要 Chromium/Chrome/Edge（脚本会自动寻找 Playwright 浏览器缓存或系统浏览器，也可用 `CHROMIUM_PATH` 指定）。

```bash
cd reference
npm ci
npm run build      # 先 tsc --noEmit 类型检查，再 vite build
npm test           # vitest：11 个用例覆盖 src/matrix.ts
npm start          # 零依赖静态服务器提供 dist/，默认端口 4173
npm run checks     # 跑完 15 条 rubric 检查并写 ../evidence/
npm run checks -- --id F4   # 单独跑一条，输出 PASS/FAIL + 实测值
```

预期输出：

- `npm run build` → 退出码 0，产出 `dist/index.html` 与 `dist/assets/*.{js,css}`。
- `npm test` → `Test Files 1 passed (1)`、`Tests 11 passed (11)`。
- `npm run checks` → `SUMMARY pass=15 fail=0 total=15`（详见 [evidence/checks.log](evidence/checks.log)）。
- `npm start` → 打印 `READY port=4173`（不打印 URL，避免把本机地址写进文档）；设置 `PORT=0` 可让系统分配端口。


## 离线复验（无需网络、无需浏览器、无需 npm install）

领域逻辑集中在零 import 的纯模块 `reference/src/matrix.ts`，reviewer 只需一个 Node 二进制即可独立复验：

```bash
cd reference
node scripts/offline-selfcheck.ts     # Node 22 原生；Node 20.x 加 --experimental-strip-types
```

预期末行：`SUMMARY pass=37 fail=0 total=37`（退出码 0）。每行格式为 `PASS <id> | expected <…> | actual <…>`，37 条断言覆盖初始 17/gluten 4/milk 5、明细与三枚徽标、单格切换后行/列/总计数（16↔17）、切换不改入参、6 行摘要与首行、序列化/解析往返与非法输入回退、重置回 17 与 Scones。该脚本不 import 任何第三方包，**不需要 `npm ci`、不需要 node_modules、不需要网络、不需要浏览器**。

已装依赖时另可用 `npm run selfcheck:offline`（等价）或 `npm run verify`（离线自检 + `tsc --noEmit` + vitest 全套）。原始输出见 [evidence/offline-selfcheck.log](evidence/offline-selfcheck.log)。

## 逐条测试与预期输出

[evidence/checks.log](evidence/checks.log) 是 `npm run checks` 的真实 stdout，每行一条 `PASS <ID> [类别] 实测值`。逐条断言见 [rubric/rubric.md](rubric/rubric.md) 与 [rubric/checks.json](rubric/checks.json)。

## 素材来源与授权

见 [PROVENANCE.md](PROVENANCE.md)：Allerline 品牌、文案、菜品、过敏原、套餐、评价、参考图、图标均为本任务新造（CC0 1.0）；参考实现代码 MIT。两者均明确允许 AI 模型训练与评测、改写、翻译、再分发与商用加工。第三方 npm 依赖逐个列出版本、许可证与来源（[THIRD_PARTY.md](THIRD_PARTY.md)），代码 MIT 不含任何第三方资源。

## 与其他题的区分

本包与同批「B1 Visual Coding」其他子项（SaaS 落地页 8340/8341/8343/8345、企业官网 8346/8347 等）在**品牌、场景、数据与交互组合**上均不重叠：Allerline（菜单过敏原合规，咖啡馆/小餐厅）、VanJS 1.5 架构、6×8 过敏原矩阵「编辑 × 计数 × 明细徽标 × 摘要导出 × 本机持久化」组合，均为首次使用。