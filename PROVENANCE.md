# 来源与授权说明（PROVENANCE）

本仓库是「B1 Visual Coding · SaaS 落地页 · 专家」评测题包。全部素材、代码与成品均在下表逐项标注来源与授权，**均允许 AI 模型训练与评测，允许改写、翻译、再分发与商用加工**。

## 一、原创内容（本次新造）

| 路径 | 内容 | 作者 | 授权 | 训练/评测 | 改写/再分发 |
| --- | --- | --- | --- | --- | --- |
| `brief/requirement-v1.md` `requirement-v2.md` `requirement-v3.md` | 三版原始需求（结构与文案 / 矩阵交互 / 适配与性能） | 本任务作者 | CC0 1.0 | 允许 | 允许 |
| `assets/copy.json` | 全站可见文案（品牌、区块标题、按钮、说明、徽标文案、图例、页脚） | 本任务作者 | CC0 1.0 | 允许 | 允许 |
| `assets/matrix.json` | 示例菜单与过敏原矩阵数据（6 道菜 × 8 类过敏原）、初始计数 | 本任务作者 | CC0 1.0 | 允许 | 允许 |
| `assets/plans.json` | 3 档示例套餐与价格（Counter £14 / Kitchen £29 / Group £59） | 本任务作者 | CC0 1.0 | 允许 | 允许 |
| `assets/stories.json` | 3 条示例客户评价（虚构店名、角色、城市） | 本任务作者 | CC0 1.0 | 允许 | 允许 |
| `assets/design-tokens.json` | 颜色、字体栈、字号、圆角、间距、断点、对比度与性能预算 | 本任务作者 | CC0 1.0 | 允许 | 允许 |
| `assets/icons/*.svg`（13 个） | 品牌标、3 枚功能图标、8 枚过敏原图标，纯手绘路径 | 本任务作者 | CC0 1.0 | 允许 | 允许 |
| `assets/reference-1440.png` `reference-820.png` `reference-390.png` | 参考成品在三档视口的整页渲染（由 `reference/scripts/capture-reference.mjs` 从本地构建产物截图生成） | 本任务作者 | CC0 1.0 | 允许 | 允许 |
| `reference/src/matrix.ts` | 过敏原领域逻辑纯函数（切换、计数、明细、徽标、摘要、序列化/解析、重置） | 本任务作者 | MIT | 允许 | 允许 |
| `reference/src/app.ts` | 页面渲染与响应式同步（VanJS 状态 + 派生视图 + 单一 DOM 同步绑定） | 本任务作者 | MIT | 允许 | 允许 |
| `reference/src/styles.css` | 全部样式（手写，无 CSS 框架） | 本任务作者 | MIT | 允许 | 允许 |
| `reference/tests/matrix.test.ts` | vitest 单元测试（11 个用例） | 本任务作者 | MIT | 允许 | 允许 |
| `reference/index.html` `reference/public/favicon.svg` `reference/vite.config.ts` `reference/tsconfig.json` `reference/package.json` `reference/package-lock.json` `reference/scripts/serve.mjs` `reference/scripts/capture-reference.mjs` `reference/scripts/collect-evidence.mjs` `reference/scripts/offline-selfcheck.ts` | 参考成品工程文件与离线确定性自检脚本 | 本任务作者 | MIT | 允许 | 允许 |
| `rubric/rubric.md` `rubric/checks.json` `rubric/run-checks.mjs` | 验收 rubric（15 条二元条件）与可执行检查脚本 | 本任务作者 | MIT | 允许 | 允许 |
| `evidence/`（含 `offline-selfcheck.log`） | 真实构建日志、测试摘要、Lighthouse 摘要、15 条检查结果、离线自检输出与 11 张截图 | 本任务作者 | CC0 1.0 | 允许 | 允许 |
| `README.md` `VERIFY.md` `THIRD_PARTY.md` `LICENSE` | 题包说明、验证记录、第三方清单、许可 | 本任务作者 | MIT（正文）/ CC0（数据） | 允许 | 允许 |

## 二、示例数据声明（重要）

- **Allerline 是虚构示例品牌**，不是真实产品；页面内多处标注「示例数据 / 示例价格 / 不构成食品或医疗建议」。
- **6 道菜名、过敏原组合、3 档价格、3 条评价、店名与城市全部为虚构示例**，不对应任何真实餐厅、配方、客户或人物。
- **不含真实生产数据、有效凭证、个人隐私信息**，不含任何第三方无权对外交付的内容。
- 所有字体使用系统字体栈，**未打包、未内嵌、未下载任何第三方字体**；图标为自绘 SVG；页面不请求任何外部资源（CDN、字体、图片、分析脚本一律没有）。

## 三、第三方组件

见 [THIRD_PARTY.md](THIRD_PARTY.md)：仅通过 npm 引入的构建与测试期依赖（`vanjs-core`、`vite`、`typescript`、`vitest`、`playwright-core`、`lighthouse` 及各自传递依赖），逐个列出版本、许可证与官方来源。**仓库内未再分发任何第三方资源文件**；浏览器二进制由 Playwright 在本机缓存提供，不随仓库分发。

## 四、许可证

- 原创代码与文档：MIT（见 [LICENSE](LICENSE)）。
- 原创数据、文案与图形：CC0 1.0（见 [LICENSES/CC0-1.0.txt](LICENSES/CC0-1.0.txt)）。
- 两者都允许：用于 AI 模型训练与评测、改写加工、二次创作、再分发（含商业用途）、嵌入其他项目。