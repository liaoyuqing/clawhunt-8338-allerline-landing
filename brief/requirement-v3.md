# Allerline 落地页 · 需求 v3：适配、无障碍与性能预算

- 委托方：Allerline 创始团队（虚构品牌）
- 执行方：前端设计工程团队
- 日期：2026-12-14
- 版本关系：在 v1（结构/文案/视觉）与 v2（矩阵交互/明细/摘要/持久化）基础上补齐上线前底线；前两版范围不变。三版共同构成完整需求。

## 背景（为什么改）

v2 演示通过，销售邮件会在手机上打开落地页；同时品牌与法务要求在正式投放前补齐无障碍与性能底线：
- 390px 宽的手机上，宽表格不能把整页撑出横向滚动条；
- 键盘用户与读屏用户要能完成「切换单元格 → 选中菜品 → 导出摘要」全流程；
- 销售列表里打开要快：首屏只需加载很小的脚本，移动端 Lighthouse 性能达到 90 分档；
- 无外部 CDN、无外部字体/图片/脚本请求，避免隐私与可用性风险。

## 适配要求

1. 至少验证三档视口：1440×900（桌面）、820×1180（平板）、390×844（手机）。
2. 三档下**页面自身**都不得出现横向滚动条：`document.documentElement.scrollWidth ≤ clientWidth` 且 `body.scrollWidth ≤ clientWidth`。
3. 390px 下表格不得撑破页面：把它放进一个可横向滚动的容器（`overflow-x: auto`），容器可键盘聚焦、带 `role="region"` 与说明文字；首列（菜名）在容器内滚动时保持可见（position: sticky）。
4. 390px 下：Hero 文案不被裁切、按钮可点按（最小高度 ≥ 44px）、套餐卡纵向堆叠、评价卡纵向堆叠；Header 导航链接在窄屏收起（锚点仍可从 Hero/CTA/Footer 到达）。
5. 820px 下：Hero 单列（或两列但无溢出）、Features/Plans/Stories 自适应换行，不出现卡片被挤出视口。

## 无障碍要求

1. **语义与标题**：`lang="zh-CN"`；恰有一个 `h1`（Hero 主标题）且为页面第一个标题；标题层级 h1 → h2 → h3 不跳级；使用 `header`/`nav`/`main`/`section`/`footer`；页面首个可聚焦元素是「跳到主要内容」skip link，指向 `#main`。
2. **对比度**：所有可见文本与其实际背景的对比度 ≥ 4.5:1；大号文本（≥24px，或 ≥18.66px 且粗体）≥ 3:1。按钮、表头、列/行计数、徽标、页脚与装饰性菜单卡内的可见文字同样适用。焦点环颜色与相邻颜色要能区分。
3. **键盘**：所有可交互元素（导航、按钮、菜名按钮、48 个单元格、滚动容器、导出/重置）可用 Tab 到达；原生 `button` / `a`，不用可点击 div；焦点样式使用 `:focus-visible`，outline 宽度 ≥ 2px（参考实现为 3px solid #1D4ED8 + 2px 白色外环），菜名按钮与单元格聚焦时清晰可见。
4. **不只靠颜色**：含/不含单元格除颜色外必须带符号（`✓` / `—`）、`aria-pressed` 与 `aria-label`；三枚徽标为文字 + 符号（`✓`/`✗`）；选中行同时通过 `aria-pressed` 与行背景/菜名按钮样式区分。
5. **动态反馈**：明细区变化通过 `aria-live="polite"` 播报；选中与摘要更新不打断焦点（不要整表重渲染导致焦点丢失）。
6. **表格语义**：`<table>` + `<caption>`；列头 `<th scope="col">`、行头 `<th scope="row">`；列头含列计数；表尾菜单总计可读。
7. **动效**：尊重 `prefers-reduced-motion: reduce`，禁用过渡/动画。

## 性能与工程要求

1. 技术栈保持：VanJS 1.5.5（`vanjs-core` 1.5.x）+ Vite 6 + TypeScript + 原生 CSS；运行时依赖只能是 `vanjs-core` 一个。
2. 构建链：`npm ci`（Node 22 LTS、npm 11）→ `npm run build`（先 `tsc --noEmit` 类型检查，再 `vite build`）→ 退出码 0 且产出非空 `reference/dist/index.html`。
3. 本地服务：`npm start` 启动零依赖静态服务器提供 `dist/`，默认端口 4173（脚本不依赖任何第三方包；可设 `PORT` 覆盖，`PORT=0` 时由系统分配并输出 `READY port=<n>`）。
4. 单测：`npm test` 运行 vitest，覆盖 `src/matrix.ts` 的六类断言（见 v2 与 rubric Q2），全部通过且失败 0。
5. 体重预算：
   - **首屏 JS**：`dist/index.html` 中 `<script src>` 与 `rel="modulepreload"` 引用的 JS 文件，gzip（level 9）后合计 **≤ 45 KB**（46080 字节）。
   - 构建产物与依赖不得包含这些运行时：react、vue、svelte、solid、lit、preact、alpine、mithril、angular、qwik、ember、aurelia、backbone、hyperapp、htmx、elm、marko、stencil（以 package.json 声明与 dist JS 运行时标记双重扫描，命中 0）。
   - 不加载外部字体、图片、脚本、样式或 CDN；图标用内联 SVG；三张参考图只是设计输入，不打进首屏。
6. Lighthouse（Chromium，`form-factor=mobile`，`throttling-method=simulate`，仅 performance 类别）：**性能得分 ≥ 90、LCP < 2.5 s、CLS < 0.1**。
   - 参考实现把首屏（Header + Hero 文案）同步渲染，其余区块与表格行拆成小批次在 `setTimeout(0)` 宏任务中追加（`html[data-ready="true"]` 标记全部完成），避免一个大于 50ms 的长任务拉高 TBT。实现不必照搬该拆分方式，只要满足预算与功能即可。
7. 三档视口分别执行「加载 → 切换 → 选菜 → 导出 → 取消 → 刷新 → 重置」交互序列后，浏览器 console error 0 条、未捕获页面 error 0 条。
8. **验收脚本**：提供 `rubric/checks.json`（15 条 = 视觉 5 + 功能 5 + 定量 5），每条含 id、category、condition、how、command、expected；在 `reference/` 下 `npm run checks -- --id <ID>` 可单独执行一条并输出 `PASS/FAIL <ID>` 与实测值、退出码 0/1；`npm run checks` 全跑并写证据。
   - 检查脚本需要 Node 22 与可用 Chromium；自动寻找 Playwright 浏览器缓存、Chrome、Edge，也支持环境变量 `CHROMIUM_PATH`。

## 素材、来源与合规要求

- 文案、菜品、过敏原、价格、评价均为本次虚构示例并在页面标注；不得出现真实个人、真实客户、生产数据、账号密码、令牌或他人无权交付的第三方内容。
- 所有文件附来源与授权说明：参考实现代码 MIT；文案、数据、图片、图标 CC0（公有领域贡献）；均允许 AI 模型训练与评测、改写、翻译、再分发与商用加工。
- 第三方依赖（npm 包）列在 `PROVENANCE.md`：名称、版本、许可证与来源；来源可追溯、不包含未授权素材。

## 参考成品与题包交付形态

- 题包根目录（本仓库）包含：
  - `brief/`：需求 v1–v3；
  - `assets/`：参考图 1440/820/390、`design-tokens.json`、`matrix.json`、`plans.json`、`stories.json`、`copy.json`、`icons/`、`reference-system.svg`；
  - `reference/`：可运行参考成品（`index.html`、`src/app.ts`、`src/matrix.ts`、`tests/matrix.test.ts`、`vite.config.ts`、`scripts/serve.mjs`、`scripts/capture-reference.mjs`、`package.json`、`package-lock.json`、`tsconfig.json`）；
  - `rubric/`：`rubric.md`、`checks.json`、`run-checks.mjs`；
  - `evidence/`：真实构建日志、测试摘要、Lighthouse 摘要、15 条检查结果与截图；
  - `README.md`、`VERIFY.md`、`PROVENANCE.md`、`LICENSE`、`LICENSES/`、`THIRD_PARTY.md`。
- 参考成品必须在**干净 clone** 中按 `reference/README` 的步骤可安装、构建、启动、测试、逐条检查；预期输出与证据目录一致。
- 参考成品在 `reference/` 中，与 `brief/` 三版需求逐条对应；任何已知差异写入 `VERIFY.md` 与题包说明。
