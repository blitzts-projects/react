#!/usr/bin/env node
/**
 * Generates the @blitzts/react npm package from the verified, statically
 * compilable React TS core in vendor/react-ts (191 files, 0 `any`, 0 blockers).
 *
 * Rewrites the virtual single-tree module specifiers (`shared/...`, `react/...`,
 * `scheduler/...`, `react-reconciler/...`) into sibling-relative paths and ships
 * uncompiled `.ts` sources with `"scriptc": { "source": true }`.
 *
 * Usage:
 *   node tools/publish/react-core-cli.mjs
 *   node tools/publish/react-core-cli.mjs --pack
 *   node tools/publish/react-core-cli.mjs --scope @blitzts --version 19.3.7 --publish --yes
 */
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import ts from "typescript";
import { applyUnifiedPatch } from "./apply-patch.mjs";

const ROOT = path.resolve(import.meta.dirname, "../..");
const SRC = path.join(ROOT, "vendor/react-ts");
const OUT = path.join(ROOT, "dist/npm/react-core");
const PATCH_DIR = path.join(import.meta.dirname, "tightening");
const SOURCE_PACKAGES = ["react", "shared", "scheduler", "react-reconciler"];
const EXCLUDE_RE = [
  /^react-reconciler\/src\/forks\/ReactFiberConfig\.(art|dom|fabric|markup|noop|test)\.ts$/,
  /^react\/src\/ReactServer.*\.ts$/,
  /^react\/src\/ReactCacheServer\.ts$/,
  /^react\/src\/ReactLedgers\.ts$/,
  /^react\/src\/ReactTaint\.ts$/,
  /^scheduler\/src\/forks\/Scheduler(Mock|Native|PostTask)\.ts$/,
  /^scheduler\/src\/forks\/SchedulerFeatureFlags\.www\.ts$/,
  /^shared\/forks\/ReactFeatureFlags\.readonly\.ts$/,
  /^shared\/DefaultPrepareStackTraceV8\.ts$/,
  /^shared\/forks\/DefaultPrepareStackTrace\./,
  /^shared\/ReactComponentInfoStack\.ts$/,
  /^shared\/ReactDOMFragmentRefShared\.ts$/,
  /^shared\/ReactIODescription\.ts$/,
  /^shared\/ReactSerializationErrors\.ts$/,
  /^shared\/binaryToComparableString\.ts$/,
  /^shared\/forks\/ReactFeatureFlags\.(experimental|native-fb|native-oss|test-renderer|www)/,
];
const IMPORT_RE = /(\bfrom\s*|\bimport\s*|\bimport\s*\()(["'])([^"']+)\2/g;

function parseArgs(argv) {
  const args = { scope: "@blitzts", version: "19.3.16", tag: "latest", registry: "", access: "public", publish: false, pack: false, yes: false };
  const flags = new Set(["publish", "pack", "yes"]);
  for (let i = 2; i < argv.length; i++) {
    const raw = argv[i];
    if (!raw.startsWith("--")) continue;
    const key = raw.slice(2);
    if (flags.has(key)) args[key] = true;
    else if (i + 1 < argv.length) args[key] = argv[++i];
    else throw new Error(`Missing value for --${key}`);
  }
  return args;
}

function collectTs(dir, rel = "", out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, e.name);
    const r = rel ? `${rel}/${e.name}` : e.name;
    if (e.isDirectory()) collectTs(full, r, out);
    else if (e.name.endsWith(".ts")) out.push(r);
  }
  return out;
}

/** Build a self-contained module exporting every Flow builtin global type/value. */
function buildGlobals() {
  // Merge the Console.timeStamp augmentation into the real global Console;
  // a module-scoped `export interface Console` does not widen `console`.
  const src = fs.readFileSync(path.join(SRC, "globals.d.ts"), "utf8")
    .replace(/interface Console \{[\s\S]*?\}\n/, "");
  const lines = [];
  let inModule = false;
  for (const line of src.split("\n")) {
    if (/^declare module\s+["']/.test(line)) { inModule = true; continue; }
    if (inModule) {
      if (/^}/.test(line)) inModule = false;
      continue;
    }
    lines.push(line);
  }
  return [
    "/** Flow builtin globals and dynamic-value model for the official React TS port. */",
    ...lines.map((l) =>
      l.replace(/^declare\s+(const|let|var)\s+/, "export const ")
        .replace(/^export const (\w+): ([^;]+);$/, (_, name, type) =>
          `export const ${name}: ${type} = ${type === "unknown" ? "null" : "false"};`)
        .replace(/^declare namespace React/, "export declare namespace React")
        .replace(/^  type ComponentType/, "  export type ComponentType")
        .replace(/^(type|interface|class)\s+/, "export $1 ")),
  ].join("\n")
    .replace('type ViewTransitionProps = import("./react-reconciler/src/ReactFiberViewTransitions").ViewTransitionProps;',
      "export type ViewTransitionProps = Record<string, unknown>;")
    .replace(/^export type LazyComponent<T, P> = .*$/m,
      'export type LazyComponent<T, P> = import("./react/src/ReactLazy.ts").LazyComponent<T, P>;')
    .replace("export export type", "export type")
    .replaceAll("__DEV__", "DEV_FLAG")
    .replace("[key: symbol]: DynamicValue", "")
    + "\n" +
    "\ndeclare global {\n  interface Console {\n    timeStamp(label: string, start?: number, duration?: number, track?: string, group?: string, color?: string): void;\n  }\n}\n" +
    "export const setImmediate: (cb: () => void) => number = (cb) => setTimeout(cb, 0) as unknown as number;\n" +
    // scriptc's type world has no DOM lib; ReactTypes.ts references FormData
    // in ReactCustomFormAction.data. Declaring it in BlitztsGlobals.ts makes
    // injectGlobalImports() add an explicit type import to that file.
    "export type FormData = unknown;\n";
}

/** Automatic JSX runtime required by scriptc's `jsx: "react-jsx"` lowering. */
const JSX_RUNTIME_TS = `/**
 * Automatic JSX runtime for scriptc's \`jsx: "react-jsx"\` lowering.
 * Routes through createElement so key/ref extraction and element shape stay
 * identical to the classic runtime.
 */
import { createElement } from "./react/src/ReactClient.ts";
import { REACT_FRAGMENT_TYPE } from "./shared/ReactSymbols.ts";

export const Fragment = REACT_FRAGMENT_TYPE;

export function jsx(type: unknown, config: Record<string, unknown>, key?: unknown): unknown {
  return createElement(type, key === undefined ? config : { ...config, key });
}

export function jsxs(type: unknown, config: Record<string, unknown>, key?: unknown): unknown {
  return jsx(type, config, key);
}
`;

const STUBS = `/** Static type/value stubs for React server-only and react-dom modules. */
export type Ledger<T> = { kind: unknown; entries: Array<T>; totals: unknown };
export type LedgerKind = unknown;
export type LedgerTotals<V> = unknown;
export type LedgerTotal = unknown;
export type LedgerDataObject<T> = unknown;
export const BIT_LEDGER = 1;
export const MASK_LEDGER = 1;
export const MIN_LEDGER = 1;
export const MAX_LEDGER = 1;
export const SET_LEDGER = 1;
export type ComponentStackNode = { [key: string]: unknown };
export type FizzAsyncContext = { [key: string]: unknown };
export const ReactDOM: Record<string, unknown> = {};
`;

const STUB_SPECS = new Set([
  "react-server/src/ReactFlightLedgers",
  "react-server/src/ReactFizzComponentStack",
  "react-server/src/ReactFizzServer",
  "react-dom",
]);

function rewriteImports(code, virtualRel, fileSet) {
  const dir = path.posix.dirname(virtualRel);
  return code.replace(IMPORT_RE, (match, prefix, quote, spec) => {
    let target;
    if (STUB_SPECS.has(spec)) {
      let rel = path.posix.relative(dir, "BlitztsStubs.ts");
      if (!rel.startsWith(".")) rel = "./" + rel;
      return prefix + quote + rel + quote;
    }
    if (spec.startsWith(".")) {
      const base = path.posix.normalize(path.posix.join(dir, spec));
      target = base.endsWith(".ts") ? base : base + ".ts";
    } else if (!spec.startsWith("/") && !spec.includes(":")) {
      const base = spec.endsWith(".ts") ? spec : spec + ".ts";
      target = fileSet.has(base) ? base : null;
    } else {
      return match;
    }
    if (!target || !fileSet.has(target)) return match;
    let rel = path.posix.relative(dir, target);
    if (!rel.startsWith(".")) rel = "./" + rel;
    return prefix + quote + rel + quote;
  });
}

/** Inject explicit imports for Flow global names reported by TypeScript (TS2304). */
function injectGlobalImports(dir) {
  const globalsText = fs.readFileSync(path.join(dir, "BlitztsGlobals.ts"), "utf8");
  const typeNames = new Set([...globalsText.matchAll(/^export (?:type|interface) ([\w$]+)/gm)].map((m) => m[1]));
  const valueNames = new Set([...globalsText.matchAll(/^export const ([\w$]+)/gm)].map((m) => m[1]));
  const allNames = new Set([...typeNames, ...valueNames]);
  let total = 0;
  for (let pass = 0; pass < 10; pass++) {
    const files = collectTs(dir).map((r) => path.resolve(dir, r));
    const program = ts.createProgram(files, {
      target: ts.ScriptTarget.ES2022,
      module: ts.ModuleKind.ESNext,
      moduleResolution: ts.ModuleResolutionKind.Bundler,
      strict: true,
      allowImportingTsExtensions: true,
      noEmit: true,
      skipLibCheck: true,
    });
    const missing = new Map();
    for (const d of ts.getPreEmitDiagnostics(program)) {
      if (!d.file) continue;
      const msg = ts.flattenDiagnosticMessageText(d.messageText, " ");
      let name = null;
      if (d.code === 2304 || d.code === 2552) {
        const m = msg.match(/^Cannot find name '([\w$]+)'/);
        if (m && allNames.has(m[1])) name = m[1];
      } else if (d.code === 2503) {
        const m = msg.match(/^Cannot find namespace '([\w$]+)'/);
        if (m && globalsText.includes(`export declare namespace ${m[1]}`)) name = "*" + m[1];
      }
      if (!name) continue;
      if (!missing.has(d.file.fileName)) missing.set(d.file.fileName, new Set());
      missing.get(d.file.fileName).add(name);
    }
    if (!missing.size) break;
    let injected = 0;
    for (const [file, names] of missing) {
      const rel = path.relative(path.dirname(file), path.join(dir, "BlitztsGlobals.ts")).split(path.sep).join("/");
      const spec = rel.startsWith(".") ? rel : "./" + rel;
      const namespaces = [...names].filter((n) => n.startsWith("*")).map((n) => n.slice(1)).sort();
      const types = [...names].filter((n) => !n.startsWith("*") && typeNames.has(n)).sort();
      const values = [...names].filter((n) => !n.startsWith("*") && valueNames.has(n)).sort();
      const lines = [];
      for (const ns of namespaces) lines.push(`import type * as ${ns} from "${spec}";`);
      if (types.length) lines.push(`import type { ${types.join(", ")} } from "${spec}";`);
      if (values.length) lines.push(`import { ${values.join(", ")} } from "${spec}";`);
      if (lines.length) {
        fs.writeFileSync(file, lines.join("\n") + "\n" + fs.readFileSync(file, "utf8"));
        injected++;
      }
    }
    total += injected;
    if (!injected) break;
  }
  return total;
}

function verify(dir, pkgJson) {
  const errors = [];
  const anyRe = /:\s*any\b|<any>|as any\b|Array<any>|any\[\]/;
  const files = collectTs(dir);
  for (const rel of files) {
    const text = fs.readFileSync(path.join(dir, rel), "utf8");
    if (anyRe.test(text)) errors.push(`${rel}: contains \`any\``);
    if (text.includes("__DEV__")) errors.push(`${rel}: contains \`__DEV__\``);
    for (const m of text.matchAll(IMPORT_RE)) {
      const spec = m[3];
      if (!spec.startsWith(".")) continue;
      const base = path.resolve(path.dirname(path.join(dir, rel)), spec);
      if (!fs.existsSync(base) || !fs.statSync(base).isFile()) errors.push(`${rel}: unresolved import '${spec}'`);
    }
  }
  if (pkgJson.scriptc?.source !== true) errors.push("package.json: missing scriptc.source=true");
  return { errors, count: files.length };
}

/** Collapse the 5-alias FiberRoot intersection into one static record literal. */
function flattenFiberRoot(code) {
  const names = [
    "BaseFiberRootProperties",
    "SuspenseCallbackOnlyFiberRootProperties",
    "UpdaterTrackingOnlyFiberRootProperties",
    "TransitionTracingOnlyFiberRootProperties",
    "ProfilerCommitHooksOnlyFiberRootProperties",
  ];
  const bodies = [];
  for (const name of names) {
    const marker = `type ${name} = {`;
    const start = code.indexOf(marker);
    if (start < 0) throw new Error(`FiberRoot member ${name} missing in vendor/react-ts`);
    const bodyStart = start + marker.length;
    let depth = 1;
    let i = bodyStart;
    while (i < code.length && depth > 0) {
      if (code[i] === "{") depth++;
      else if (code[i] === "}") depth--;
      i++;
    }
    bodies.push(code.slice(bodyStart, i - 1).trim());
    code = code.slice(0, start) + code.slice(i + 1);
  }
  const flat = `export type FiberRoot = {\n${bodies.join("\n")}\n};`;
  const replaced = code.replace(/export type FiberRoot = [^;]+;/, flat);
  if (replaced === code && !code.includes(flat)) throw new Error("FiberRoot intersection line missing");
  return replaced;
}

/**
 * Close the recursive type graphs so scriptc lays out Fiber and FiberRoot
 * statically instead of emitting checked-dynamic slots:
 *   - Fiber.updateQueue widened to unknown (breaks Set<Wakeable>/Set<Fiber>)
 *   - OffscreenInstance._pendingMarkers Set<unknown> (breaks the
 *     TracingMarkerInstance <-> PendingBoundaries <-> OffscreenInstance Set cycle)
 *   - FiberRoot flattened from its 5-way intersection, pingCache restricted to
 *     Map (no WeakMap lowering); next stays a typed FiberRoot | null back-edge
 *   - Untyped `unknown` declarations narrowed wherever the surrounding code
 *     determines the concrete type (exceptions, scheduler clock, callbackNode,
 *     host-config null stubs, local update/transition/list pointers)
 *   - FiberRootNode initializes every field statically, including current via
 *     an eagerly created host-root Fiber
 */
function rewriteForStaticLayout(code, rel) {
  if (rel === "react-reconciler/src/ReactInternalTypes.ts") {
    const before = "  updateQueue: UpdateQueue<unknown> | OffscreenQueue | RetryQueue | null;";
    if (!code.includes(before)) throw new Error("Fiber.updateQueue shape changed in vendor/react-ts");
    code = code.replace(before, "  updateQueue: unknown;");
    code = flattenFiberRoot(code);
    const pingBefore = "pingCache: WeakMap<Wakeable, Set<unknown>> | Map<Wakeable, Set<unknown>> | null;";
    if (!code.includes(pingBefore)) throw new Error("FiberRoot.pingCache shape changed");
    code = code.replace(pingBefore, "pingCache: Map<Wakeable, Set<unknown>> | null;");
    const nextBefore = "  next: FiberRoot | null;";
    if (!code.includes(nextBefore)) throw new Error("FiberRoot.next shape changed");
    code = code.replace("  callbackNode: unknown;",
      '  callbackNode: import("../../scheduler/src/forks/Scheduler.ts").Task | null;');
  }
  if (rel === "react-reconciler/src/ReactFiberOffscreenComponent.ts") {
    code = code.replace("  _pendingMarkers: Set<TracingMarkerInstance> | null;", "  _pendingMarkers: Set<unknown> | null;");
    code = code.replace("  _retryCache: WeakSet<Wakeable> | Set<Wakeable> | null;", "  _retryCache: Set<Wakeable> | null;");
  }
  if (rel === "react-reconciler/src/ReactFiberCommitWork.ts") {
    code = code.replaceAll("pendingMarkers.forEach(markerInstance => {",
      "pendingMarkers.forEach(rawMarker => {\n          const markerInstance = rawMarker as TracingMarkerInstance;");
    code = code.replace("let retryCache: null | Set<Wakeable> | WeakSet<Wakeable> = instance._retryCache;",
      "let retryCache: null | Set<Wakeable> = instance._retryCache;");
    code = code.replace("retryCache = instance._retryCache = new PossiblyWeakSet();",
      "retryCache = instance._retryCache = new PossiblyWeakSet() as Set<Wakeable>;");
  }
  if (rel === "react-reconciler/src/ReactFiberRoot.ts") {
    const start = code.indexOf("function FiberRootNode(");
    const end = code.indexOf("export function createFiberRoot", start);
    if (start < 0 || end < 0) throw new Error("FiberRootNode constructor missing");
    const ctor = `function FiberRootNode(this: FiberRoot, containerInfo: Container, hydrate: unknown, identifierPrefix: string,
  onUncaughtError: FiberRoot["onUncaughtError"], onCaughtError: FiberRoot["onCaughtError"],
  onRecoverableError: FiberRoot["onRecoverableError"], onDefaultTransitionIndicator: FiberRoot["onDefaultTransitionIndicator"],
  formState: ReactFormState<unknown, unknown> | null, initialFiber: Fiber) {
  this.tag = ConcurrentRoot;
  this.containerInfo = containerInfo;
  this.pendingChildren = null;
  this.pingCache = null;
  this.timeoutHandle = noTimeout;
  this.cancelPendingCommit = null;
  this.suspendedCommitLanes = NoLanes;
  this.context = null;
  this.pendingContext = null;
  this.next = null;
  this.callbackNode = null;
  this.callbackPriority = NoLane;
  this.expirationTimes = createLaneMap(NoTimestamp);
  this.pendingLanes = NoLanes;
  this.suspendedLanes = NoLanes;
  this.pingedLanes = NoLanes;
  this.warmLanes = NoLanes;
  this.expiredLanes = NoLanes;
  this.indicatorLanes = NoLanes;
  this.errorRecoveryDisabledLanes = NoLanes;
  this.shellSuspendCounter = 0;
  this.entangledLanes = NoLanes;
  this.entanglements = createLaneMap(NoLanes);
  this.hiddenUpdates = createLaneMap(null);
  this.identifierPrefix = identifierPrefix;
  this.onUncaughtError = onUncaughtError;
  this.onCaughtError = onCaughtError;
  this.onRecoverableError = onRecoverableError;
  this.onDefaultTransitionIndicator = onDefaultTransitionIndicator;
  this.pendingIndicator = null;
  this.hydrationCallbacks = null;
  this.formState = formState;
  this.transitionTypes = null;
  this.pendingRevealThrottleCutoff = -1;
  this.suspenseThrottle = DEFAULT_SUSPENSE_THROTTLE_MS;
  this.pendingGestures = null;
  this.gestureClone = null;
  this.incompleteTransitions = new Map();
  this.current = initialFiber;
  this.transitionCallbacks = null;
  this.transitionLanes = createLaneMap(null);
  this.effectDuration = -0;
  this.passiveEffectDuration = -0;
  this.memoizedUpdaters = new Set();
  const pendingUpdatersLaneMap: Array<Set<Fiber>> = [];
  this.pendingUpdatersLaneMap = pendingUpdatersLaneMap;
  for (let i = 0; i < TotalLanes; i++) {
    pendingUpdatersLaneMap.push(new Set());
  }
}
`;
    code = code.slice(0, start) + ctor + code.slice(end);
    const createBefore = `  const root: FiberRoot = new (FiberRootNode as unknown as new (...args: Array<unknown>) => FiberRoot)(containerInfo, hydrate, identifierPrefix, onUncaughtError, onCaughtError, onRecoverableError, onDefaultTransitionIndicator, formState) as FiberRoot;`;
    if (!code.includes(createBefore)) throw new Error("createFiberRoot construction shape changed");
    code = code.replace(createBefore,
      `  const uninitializedFiber = createHostRootFiber(isStrictMode);\n` +
      `  const root: FiberRoot = new (FiberRootNode as unknown as new (...args: Array<unknown>) => FiberRoot)(containerInfo, hydrate, identifierPrefix, onUncaughtError, onCaughtError, onRecoverableError, onDefaultTransitionIndicator, formState, uninitializedFiber) as FiberRoot;`);
    const assignBefore = "  const uninitializedFiber = createHostRootFiber(isStrictMode);\n  root.current = uninitializedFiber;\n  uninitializedFiber.stateNode = root;";
    if (!code.includes(assignBefore)) throw new Error("createFiberRoot assignment shape changed");
    code = code.replace(assignBefore, "  uninitializedFiber.stateNode = root;");
  }
  if (rel === "react-reconciler/src/ReactFiberWorkLoop.ts") {
    code = code.replace("as new () => Map<unknown, Set<unknown>>", "as new () => Map<Wakeable, Set<unknown>>");
    code = code.replace("let retryCache: WeakSet<Wakeable> | Set<Wakeable> | null;", "let retryCache: Set<Wakeable> | null;");
    code = code.replaceAll("retryCache = (boundaryFiber.stateNode as Set<Wakeable> | WeakSet<Wakeable> | null);",
      "retryCache = (boundaryFiber.stateNode as Set<Wakeable> | null);");
  }
  if (rel === "shared/ReactSymbols.ts") {
    code = code.replace("const MAYBE_ITERATOR_SYMBOL = Symbol.iterator;\n", "");
    code = code.replace("const FAUX_ITERATOR_SYMBOL",
      "interface MaybeIterableObj {\n  [Symbol.iterator]?: unknown;\n  \"@@iterator\"?: unknown;\n}\nconst FAUX_ITERATOR_SYMBOL");
    code = code.replace("const iterable = maybeIterable as Record<string | symbol, unknown>;",
      "const iterable = maybeIterable as MaybeIterableObj;");
    code = code.replace("MAYBE_ITERATOR_SYMBOL && iterable[MAYBE_ITERATOR_SYMBOL]",
      "Symbol.iterator && iterable[Symbol.iterator]");
    code = code.replaceAll("((iterable: unknown) => Iterator<unknown> | null | undefined) | null | undefined", "unknown");
    code = code.replaceAll("(iterable: unknown) => Iterator<unknown> | null | undefined", "unknown");
  }
  if (rel === "shared/ReactTypes.ts") {
    code = code.replace("export type ReactFragment = ReactEmpty | Iterable<React$Node>;", "export type ReactFragment = unknown;");
    code = code.replace("  children?: Iterable<SuspenseListRow> | AsyncIterable<SuspenseListRow>;", "  children?: unknown;");
    code = code.replace(/export type Awaited<T> = [\s\S]*?\n(?=export type ReactCallSite)/, "export type Awaited<T> = unknown;\n");
  }
  if (rel === "react/src/ReactChildren.ts") {
    code = code.replace("      const iterableChildren: Iterable<React$Node> & {\n        entries: unknown;\n      } = children as Iterable<unknown> & { entries: unknown; };",
      "      const iterableChildren = children;");
    // scriptc's mapChildren/mapIntoArray array-slot inference rejects nested
    // arrays of React children. A direct recursive walk over arrays keeps the
    // same forEach semantics and compiles fully statically.
    code = code.replace(
      "function forEachChildren(children: ReactNodeList | null | undefined, forEachFunc: ForEachFunc, forEachContext?: unknown): void {\n" +
      "  // Rewrite of `forEachFunc.apply(this, arguments)`: scriptc cannot lower the\n" +
      "  // `arguments` binding. mapChildren invokes the callback as\n" +
      "  // `func.call(context, child, count++)`, so forward both parameters.\n" +
      "  mapChildren(children, (child, index) => {\n" +
      "    forEachFunc.call(forEachContext, child, index);\n" +
      "  }, forEachContext);\n" +
      "}",
      "function forEachChildren(children: ReactNodeList | null | undefined, forEachFunc: ForEachFunc, forEachContext?: unknown): void {\n" +
      "  let count = 0;\n" +
      "  function visit(node: unknown): void {\n" +
      "    if (node instanceof Array) {\n" +
      "      for (let i = 0; i < node.length; i++) visit(node[i]);\n" +
      "    } else if (node !== null && node !== undefined && typeof node !== \"boolean\") {\n" +
      "      forEachFunc.call(forEachContext, node as React$Node | null | undefined, count++);\n" +
      "    }\n" +
      "  }\n" +
      "  visit(children);\n" +
      "}",
    );
  }
  if (rel === "react-reconciler/src/ReactChildFiber.ts") {
    code = code.replace("    const newChildren = iteratorFn(newChildrenIterable);",
      "    const newChildren = (iteratorFn as (arg: unknown) => unknown)(newChildrenIterable);");
    code = code.replaceAll("(newChild as Record<string | symbol, unknown>)[ASYNC_ITERATOR]",
      "(newChild as { [Symbol.asyncIterator]?: unknown })[Symbol.asyncIterator]");
    code = code.replace("((newChildrenIterable as unknown as Record<string | symbol, unknown>)[ASYNC_ITERATOR] as () => unknown)()",
      "((newChildrenIterable as { [Symbol.asyncIterator]?: unknown })[Symbol.asyncIterator] as () => unknown)()");
    code = code.replace("(elementType as Record<string | symbol, unknown>).$$typeof === REACT_LAZY_TYPE",
      "(elementType as { $$typeof: unknown }).$$typeof === REACT_LAZY_TYPE");
    code = code.replace("((newChild as Record<string | symbol, unknown>)._debugInfo as ReactDebugInfo | null | undefined)",
      "((newChild as { _debugInfo: unknown })._debugInfo as ReactDebugInfo | null | undefined)");
  }
  if (rel === "react-reconciler/src/ReactCapturedValue.ts") {
    code = code.replace("CapturedStacks.get(value);", "CapturedStacks.get(value as object);");
    code = code.replace("CapturedStacks.set(value, captured);", "CapturedStacks.set(value as object, captured);");
  }
  if (rel === "react-reconciler/src/ReactFiberHooks.ts") {
    code = code.replace("  next: Update<S, A>;", "  next: unknown;");
    code = code.replace("  next: ActionStateQueueNode<S, P>;", "  next: unknown;");
    code = code.replace("    let update = first;\n    let didReadFromEntangledAsyncAction = false;",
      "    let update = first as Update<S, A>;\n    let didReadFromEntangledAsyncAction = false;");
    code = code.replaceAll("update = update.next;", "update = update.next as Update<S, A>;");
    code = code.replaceAll("const first = last.next;", "const first = last.next as ActionStateQueueNode<S, P>;");
    code = code.replace("const next = first.next;", "const next = first.next as ActionStateQueueNode<S, P>;");
    code = code.replace("actionNode = actionNode.next;", "actionNode = actionNode.next as ActionStateQueueNode<S, P>;");
  }
  if (rel === "react-reconciler/src/ReactFiberClassUpdateQueue.ts") {
    code = code.replace("  next: Update<State> | null;", "  next: unknown;");
    code = code.replace("  baseState: State;", "  baseState: unknown;");
    code = code.replace("const firstPendingUpdate = lastPendingUpdate.next;",
      "const firstPendingUpdate = lastPendingUpdate.next as Update<State> | null;");
    code = code.replace("update = update.next;\n      if (update === null)",
      "update = update.next as Update<State> | null;\n      if (update === null)");
    code = code.replace("newState = (getStateFromUpdate(workInProgress, queue, update, newState, props, instance) as State);",
      "newState = getStateFromUpdate(workInProgress, queue, update, newState, props, instance);");
    code = code.replace("queue.baseState = newBaseState as unknown as State;", "queue.baseState = newBaseState;");
  }
  if (rel === "react-reconciler/src/ReactFiberReconciler.ts") {
    code = code.replace("  const internals: Object = {", `  const internals: {
    bundleType: number;
    version: unknown;
    rendererPackageName: unknown;
    currentDispatcherRef: unknown;
    reconcilerVersion: unknown;
    rendererConfig?: unknown;
    getLaneLabelMap?: unknown;
    injectProfilingHooks?: unknown;
  } = {`);
    code = code.replaceAll("(internals as Record<string | symbol, unknown>).rendererConfig =", "internals.rendererConfig =");
    code = code.replaceAll("(internals as Record<string | symbol, unknown>).getLaneLabelMap =", "internals.getLaneLabelMap =");
    code = code.replaceAll("(internals as Record<string | symbol, unknown>).injectProfilingHooks =", "internals.injectProfilingHooks =");
  }
  if (rel === "react-reconciler/src/ReactFiberCallUserSpace.ts") {
    // Production builds never call these DEV wrappers, but scriptc rejects
    // `null as unknown as <fn>` during module initialization (SC2018/runtime
    // TypeError) and variadic-to-fixed function casts (SC1090). Give each stub
    // a same-signature no-op body instead.
    const stubs = {
      callComponentInDEV:
        "<Props, Arg, R>(Component: (p: Props, arg: Arg) => R, props: Props, secondArg: Arg): R => Component(props, secondArg)",
      callRenderInDEV:
        "<R>(instance: ClassInstance<R>): ((arg0: R) => R) => (arg0: R): R => arg0",
      callComponentDidMountInDEV:
        "(finishedWork: Fiber, instance: ClassInstance<unknown>): void => {}",
      callComponentDidUpdateInDEV:
        "(finishedWork: Fiber, instance: ClassInstance<unknown>, prevProps: Object, prevState: Object, snaphot: Object): void => {}",
      callComponentDidCatchInDEV:
        "(instance: ClassInstance<unknown>, errorInfo: CapturedValue<unknown>): void => {}",
      callComponentWillUnmountInDEV:
        "(current: Fiber, nearestMountedAncestor: Fiber | null, instance: ClassInstance<unknown>): void => {}",
      callCreateInDEV:
        "(effect: Effect): (() => void) | void => () => {}",
      callDestroyInDEV:
        "(current: Fiber, nearestMountedAncestor: Fiber | null, destroy: (() => void) | ((arg0: {}) => void)): void => {}",
      callLazyInitInDEV:
        "(lazy: LazyComponent<unknown, unknown>): unknown => undefined",
    };
    for (const [name, impl] of Object.entries(stubs)) {
      code = code.replace(
        new RegExp(`^export const ${name}: [^;]+;$`, "m"),
        `export const ${name} = ${impl};`,
      );
    }
  }
  if (rel === "react-reconciler/src/ReactFiberDuplicateViewTransitions.ts") {
    // scriptc rejects `null as unknown as T` at runtime (SC2018); these DEV-only
    // caches are unused after tree-shaking but must still be valid literals.
    code = code.replace("(null as unknown as Map<string, Fiber>)", "new Map<string, Fiber>()");
    code = code.replace("(null as unknown as { [key: string]: boolean })", "{}");
  }
  if (rel === "react-reconciler/src/ReactFiberDevToolsHook.ts") {
    code = code.replace("(hook! as Record<string | symbol, unknown>).isDisabled", "(hook! as { isDisabled?: unknown }).isDisabled");
    code = code.replace("(hook! as DynamicValue).supportsFiber", "(hook! as { supportsFiber?: unknown }).supportsFiber");
  }
  if (rel === "scheduler/src/forks/Scheduler.ts") {
    code = code.replace("  return (function (this: unknown) {\n    var previousPriorityLevel = currentPriorityLevel;\n    currentPriorityLevel = parentPriorityLevel;\n    try {\n      return callback.apply(this, (arguments as unknown as []));",
      "  return (function (this: unknown, ...args: Array<unknown>) {\n    var previousPriorityLevel = currentPriorityLevel;\n    currentPriorityLevel = parentPriorityLevel;\n    try {\n      return (callback as (this: unknown, ...args: Array<unknown>) => unknown).apply(this, args);");
  }
  if (rel === "react/src/jsx/ReactJSXElement.ts") {
    // `let propName;` is inferred as `any` by scriptc through for..in loops.
    code = code.replaceAll("  let propName;", "  let propName: string;");
  }
  if (rel === "react/src/ReactChildren.ts") {
    // `let step;` is inferred as `any` in the iterator while loop (SC6101).
    code = code.replace("      let step;", "      let step: { done: boolean; value: unknown };");
  }
  if (rel === "react/src/ReactStartTransition.ts") {
    // `scope: () => void` narrows returnValue to `null | undefined`, which has no
    // unambiguous union conversion to the thenable record (SC2003/SC2004).
    code = code.replace("export function startTransition(scope: () => void,", "export function startTransition(scope: () => unknown,");
  }
  if (rel === "scheduler/src/SchedulerProfiling.ts") {
    // `ArrayLike<number>` has no scriptc lowering (SC2020), and the cast-object
    // `.set` call is an unsupported method call (SC1090). Index writes are static.
    code = code.replace("      newEventLog.set((eventLog as ArrayLike<number>));",
      "      for (let i = 0; i < eventLog.length; i++) newEventLog[i] = eventLog[i];");
    code = code.replace("    (eventLog as { set: (...args: Array<unknown>) => unknown }).set(entries, offset);",
      "    for (let i = 0; i < entries.length; i++) eventLog[offset + i] = entries[i];");
  }
  if (rel === "react-reconciler/src/ReactFiberPerformanceTrack.ts") {
    // `console` only has a direct-call lowering for `timeStamp`; casting it to a
    // structural object triggers SC1090. The direct call takes the label only
    // (scriptc's lowering evaluates further arguments but prints nothing).
    code = code.replace("function userTimingStamp(...args: unknown[]): void {\n  (console as unknown as { timeStamp(...a: unknown[]): void }).timeStamp(...args);\n}",
      "function userTimingStamp(label: string, start?: number, duration?: number, track?: string, group?: string, color?: string): void {\n  console.timeStamp(label);\n}");
    code = code.replace('const supportsUserTiming = enableProfilerTimer && typeof console !== "undefined" && typeof console.timeStamp === "function" && (true);',
      "const supportsUserTiming = enableProfilerTimer;");
  }
  // Context-inferred narrowing of `unknown` declarations whose concrete type is
  // determined by the surrounding code; each one removes dynamic-tier checks.
  if (rel === "scheduler/src/forks/Scheduler.ts") {
    code = code.replace("let getCurrentTime: () => number | DOMHighResTimeStamp;", "let getCurrentTime: () => number;");
  }
  if (rel === "react-reconciler/src/ReactFiberRootScheduler.ts") {
    code = code.replace("function cancelCallback(callbackNode: unknown)",
      'function cancelCallback(callbackNode: import("../../scheduler/src/forks/Scheduler.ts").Task | null)');
    code = code.replace('Scheduler_cancelCallback(((callbackNode as Task) as import("../../scheduler/src/forks/Scheduler.ts").Task));',
      "Scheduler_cancelCallback(callbackNode);");
    code = code.replace("  let prev: unknown = null;", "  let prev: FiberRoot | null = null;");
    code = code.replace("(prev! as Record<string, unknown>).next = next;", "prev!.next = next;");
  }
  if (rel === "react-reconciler/src/ReactFiberHooks.ts") {
    code = code.replace("  const dispatcher: unknown = ReactSharedInternals.H;", "  const dispatcher: Dispatcher | null = ReactSharedInternals.H;");
    code = code.replace("  let memoCache: unknown = null;", "  let memoCache: MemoCache | null = null;");
    code = code.replace("    let newBaseQueueFirst: unknown = null;", "    let newBaseQueueFirst: Update<S, A> | null = null;");
    code = code.replace("        let prevDispatcher: unknown = null;", "        let prevDispatcher: Dispatcher | null = null;");
  }
  if (rel === "react-reconciler/src/ReactFiberConfig.ts") {
    // All 87 host-config stubs have `return null;` bodies; typing their result
    // as `null` removes dynamic return values. The ones consumed under concrete
    // type assertions keep `unknown` so those assertions stay valid TS.
    code = code.replaceAll("): unknown { return null; }", "): null { return null; }");
    const CONCRETE_CONSUMERS = [
      "cloneMutableInstance", "createContainerChildSet", "getBoundingRect",
      "getSuspenseInstanceFallbackErrorDetails", "resolveSingletonInstance", "setupIntersectionObserver",
      "cloneMutableTextInstance", "cloneRootViewTransitionContainer", "measureInstance",
      "cloneInstance", "measureClonedInstance", "canHydrateActivityInstance",
      "canHydrateSuspenseInstance", "findFiberRoot",
    ];
    for (const name of CONCRETE_CONSUMERS) {
      code = code.replace(new RegExp(`(export function ${name}\\([^)]*)\\): null \\{ return null; \\}`), "$1): unknown { return null; }");
    }
  }
  if (rel === "react-reconciler/src/ReactFiberBeginWork.ts") {
    code = code.replace("export const SelectiveHydrationException: unknown =", "export const SelectiveHydrationException: Error =");
    code = code.replace("      let transitions: unknown = null;", "      let transitions: Array<Transition> | null = null;");
  }
  if (rel === "react-reconciler/src/ReactFiberHydrationContext.ts") {
    code = code.replace("export const HydrationMismatchException: unknown =", "export const HydrationMismatchException: Error =");
  }
  if (rel === "react-reconciler/src/ReactFiberThenable.ts") {
    for (const name of ["SuspenseException", "SuspenseyCommitException", "SuspenseActionException"]) {
      code = code.replace(`export const ${name}: unknown =`, `export const ${name}: Error =`);
    }
  }
  if (rel === "react-reconciler/src/ReactFiberClassUpdateQueue.ts") {
    code = code.replace("      let newFirst: unknown = null;", "      let newFirst: Update<State> | null = null;");
    code = code.replace("      let newLast: unknown = null;", "      let newLast: Update<State> | null = null;");
    code = code.replace("    let newFirstBaseUpdate: unknown = null;", "    let newFirstBaseUpdate: Update<State> | null = null;");
  }
  if (rel === "react-reconciler/src/ReactFiberCommitWork.ts") {
    code = code.replace("    let name: unknown = null;", "    let name: string | null = null;");
  }
  if (rel === "react-reconciler/src/ReactFiberTreeReflection.ts") {
    code = code.replace("let searchTarget: unknown = null;", "let searchTarget: Fiber | null = null;");
    code = code.replace("let searchBoundary: unknown = null;", "let searchBoundary: Fiber | null = null;");
  }
  // scriptc only lowers string/number index signatures; symbol-keyed casts were
  // Flow-to-TS artifacts used to reach ordinary string properties.
  code = code.replaceAll("Record<string | symbol, unknown>", "Record<string, unknown>");
  return code;
}

function main() {
  const args = parseArgs(process.argv);
  const scope = args.scope ? (args.scope.startsWith("@") ? args.scope : `@${args.scope}`) : "";
  const pkgName = scope ? `${scope}/react` : "react";
  const fileSet = new Set();
  for (const pkg of SOURCE_PACKAGES) {
    for (const rel of collectTs(path.join(SRC, pkg), pkg)) {
      if (!EXCLUDE_RE.some((re) => re.test(rel))) fileSet.add(rel);
    }
  }

  fs.rmSync(OUT, { recursive: true, force: true });
  fs.mkdirSync(OUT, { recursive: true });
  for (const rel of fileSet) {
    let code = fs.readFileSync(path.join(SRC, rel), "utf8");
    if (rel === "shared/ReactDOMSharedInternals.ts") {
      code = code.replace('import * as ReactDOM from "react-dom";', 'import { ReactDOM } from "react-dom";');
    }
    if (rel === "react-reconciler/src/ReactFiberBeginWork.ts") {
      code = code.replace("(elementType as LazyComponent<unknown, unknown>)", "(elementType as LazyComponentType<unknown, unknown>)");
    }
    if (rel === "react/src/jsx/ReactJSXElement.ts") {
      code = code.replace("export function createElement(type: unknown, config: Record<string, unknown>, ...childrenArgs: Array<unknown>)",
        "export function createElement(type: unknown, config: Record<string, unknown> | null = null, ...childrenArgs: Array<unknown>)");
    }
    // scriptc's type world excludes lib.dom; ReactTypes.ts's FormData field
    // needs an explicit type import from our self-contained globals module.
    if (rel === "shared/ReactTypes.ts") {
      code = 'import type { FormData } from "../BlitztsGlobals.ts";\n' + code;
    }
    // @types/react's useRef<T>(initialValue: T | null) accepts null even when
    // T is an element type (e.g. useRef<HTMLInputElement>(null)).
    if (rel === "react/src/ReactHooks.ts") {
      code = code.replace("export function useRef<T>(initialValue: T): {\n  current: T;\n}",
        "export function useRef<T>(initialValue: T | null): {\n  current: T | null;\n}");
    }
    if (rel === "react-reconciler/src/ReactInternalTypes.ts") {
      code = code.replace("useRef: <T>(initialValue: T) => {\n    current: T;\n  };",
        "useRef: <T>(initialValue: T | null) => {\n    current: T | null;\n  };");
    }
    code = rewriteForStaticLayout(code, rel);
    const dest = path.join(OUT, rel);
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.writeFileSync(dest, rewriteImports(code.replaceAll("__DEV__", "DEV_FLAG"), rel, fileSet));
  }
  fs.writeFileSync(path.join(OUT, "BlitztsGlobals.ts"), rewriteImports(buildGlobals(), "BlitztsGlobals.ts", fileSet));
  fs.writeFileSync(path.join(OUT, "BlitztsStubs.ts"), STUBS);
  fs.writeFileSync(path.join(OUT, "jsx-runtime.ts"), JSX_RUNTIME_TS);
  fs.copyFileSync(
    path.join(ROOT, "tools/publish/BlitztsTypes.template.ts"),
    path.join(OUT, "BlitztsTypes.ts"),
  );
  fs.copyFileSync(
    path.join(ROOT, "tools/publish/ReactNamespace.template.ts"),
    path.join(OUT, "ReactNamespace.ts"),
  );
  fs.writeFileSync(path.join(OUT, "index.ts"), [
    'import "./BlitztsGlobals.ts";',
    'export * from "./BlitztsTypes.ts";',
    'export * from "./ReactNamespace.ts";',
    'export * from "./react/src/ReactClient.ts";',
    'export { default as Reconciler } from "./react-reconciler/src/ReactFiberReconciler.ts";',
    'export { configureHostConfig } from "./react-reconciler/src/ReactFiberConfig.ts";',
    'export { createPortal } from "./react-reconciler/src/ReactPortal.ts";',
  ].join("\n") + "\n");
  fs.copyFileSync(path.join(ROOT, "LICENSE"), path.join(OUT, "LICENSE"));
  fs.writeFileSync(path.join(OUT, "README.md"), `# ${pkgName}\n\nNative strict TypeScript sources of React 19 and its reconciler, statically compilable by scriptc AOT with Blitz DOM. 0 \`any\`, 0 \`.js\`, 0 \`__DEV__\`.\n\n\`\`\`bash\nnpm install ${pkgName}@${args.version}\n\`\`\`\n`);

  const pkgJson = {
    name: pkgName,
    version: args.version,
    description: "React 19 core + reconciler as native strict TypeScript sources for scriptc AOT + Blitz DOM.",
    keywords: ["react", "react-dom", "scriptc", "blitz", "typescript"],
    homepage: "https://github.com/blitzts-projects/react",
    license: "MIT",
    type: "module",
    main: "./index.ts",
    types: "./index.ts",
    scriptc: { source: true },
    exports: {
      ".": "./index.ts",
      "./react": "./react/src/ReactClient.ts",
      "./jsx-runtime": "./jsx-runtime.ts",
      "./jsx-dev-runtime": "./jsx-runtime.ts",
      "./reconciler": "./react-reconciler/src/ReactFiberReconciler.ts",
      "./host-config": "./react-reconciler/src/ReactFiberConfig.ts",
      "./package.json": "./package.json",
    },
    files: ["LICENSE", "README.md", "**/*.ts", "**/*.d.ts"],
    sideEffects: false,
    repository: { type: "git", url: "https://github.com/blitzts-projects/react.git", directory: "dist/npm/react-core" },
  };
  for (const [k, v] of Object.entries(pkgJson.exports)) {
    if (k === "./package.json") continue;
    if (!fs.existsSync(path.join(OUT, v))) delete pkgJson.exports[k];
  }
  const injected = injectGlobalImports(OUT);
  console.log(`Injected explicit global-type imports into ${injected} files.`);
  let patched = 0;
  for (const rel of fileSet) {
    const patchFile = path.join(PATCH_DIR, `${rel}.patch`);
    if (!fs.existsSync(patchFile)) continue;
    const target = path.join(OUT, rel);
    const src = fs.readFileSync(target, "utf8");
    fs.writeFileSync(target, applyUnifiedPatch(src, fs.readFileSync(patchFile, "utf8"), rel));
    patched++;
  }
  console.log(`Applied ${patched} static-tightening patches.`);
  fs.writeFileSync(path.join(OUT, "package.json"), JSON.stringify(pkgJson, null, 2) + "\n");
  const { errors, count } = verify(OUT, pkgJson);
  if (errors.length) {
    console.error(`VERIFY FAILED (${errors.length}):`);
    for (const e of errors.slice(0, 20)) console.error("  - " + e);
    process.exitCode = 1;
    return;
  }
  console.log(`Generated ${pkgName}@${args.version}: ${count} native .ts files, 0 \`any\`, 0 \`__DEV__\`, all imports resolve.`);
  if (args.pack || args.publish) {
    const npmArgs = args.pack ? ["pack", "--dry-run", OUT] : ["publish", OUT, "--tag", args.tag, "--access", args.access];
    if (args.registry) npmArgs.push("--registry", args.registry);
    if (args.publish && args.yes) npmArgs.push("--yes");
    const r = spawnSync("npm", npmArgs, { stdio: "inherit" });
    if (r.status !== 0) process.exitCode = r.status || 1;
  }
}

main();
