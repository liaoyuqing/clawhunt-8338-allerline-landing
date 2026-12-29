# 验证记录（VERIFY）

题包：Allerline SaaS 落地页 · B1 Visual Coding · SaaS 落地页 · 专家
记录时间：2026-12-30（Asia/Shanghai）
运行环境：Windows 11 · Node v22.22.2 · npm 11.12.1 · Chromium 1259（Playwright 缓存）· Lighthouse 12.8.2 · Vite 6.4.6 · TypeScript 5.9.3 · vitest 3.2.7

## 一、一键复现

```bash
cd reference
npm ci
npm run build      # tsc --noEmit && vite build
npm test           # vitest run
npm start          # 零依赖静态服务器，默认端口 4173（可设 PORT=0）
npm run checks     # 15 条 rubric 全跑，写 ../evidence/
npm run capture:reference   # 重新生成 ../assets/reference-{1440,820,390}.png
```

## 二、逐条实测结果（`npm run checks`，15/15 PASS）

原始输出见 [evidence/checks.log](evidence/checks.log)（stdout 原文）与 [evidence/checks.json](evidence/checks.json)（含每条的 measured 结构化实测值）。

| ID | 结果 | 实测值（节选，完整见 evidence/checks.log） |
| --- | --- | --- |
| V1 | PASS | desktop=true (1440/1440)、tablet=true (820/820)、mobile=true (390/390)；390px 矩阵容器 310→920px，overflowX=auto，scrollable=true |
| V2 | PASS | 可见文本节点 232（普通文本 204），最低对比度 **4.94:1**，failures=0 |
| V3 | PASS | h1 count=1，headings=13，序列 h1→h2→h3→h3→h3→h2→h3→h2→h3→h3→h3→h2→h2，skips=0 |
| V4 | PASS | Tab 达「Scones」菜名按钮（12 次）与「Scones × gluten」单元格（1 次）；focus-visible=true，outline=3px solid rgb(29,78,216) |
| V5 | PASS | ✓=17、—=31；aria-pressed 与「，当前：含/不含」标签一致 48/48；徽标 [无麸质✗, 无乳✗, 无坚果✓] |
| F1 | PASS | grid=6×8（48 cells）、total=17、gluten=4、milk=5、selected=Scones、明细=「含：gluten、eggs、milk」、徽标=「无麸质✗ / 无乳✗ / 无坚果✓」 |
| F2 | PASS | 第 1 次点击后 row=2、nuts col=0、total=16、badge=「无坚果✓」；第 2 次后 row=3、nuts col=1、total=17、badge=「无坚果✗」 |
| F3 | PASS | Risotto 明细=「含：milk、soya」，徽标=「无麸质✓ / 无乳✗ / 无坚果✓」；Enter→Scones、Space→Wild Mushroom Risotto |
| F4 | PASS | 摘要 6 行，首行「Scones: gluten, eggs, milk」；取消 Scones·gluten 后 gluten col=3、Scones row=2、total=16、badge=「无麸质✓」、摘要首行「Scones: eggs, milk」 |
| F5 | PASS | localStorage 键 `allerline-matrix` 已存（version=1、selected=lemon-polenta-cake、nuts=false）；刷新后 total=16、selected=Lemon Polenta Cake、nuts col=0；重置后 total=17、selected=Scones、key=null、summary hidden=true；二次刷新仍 total=17 / Scones |
| Q1 | PASS | `npm run build` EXIT=0；`dist/index.html`=**16800 bytes**（含预渲染静态标记）；dist 文件 4 个 |
| Q2 | PASS | `npm test` EXIT=0；vitest **11 passed / 11 total**，failed=0；六类指定断言 6/6 命中 |
| Q3 | PASS | 3 个视口 × 「加载→切换→选菜→导出→取消→刷新→重置」序列：console errors=0、page errors=0、failed requests=0 |
| Q4 | PASS | Lighthouse 12.8.2 mobile（simulated）：**performance=98**、**LCP=1894.7 ms**、**CLS=0**、TBT=0 ms、FCP=1873.2 ms、SpeedIndex=1873.2 ms |
| Q5 | PASS | 首屏 JS gzip **10171 bytes（9.93 KB）** ≤ 45 KB（46080）；运行期依赖仅 `vanjs-core`；禁用运行时声明 0、dist 标记命中 0；checks.json 15 条，15/15 具备条目命令 |

汇总行：`SUMMARY pass=15 fail=0 total=15`（[evidence/checks.log](evidence/checks.log) 末行）。


## 二之二、离线确定性自检（reviewer 无需网络与浏览器）

**为什么提供**：浏览器与 Lighthouse 类检查依赖本机负载与图形环境；为使任何 reviewer 都能独立复验核心代码路径，参考成品额外提供一个**零依赖、零网络、无需浏览器**的自检脚本。

- 位置：`reference/scripts/offline-selfcheck.ts`（唯一 import 是 `../src/matrix.ts`，而该纯模块**自身没有任何 import**）。
- 运行：`cd reference && node scripts/offline-selfcheck.ts`（Node 22 原生支持类型剥离；Node 20.x 加 `--experimental-strip-types`）。**不需要 `npm ci`、不需要 node_modules、不需要网络。**
- 实测：在仅有 `src/matrix.ts` + `scripts/offline-selfcheck.ts` 两个文件的临时目录中（无 node_modules、无 package.json）运行 → `SUMMARY pass=37 fail=0 total=37`，退出码 0。
- 输出格式：每行 `PASS <id> | expected <…> | actual <…>`，逐条可对照。
- 断言覆盖（37 条）：
  - A 组 初始：总 17、gluten 列 4、milk 列 5、6 行行合计（3/2/4/2/3/3）、48 个单元格；
  - B/C 组 明细与徽标：Scones「含：gluten、eggs、milk」+ 无麸质✗/无乳✗/无坚果✓；Risotto「含：milk、soya」+ 无麸质✓/无乳✗/无坚果✓；
  - D/E 组 切换：Polenta 取消 nuts → 行 2、nuts 列 0、总 16、无坚果✓，再点恢复 17 与无坚果✗；Scones 取消 gluten → gluten 列 3、行 2、总 16、无麸质✓、明细「eggs,milk」；
  - F 组 不可变性：原矩阵未被改（仍 17）、两次切换等价于原矩阵；
  - G 组 摘要：恰 6 行、首行「Scones: gluten, eggs, milk」、取消后首行「Scones: eggs, milk」、末行「Sesame Flatbread: gluten, soya, sesame」；
  - H 组 持久化契约：键名 `allerline-matrix`、version=1、selected、nuts=false、往返一致、非法与缺失输入回退初始；
  - I 组 重置：回 17、selected=scones、明细复原。
- 原始输出存档：`evidence/offline-selfcheck.log`。
- 另有 vitest 套件（`npm test` → 11 passed）覆盖同一批纯函数；两者互为独立通道。

## 三、构建与测试产物

- `npm run build`：EXIT=0；`dist/index.html` 16800 B、`dist/assets/index-*.css` 21.29 kB（gzip 4.86 kB）、`dist/assets/index-*.js` 26.14 kB（gzip 10.18 kB）。原始输出见 [evidence/build.log](evidence/build.log)。
- `npm test`：vitest 3.2.7，`Test Files 1 passed (1)`、`Tests 11 passed (11)`。结构化摘要见 [evidence/test-summary.json](evidence/test-summary.json)（含六类断言标题命中情况）。
- Lighthouse 摘要见 [evidence/lighthouse-summary.json](evidence/lighthouse-summary.json)。
- 截图 11 张见 [evidence/screenshots/](evidence/screenshots/)：
  - `layout-desktop-1440.png` / `layout-tablet-820.png` / `layout-mobile-390.png`：三档整页渲染；
  - `01-initial-matrix.png`：初始矩阵（总 17、Scones 选中、徽标 无麸质✗/无乳✗/无坚果✓）；
  - `02-polenta-nuts-off.png`：Polenta Cake 取消 nuts 后（行 2、nuts 列 0、总 16、无坚果✓）；
  - `03-risotto-selected.png`：选中 Risotto（明细「含：milk、soya」、徽标 无麸质✓/无乳✗/无坚果✓）；
  - `04-scones-gluten-off-summary.png`：取消 Scones gluten 并导出摘要（首行「Scones: eggs, milk」）；
  - `05-after-reload.png`：刷新后仍保持改动；`06-after-reset.png`：重置回初始；
  - `07-focus-ring.png`：单元格 `:focus-visible` 焦点环；`08-mobile-matrix.png`：390px 下矩阵容器内横滚。
- 三张参考图 `assets/reference-1440.png`（510,641 B）、`assets/reference-820.png`（467,448 B）、`assets/reference-390.png`（438,735 B），由 `npm run capture:reference` 从构建产物生成。

## 四、性能方案说明（为什么预渲染）

初版把整页用 VanJS 逐元素建 DOM，首屏存在单个 >1 s 的主线程长任务；改为分块渲染后 Lighthouse 在本机（CPU 负载 46%–91% 波动）仍在 57–81 分之间抖动。最终方案：

1. **构建期预渲染**：`reference/src/template.ts` 是无 DOM 依赖的纯模板模块，`reference/vite.config.ts` 的 `allerline-prerender` 插件在构建时把完整标记注入 `index.html` 的 `#app`（产物 16.8 kB HTML）。首屏因此无需等待 JS。
2. **运行时只做交互**：`reference/src/app.ts` 仅包含 VanJS 状态（matrix / selected / exported）、派生视图（counts / detail / summary）、一条 DOM 同步绑定与事件委托；若页面缺少预渲染标记则用同一套模板在客户端回退渲染。
3. **结果**：首屏 JS gzip 9.93 KB；TBT 降至 0 ms；Lighthouse 移动端性能 98 分（见上表 Q4）。

## 五、与三版需求的对应关系

| 需求 | 参考成品落点 | 证据 |
| --- | --- | --- |
| v1 结构与文案 | Header / Hero / Features / Matrix / Pricing / Stories / CTA / Footer 八段锚点；可见文案全部来自 `assets/copy.json`、`plans.json`、`stories.json` | F1、V3；`assets/*.json` |
| v2 矩阵交互与数据 | `reference/src/matrix.ts` 纯函数（toggleCell / counts / dishDetail / exportSummary / serialize / parse / reset）+ 单元格 aria 契约 + 摘要导出 + `allerline-matrix` 持久化与重置 | F1–F5、Q2 |
| v3 适配 / 无障碍 / 性能 | 三视口无横滚 + 表格容器内横滚 + 首列吸顶；唯一 h1 与层级；对比度 ≥ 4.5:1；:focus-visible 3px；✓/—/aria-label/徽标文字符号；预渲染 + 9.93 KB JS + Lighthouse 98 | V1–V5、Q3–Q5 |

## 六、已知限制（如实说明）

1. **Lighthouse 读数受本机负载影响**：本次记录环境 CPU 负载在 46%–91% 之间波动，同一份构建产物在不同批次实测 performance 在 81–98 之间；最终一次全量实跑为 98 分（Q4），预渲染改造后 TBT 稳定为 0 ms。复现时若机器繁忙，Q4 可能因 FCP/LCP 受限而波动，构建与功能类检查不受影响。
2. **参考成品未接后端**：预约演示按钮只做锚点跳转，无表单提交、无账号、无支付、无数据库；页面对外说明已写明「不收集任何个人信息」。
3. **数据为虚构示例**：Allerline 品牌、6 道菜、过敏原组合、3 档价格、3 条评价与店名均为本题新造并标注示例，不构成真实食品或医疗建议。
4. **测试范围**：单元测试覆盖 `src/matrix.ts` 的纯函数（11 个用例）；DOM 行为由 Playwright 脚本在真实 Chromium 中验证（15 条 rubric），未做跨浏览器（Firefox / WebKit）矩阵测试。
5. **8 枚过敏原图标**（`assets/icons/allergen-*.svg`）已作为素材交付，当前页面未在矩阵表头内使用图标（表头用文字过敏原名 + 列计数，以保证窄屏可读性与对比度），属素材富余而非缺失。