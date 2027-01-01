# React + React-DOM → Strict TypeScript for scriptc

从官方 [`facebook/react`](https://github.com/facebook/react)（`19.3.0`, commit `599f5cd`）直接拉取 `packages/react` 与 `packages/react-dom` 及其运行时依赖，用自研 Hermes AST 转换器翻译为**严格 TypeScript**（`0 any`、`0 __DEV__`），并直接对接已实现的 Blitz DOM API（`document.createElement` / `createTextNode` / `appendChild` / `setAttribute` / `style` / `addEventListener` 等）。

本项目**不依赖**任何其他移植版 React 实现。

## 目录结构

| 路径 | 内容 |
|---|---|
| `vendor/facebook-react/packages/` | 官方 Flow 源码副本（**gitignored**，由发布 CLI 自动拉取；仅用 `react`、`react-dom` 及运行时依赖包） |
| `tools/flow-to-ts/` | 自研 Flow→TS 转换器（`hermes-parser` AST + `@babel/generator`），含 `__DEV__` 分支消除 |
| `tools/publish/cli.mjs` | 双包 `@blitzts/react` / `@blitzts/react-dom` 原生 TS 发布 CLI：Flow→TS、`.ts` 入口重写、严格校验、`npm publish` |
| `tools/vite-native-codemod/` | Vite 配置驱动的 TS 7.1 原生构建器：复用 Vite 配置，TS/TSX→TS（保留 JSX），零 JS 产物 |
| `tools/create-blitzts-app/` | `@blitzts/create-app` 脚手架：创建已配好 tsconfig / Vite / Rsbuild / CSS / CI 的初始项目 |
| `dist/npm/react/`、`dist/npm/react-dom/` | 发布 CLI 生成的两个可发布 npm 包目录（**gitignored**） |
| `generated/` | 工具输出：513 个 `.ts` 文件，0 转换失败，类型完整恢复，0 `any`，0 `__DEV__` |
| `src/` | 在 `generated/` 基础上应用 scriptc 静态修补：官方 bundler fork 别名解析、2 处循环导入打破 |
| `runtime/` | 可直接 scriptc 编译运行的严格 TS `react` + `react-dom` 封装，直接调用 Blitz DOM |
| `vendor/blitz-scriptc/` | Blitz DOM 宿主层，与 `core/blitz-capi/examples/scriptc-app/` 同步；用 `scripts/verify-vendor-dom.sh` 校验 ABI 一致性 |
| `examples/counter.ts` | 端到端示例：JSX 等价写法、Hooks、事件、状态更新、PNG 渲染 |

## Flow → TS 转换工具

```bash
npm install --allow-remote=all
npm run convert       # tools/flow-to-ts/cli.mjs
node scripts/postprocess.mjs
```

转换器特性：
- 使用 React 官方同款 `hermes-parser@0.36.1` 解析 Flow，映射到 Babel TypeScript AST 后输出，**恢复类型而非剥离类型**
- `AnyTypeAnnotation` / `MixedTypeAnnotation` → `unknown`（不产生 `any`）
- Flow 特有类型全量映射：`?T` → `T | null | undefined`、`$Keys<T>` → `keyof T`、`$ReadOnly<T>`、`$Shape<T>`、`TypeCastExpression` → `as`、函数类型、对象类型、索引签名、泛型、opaque 类型、declare 声明等
- 删除全部 `__DEV__` 条件分支与 `__DEV__` 表达式（生产构建语义）

## 发布到 NPM（原生 TS，不编译）

发布 CLI 生成**两个独立 npm 包**，与官方 `react` / `react-dom` 的分包方式一致；全部为原生 `.ts`（0 编译、0 `.js`、0 `any`、0 `__DEV__`）：

```text
@blitzts/react                  -> ./index.ts                 (React 核心)
@blitzts/react/jsx-runtime      -> ./jsx-runtime.ts
@blitzts/react/shared/*         -> ./shared/*                 (共享内部依赖)

@blitzts/react-dom              -> ./index.ts                 (ReactDOM)
@blitzts/react-dom/client       -> ./client.ts
@blitzts/react-dom/server       -> ./server.node.ts 等
@blitzts/react-dom/scheduler/*  -> ./scheduler/*              (DOM 侧内部依赖)
```

`@blitzts/react-dom` 的 `dependencies` 声明 `@blitzts/react`，并且通过同级相对路径 `../react/...` 引用 React 核心与 `shared`：既保证只有一个 React 运行时实例，也让 scriptc 能在无 npm 裸包名解析的情况下把整张模块图静态编译。

```bash
# 1. 生成两个包并做严格校验（不发布）；上游源码缺失时自动拉取 pinned commit
node tools/publish/cli.mjs

# 2. 预览 tarball 文件清单
node tools/publish/cli.mjs --pack

# 3. 按依赖顺序发布两个包到 npm（@blitzts scope 为公共包）
node tools/publish/cli.mjs --scope @blitzts --access public --publish --yes
```

常用选项：`--version <ver>`、`--tag <tag>`、`--access public|restricted`、`--registry <url>`、`--cleanup <pkg,pkg>`（发布前撤销指定包）、`--sync`（强制重新拉取官方提交 `599f5cd`）、`--no-verify`。

产物包：
- 只包含 `.ts` 源码 + `package.json` + `LICENSE` + `README.md`，**0 个 `.js` 文件**；
- `main` / `types` / `exports` 全部指向 `.ts`，`exports` 对齐官方 `react` 与 `react-dom` 的子路径；
- 相对导入自动补 `.ts` 扩展名，跨包引用重写为同级相对 `.ts` 路径；
- 发布前校验：`0 any`、`0 __DEV__`、`0 .js`、所有相对导入与 `exports`/`main` 目标全部存在；
- 应用 3 处 scriptc 静态修补（官方 bundler alias `ReactFiberConfig.dom`、静态 `ReactSharedInternals` / `ReactDOMSharedInternals`）。

## 严格 TS 运行时（可运行）

`runtime/react.ts` 与 `runtime/react-dom.ts` 是 0 `any` 的严格 TS 实现，直接调用 `vendor/blitz-scriptc/dom.ts` 的 DOM 方法：

- **React**：`createElement`、`cloneElement`、`isValidElement`、`Fragment`、`Children`、`createRef`、`forwardRef`、`memo`、`Component`、`PureComponent`、`createContext`；Hooks：`useState`、`useReducer`、`useRef`、`useMemo`、`useCallback`、`useEffect`、`useLayoutEffect`、`useContext`、`useId`、`useDebugValue`、`useSyncExternalStore`、`useDeferredValue`、`useTransition`、`useOptimistic`、`useActionState`、`startTransition`、`createPortal`
- **ReactDOM**：`createRoot` / `hydrateRoot` / `render` / `unmountComponentAtNode` / `findDOMNode` / `flushSync` / `createPortal`

### 构建与运行示例

```bash
# Linux x64 可直接 npm install @blitzts/dom（自动带入 @blitzts/blitz-capi-linux-x64 的 libblitz_capi.so）
# 或在 vendor/blitz-scriptc/ffi.json 中把 libraries 指向已构建的 libblitz_capi.so / .a

SC=scriptc
$SC coverage examples/counter.ts --fail-on=blockers
$SC build examples/counter.ts --ffi vendor/blitz-scriptc/ffi.json -o /tmp/react-counter
/tmp/react-counter
```

验证结果：

- `scriptc coverage examples/counter.ts --fail-on=blockers`：**1286/1286 语句 100% 静态编译**，0 error blocker
- 示例输出：`Count = 0` → 点击 `Increment` → `Count = 1`，并渲染 `/workspace/blitz-dashboards/react-counter.png`

## 官方源码静态化进度

`generated/` 与 `src/` 保存了官方 `react` + `react-dom` 全量 513 文件的精确严格 TS 翻译（0 `any`、0 `__DEV__`、SC1016 循环导入 0）。以 `src/react-dom/client.ts` 为入口的 `scriptc coverage --fail-on=blockers` 当前仍有约 2746 处 `SC0001` 类型错误，来源于官方 Flow `any` 与浏览器中隐式 `unknown` 的逐处类型收窄（`react-reconciler` 约 2100 处、`react-dom-bindings` 约 950 处）；这部分静态化改造仍在进行中，因此**当前可直接运行的是 `runtime/` 封装层**。

## 验证 `any` / `__DEV__` 清零

```bash
grep -rnE "(: any\b|<any>|as any\b|Array<any>|any\[\])" generated/ src/ runtime/ examples/ || echo "0 any"
grep -rn "__DEV__" generated/ src/ runtime/ examples/ | wc -l
```

## Vite / Rsbuild 语法初始项目脚手架

`tools/create-blitzts-app`（`@blitzts/create-app`）按 `npm create vite` 的用法创建初始项目，源码为标准 Vite 或 Rsbuild 语法，且已预配置好浏览器开发与 native 构建两套 tsconfig、构建配置、CSS/CSS Modules、HTML 模板、`.env`、`native-stubs.d.ts`、CI：

```bash
# 仓库内直接创建（--codemod 指向本地工具链）
node tools/create-blitzts-app/cli.mjs my-app \
  --codemod tools/vite-native-codemod/cli.mjs
# Rsbuild 项目
node tools/create-blitzts-app/cli.mjs my-rsbuild-app \
  --bundler rsbuild --codemod tools/vite-native-codemod/cli.mjs
# 可选参数 --bundler vite|rsbuild --template react|vanilla --name <pkg> --ffi <path> --install

# 发布后与 Vite 同款命令
npm create @blitzts/app@latest my-app -- --bundler rsbuild --template react
```

生成项目自带脚本：

| 脚本 | 行为 |
|---|---|
| `npm run dev` | 标准 Vite / Rsbuild 浏览器开发（`index.html` → `src/browser.tsx` 渲染 `App`） |
| `npm run typecheck` | 浏览器侧严格 TS（`tsconfig.json`，`jsx: react-jsx` + `vite/client` / `@rsbuild/core/types`） |
| `npm run native:check` | 复用 `vite.config.ts` / `rsbuild.config.ts` 生成 `.native/*.ts(x)` + `APP_CSS` / `APP_HTML`，严格 TS 校验，**零 JS 产物** |
| `npm run native:build` | 在 `native:check` 基础上调用 `scriptc coverage` + `scriptc build --ffi --strip`，默认打包为自解压可执行单文件（首次运行解压到内容寻址缓存并 `execv` 替换；`--no-self-extract` 可输出普通 stripped ELF） |

native 构建直接解析 `index.html` 的 `<script type="module" src="/src/browser.tsx">`，复用浏览器挂载入口作为 native 入口；codemod 仅将裸 `document` 绑定到 `@blitzts/dom`，不注入 `flushSync`、不改写 React 的调度链——首次渲染与后续状态更新都走 React 官方的「microtask → Scheduler → render」异步调度。`build.rollupOptions.input`（Vite）/ `source.entry`（Rsbuild）指定的 `src/main.tsx` 作为业务组件/模型定义被依赖图纳入；浏览器源码零改动，native 构建全程不调用 `vite build` / `rsbuild build` / Rollup。

### Rsbuild 适配要点

native 构建器通过 `@rsbuild/core` 的 `loadConfig` / `loadEnv` 读取 `rsbuild.config.*`（`--bundler auto` 自动识别），**不执行任何打包**；映射关系：

| Rsbuild 配置 | native 构建消费方式 |
|---|---|
| `source.entry` | native TS/TSX 依赖图入口 |
| `loadEnv().publicVars`、`source.define` | `import.meta.env.PUBLIC_*` / `process.env.PUBLIC_*` → 静态 TS 字面量 |
| `resolve.alias` / `source.alias` | 重写相对导入与 `@/*` |
| `html.template` / `html.title` / `html.templateParameters` | EJS `<%= mountId %>` 等替换、剥离 `<script>` → `APP_HTML` |
| `output.cssModules`、`*.module.css`、`.css?raw` | 静态类名映射 + `APP_CSS` |
| `import.meta.webpackHot` / `module.hot` | HMR 守卫移除 |

### 发布

`@blitzts/create-app` 与 `@blitzts/vite-native-codemod` 通过 `publish-scaffold.yml` 按顺序发布（使用仓库 secret `NPM_TOKEN`）：

```bash
gh workflow run publish-scaffold.yml -f version=0.1.1
```

## `@blitzts/react-router`：Web 语义 SPA 路由

基于 `react-router@8.5.5` 官方 TypeScript 源码裁剪、静态收紧，适配 `@blitzts/dom` 的 Web 语义 `window.location` / `window.history`，以未编译 `.ts`/`.tsx` 源码包形式发布（`scriptc: { source: true }`，零 JS）：

```bash
node tools/publish/react-router-cli.mjs
node tools/publish/react-router-cli.mjs --pack
./tools/vite-native-codemod/node_modules/.bin/tsc -p .rr-tsconfig.json
```

生成包 `dist/npm/react-router` 共 19 个原生 TS/TSX 文件，`0 any`、`0 __DEV__`，相对导入全部带显式 `.ts`/`.tsx` 扩展名，TypeScript 5.9 与 7.1 严格校验均 0 错误。CI 已接入生成、tarball 预览与严格类型校验。

覆盖的 SPA 声明式 API：

| 分类 | API |
|---|---|
| 路由容器 | `BrowserRouter`、`HashRouter`、`Routes`、`Route`、`Outlet`、`Router`、`MemoryRouter`、`Navigate` |
| 链接 | `Link`、`NavLink`、`useLinkClickHandler` |
| Hooks | `useLocation`、`useNavigate`、`useParams`、`useSearchParams`、`useResolvedPath`、`useHref`、`useMatch`、`useRoutes`、`useBeforeUnload`、`useInRouterContext`、`useNavigationType` |
| 工具 | `createPath`、`parsePath`、`matchPath`、`matchRoutes`、`generatePath`、`resolvePath`、`createSearchParams`、`NavigationType` |

scriptc 适配层（未改上游裁剪源码，全部由 `tools/publish/react-router-cli.mjs` 确定性注入）：

- `web-url.ts`：纯 TS `URL` / `URLSearchParams` / `Headers` / `Response`。scriptc 是 AOT 静态编译器，裸标识符不查 `globalThis`，因此 React Router 源码中的 `new URL(...)`、`new URLSearchParams(...)` 必须显式导入；URL 解析直接复用 `@blitzts/dom` 导出的 `parseUrl`，percent 编解码也用纯字符运算实现，无宿主全局依赖。
- `isBrowser()` 动态化：避免模块顶层求值在 `init()` 前冻结浏览器检测结果。
- Blitz DOM 类型桥接：`BlitzWindow.document`、`BlitzDocument.querySelector`、`BlitzEvent` 与 `history.state` 的局部类型收窄，同时保留 React Router 公开的 `BeforeUnloadEvent` 回调签名。
- 示例：`examples/react-router.tsx`（`BrowserRouter` + `Routes` + `Link` + `NavLink` + `useParams` + `useSearchParams` + `useNavigate` + `history.back()`），已纳入 `.rr-tsconfig.json` 严格类型校验。

### scriptc 0.6.1 原生端到端实测

使用同 rev Blitz `c3884a0` 编译的 `libblitz_capi.a`（162 个 C ABI 绑定）与 scriptc 0.6.1，对 `examples/react-router.tsx` 执行 `coverage` / `build` 并运行原生二进制：

- coverage：**15681 条语句中 15677 条静态编译（99%）**，0 blockers，27 个 checked-dynamic slots。
- 原生输出：

```text
initial: http://localhost/ Home
after link click: http://localhost/users/42?tab=posts User 42/users/42?tab=postspostsSettingsHome
after back: http://localhost/ Home
```

为通过 scriptc 的静态布局与运行时检查，额外落地以下适配（均由生成器确定性注入）：

- `ReactChildren.forEachChildren`：用递归数组遍历替换 `mapChildren`，绕开 scriptc 对嵌套数组 children 的槽推断限制。
- `ReactStartTransition.ts`：把 thenable cast 移入 `typeof returnValue === "object" && returnValue !== null` 分支，避免 `undefined` 进入 object 槽。
- 保持 React / React DOM 官方异步调度，只做类型层适配：`ReactFiberConfig.ts` 在 `HostConfig` 接口补 `scheduleMicrotask?: (fn: () => void) => void` 并委托给宿主配置（回退 `queueMicrotask`），`Scheduler.ts` 的 `schedulePerformWorkUntilDeadline` 保留官方 `setImmediate` / `setTimeout` 分支；`scriptc 0.6.1` 的 `scr_loop_run` 会在入口返回后 drain microtask 与 timer，因此无需同步化任何调度入口。`dom-adapter/host-config.ts` 的 `resolveUpdatePriority()` 对齐 React DOM：无事件上下文时返回 `DefaultEventPriority`（16）而不是 `NoEventPriority`（0），避免 `requestUpdateLane()` 算出 `NoLane` 使 `createRoot().render()` 的更新被静默丢弃。
- `createLocation` / `push` / `replace`：字段级 narrow 构造完整 `Location`，避免对象展开被推断成只含 `pathname/search/hash` 的三字段布局，也避免把 `Path` 直接 cast 为带 `key` 的 `Location`。
- `createRoutesFromChildren` 的 `invariant` 文案：避免在 `element.type` 为函数组件时做 function→object cast。
- `SyntheticEvent.preventDefault` / `stopPropagation` 与 `@blitzts/dom` 的 `BlitzEvent` 对应字段改为实例函数字段，避免 scriptc 将接口方法调用静态绑定到 `BlitzEvent.prototype`。

发布前需先发布带 `BlitzWindow.document` / `querySelector` / `parseUrl` 与静态布局 `BlitzEvent` 的 `@blitzts/dom@0.1.2`，再发布 `@blitzts/react-router@0.1.0`：

```bash
gh workflow run publish.yml -f version=0.1.2            # core 仓库，发布 @blitzts/dom
gh workflow run publish-react-router.yml -f version=0.1.0  # react 仓库，发布 @blitzts/react-router
```
