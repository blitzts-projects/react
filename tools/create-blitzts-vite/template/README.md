# __PROJECT_NAME__

由 `npm create @blitzts/vite` 生成的初始项目：**日常用标准 Vite 语法在浏览器开发，最终以 scriptc 原生编译，全程零 JS 产物**。

## 已预配置

| 文件 | 作用 |
|---|---|
| `vite.config.ts` | 标准 Vite 配置（`defineConfig`、`@` alias、`define`、`css.modules`、`build.rollupOptions.input`） |
| `tsconfig.json` | Vite 浏览器开发严格 TS 配置（`jsx: "__VITE_JSX__"`, `vite/client`） |
| `tsconfig.native.json` | `.native` 生成的严格 TS 校验配置（classic JSX，供 scriptc 使用） |
| `native-stubs.d.ts` | `@blitzts/dom` / `@blitzts/react` 的最小类型声明，供 `native:check` 使用 |
| `index.html` | Vite HTML 模板（`%VITE_APP_TITLE%` 替换后作为 `init({ html })` 输入） |
| `.env` | `VITE_*` 环境变量，构建时静态内联到 TS |
| `src/main.__ENTRY_EXT__` | native 入口：JSX/TSX（保留 JSX 交 scriptc 降级）、CSS、CSS Modules、`?raw`、`@` alias、`import.meta.env` |
| `src/browser.__ENTRY_EXT__` | 浏览器入口：只供 Vite dev 渲染，不进入 native 依赖图 |
| `.github/workflows/ci.yml` | 浏览器 typecheck + native 严格校验 + 零 JS 断言 |

native 构建复用 `vite.config.ts` 与 `.env`，但**不调用 `vite build` / Rollup**，不产出任何 `.js` 文件。

## 命令

```bash
npm install
npm run dev            # 浏览器 Vite 开发
npm run typecheck      # 浏览器侧 TS 严格校验
npm run native:check   # 生成 .native/*.ts(x) + APP_CSS / APP_HTML，严格校验，零 JS
npm run native:build   # 在 native:check 基础上执行 scriptc coverage + scriptc build
```

`native:build` 默认使用 `__FFI_PATH__`。若需链接 Blitz C ABI 静态库，请先在 `core` 中构建 `libblitz_capi.a` 并修改该 `ffi.json` 的 `libraries` 字段，或传入 `--ffi <path>`。

## Vite 语法支持

- `import.meta.env.VITE_*` / `import.meta.env.MODE|DEV|PROD|BASE_URL` → 静态 TS 常量
- `import.meta.hot` → 移除
- `import "./global.css"` → 合并为 `APP_CSS` 字符串常量，经 `init({ html, css })` 注入 Blitz Author stylesheet
- `import styles from "./card.module.css"` → 静态类名映射（`localsConvention: camelCase`）
- `import text from "./note.txt?raw"` → 静态字符串常量
- `@` alias / `define` / HTML `%VITE_*%` 占位符 → 直接读取 Vite 配置
