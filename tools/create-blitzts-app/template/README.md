# __PROJECT_NAME__

由 `npm create @blitzts/app` 生成的初始项目：**日常用标准 __BUNDLER__ 语法在浏览器开发，最终以 scriptc 原生编译，全程零 JS 产物**。

## 已预配置

| 文件 | 作用 |
|---|---|
| `__CONFIG_FILE__` | 标准 __BUNDLER__ 配置（`@` alias、`define`、`css.modules`、`source.entry` / `build.rollupOptions.input`） |
| `tsconfig.json` | 浏览器开发严格 TS 配置（`jsx: "__VITE_JSX__"`, `__ENV_TYPES__`） |
| `tsconfig.native.json` | `.native` 生成的严格 TS 校验配置（classic JSX，供 scriptc 使用） |
| `native-stubs.d.ts` | `@blitzts/dom` / `@blitzts/react` 的最小类型声明，供 `native:check` 使用 |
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
```

`native:build` 默认读取 `__FFI_PATH__`（180 个 C ABI bindings，ABI v2）。`@blitzts/dom` 以 `optionalDependencies` 声明四个平台原生库（Linux x64 / macOS arm64+x64 / Windows x64），npm 按当前平台只安装匹配的一个；codemod 自动把其绝对路径写入 `.native/ffi.json` 供 `scriptc` 链接，无需手工配置或本地编译 Rust。

若需要显示真实的操作系统窗口，在 native 入口调用 `@blitzts/dom` 的 `showWindow(title?, icon?)`：它创建 winit 窗口并用 softbuffer 持续呈现 Blitz 渲染帧，窗口事件会转发给文档。窗口初始标题与图标对齐 Web 标准，默认取自 `index.html` 的 `<title>` 与 `<link rel="icon">`（本地 PNG/ICO 由 codemod 内联为 `data:` URI；Rsbuild 也支持 `html.title` / `html.favicon`）；运行时修改 `document.title` 或 `<link rel="icon">` 会同步更新窗口。未调用时构建仍为无头离屏模式（适合 CI / 截图导出）。

## __BUNDLER__ 语法支持

- `import.meta.env.__ENV_PREFIX__*` / `process.env.__ENV_PREFIX__*` → 静态 TS 常量
- `__HMR_API__` → 移除
- `import "./global.css"` → 合并为 `APP_CSS` 字符串常量，经 `init({ html, css })` 注入 Blitz Author stylesheet
- `import styles from "./card.module.css"` → 静态类名映射（`exportLocalsConvention: camelCase` / `localsConvention: camelCase`）
- `import text from "./note.txt?raw"` → 静态字符串常量
- `@` alias / `define` / HTML __HTML_VAR_DESC__ → 直接读取 __BUNDLER__ 配置
