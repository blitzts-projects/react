/**
 * Strict TypeScript React core runtime for scriptc AOT + Blitz DOM.
 *
 * No `any`, no reflection, no dynamic property shapes. Designed around
 * scriptc's static object model while preserving the public React API surface
 * used by JSX/TSX and hooks.
 */

export type Key = string | number;
export type Props = Record<string, unknown>;
export type ReactNode = ReactElement | string | number | boolean | null | undefined | ReactNode[];

export class ReactElement {
  readonly type: string | ((props: Props) => ReactNode);
  readonly props: Props;
  readonly key: string | null;

  constructor(
    type: string | ((props: Props) => ReactNode),
    props: Props,
    key: string | null = null,
  ) {
    this.type = type;
    this.props = props;
    this.key = key;
  }
}

export const Fragment = "\u0000fragment";
export const REACT_ELEMENT_TYPE = Symbol.for("react.element");
export const version = "19.3.0";

const RESERVED_PROPS: Record<string, boolean> = {
  key: true,
  ref: true,
  __self: true,
  __source: true,
};

export function createElement(
  type: string | ((props: Props) => ReactNode),
  config: Props | null,
  ...children: ReactNode[]
): ReactElement {
  const props: Props = {};
  let key: string | null = null;
  if (config !== null && config !== undefined) {
    const keys = Object.keys(config);
    for (let i = 0; i < keys.length; i++) {
      const k = keys[i];
      if (RESERVED_PROPS[k]) continue;
      if (k === "key") {
        const v = config[k];
        key = v === null || v === undefined ? null : String(v);
      } else {
        props[k] = config[k];
      }
    }
  }
  if (children.length === 1) props.children = children[0];
  else if (children.length > 1) props.children = children;
  return new ReactElement(type, props, key);
}

export function isValidElement(value: unknown): value is ReactElement {
  return value instanceof ReactElement;
}

export function cloneElement(element: ReactElement, props: Props | null, ...children: ReactNode[]): ReactElement {
  const merged: Props = {};
  const oldKeys = Object.keys(element.props);
  for (let i = 0; i < oldKeys.length; i++) merged[oldKeys[i]] = element.props[oldKeys[i]];
  if (props !== null) {
    const newKeys = Object.keys(props);
    for (let i = 0; i < newKeys.length; i++) merged[newKeys[i]] = props[newKeys[i]];
  }
  if (children.length === 1) merged.children = children[0];
  else if (children.length > 1) merged.children = children;
  return new ReactElement(element.type, merged, element.key);
}

export const Children = {
  map(children: ReactNode, fn: (child: ReactNode, index: number) => ReactNode): ReactNode[] {
    const list = toArray(children);
    const out: ReactNode[] = [];
    for (let i = 0; i < list.length; i++) out.push(fn(list[i], i));
    return out;
  },
  forEach(children: ReactNode, fn: (child: ReactNode, index: number) => void): void {
    const list = toArray(children);
    for (let i = 0; i < list.length; i++) fn(list[i], i);
  },
  count(children: ReactNode): number {
    return toArray(children).length;
  },
  toArray(children: ReactNode): ReactNode[] {
    return toArray(children);
  },
  only(children: ReactNode): ReactNode {
    const list = toArray(children);
    if (list.length !== 1) throw new Error("React.Children.only expected to receive a single React element child.");
    return list[0];
  },
};

function toArray(children: ReactNode): ReactNode[] {
  if (children === null || children === undefined || typeof children === "boolean") return [];
  if (Array.isArray(children)) {
    const out: ReactNode[] = [];
    for (let i = 0; i < children.length; i++) {
      const sub = toArray(children[i]);
      for (let j = 0; j < sub.length; j++) out.push(sub[j]);
    }
    return out;
  }
  return [children];
}

export function createRef<T>(): { current: T | null } {
  return { current: null };
}

export function forwardRef(render: (props: Props, ref: { current: unknown }) => ReactNode): (props: Props) => ReactNode {
  return (props: Props) => render(props, { current: null });
}

export function memo(component: (props: Props) => ReactNode, areEqual?: (a: Props, b: Props) => boolean): (props: Props) => ReactNode {
  let lastProps: Props | null = null;
  let lastResult: ReactNode = null;
  return (props: Props) => {
    if (lastProps !== null) {
      const equal = areEqual !== undefined ? areEqual(lastProps, props) : shallowEqualProps(lastProps, props);
      if (equal) return lastResult;
    }
    lastProps = props;
    lastResult = component(props);
    return lastResult;
  };
}

function shallowEqualProps(a: Props, b: Props): boolean {
  const ka = Object.keys(a);
  const kb = Object.keys(b);
  if (ka.length !== kb.length) return false;
  for (let i = 0; i < ka.length; i++) {
    if (a[ka[i]] !== b[ka[i]]) return false;
  }
  return true;
}

export class Component {
  readonly componentId: number;
  readonly props: Props;
  state: Props;
  constructor(props: Props) {
    this.componentId = nextComponentId++;
    this.props = props;
    this.state = {};
  }
  setState(partial: Props | ((prev: Props) => Props)): void {
    const next = typeof partial === "function" ? partial(this.state) : partial;
    const merged: Props = {};
    const oldKeys = Object.keys(this.state);
    for (let i = 0; i < oldKeys.length; i++) merged[oldKeys[i]] = this.state[oldKeys[i]];
    const newKeys = Object.keys(next);
    for (let i = 0; i < newKeys.length; i++) merged[newKeys[i]] = next[newKeys[i]];
    this.state = merged;
    scheduleComponentUpdate(this);
  }
  render(): ReactNode {
    return null;
  }
}

export class PureComponent extends Component {}

export interface Context<T> {
  readonly _id: number;
  readonly Provider: (props: Props) => ReactNode;
  readonly Consumer: (props: Props) => ReactNode;
  readonly defaultValue: T;
}

let nextContextId = 1;
const contextValues = new Map<number, unknown>();

export function createContext<T>(defaultValue: T): Context<T> {
  const id = nextContextId++;
  contextValues.set(id, defaultValue);
  const Provider = (props: Props): ReactNode => {
    const prev = contextValues.get(id);
    contextValues.set(id, props.value);
    const children = props.children;
    contextValues.set(id, prev);
    return children as ReactNode;
  };
  const Consumer = (props: Props): ReactNode => {
    const render = props.children;
    if (typeof render === "function") return (render as (v: T) => ReactNode)(contextValues.get(id) as T);
    return null;
  };
  return { _id: id, Provider, Consumer, defaultValue };
}

// ---------------------------------------------------------------------------
// Hook state machine
// ---------------------------------------------------------------------------

export interface ComponentContext {
  readonly id: number;
  readonly instance: Component | null;
  hooks: unknown[];
  cursor: number;
  children: ComponentContext[];
  markDirty: () => void;
}

export interface EffectRecord {
  create: () => (() => void) | void;
  cleanup: (() => void) | null;
  deps: unknown[] | null;
}

let activeComponent: ComponentContext | null = null;
let nextComponentId = 1;
const pendingEffects: EffectRecord[] = [];
const componentUpdaters = new Map<number, () => void>();

export function setComponentUpdater(id: number, updater: () => void): void {
  componentUpdaters.set(id, updater);
}

export function removeComponentUpdater(id: number): void {
  componentUpdaters.delete(id);
}

function scheduleComponentUpdate(instance: { readonly componentId: number }): void {
  const updater = componentUpdaters.get(instance.componentId);
  if (updater !== undefined) updater();
}

export function withActiveComponent<T>(ctx: ComponentContext, fn: () => T): T {
  const prev = activeComponent;
  activeComponent = ctx;
  ctx.cursor = 0;
  try {
    return fn();
  } finally {
    activeComponent = prev;
  }
}

export function currentContext(): ComponentContext {
  if (activeComponent === null) throw new Error("Hooks can only be called inside a component");
  return activeComponent;
}

export function enqueueEffect(record: EffectRecord): void {
  pendingEffects.push(record);
}

export function drainEffects(): void {
  while (pendingEffects.length > 0) {
    const record = pendingEffects.shift();
    if (record === undefined) break;
    if (record.cleanup !== null) record.cleanup();
    const cleanup = record.create();
    record.cleanup = typeof cleanup === "function" ? cleanup : null;
  }
}

export function useState<S>(initial: S | (() => S)): [S, (next: S | ((prev: S) => S)) => void] {
  const ctx = currentContext();
  const idx = ctx.cursor++;
  if (ctx.hooks.length <= idx) {
    ctx.hooks.push(typeof initial === "function" ? (initial as () => S)() : initial);
  }
  const setValue = (next: S | ((prev: S) => S)): void => {
    const prev = ctx.hooks[idx] as S;
    const value = typeof next === "function" ? (next as (p: S) => S)(prev) : next;
    if (value !== prev) {
      ctx.hooks[idx] = value;
      ctx.markDirty();
    }
  };
  return [ctx.hooks[idx] as S, setValue];
}

export function useReducer<S, A>(reducer: (state: S, action: A) => S, initial: S): [S, (action: A) => void] {
  const ctx = currentContext();
  const idx = ctx.cursor++;
  if (ctx.hooks.length <= idx) ctx.hooks.push(initial);
  const dispatch = (action: A): void => {
    const prev = ctx.hooks[idx] as S;
    const next = reducer(prev, action);
    if (next !== prev) {
      ctx.hooks[idx] = next;
      ctx.markDirty();
    }
  };
  return [ctx.hooks[idx] as S, dispatch];
}

export function useRef<T>(initial: T): { current: T } {
  const ctx = currentContext();
  const idx = ctx.cursor++;
  if (ctx.hooks.length <= idx) ctx.hooks.push({ current: initial });
  return ctx.hooks[idx] as { current: T };
}

export function useMemo<T>(factory: () => T, deps: unknown[]): T {
  const ctx = currentContext();
  const idx = ctx.cursor++;
  const existing = ctx.hooks[idx] as { value: T; deps: unknown[] } | undefined;
  if (existing !== undefined && depsEqual(existing.deps, deps)) return existing.value;
  const value = factory();
  ctx.hooks[idx] = { value, deps };
  return value;
}

export function useCallback<T extends (...args: unknown[]) => unknown>(fn: T, deps: unknown[]): T {
  return useMemo(() => fn, deps);
}

function depsEqual(a: unknown[] | null, b: unknown[] | null): boolean {
  if (a === null || b === null || a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
  return true;
}

export function useEffect(create: () => (() => void) | void, deps?: unknown[]): void {
  const ctx = currentContext();
  const idx = ctx.cursor++;
  const existing = ctx.hooks[idx] as EffectRecord | undefined;
  if (existing !== undefined && deps !== undefined && depsEqual(existing.deps, deps)) return;
  enqueueEffect({ create, cleanup: existing?.cleanup ?? null, deps: deps ?? null });
  ctx.hooks[idx] = { create, cleanup: existing?.cleanup ?? null, deps: deps ?? null };
}

export function useLayoutEffect(create: () => (() => void) | void, deps?: unknown[]): void {
  useEffect(create, deps);
}

export function useContext<T>(context: Context<T>): T {
  currentContext();
  return contextValues.get(context._id) as T;
}

export function useId(): string {
  const ctx = currentContext();
  const idx = ctx.cursor++;
  if (ctx.hooks.length <= idx) ctx.hooks.push(":" + String(ctx.id) + ":");
  return ctx.hooks[idx] as string;
}

export function useDebugValue(_value: unknown): void {}

export function useSyncExternalStore<T>(subscribe: (cb: () => void) => () => void, getSnapshot: () => T): T {
  const ctx = currentContext();
  const idx = ctx.cursor++;
  const value = getSnapshot();
  if (ctx.hooks[idx] === undefined) {
    ctx.hooks[idx] = true;
    subscribe(() => ctx.markDirty());
  }
  return value;
}

export function useDeferredValue<T>(value: T): T {
  return value;
}

export function useTransition(): [boolean, (fn: () => void) => void] {
  return [false, (fn: () => void) => fn()];
}

export function useOptimistic<T>(state: T): [T, (next: T) => void] {
  return useState(state);
}

export function useActionState<S, A>(action: (state: S, payload: A) => S, initial: S): [S, (payload: A) => void, boolean] {
  const [state, setState] = useState(initial);
  return [state, (payload: A) => setState(action(state, payload)), false];
}

export function startTransition(fn: () => void): void {
  fn();
}

export function createPortal(children: ReactNode, _container: unknown): ReactNode {
  return children;
}
