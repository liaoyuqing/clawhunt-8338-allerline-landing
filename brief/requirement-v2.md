# Allerline 落地页 · 需求 v2：过敏原矩阵与可交互摘要

- 委托方：Allerline 创始团队（虚构品牌）
- 执行方：前端设计工程团队
- 日期：2026-12-09
- 版本关系：在 v1 基础上增补 `#matrix` 区块的交互与数据规则；v1 的页面结构、文案、视觉方向不变。v3 再补适配、无障碍与性能预算。

## 背景（为什么改）

v1 的静态版本评审通过。销售同事反馈：只放一张图讲不清产品价值，希望访客在页面上**直接动手编辑示例菜单**，30 秒内体验「单元格 → 行/列计数 → 当前菜品明细 → 导出摘要」的完整闭环。产品团队同时给了确定性的示例数据与规则，便于逐条验收。

## 数据模型（以 assets/matrix.json 为准）

- 8 种过敏原，列顺序固定（不得重排、增删）：
  `gluten`、`eggs`、`milk`、`crustaceans`、`fish`、`soya`、`nuts`、`sesame`。
- 6 道菜，行顺序固定：
  1. `Scones`：含 gluten、eggs、milk
  2. `Tomato & Basil Soup`：含 gluten、milk
  3. `Smoked Haddock Chowder`：含 crustaceans、fish、milk、gluten
  4. `Wild Mushroom Risotto`：含 milk、soya
  5. `Lemon Polenta Cake`：含 eggs、milk、nuts
  6. `Sesame Flatbread`：含 gluten、sesame、soya
- 初始共 17 个「含」格；gluten 列 4、milk 列 5；其余列与行合计见 `matrix.json` 的 `initialCounts`。
- 矩阵是一张 6×8 的布尔表；每个格子可独立切换「含 / 不含」。切换只影响该格，不联动其他格子。

## 矩阵区结构与交互

### 面板组成

1. 面板头：`matrix.panelTitle`（同时作为表格左上角列标题）与 `panelHint`。
2. 当前菜品明细区（`current`）：上方小字 `selectedLabel`，下面是大字菜名、含有的过敏原行、三枚徽标。
3. 操作区：「导出菜单摘要」按钮 + 说明（`exportHint`）；「重置矩阵」按钮 + 说明（`resetHint`）。
4. 表格：可横向滚动的容器（`tableScrollLabel` 说明）+ `<table>`，含 `caption`（`tableCaption`，视觉隐藏但读屏可读）。
   - 表头：左上角为面板标题；8 个过敏原列，每列表头由「过敏原名 + 列计数」组成；最后一列为行合计列（`rowTotalLabel`）。列计数随矩阵实时更新。
   - 每一行：菜名单元格（`<th scope="row">` 内含菜名按钮）、8 个可切换单元格、该行合计（随矩阵更新）。
   - 表尾：`totalLabel`「菜单总计」跨列 + 菜单总计数字，随矩阵实时更新。
5. 图例：`legend` 文案。
6. 摘要区（初始不显示）：点击导出后出现，标题 `summaryLabel`，内容为 6 行纯文本的 `<pre>`（可横向滚动），并随矩阵变化实时更新。

### 交互规则

- **切换单元格**：点击单元格切换含/不含；含 → 显示 `✓`，不含 → 显示 `—`。

  - 单元格是原生 `<button type="button">`，带 `aria-pressed="true|false"`。
  - `aria-label` 形如「`Scones 含 gluten，当前：含`」或「`Scones 含 gluten，当前：不含`」——菜名 + 空格 + "含" + 空格 + 过敏原 + "，当前：" + 含/不含。
  - 点击后立即持久化（见下），不需要「保存」按钮。
- **选中菜品**：点击菜名按钮选中该菜（不改变任何格子）。

  - 菜名按钮是原生 `<button type="button">`，选中时 `aria-pressed="true"`，其余为 `false`；可按 Tab 到达，Enter 或 Space 触发选中。
  - 当前行的视觉与 `aria-pressed` 同步。
- **明细行**：显示「`含：`」+ 当前菜品含有的过敏原，按**列顺序**用中文顿号「、」连接。例：
  - 初始选中 `Scones` → `含：gluten、eggs、milk`。
  - 选中 `Wild Mushroom Risotto` → `含：milk、soya`。
  - 若某菜不含任何过敏原 → 显示 `detailNone`（「不含任何已追踪的过敏原」）。
- **三枚徽标**：`无麸质`、`无乳`、`无坚果`（原文见 `copy.matrix.badgeLabels`）。对当前选中的菜：
  - 不含 `gluten` → `无麸质✓`，含 → `无麸质✗`；
  - 不含 `milk` → `无乳✓`，含 → `无乳✗`；
  - 不含 `nuts` → `无坚果✓`，含 → `无坚果✗`。
  - 徽标文本 = 文案 + 符号（例如 `无坚果✓`），并带布尔状态属性供脚本读取。
  - 初始 Scones：`无麸质✗`、`无乳✗`、`无坚果✓`；Risotto：`无麸质✓`、`无乳✗`、`无坚果✓`。
- **导出菜单摘要**：点击「导出菜单摘要」后显示摘要区（6 行）。每行格式：

  `<Dish Name>: <过敏原>, <过敏原>, ...`

  - 按行顺序（Scones 在首行）；过敏原按列顺序；英文逗号 + 一个空格分隔；某菜不含任何过敏原时写 `none`。
  - 初始首行必须是 `Scones: gluten, eggs, milk`。
  - 摘要已显示后，矩阵或选中菜变化时摘要**实时更新**；点击导出前摘要区不显示。
- **重置矩阵**：点击「重置矩阵」后：矩阵恢复为初始 17 格，选中菜恢复为 `Scones`，摘要区收起，并移除本地保存的键。
- **本地持久化**：
  - 键名固定为 `allerline-matrix`，写入 `localStorage`。
  - 内容为 JSON：`{ "version": 1, "matrix": { <dishId>: { <allergen>: boolean, ... }, ... }, "selected": "<dishId>" }`；至少包含矩阵与选中菜。
  - 每次切换单元格或选中菜品后立即写入；刷新页面时读取并恢复矩阵与选中菜（含明细与徽标）。
  - 键不存在、JSON 非法、版本不符、缺行/缺列/非布尔值或 selected 不是合法菜品时，回退到初始矩阵与 Scones，不抛异常、不在控制台报 error。
  - 「重置矩阵」调用 `localStorage.removeItem("allerline-matrix")`；重置后刷新页面仍是初始状态。

## 领域逻辑要求

过敏原计数、明细、徽标、摘要、序列化/解析与重置必须集中在 `src/matrix.ts` 的**纯函数**中，React/VanJS 层只负责绑定与渲染，便于用 vitest 直接断言：

- `toggleCell(matrix, dishId, allergen)`：返回新矩阵，不修改入参；同一格连续两次切换应回到初始。
- `counts(matrix)`：返回 `{ total, rows, columns }`。
- `dishDetail(matrix, dishId)`：返回菜名、按列序的 `contains`、徽标布尔 `{ glutenFree, dairyFree, nutFree }`。
- `exportSummary(matrix)`：返回 6 行文本（`\n` 连接，末尾不强制换行）。
- `serialize(state)` / `parse(raw)`：往返一致；非法输入回退初始。
- `reset()`：返回初始矩阵与 `selected: "scones"`。

## 验收触点（本版）

- 初始与各操作的数值、文案、徽标以 `rubric/checks.json` 的 F1–F5、Q2 为准。
- 全部交互在浏览器本地完成，不依赖后端、网络、账号或第三方库。
