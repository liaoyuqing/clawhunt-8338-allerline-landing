# 第三方组件清单（THIRD_PARTY）

本题包**不在仓库内再分发任何第三方资源文件**；下列组件均通过 npm 安装（`reference/package.json`），许可证与版权归原作者所有。本清单用于溯源与合规核对。

## 直接依赖（运行期，仅一个）

| 包 | 版本 | 许可证 | 来源 | 用途 | 是否再分发 |
| --- | --- | --- | --- | --- | --- |
| `vanjs-core` | 1.5.5 | MIT | https://www.npmjs.com/package/vanjs-core （上游 https://github.com/vanjs-org/van ） | 参考成品的响应式状态与视图绑定；全站唯一运行期依赖 | 否（npm 安装） |

## 开发依赖（构建 / 测试 / 检查期）

| 包 | 版本 | 许可证 | 来源 | 用途 |
| --- | --- | --- | --- | --- |
| `vite` | 6.4.6 | MIT | https://www.npmjs.com/package/vite | 开发服务器与生产构建 |
| `typescript` | 5.9.3 | Apache-2.0 | https://www.npmjs.com/package/typescript | 类型检查（`tsc --noEmit`） |
| `vitest` | 3.2.7 | MIT | https://www.npmjs.com/package/vitest | 单元测试运行器 |
| `playwright-core` | 1.58.2 | Apache-2.0 | https://www.npmjs.com/package/playwright-core | 驱动 Chromium 做交互与视觉检查（不下载浏览器，浏览器由本机 Playwright 缓存提供） |
| `lighthouse` | 12.8.2 | Apache-2.0 | https://www.npmjs.com/package/lighthouse | 移动端性能审计 |

## 传递依赖

`reference/package-lock.json` 记录了本次实跑安装的完整依赖树与每个包的 `resolved` 地址与 `integrity` 哈希，可逐包复核。安装命令：`npm ci`（Windows / macOS / Linux 通用）。

## 浏览器二进制

- 检查脚本使用 Playwright 浏览器缓存中的 Chromium（由本机 Playwright 安装产生，位于用户缓存目录），**不随本仓库分发**；也可指向系统已安装的 Chrome / Edge（环境变量 `CHROMIUM_PATH`）。
- Lighthouse 使用同一个 `CHROME_PATH` 指向的浏览器。

## 字体

不使用任何第三方字体文件：标题与正文均使用系统字体栈（见 `assets/design-tokens.json` 的 `font` 字段）。

## 素材

页面内所有图标为自绘 SVG（`assets/icons/`），无第三方图标库；参考图为本地构建产物的截图，无第三方图库素材。详见 [PROVENANCE.md](PROVENANCE.md)。
