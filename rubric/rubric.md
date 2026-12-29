# Allerline SaaS 落地页 · 验收 rubric

- 任务：B1 Visual Coding · SaaS 落地页 · 专家 · Allerline 菜单过敏原合规工具
- 适用对象：`reference/` 参考成品（以及按 `brief/` 三版需求实现的其他提交）
- 条目：15 条二元（是 / 否）条件 = 视觉 5 条（V1–V5）+ 功能 5 条（F1–F5）+ 定量 5 条（Q1–Q5）
- 机器可读版本：[checks.json](checks.json)；完整实跑记录：[evidence/checks.json](../evidence/checks.json) 与 [evidence/checks.log](../evidence/checks.log)


## 离线复验（无需网络、无需浏览器、无需 npm install）

reviewer 若无法运行浏览器检查，可只用 **Node 二进制** 复验全部核心逻辑。参考成品把领域逻辑集中在**零 import 的纯模块** `reference/src/matrix.ts`，因此复验只需要两个文件：

```bash
# 从仓库根目录，只需 Node 22+（Node 20.x 请加 --experimental-strip-types）
cd reference
node scripts/offline-selfcheck.ts
```

预期输出（末行）：

```text
SUMMARY pass=37 fail=0 total=37
```

该脚本逐行打印 `PASS <id> | expected <…> | actual <…>`，覆盖初始 6×8/总 17/gluten 4/milk 5、每行行合计、当前菜明细与三枚徽标、单格切换后行/列/总计数（16 与 17 往返）、切换不改入参、6 行摘要与首行、序列化/解析往返与非法输入回退、重置回 17 与 Scones。退出码 0 = 全部通过。

若已执行过 `npm ci`，也可以用 `npm run selfcheck:offline`（等价命令）或 `npm run verify`（自检 + 类型检查 + vitest 全套）复验。

## 判定方式

1. 进入 `reference/`，执行 `npm ci`。
2. 逐条执行：`npm run checks -- --id <ID>`（把 `<ID>` 换成 V1…Q5）。每条输出一行 `PASS <ID> …` 或 `FAIL <ID> …` 及实测值；也可以 `npm run checks` 一次跑全部 15 条并写入 `evidence/`。
3. 一条达标即记 1 分、不达标记 0 分；15/15 为完全达标。任何一条 `FAIL` 即整体不可交付，按该条实测值定位问题。
4. 检查脚本需要 Node 22 与可用 Chromium；`rubric/run-checks.mjs` 会自动寻找 Playwright 浏览器缓存、Chrome 或 Edge，也可用环境变量 `CHROMIUM_PATH` 指定。

## 视觉（Visual）— 5 条

| ID | 条件（是 / 否） | 检查命令 | 预期输出 |
| --- | --- | --- | --- |
| V1 | 1440×900、820×1180、390×844 三档页面自身无横向滚动条；390px 仅矩阵容器可横向滚动，容器可键盘聚焦并有说明 | `npm run checks -- --id V1` | `PASS V1`，desktop/tablet/mobile 适配均为 True，390px matrix-scroll scrollable=True、overflow-x=auto |
| V2 | 所有可见正文文本对比度 ≥ 4.5:1（大号文本 ≥ 3:1），按钮、表头、计数、徽标、页脚同样达标，失败 0 | `npm run checks -- --id V2` | `PASS V2`，failures=0，min normal contrast ≥ 4.5:1 |
| V3 | 恰有一个 h1 且为第一个标题；标题层级不跳级（h1→h2→h3），至少一个 h2 | `npm run checks -- --id V3` | `PASS V3`，h1 count=1，skips=0 |
| V4 | Tab 可到达菜名按钮与单元格按钮；两者 :focus-visible 焦点环可见（outline 非 none、宽度 ≥ 2px、颜色非透明） | `npm run checks -- --id V4` | `PASS V4`，两个目标 focus-visible=True，outline 为 3px solid |
| V5 | 含/不含与徽标不只靠颜色：单元格同时有 ✓/— 符号、aria-pressed 与「当前：含/不含」aria-label；徽标为文字 + ✓/✗ | `npm run checks -- --id V5` | `PASS V5`，✓=17、—=31、aria 一致 48/48、徽标 3 枚均含文字+符号 |

## 功能（Functional）— 5 条

| ID | 条件（是 / 否） | 检查命令 | 预期输出 |
| --- | --- | --- | --- |
| F1 | 初始 6×8、总 17、gluten 4、milk 5；默认 Scones，明细「含：gluten、eggs、milk」，徽标「无麸质✗ / 无乳✗ / 无坚果✓」 | `npm run checks -- --id F1` | `PASS F1`，grid=6×8，total=17，gluten=4，milk=5，明细与徽标一致 |
| F2 | 选 Polenta Cake 点 nuts：行 2、nuts 列 0、总 16、无坚果✓；再点恢复行 3、列 1、总 17 | `npm run checks -- --id F2` | `PASS F2`，两次点击后的行/列/总计与徽标如上 |
| F3 | 选 Risotto：明细「含：milk、soya」，徽标「无麸质✓ / 无乳✗ / 无坚果✓」；Enter/Space 可选菜 | `npm run checks -- --id F3` | `PASS F3`，Risotto 明细徽标一致，Enter→Scones、Space→Risotto |
| F4 | 导出 6 行摘要，首行「Scones: gluten, eggs, milk」；取消 Scones gluten 后 gluten 列 3、该行 2、总 16、无麸质✓、明细「含：eggs、milk」，摘要首行变「Scones: eggs, milk」 | `npm run checks -- --id F4` | `PASS F4`，前后首行与各项计数如上 |
| F5 | 刷新保持（localStorage 键 `allerline-matrix`）；「重置矩阵」回总 17 与 Scones、清键、隐藏摘要；再刷新仍为初始 | `npm run checks -- --id F5` | `PASS F5`，stored=True；刷新 total=16、selected=Lemon Polenta Cake；重置 total=17、key=null、summary hidden=True |

## 定量（Quantitative）— 5 条

| ID | 条件（是 / 否） | 检查命令 | 预期输出 |
| --- | --- | --- | --- |
| Q1 | `npm run build` 退出 0 且产出非空 `dist/index.html`（先 tsc --noEmit 再 vite build） | `npm run checks -- --id Q1` | `PASS Q1`，EXIT=0，dist/index.html 存在且非空 |
| Q2 | `npm test`（vitest）全过；覆盖 matrix.ts 六类断言：初始 17/4/5、toggleCell 两次往返、Risotto 徽标、exportSummary 6 行与首行、serialize/parse 往返、reset 恢复初始 | `npm run checks -- --id Q2` | `PASS Q2`，EXIT=0，passed=11/11，failed=0，六类断言 6/6 找到 |
| Q3 | 三个视口执行加载→切换→选菜→导出→取消→刷新→重置；控制台 error 0、页面 error 0 | `npm run checks -- --id Q3` | `PASS Q3`，console errors=0、page errors=0 |
| Q4 | Lighthouse（Chromium 移动，simulated throttling）：性能 ≥ 90、CLS < 0.1、LCP < 2.5 s | `npm run checks -- --id Q4` | `PASS Q4`，报告给出 performance、LCP ms、CLS 三项达标值 |
| Q5 | 首屏 JS gzip ≤ 45 KB；运行期依赖仅 vanjs-core；依赖与产物不含禁用框架运行时；checks.json 15 条均可逐条脚本执行并输出 PASS/FAIL 与原因 | `npm run checks -- --id Q5` | `PASS Q5`，首屏 JS gzip ≤ 46080 字节，banned declared=0，marker hits=0，checks.json items=15 |

## 参考成品的实测结果（2026-12-29，Windows，Node 22）

| 条目 | 结果 | 实测摘要 |
| --- | --- | --- |
| V1 | 是 | 三档页面横向溢出 0（1440/1440、820/820、390/390）；390px 矩阵容器 310→920px、overflow-x=auto 可横滚 |
| V2 | 是 | 232 个可见文本节点全部检查，普通文本最低对比度 4.94:1，0 失败 |
| V3 | 是 | 1 个 h1；h1→h2→h3 无跳级 |
| V4 | 是 | Tab 到达菜名按钮与单元格按钮；outline 3px solid |
| V5 | 是 | ✓=17、—=31、48/48 aria 标签一致、3 徽标文字+符号 |
| F1 | 是 | 6×8、48 格、总计 17、gluten 4、milk 5、默认 Scones 与指定明细徽标 |
| F2 | 是 | 16→17 往返，徽标 无坚果✓→无坚果✗ |
| F3 | 是 | Risotto 明细「含：milk、soya」，徽标 ✓/✗/✓；Enter/Space 可选菜 |
| F4 | 是 | 摘要 6 行；取消后首行「Scones: eggs, milk」、列 3、行 2、总 16 |
| F5 | 是 | 键 `allerline-matrix` 持久化与刷新恢复、重置清键回初始 |
| Q1 | 是 | npm run build EXIT=0；dist/index.html 16800 bytes（含构建期预渲染静态标记） |
| Q2 | 是 | vitest 11/11 通过（failed=0），六类断言 6/6 全部存在且通过 |
| Q3 | 是 | 3 个视口交互序列，console error=0、page error=0、failed requests=0 |
| Q4 | 是 | Lighthouse 12.8.2 mobile：performance=98、LCP=1894.7ms、CLS=0、TBT=0ms（精确值见 evidence/lighthouse-summary.json） |
| Q5 | 是 | 首屏 JS gzip 10171 B（9.93 KB）≤ 45 KB；禁用运行时声明 0 / 标记 0；checks.json 15 条可逐条执行 |

> 上表为参考成品的记录摘要；每次实跑请以 `evidence/checks.log` 与 `evidence/checks.json` 的实际输出为准。

## 反向判定（未达标示例）

- 只把含格涂成绿色、去掉 ✓ 与 aria-label → V5 FAIL，V2 也可能因浅色失败。
- 单元格焦点环被全局 reset 去掉、outline: none → V4 FAIL。
- 摘要写成 5 行或分隔符用中文顿号 → F4 FAIL（Q2 的 exportSummary 断言同步 FAIL）。
- 刷新后矩阵发光回到初始、localStorage 键名不同 → F5 FAIL。
- 引入 React/Vue 或外部图标库、首屏 JS 超 45 KB → Q5 FAIL（运行时也会让 Q3 外部请求失败）。
- 390px 下表格撑破页面且未放进可横滚容器 → V1 FAIL。