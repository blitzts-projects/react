/** Build-time flags and Flow global types emitted by facebook/react sources. */
declare const __DEV__: boolean;
declare const __PROFILE__: boolean;
declare const __EXPERIMENTAL__: boolean;
declare const __VARIANT__: boolean;
declare const __NEXT_MAJOR__: boolean;
declare const __REACT_DEVTOOLS_GLOBAL_HOOK__: unknown;
declare const IS_REACT_ACT_ENVIRONMENT: boolean;

type TimeoutID = number;
type EventListenerOptionsOrUseCapture = boolean | { capture?: boolean };
type React$Node = unknown;
type React$Element = unknown;
type React$ElementType = unknown;
type React$ElementRef<E> = unknown;
type React$ElementConfig<T> = T;
type React$RefSetter<T> = (value: T | null) => void;
type React$Portal = unknown;
type React$Key = string | number;
type ConsoleTask = { name: string; run: (fn: () => void) => void };
type CallSite = { getFileName(): string | null; getLineNumber(): number | null; getColumnNumber(): number | null };
type FormData = unknown;
type mixin$Animatable = unknown;
type $FlowFixMe = unknown;

interface Console {
  timeStamp(label: string, start?: number, duration?: number, track?: string, group?: string, color?: string): void;
}

interface ErrorConstructor {
  prepareStackTrace?: unknown;
}
