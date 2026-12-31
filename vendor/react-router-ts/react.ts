/**
 * React value + type adapter for @blitzts/react-router.
 *
 * Runtime values are forwarded verbatim from `@blitzts/react` (the statically
 * compiled React 19 reconciler). React's DOM-facing types are supplied here as
 * strict, minimal structural types so the router source needs neither
 * `@types/react` nor the TypeScript DOM lib.
 */
import * as Runtime from "@blitzts/react";

export type ReactNode = unknown;
export interface ReactElement<P = unknown> {
  type: unknown;
  props: P;
  key: string | null;
}
export type ComponentType<P = unknown> =
  | ((props: P) => JSX.Element | null)
  | { new (props: P): unknown };
export type PropsWithChildren<P = unknown> = P & { children?: ReactNode };
export type ErrorInfo = { componentStack: string };
export type CSSProperties = Record<string, string | number | undefined>;
export type HTMLAttributeAnchorTarget = "_self" | "_blank" | "_parent" | "_top" | string;
export interface AnchorHTMLAttributes<T = unknown> {
  href?: string;
  target?: string;
  rel?: string;
  download?: unknown;
  className?: string;
  style?: CSSProperties;
  id?: string;
  onClick?: (event: MouseEvent<HTMLAnchorElement, globalThis.MouseEvent>) => void;
}
export type HTMLAttributes<T = unknown> = Record<string, unknown>;
export type DOMAttributes<T = unknown> = Record<string, unknown>;
export type AriaAttributes = Record<string, unknown>;
export type ComponentProps<T = unknown> = Record<string, unknown>;
export type FragmentProps = { children?: ReactNode; key?: string | null };
export type RefObject<T> = { current: T | null };
export type MutableRefObject<T> = { current: T };
export type RefCallback<T> = (value: T | null) => void;
export type LegacyRef<T> = RefCallback<T> | RefObject<T | null> | null;
export type Ref<T> = RefCallback<T> | RefObject<T | null> | null;
export type ForwardedRef<T> = RefCallback<T> | RefObject<T | null> | null;

export interface SyntheticEvent<T = unknown, E = unknown> {
  type: string;
  target: EventTarget | null;
  currentTarget: Element | null;
  defaultPrevented: boolean;
  preventDefault: () => void;
  stopPropagation: () => void;
  nativeEvent: E;
}
export type MouseEvent<T = unknown, E = unknown> = SyntheticEvent<T, E> & {
  button: number;
  altKey: boolean;
  ctrlKey: boolean;
  metaKey: boolean;
  shiftKey: boolean;
};
export type FocusEvent<T = unknown, E = unknown> = SyntheticEvent<T, E>;
export type TouchEvent<T = unknown, E = unknown> = SyntheticEvent<T, E>;
export type AnimationEvent<T = unknown, E = unknown> = SyntheticEvent<T, E>;
export type TransitionEvent<T = unknown, E = unknown> = SyntheticEvent<T, E>;
export type PointerEvent<T = unknown, E = unknown> = MouseEvent<T, E>;
export type EventHandler<E> = (event: E) => void;

export interface Context<T> {
  Provider: unknown;
  Consumer: unknown;
  displayName?: string;
}

export interface ComponentInstance<P, S> {
  props: P;
  state: S;
  context: unknown;
  refs: unknown;
  setState(partialState: Partial<S> | ((prevState: S, props: P) => Partial<S>) | null, callback?: () => void): void;
  forceUpdate(callback?: () => void): void;
  render(): ReactNode;
}

// Runtime re-exports with the full generic React type surface.
export const Children = {
  forEach: Runtime.Children.forEach as unknown as (
    children: unknown,
    fn: (child: ReactElement, index: number) => void,
  ) => void,
};
export const Fragment = Runtime.Fragment;
export const Suspense = Runtime.Suspense;
export const createRef = Runtime.createRef;
export const isValidElement = Runtime.isValidElement as unknown as (
  object: unknown,
) => object is ReactElement;
export const use = Runtime.use;
export const useCallback = Runtime.useCallback;
export const useContext = Runtime.useContext as unknown as <T>(context: Context<T>) => T;
export const useEffect = Runtime.useEffect;
export const useEffectEvent = Runtime.useEffectEvent;
export const useImperativeHandle = Runtime.useImperativeHandle;
export const useInsertionEffect = Runtime.useInsertionEffect;
export const useLayoutEffect = Runtime.useLayoutEffect;
export const useMemo = Runtime.useMemo;
export const useReducer = Runtime.useReducer;
export const useRef = Runtime.useRef as unknown as <T>(initialValue: T | null) => RefObject<T>;
export const useState = Runtime.useState;
export const useSyncExternalStore = Runtime.useSyncExternalStore;
export const useTransition = Runtime.useTransition;
export const useDeferredValue = Runtime.useDeferredValue;
export const startTransition = Runtime.startTransition;
export const memo = Runtime.memo as unknown as <P>(component: ComponentType<P>) => ComponentType<P>;
export const lazy = Runtime.lazy as unknown as <T>(load: () => Promise<{ default: T }>) => T;

export function createContext<T>(defaultValue: unknown): Context<T> {
  // ReactContext<T>.Provider is the context object itself (Provider === context),
  // so `createElement(context, ...)` is the canonical Provider element.
  return Runtime.createContext(defaultValue);
}
export const Component = Runtime.Component as unknown as {
  new <P = unknown, S = unknown>(props: P, context?: unknown): ComponentInstance<P, S>;
};
export const forwardRef = Runtime.forwardRef as unknown as <T, P>(
  render: (props: P, ref: ForwardedRef<T>) => JSX.Element | null,
) => (props: P & { ref?: Ref<T> }) => JSX.Element | null;
export const createElement = Runtime.createElement as unknown as (
  type: unknown,
  props: Record<string, unknown> | null,
  ...children: unknown[]
) => ReactElement;

declare global {
  namespace JSX {
    type Element = { type: unknown; props: unknown; key: string | null };
    interface IntrinsicElements {
      [tagName: string]: Record<string, unknown>;
    }
  }
}
