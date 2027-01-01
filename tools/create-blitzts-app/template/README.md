# __PROJECT_NAME__

由 `npm create @blitzts/app` 生成的初始项目：**日常用标准 __BUNDLER__ 语法在浏览器开发，最终以 scriptc 原生编译，全程零 JS 产物**。

## 已预配置

| 文件 | 作用 |
|---|---|
| `__CONFIG_FILE__` | 标准 __BUNDLER__ 配置（`@` alias、`define`、`css.modules`、`source.entry` / `build.rollupOptions.input`） |
| `tsconfig.json` | 浏览器开发严格 TS 配置（`jsx: "__VITE_JSX__"`, `__ENV_TYPES__`） |
| `tsconfig.native.json` | `.native` 生成的严格 TS 校验配置（classic JSX，供 scriptc 使用） |
| `native-stubs.d.ts` | scriptc 原生全局的最小类型声明，供 `native:check` 使用（不含浏览器 DOM lib，避免与 `@blitzts/dom/globals` 冲突；浏览器侧 `typecheck` 仍使用标准 DOM lib） |
| `index.html` | __BUNDLER__ HTML 模板（__HTML_DESC__） |
| `.env` | `__ENV_PREFIX__*` 环境变量，构建时静态内联到 TS |
| `src/main.__ENTRY_EXT__` | 业务组件/模型定义：JSX/TSX（保留 JSX 交 scriptc 降级）、CSS、CSS Modules、`?raw`、`@` alias、`import.meta.env` |
| `src/browser.__ENTRY_EXT__` | `index.html` 引用的挂载入口；浏览器与 native 共用，codemod 自动适配 `@blitzts/dom` 宿主，首次渲染沿用 React 官方异步调度 |
| `.github/workflows/ci.yml` | 浏览器 typecheck + native 严格校验 + 零 JS 断言 |

native 构建复用 `__CONFIG_FILE__` 与 `.env`，但**不调用 __BUNDLER__ 的打包命令**，不产出任何 `.js` 文件。

## 命令

```bash
npm install
npm run dev            # __BUNDLER__ 浏览器开发
npm run typecheck      # 浏览器侧 TS 严格校验
npm run native:check   # 生成 .native/*.ts(x) + APP_CSS / APP_HTML，严格校验，零 JS
npm run native:build   # 在 native:check 基础上执行 scriptc coverage + scriptc build
npm run native:deps    # 依赖包体检：分析每个依赖能否被 ScriptC 直接编译（dry-run，写 deps-report.json）
npm run native:deps:apply  # 一次性就地替换：备份原包、node_modules 里的 JS 换成同构 TS + scriptc.source 标记
```

`native:build` 默认读取 `__FFI_PATH__`（207 个 C ABI bindings，ABI v2）。`@blitzts/dom` 以 `optionalDependencies` 声明四个平台原生库（Linux x64 / macOS arm64+x64 / Windows x64），npm 按当前平台只安装匹配的一个；codemod 自动把其绝对路径写入 `.native/ffi.json` 供 `scriptc` 链接，无需手工配置或本地编译 Rust。

## Web 全局对象（入口自动注入）

`ffi.json` 只能导出 C 函数，无法注入 `window.document` / `window.localStorage` 这类全局对象。codemod 会在生成的 native 入口**最开始**插入 `import "@blitzts/dom/globals";`，由 `@blitzts/dom` 在 `globalThis` 上一次性安装标准 Web 全局：`window`、`document`、`location`、`history`、`localStorage`、`sessionStorage` 以及 DOM 构造器/函数（`MouseEvent`、`getComputedStyle`、`requestAnimationFrame` 等）。所有模块（含未改造的第三方 TS 库）均可直接使用，无需逐文件 import。若脚本使用裸 `localStorage` / `sessionStorage`，codemod 也会按需注入 `@blitzts/dom` 的具名导入以绕开 scriptc 内置全局声明限制；可用 `--no-globals` 关闭入口注入。

若需要显示真实的操作系统窗口，在 native 入口调用 `@blitzts/dom` 的 `showWindow(title?, icon?)`：它创建 winit 窗口并用 softbuffer 持续呈现 Blitz 渲染帧，窗口事件会转发给文档。窗口初始标题与图标对齐 Web 标准，默认取自 `index.html` 的 `<title>` 与 `<link rel="icon">`（本地 PNG/ICO 由 codemod 内联为 `data:` URI；Rsbuild 也支持 `html.title` / `html.favicon`）；运行时修改 `document.title` 或 `<link rel="icon">` 会同步更新窗口。未调用时构建仍为无头离屏模式（适合 CI / 截图导出）。

## 窗口外观（对齐 Web 标准）

| 外观 | 配置来源 | 说明 |
|---|---|---|
| 标题栏背景色 | `<meta name="theme-color" content="#ffffff">` | 支持 `#rgb`、`#rrggbb`、`rgb(r, g, b)`，以及 `media="(prefers-color-scheme: dark)"`；Windows 同步 DWM 标题栏/边框/文字对比色 |
| 明暗主题 | `<meta name="color-scheme" content="light">` 或 CSS `color-scheme` | 同步原生窗口主题（Windows DWM / macOS / GTK） |
| 标题对齐 | 原生标题栏由 OS/WM 决定；自绘时由 CSS `text-align` 决定 | Windows/macOS 原生居左，部分 Linux WM 居中；需要左/中/右完全一致请使用下面的自定义标题栏 |
| 窗口圆角 | 默认启用平台原生圆角 | Windows 11 DWM `DWMWCP_ROUND`、macOS 原生圆角；Linux 由 WM 决定；CSS `border-radius` 控制页面元素圆角，不裁切窗口本身 |

想完全掌控标题栏背景色、标题居左/居中/居右与圆角，用 HTML/CSS 自定义标题栏即可：**只要 CSS 中出现 `app-region: drag`（或元素带 `app-region="drag"` / `data-app-region="drag"`），`showWindow()` 会自动切换为无边框窗口**，标题栏就是一个普通 DOM 元素：

```tsx
import { windowControls } from "@blitzts/dom";

<header className="titlebar" onPointerDown={() => windowControls("drag")}>
  <span>BlitzTS</span>
  <button onClick={() => windowControls("minimize")}>−</button>
  <button onClick={() => windowControls("maximize")}>□</button>
  <button onClick={() => windowControls("close")}>×</button>
</header>
```
```css
.titlebar { app-region: drag; background: #2563eb; color: #fff; text-align: center; }
```
拖拽区只需声明 `app-region: drag`（CSS 或 HTML 属性），窗口按钮/拖拽通过 `@blitzts/dom` 导出的 `windowControls("drag" | "minimize" | "maximize" | "close")` 驱动，无需内联 JS。

## __BUNDLER__ 语法支持

- `import.meta.env.__ENV_PREFIX__*` / `process.env.__ENV_PREFIX__*` → 静态 TS 常量
- `__HMR_API__` → 移除
- `import "./global.css"` → 合并为 `APP_CSS` 字符串常量，经 `init({ html, css })` 注入 Blitz Author stylesheet
- `import styles from "./card.module.css"` → 静态类名映射（`exportLocalsConvention: camelCase` / `localsConvention: camelCase`）
- `import text from "./note.txt?raw"` → 静态字符串常量
- `@` alias / `define` / HTML __HTML_VAR_DESC__ → 直接读取 __BUNDLER__ 配置
