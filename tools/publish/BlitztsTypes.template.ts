/**
 * Public React-compatible type surface aligned with @types/react@19.1.8.
 * Strict TypeScript only: no `any`, no dev-only guards, no dynamic slots.
 * The official React Flow sources ship internal implementation types; this
 * module supplies the application-facing types normally provided by @types/react.
 */


export type Key = string | number;
export type ReactNode = unknown;
export type ReactNodeList = ReactNode;
export type ReactFragment = Iterable<ReactNode> | null | boolean | undefined;
export type ReactText = string | number;
export type ReactElement<P = Record<string, unknown>> = {
  $$typeof?: symbol | number;
  type: unknown;
  key: Key | null;
  props: P;
};

export type ComponentType<P = Record<string, unknown>> =
  ((props: P) => ReactNode) | { new (props: P): unknown };
export type FunctionComponent<P = Record<string, unknown>> = (props: P) => ReactNode;
export type FC<P = Record<string, unknown>> = FunctionComponent<P>;
export type ComponentClass<P = Record<string, unknown>> = { new (props: P): unknown };

export type ComponentProps<T> =
  T extends (props: infer P) => unknown ? P
    : T extends { new (props: infer P): unknown } ? P
      : T extends { props: infer P } ? P
        : Record<string, unknown>;
export type ComponentPropsWithoutRef<T> = ComponentProps<T>;
export type PropsWithChildren<P = Record<string, unknown>> = P & { children?: ReactNode };

export type RefCallback<T> = (instance: T | null) => void;
export type RefObject<T> = { current: T | null };
export type Ref<T> = RefCallback<T> | RefObject<T> | null;

export interface CSSProperties {
  [property: string]: string | number | null | undefined;
}

export interface SyntheticEvent<T = unknown, E = unknown> {
  nativeEvent: E;
  currentTarget: T;
  target: T;
  bubbles: boolean;
  cancelable: boolean;
  defaultPrevented: boolean;
  eventPhase: number;
  isTrusted: boolean;
  type: string;
  timeStamp: number;
  preventDefault(): void;
  stopPropagation(): void;
  isDefaultPrevented(): boolean;
  isPropagationStopped(): boolean;
  persist(): void;
}

export type EventHandler<E = SyntheticEvent> = (event: E) => void;
export type UIEvent<T = unknown> = SyntheticEvent<T> & { detail: number; view: unknown };
export type UIEventHandler<T = unknown> = EventHandler<UIEvent<T>>;
export type FocusEvent<T = unknown> = SyntheticEvent<T> & { relatedTarget: unknown };
export type FocusEventHandler<T = unknown> = EventHandler<FocusEvent<T>>;
export type ClipboardEvent<T = unknown> = SyntheticEvent<T> & { clipboardData: unknown };
export type ClipboardEventHandler<T = unknown> = EventHandler<ClipboardEvent<T>>;
export type CompositionEvent<T = unknown> = SyntheticEvent<T> & { data: string };
export type CompositionEventHandler<T = unknown> = EventHandler<CompositionEvent<T>>;
export type FormEvent<T = unknown> = SyntheticEvent<T>;
export type FormEventHandler<T = unknown> = EventHandler<FormEvent<T>>;
export type ChangeEvent<T = unknown> = SyntheticEvent<T> & { target: { value: string } & T };
export type ChangeEventHandler<T = unknown> = EventHandler<ChangeEvent<T>>;
export type InputEvent<T = unknown> = SyntheticEvent<T> & { data: string | null };
export type MouseEvent<T = unknown> = SyntheticEvent<T> & {
  altKey: boolean;
  button: number;
  buttons: number;
  clientX: number;
  clientY: number;
  ctrlKey: boolean;
  metaKey: boolean;
  movementX: number;
  movementY: number;
  offsetX: number;
  offsetY: number;
  pageX: number;
  pageY: number;
  relatedTarget: unknown;
  screenX: number;
  screenY: number;
  shiftKey: boolean;
  x: number;
  y: number;
};
export type MouseEventHandler<T = unknown> = EventHandler<MouseEvent<T>>;
export type PointerEvent<T = unknown> = MouseEvent<T> & {
  pointerId: number;
  pointerType: string;
  pressure: number;
  isPrimary: boolean;
  width: number;
  height: number;
};
export type PointerEventHandler<T = unknown> = EventHandler<PointerEvent<T>>;
export type KeyboardEvent<T = unknown> = SyntheticEvent<T> & {
  key: string;
  code: string;
  altKey: boolean;
  ctrlKey: boolean;
  metaKey: boolean;
  shiftKey: boolean;
  repeat: boolean;
  locale: string;
  charCode: number;
  keyCode: number;
  which: number;
};
export type KeyboardEventHandler<T = unknown> = EventHandler<KeyboardEvent<T>>;
export type WheelEvent<T = unknown> = MouseEvent<T> & {
  deltaX: number;
  deltaY: number;
  deltaZ: number;
  deltaMode: number;
};
export type WheelEventHandler<T = unknown> = EventHandler<WheelEvent<T>>;
export type DragEvent<T = unknown> = MouseEvent<T> & { dataTransfer: unknown };
export type DragEventHandler<T = unknown> = EventHandler<DragEvent<T>>;
export type TouchEvent<T = unknown> = UIEvent<T> & { touches: unknown; changedTouches: unknown };
export type TouchEventHandler<T = unknown> = EventHandler<TouchEvent<T>>;
export type AnimationEvent<T = unknown> = SyntheticEvent<T> & { animationName: string; elapsedTime: number };
export type AnimationEventHandler<T = unknown> = EventHandler<AnimationEvent<T>>;
export type TransitionEvent<T = unknown> = SyntheticEvent<T> & { propertyName: string; elapsedTime: number };
export type TransitionEventHandler<T = unknown> = EventHandler<TransitionEvent<T>>;

export interface AriaAttributes {
  [aria: `aria-${string}`]: string | number | boolean | undefined;
}

export interface DOMAttributes<T = unknown> {
  children?: ReactNode;
  dangerouslySetInnerHTML?: { __html: string };
  onClick?: MouseEventHandler<T>;
  onDoubleClick?: MouseEventHandler<T>;
  onMouseDown?: MouseEventHandler<T>;
  onMouseUp?: MouseEventHandler<T>;
  onMouseEnter?: MouseEventHandler<T>;
  onMouseLeave?: MouseEventHandler<T>;
  onMouseMove?: MouseEventHandler<T>;
  onMouseOver?: MouseEventHandler<T>;
  onMouseOut?: MouseEventHandler<T>;
  onPointerDown?: PointerEventHandler<T>;
  onPointerUp?: PointerEventHandler<T>;
  onPointerMove?: PointerEventHandler<T>;
  onPointerEnter?: PointerEventHandler<T>;
  onPointerLeave?: PointerEventHandler<T>;
  onPointerCancel?: PointerEventHandler<T>;
  onKeyDown?: KeyboardEventHandler<T>;
  onKeyUp?: KeyboardEventHandler<T>;
  onKeyPress?: KeyboardEventHandler<T>;
  onFocus?: FocusEventHandler<T>;
  onBlur?: FocusEventHandler<T>;
  onChange?: ChangeEventHandler<T>;
  onInput?: FormEventHandler<T>;
  onSubmit?: FormEventHandler<T>;
  onReset?: FormEventHandler<T>;
  onWheel?: WheelEventHandler<T>;
  onScroll?: UIEventHandler<T>;
  onDrag?: DragEventHandler<T>;
  onDragStart?: DragEventHandler<T>;
  onDragEnd?: DragEventHandler<T>;
  onDragOver?: DragEventHandler<T>;
  onDragEnter?: DragEventHandler<T>;
  onDragLeave?: DragEventHandler<T>;
  onDrop?: DragEventHandler<T>;
  onCopy?: ClipboardEventHandler<T>;
  onCut?: ClipboardEventHandler<T>;
  onPaste?: ClipboardEventHandler<T>;
  onCompositionStart?: CompositionEventHandler<T>;
  onCompositionUpdate?: CompositionEventHandler<T>;
  onCompositionEnd?: CompositionEventHandler<T>;
  onTouchStart?: TouchEventHandler<T>;
  onTouchMove?: TouchEventHandler<T>;
  onTouchEnd?: TouchEventHandler<T>;
  onAnimationStart?: AnimationEventHandler<T>;
  onAnimationEnd?: AnimationEventHandler<T>;
  onTransitionEnd?: TransitionEventHandler<T>;
  onContextMenu?: MouseEventHandler<T>;
  onSelect?: EventHandler<SyntheticEvent<T>>;
  onLoad?: EventHandler<SyntheticEvent<T>>;
  onError?: EventHandler<SyntheticEvent<T>>;
  onToggle?: EventHandler<SyntheticEvent<T>>;
}

export interface HTMLAttributes<T = unknown> extends DOMAttributes<T> {
  [prop: string]: unknown;
  key?: Key | null;
  ref?: Ref<T>;
  className?: string;
  id?: string;
  style?: CSSProperties;
  role?: string;
  tabIndex?: number;
  hidden?: boolean;
  title?: string;
  lang?: string;
  dir?: string;
  draggable?: boolean;
  contentEditable?: boolean | string;
  spellCheck?: boolean;
  autoFocus?: boolean;
  accessKey?: string;
  slot?: string;
  translate?: "yes" | "no";
  ariaLabel?: string;
  ariaHidden?: boolean | "true" | "false";
}

export interface SVGAttributes<T = unknown> extends HTMLAttributes<T> {
  viewBox?: string;
  fill?: string;
  stroke?: string;
  strokeWidth?: string | number;
  width?: string | number;
  height?: string | number;
  xmlns?: string;
  d?: string;
  preserveAspectRatio?: string;
}

export interface ButtonHTMLAttributes<T = unknown> extends HTMLAttributes<T> {
  type?: "button" | "submit" | "reset";
  disabled?: boolean;
  form?: string;
  name?: string;
  value?: string | number;
  autoFocus?: boolean;
}

export interface InputHTMLAttributes<T = unknown> extends HTMLAttributes<T> {
  type?: string;
  name?: string;
  value?: string | number;
  defaultValue?: string | number;
  checked?: boolean;
  defaultChecked?: boolean;
  placeholder?: string;
  disabled?: boolean;
  readOnly?: boolean;
  required?: boolean;
  multiple?: boolean;
  accept?: string;
  alt?: string;
  src?: string;
  min?: string | number;
  max?: string | number;
  step?: string | number;
  pattern?: string;
  maxLength?: number;
  minLength?: number;
  autoComplete?: string;
  autoFocus?: boolean;
  form?: string;
  list?: string;
  size?: number;
  capture?: boolean | string;
}

export interface TextareaHTMLAttributes<T = unknown> extends HTMLAttributes<T> {
  name?: string;
  value?: string | number;
  defaultValue?: string | number;
  placeholder?: string;
  disabled?: boolean;
  readOnly?: boolean;
  required?: boolean;
  rows?: number;
  cols?: number;
  maxLength?: number;
  minLength?: number;
  wrap?: string;
  autoComplete?: string;
  autoFocus?: boolean;
  form?: string;
}

export interface SelectHTMLAttributes<T = unknown> extends HTMLAttributes<T> {
  name?: string;
  value?: string | number;
  defaultValue?: string | number;
  disabled?: boolean;
  required?: boolean;
  multiple?: boolean;
  size?: number;
  autoComplete?: string;
  autoFocus?: boolean;
  form?: string;
}

export interface AnchorHTMLAttributes<T = unknown> extends HTMLAttributes<T> {
  href?: string;
  target?: string;
  rel?: string;
  download?: string | boolean;
  hrefLang?: string;
  media?: string;
  type?: string;
  referrerPolicy?: string;
}

export interface LabelHTMLAttributes<T = unknown> extends HTMLAttributes<T> {
  htmlFor?: string;
  form?: string;
}

export interface ImgHTMLAttributes<T = unknown> extends HTMLAttributes<T> {
  src?: string;
  alt?: string;
  width?: string | number;
  height?: string | number;
  loading?: "eager" | "lazy";
  decoding?: "async" | "sync" | "auto";
  srcSet?: string;
  sizes?: string;
  referrerPolicy?: string;
  crossOrigin?: "anonymous" | "use-credentials";
}

export interface FormHTMLAttributes<T = unknown> extends HTMLAttributes<T> {
  action?: string;
  method?: string;
  encType?: string;
  name?: string;
  noValidate?: boolean;
  target?: string;
}

export interface IframeHTMLAttributes<T = unknown> extends HTMLAttributes<T> {
  src?: string;
  srcDoc?: string;
  title?: string;
  width?: string | number;
  height?: string | number;
  sandbox?: string;
  allow?: string;
  loading?: "eager" | "lazy";
  referrerPolicy?: string;
}

export interface AbstractView { [key: string]: unknown; }
export type ActionDispatch<A> = (action: A) => void;
export interface AllHTMLAttributes<T = unknown> extends HTMLAttributes<T> {}
export type AnyActionArg = unknown;
export interface AreaHTMLAttributes<T = unknown> extends HTMLAttributes<T> {}
export type AriaRole = string;
export interface Attributes { key?: Key | null; }
export interface AudioHTMLAttributes<T = unknown> extends HTMLAttributes<T> { src?: string; autoPlay?: boolean; controls?: boolean; loop?: boolean; muted?: boolean; preload?: string; }
export type AutoFill = string;
export type AutoFillAddressKind = string;
export type AutoFillBase = string;
export type AutoFillContactField = string;
export type AutoFillContactKind = string;
export type AutoFillCredentialField = string;
export type AutoFillField = string;
export type AutoFillNormalField = string;
export type AutoFillSection = string;
export interface BaseHTMLAttributes<T = unknown> extends HTMLAttributes<T> {}
export type BaseSyntheticEvent<T = unknown> = SyntheticEvent<T>;
export interface BlockquoteHTMLAttributes<T = unknown> extends HTMLAttributes<T> {}
export type CElement<P = Record<string, unknown>, T = unknown> = ReactElement<P>;
export interface CanvasHTMLAttributes<T = unknown> extends HTMLAttributes<T> {}
export interface ClassAttributes<T> extends Attributes { ref?: Ref<T>; }
export type ClassType<P, T = unknown, C extends { new (props: P): T } = { new (props: P): T }> = C;
export type ClassicComponent<P = Record<string, unknown>, S = unknown> = ComponentClass<P>;
export type ClassicComponentClass<P = Record<string, unknown>> = ComponentClass<P>;
export type ClassicElement<P> = ReactElement<P>;
export interface ColHTMLAttributes<T = unknown> extends HTMLAttributes<T> {}
export interface ColgroupHTMLAttributes<T = unknown> extends HTMLAttributes<T> {}
export type ComponentElement<P, T> = ReactElement<P>;
export interface ComponentLifecycle<P = Record<string, unknown>, S = unknown> { componentDidMount?(): void; componentWillUnmount?(): void; shouldComponentUpdate?(nextProps: P, nextState: S): boolean; componentDidUpdate?(prevProps: P, prevState: S): void; }
export type ComponentPropsWithRef<T> = ComponentProps<T> & RefAttributes<unknown>;
export type ComponentRef<T> = T extends { new (props: unknown): infer I } ? I : unknown;
export type ComponentState = Record<string, unknown>;
export type Consumer<T> = (props: ConsumerProps<T>) => ReactNode;
export interface ConsumerProps<T> { children: (value: T) => ReactNode; }
export interface Context<T> { Provider: Provider<T>; Consumer: Consumer<T>; displayName?: string; }
export type ContextType<C> = C extends Context<infer T> ? T : unknown;
export type CustomComponentPropsWithRef<T> = ComponentProps<T> & RefAttributes<unknown>;
export type DOMElement<P = Record<string, unknown>> = ReactElement<P>;
export type DO_NOT_USE_OR_YOU_WILL_BE_FIRED_CALLBACK_REF_RETURN_VALUES = unknown;
export type DO_NOT_USE_OR_YOU_WILL_BE_FIRED_EXPERIMENTAL_FORM_ACTIONS = unknown;
export type DO_NOT_USE_OR_YOU_WILL_BE_FIRED_EXPERIMENTAL_IMG_SRC_TYPES = unknown;
export type DO_NOT_USE_OR_YOU_WILL_BE_FIRED_EXPERIMENTAL_MEDIA_SRC_TYPES = unknown;
export type DO_NOT_USE_OR_YOU_WILL_BE_FIRED_EXPERIMENTAL_REACT_NODES = unknown;
export interface DataHTMLAttributes<T = unknown> extends HTMLAttributes<T> {}
export interface DelHTMLAttributes<T = unknown> extends HTMLAttributes<T> {}
export type DependencyList = readonly unknown[];
export interface DeprecatedLifecycle<P = Record<string, unknown>, S = unknown> { componentWillMount?(): void; componentWillReceiveProps?(nextProps: P, nextContext: unknown): void; componentWillUpdate?(nextProps: P, nextState: S): void; }
export type DetailedHTMLProps<E extends HTMLAttributes<T>, T> = E & ClassAttributes<T>;
export type DetailedReactHTMLElement<P extends HTMLAttributes<T>, T> = ReactElement<P>;
export interface DetailsHTMLAttributes<T = unknown> extends HTMLAttributes<T> {}
export interface DialogHTMLAttributes<T = unknown> extends HTMLAttributes<T> {}
export type Dispatch<A> = (action: A) => void;
export type DispatchWithoutAction = () => void;
export type EffectCallback = () => void | (() => void);
export type ElementRef<C> = C extends { new (props: unknown): infer I } ? I : unknown;
export type ElementType<P = Record<string, unknown>> = string | ComponentType<P>;
export interface EmbedHTMLAttributes<T = unknown> extends HTMLAttributes<T> {}
export interface ErrorInfo { componentStack?: string | null; digest?: string | null; }
export interface ExoticComponent<P = Record<string, unknown>> { (props: P): ReactNode; readonly $$typeof: symbol; }
export interface FieldsetHTMLAttributes<T = unknown> extends HTMLAttributes<T> {}
export interface ForwardRefExoticComponent<P> extends NamedExoticComponent<P> { defaultProps?: Partial<P>; displayName?: string; }
export type ForwardRefRenderFunction<T, P = Record<string, unknown>> = (props: P, ref: ForwardedRef<T>) => ReactNode;
export type ForwardedRef<T> = ((instance: T | null) => void) | RefObject<T> | null;
export interface FragmentProps { children?: ReactNode; key?: Key | null; }
export type FunctionComponentElement<P> = ReactElement<P>;
export type GetDerivedStateFromError<E> = (error: E) => Record<string, unknown> | null;
export type GetDerivedStateFromProps<P, S> = (props: P, state: S) => Partial<S> | null;
export type HTMLAttributeAnchorTarget = '_self' | '_blank' | '_parent' | '_top' | (string & {});
export type HTMLAttributeReferrerPolicy = '' | 'no-referrer' | 'no-referrer-when-downgrade' | 'origin' | 'origin-when-cross-origin' | 'same-origin' | 'strict-origin' | 'strict-origin-when-cross-origin' | 'unsafe-url';
export type HTMLElementType = string;
export type HTMLInputAutoCompleteAttribute = string;
export type HTMLInputTypeAttribute = 'button' | 'checkbox' | 'color' | 'date' | 'datetime-local' | 'email' | 'file' | 'hidden' | 'image' | 'month' | 'number' | 'password' | 'radio' | 'range' | 'reset' | 'search' | 'submit' | 'tel' | 'text' | 'time' | 'url' | 'week' | (string & {});
export type HTMLProps<T = unknown> = AllHTMLAttributes<T> & ClassAttributes<T>;
export interface HtmlHTMLAttributes<T = unknown> extends HTMLAttributes<T> {}
export type InputEventHandler<T = unknown> = EventHandler<InputEvent<T>>;
export interface InsHTMLAttributes<T = unknown> extends HTMLAttributes<T> {}
export type InvalidEvent<T = unknown> = SyntheticEvent<T>;
export type JSXElementConstructor<P> = ((props: P) => ReactNode) | { new (props: P): unknown };
export interface KeygenHTMLAttributes<T = unknown> extends HTMLAttributes<T> {}
export interface LazyExoticComponent<T> extends ExoticComponent<ComponentProps<T>> { readonly _result: T; }
export type LegacyRef<T> = string | Ref<T>;
export interface LiHTMLAttributes<T = unknown> extends HTMLAttributes<T> {}
export interface LinkHTMLAttributes<T = unknown> extends HTMLAttributes<T> {}
export interface MapHTMLAttributes<T = unknown> extends HTMLAttributes<T> {}
export interface MediaHTMLAttributes<T = unknown> extends HTMLAttributes<T> {}
export interface MemoExoticComponent<T> extends NamedExoticComponent<ComponentProps<T>> { readonly type: T; }
export interface MenuHTMLAttributes<T = unknown> extends HTMLAttributes<T> {}
export interface MetaHTMLAttributes<T = unknown> extends HTMLAttributes<T> {}
export interface MeterHTMLAttributes<T = unknown> extends HTMLAttributes<T> {}
export type ModifierKey = 'Alt' | 'Control' | 'Meta' | 'Shift';
export interface MutableRefObject<T> { current: T; }
export interface NamedExoticComponent<P = Record<string, unknown>> extends ExoticComponent<P> { displayName?: string; }
export interface NewLifecycle<P = Record<string, unknown>, S = unknown> { getSnapshotBeforeUpdate?(prevProps: P, prevState: S): unknown; }
export interface ObjectHTMLAttributes<T = unknown> extends HTMLAttributes<T> {}
export interface OlHTMLAttributes<T = unknown> extends HTMLAttributes<T> {}
export interface OptgroupHTMLAttributes<T = unknown> extends HTMLAttributes<T> {}
export interface OptionHTMLAttributes<T = unknown> extends HTMLAttributes<T> {}
export type OptionalPostfixToken = string;
export type OptionalPrefixToken = string;
export interface OutputHTMLAttributes<T = unknown> extends HTMLAttributes<T> {}
export interface ParamHTMLAttributes<T = unknown> extends HTMLAttributes<T> {}
export type ProfilerOnRenderCallback = (id: string, phase: string, actualDuration: number, baseDuration: number, startTime: number, commitTime: number) => void;
export interface ProfilerProps { id: string; onRender: ProfilerOnRenderCallback; children?: ReactNode; }
export interface ProgressHTMLAttributes<T = unknown> extends HTMLAttributes<T> {}
export type PropsWithRef<P> = P extends RefAttributes<infer T> ? P : P & RefAttributes<unknown>;
export type PropsWithoutRef<P> = P extends RefAttributes<unknown> ? Omit<P, 'ref'> : P;
export type Provider<T> = (props: ProviderProps<T>) => ReactNode;
export interface ProviderExoticComponent<P> extends ExoticComponent<P> { displayName?: string; }
export interface ProviderProps<T> { value: T; children?: ReactNode; }
export interface QuoteHTMLAttributes<T = unknown> extends HTMLAttributes<T> {}
export type ReactComponentElement<T, P = Record<string, unknown>> = ReactElement<P>;
export type ReactEventHandler<T = unknown> = EventHandler<SyntheticEvent<T>>;
export type ReactHTMLElement<T, P extends HTMLAttributes<T> = HTMLAttributes<T>> = DetailedReactHTMLElement<P, T>;
export type ReactInstance = unknown;
export interface ReactPortal extends ReactElement { containerInfo: unknown; implementation: unknown; children: ReactNode; }
export type ReactSVGElement = ReactElement<SVGAttributes<unknown>>;
export type Reducer<S, A> = (prevState: S, action: A) => S;
export type ReducerState<R> = R extends Reducer<infer S, unknown> ? S : unknown;
export type ReducerWithoutAction<S> = (prevState: S) => S;
export interface RefAttributes<T> extends Attributes { ref?: Ref<T>; }
export type SVGElementType = string;
export interface SVGLineElementAttributes<T = unknown> extends SVGAttributes<T> {}
export type SVGProps<T = unknown> = SVGAttributes<T> & ClassAttributes<T>;
export interface SVGTextElementAttributes<T = unknown> extends SVGAttributes<T> {}
export interface ScriptHTMLAttributes<T = unknown> extends HTMLAttributes<T> {}
export type SetStateAction<S> = S | ((prevState: S) => S);
export interface SlotHTMLAttributes<T = unknown> extends HTMLAttributes<T> {}
export interface SourceHTMLAttributes<T = unknown> extends HTMLAttributes<T> {}
export interface StaticLifecycle<P = Record<string, unknown>, S = unknown> { getDerivedStateFromProps?: GetDerivedStateFromProps<P, S>; getDerivedStateFromError?: GetDerivedStateFromError<unknown>; }
export interface StyleHTMLAttributes<T = unknown> extends HTMLAttributes<T> {}
export interface SuspenseProps { fallback?: ReactNode; children?: ReactNode; }
export interface TableHTMLAttributes<T = unknown> extends HTMLAttributes<T> {}
export interface TdHTMLAttributes<T = unknown> extends HTMLAttributes<T> {}
export interface ThHTMLAttributes<T = unknown> extends HTMLAttributes<T> {}
export interface TimeHTMLAttributes<T = unknown> extends HTMLAttributes<T> {}
export type ToggleEvent<T = unknown> = SyntheticEvent<T> & { newState: string; oldState: string };
export type ToggleEventHandler<T = unknown> = EventHandler<ToggleEvent<T>>;
export interface Touch { identifier: number; target: unknown; clientX: number; clientY: number; pageX: number; pageY: number; screenX: number; screenY: number; radiusX?: number; radiusY?: number; rotationAngle?: number; force?: number; }
export interface TouchList { readonly length: number; item(index: number): Touch | null; [index: number]: Touch; }
export interface TrackHTMLAttributes<T = unknown> extends HTMLAttributes<T> {}
export type TransitionFunction = () => void;
export type TransitionStartFunction = (callback: () => void) => void;
export type Usable<T> = T | Promise<T> | Iterable<T>;
export interface VideoHTMLAttributes<T = unknown> extends HTMLAttributes<T> { src?: string; poster?: string; width?: string | number; height?: string | number; autoPlay?: boolean; controls?: boolean; loop?: boolean; muted?: boolean; playsInline?: boolean; preload?: string; }
export interface WebViewHTMLAttributes<T = unknown> extends HTMLAttributes<T> { src?: string; allowpopups?: boolean; autosize?: boolean; nodeintegration?: boolean; partition?: string; webpreferences?: string; }
