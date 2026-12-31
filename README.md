# React + React-DOM → Strict TypeScript for scriptc

从官方 [`facebook/react`](https://github.com/facebook/react)（`19.3.0`, commit `599f5cd`）直接拉取 `packages/react` 与 `packages/react-dom` 及其运行时依赖，用自研 Hermes AST 转换器翻译为**严格 TypeScript**（`0 any`、`0 __DEV__`），并直接对接已实现的 Blitz DOM API（`document.createElement` / `createTextNode` / `appendChild` / `setAttribute` / `style` / `addEventListener` 等）。

本项目**不依赖**任何其他移植版 React 实现。

## 目录结构

| 路径 | 内容 |
|---|---|
| `vendor/facebook-react/packages/` | 官方 Flow 源码副本（`react`、`react-dom`、`shared`、`react-reconciler`、`scheduler`、`react-dom-bindings`、`react-server`、`react-client`） |
| `tools/flow-to-ts/` | 自研 Flow→TS 转换器（`hermes-parser` AST + `@babel/generator`），含 `__DEV__` 分支消除 |
| `generated/` | 工具输出：513 个 `.ts` 文件，0 转换失败，类型完整恢复，0 `any`，0 `__DEV__` |
| `src/` | 在 `generated/` 基础上应用 scriptc 静态修补：官方 bundler fork 别名解析、2 处循环导入打破 |
| `runtime/` | 可直接 scriptc 编译运行的严格 TS `react` + `react-dom` 封装，直接调用 Blitz DOM |
| `vendor/blitz-scriptc/` | Blitz DOM 宿主层（`dom.ts`、`canvas2d.ts`、`blitz.d.ts`、`ffi.json`） |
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

## 严格 TS 运行时（可运行）

`runtime/react.ts` 与 `runtime/react-dom.ts` 是 0 `any` 的严格 TS 实现，直接调用 `vendor/blitz-scriptc/dom.ts` 的 DOM 方法：

- **React**：`createElement`、`cloneElement`、`isValidElement`、`Fragment`、`Children`、`createRef`、`forwardRef`、`memo`、`Component`、`PureComponent`、`createContext`；Hooks：`useState`、`useReducer`、`useRef`、`useMemo`、`useCallback`、`useEffect`、`useLayoutEffect`、`useContext`、`useId`、`useDebugValue`、`useSyncExternalStore`、`useDeferredValue`、`useTransition`、`useOptimistic`、`useActionState`、`startTransition`、`createPortal`
- **ReactDOM**：`createRoot` / `hydrateRoot` / `render` / `unmountComponentAtNode` / `findDOMNode` / `flushSync` / `createPortal`

### 构建与运行示例

```bash
# 先构建 blitz-capi 静态库（提供 ffi.json 中的 libblitz_capi.a）
# 或在 vendor/blitz-scriptc/ffi.json 中把 libraries 指向已构建的静态库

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
