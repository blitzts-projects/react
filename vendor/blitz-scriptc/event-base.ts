/// <reference path="./blitz.d.ts" />
//! Shared event base and modifier/phase flags for the Blitz DOM layer.

// keyboard_types::Modifiers bit flags used by Blitz.
export const MOD_ALT = 0x01;
export const MOD_ALT_GRAPH = 0x02;
export const MOD_CONTROL = 0x08;
export const MOD_META = 0x40;
export const MOD_SHIFT = 0x200;

export const EVENT_PHASE_CAPTURING = 1;
export const EVENT_PHASE_AT_TARGET = 2;
export const EVENT_PHASE_BUBBLING = 3;

export const EVENT_FLAG_STOP_PROPAGATION = 1;
export const EVENT_FLAG_STOP_IMMEDIATE = 2;
export const EVENT_FLAG_PREVENT_DEFAULT = 4;

/** DOM node target type (kept as `object` to avoid a cycle with `dom.ts`). */
export type EventTargetNode = object;

/** Unified event object for engine-dispatched events and script-constructed events. */
export class BlitzEvent {
  type: string;
  target: EventTargetNode | null;
  currentTarget: EventTargetNode | null;
  clientX: number;
  clientY: number;
  /** Web `KeyboardEvent.key` (engine key codes are in `keyCode`). */
  key: string | null = "";
  /** Blitz's raw `key_code` value. */
  keyCode: number;
  modifiers: number;
  defaultPrevented: boolean = false;
  altKey: boolean;
  ctrlKey: boolean;
  metaKey: boolean;
  shiftKey: boolean;
  button: number = 0;
  buttons: number = 0;
  detail: unknown = null;
  screenX: number = 0;
  screenY: number = 0;
  pageX: number = 0;
  pageY: number = 0;
  relatedTarget: EventTargetNode | null = null;
  isPrimary: boolean = false;
  pointerId: number = 0;
  pointerType: string = "";
  pressure: number = 0;
  charCode: number = 0;
  which: number = 0;
  bubbles: boolean = true;
  cancelable: boolean = true;
  composed: boolean = false;
  eventPhase: number = EVENT_PHASE_AT_TARGET;
  isTrusted: boolean = true;
  timeStamp: number = 0;
  /** Populated for `popstate` events. */
  state: unknown = null;
  /** Populated for `hashchange` events. */
  oldURL: string = "";
  newURL: string = "";
  /** Tail of the propagation path (document, window) appended by the DOM layer. */
  pathSuffix: EventTargetNode[] = [];
  /** Web-standard event fields used by CustomEvent / MessageEvent / ErrorEvent / etc. */
  code: string = "";
  location: number = 0;
  repeat: boolean = false;
  message: string = "";
  error: unknown = null;
  data: unknown = null;
  origin: string = "";
  lastEventId: string = "";
  inputType: string = "";
  clipboardData: unknown = null;
  deltaX: number = 0;
  deltaY: number = 0;
  deltaZ: number = 0;
  deltaMode: number = 0;
  constructor(
    type: string,
    target: EventTargetNode | null,
    currentTarget: EventTargetNode | null,
    clientX: number,
    clientY: number,
    keyCode: number,
    modifiers: number,
    state: unknown = null,
    oldURL: string = "",
    newURL: string = "",
  ) {
    this.type = type;
    this.target = target;
    this.currentTarget = currentTarget;
    this.clientX = clientX;
    this.clientY = clientY;
    this.keyCode = keyCode;
    this.modifiers = modifiers;
    this.altKey = (modifiers & MOD_ALT) !== 0;
    this.ctrlKey = (modifiers & MOD_CONTROL) !== 0;
    this.metaKey = (modifiers & MOD_META) !== 0;
    this.shiftKey = (modifiers & MOD_SHIFT) !== 0;
    this.state = state;
    this.oldURL = oldURL;
    this.newURL = newURL;
  }
  propagationStopped: boolean = false;
  immediateStopped: boolean = false;
  preventDefault(): void {
    if (this.cancelable) this.defaultPrevented = true;
  }
  stopPropagation(): void {
    this.propagationStopped = true;
  }
  stopImmediatePropagation(): void {
    this.immediateStopped = true;
    this.propagationStopped = true;
  }
  /** DOM-standard propagation path: target → ancestors → document → window. */
  composedPath(): EventTargetNode[] {
    const path: EventTargetNode[] = [];
    let cur: EventTargetNode | null = this.target;
    while (cur !== null) {
      path.push(cur);
      const node = cur as unknown as { readonly parentNode?: EventTargetNode | null };
      const next = node.parentNode;
      cur = next === undefined || next === null ? null : next;
    }
    for (let i = 0; i < this.pathSuffix.length; i++) path.push(this.pathSuffix[i]);
    return path;
  }
  /** Flags returned to the C event dispatcher. */
  dispatchFlags(): number {
    let flags = 0;
    if (this.propagationStopped) flags |= EVENT_FLAG_STOP_PROPAGATION;
    if (this.immediateStopped) flags |= EVENT_FLAG_STOP_IMMEDIATE;
    if (this.defaultPrevented) flags |= EVENT_FLAG_PREVENT_DEFAULT;
    return flags;
  }
}

export type EventListener = (event: BlitzEvent) => void;
