/// <reference path="./blitz.d.ts" />
//! Web-standard event constructors built on `BlitzEvent`.
//!
//! All classes here are `BlitzEvent` subclasses so they can be passed directly
//! to `window.dispatchEvent` / `element.dispatchEvent` and received by
//! `EventListener` callbacks with their standard fields intact.

import { BlitzEvent, MOD_ALT, MOD_CONTROL, MOD_META, MOD_SHIFT } from "./event-base.ts";

export interface EventInit {
  bubbles?: boolean;
  cancelable?: boolean;
  composed?: boolean;
}

export interface CustomEventInit extends EventInit {
  detail?: unknown;
}

export interface UIEventInit extends EventInit {
  detail?: number;
}

export interface MouseEventInit extends UIEventInit {
  clientX?: number;
  clientY?: number;
  screenX?: number;
  screenY?: number;
  pageX?: number;
  pageY?: number;
  button?: number;
  buttons?: number;
  altKey?: boolean;
  ctrlKey?: boolean;
  metaKey?: boolean;
  shiftKey?: boolean;
}

export interface KeyboardEventInit extends EventInit {
  key?: string;
  code?: string;
  location?: number;
  repeat?: boolean;
  altKey?: boolean;
  ctrlKey?: boolean;
  metaKey?: boolean;
  shiftKey?: boolean;
  charCode?: number;
  which?: number;
}

export interface WheelEventInit extends MouseEventInit {
  deltaX?: number;
  deltaY?: number;
  deltaZ?: number;
  deltaMode?: number;
}

export interface PointerEventInit extends MouseEventInit {
  pointerId?: number;
  pointerType?: string;
  pressure?: number;
  isPrimary?: boolean;
}

export interface InputEventInit extends UIEventInit {
  data?: string | null;
  inputType?: string;
  isComposing?: boolean;
}

export interface FocusEventInit extends UIEventInit {}

export interface ClipboardEventInit extends EventInit {
  clipboardData?: unknown;
}

export interface StorageEventInit extends EventInit {
  key?: string | null;
  oldValue?: string | null;
  newValue?: string | null;
  url?: string | null;
}

export interface MessageEventInit extends EventInit {
  data?: unknown;
  origin?: string;
  lastEventId?: string;
}

export interface CompositionEventInit extends UIEventInit {
  data?: string | null;
}

export interface ErrorEventInit extends EventInit {
  message?: string;
  filename?: string;
  lineno?: number;
  colno?: number;
  error?: unknown;
}

export interface DragEventInit extends MouseEventInit {
  dataTransfer?: unknown;
}

function initFlags(evt: BlitzEvent, init: EventInit): void {
  if (init.bubbles !== undefined) evt.bubbles = init.bubbles;
  if (init.cancelable !== undefined) evt.cancelable = init.cancelable;
  if (init.composed !== undefined) evt.composed = init.composed;
}

function initModifiers(evt: BlitzEvent, init: MouseEventInit | KeyboardEventInit): void {
  if (init.altKey !== undefined) evt.altKey = init.altKey;
  if (init.ctrlKey !== undefined) evt.ctrlKey = init.ctrlKey;
  if (init.metaKey !== undefined) evt.metaKey = init.metaKey;
  if (init.shiftKey !== undefined) evt.shiftKey = init.shiftKey;
}

/** Base Web `Event`. */
export class Event extends BlitzEvent {
  constructor(type: string, init: EventInit = {}) {
    super(type, null, null, 0, 0, 0, 0);
    initFlags(this, init);
  }
}

/** `CustomEvent` with an arbitrary `detail` payload. */
export class CustomEvent extends BlitzEvent {
  constructor(type: string, init: CustomEventInit = {}) {
    super(type, null, null, 0, 0, 0, 0);
    initFlags(this, init);
    if (init.detail !== undefined) this.detail = init.detail;
  }
}

/** Base UI event. */
export class UIEvent extends BlitzEvent {
  constructor(type: string, init: UIEventInit = {}) {
    super(type, null, null, 0, 0, 0, 0);
    initFlags(this, init);
    if (init.detail !== undefined) this.detail = init.detail;
  }
}

/** Pointer/mouse event with coordinates and modifier keys. */
export class MouseEvent extends BlitzEvent {
  constructor(type: string, init: MouseEventInit = {}) {
    super(type, null, null, 0, 0, 0, 0);
    initFlags(this, init);
    if (init.clientX !== undefined) this.clientX = init.clientX;
    if (init.clientY !== undefined) this.clientY = init.clientY;
    if (init.screenX !== undefined) this.screenX = init.screenX;
    if (init.screenY !== undefined) this.screenY = init.screenY;
    if (init.pageX !== undefined) this.pageX = init.pageX;
    if (init.pageY !== undefined) this.pageY = init.pageY;
    if (init.button !== undefined) this.button = init.button;
    if (init.buttons !== undefined) this.buttons = init.buttons;
    if (init.detail !== undefined) this.detail = init.detail;
    initModifiers(this, init);
  }
}

/** Keyboard event with `key` / `code` / modifier keys. */
export class KeyboardEvent extends BlitzEvent {
  constructor(type: string, init: KeyboardEventInit = {}) {
    super(type, null, null, 0, 0, 0, 0);
    initFlags(this, init);
    if (init.key !== undefined) this.key = init.key;
    if (init.code !== undefined) this.code = init.code;
    if (init.location !== undefined) this.location = init.location;
    if (init.repeat !== undefined) this.repeat = init.repeat;
    if (init.charCode !== undefined) this.charCode = init.charCode;
    if (init.which !== undefined) this.which = init.which;
    initModifiers(this, init);
  }
}

/** Wheel event with scroll deltas. */
export class WheelEvent extends MouseEvent {
  constructor(type: string, init: WheelEventInit = {}) {
    super(type, init);
    if (init.deltaX !== undefined) this.deltaX = init.deltaX;
    if (init.deltaY !== undefined) this.deltaY = init.deltaY;
    if (init.deltaZ !== undefined) this.deltaZ = init.deltaZ;
    if (init.deltaMode !== undefined) this.deltaMode = init.deltaMode;
  }
}

/** Pointer event with pointer identity and pressure. */
export class PointerEvent extends MouseEvent {
  constructor(type: string, init: PointerEventInit = {}) {
    super(type, init);
    if (init.pointerId !== undefined) this.pointerId = init.pointerId;
    if (init.pointerType !== undefined) this.pointerType = init.pointerType;
    if (init.pressure !== undefined) this.pressure = init.pressure;
    if (init.isPrimary !== undefined) this.isPrimary = init.isPrimary;
  }
}

/** Input event with `data` and `inputType`. */
export class InputEvent extends UIEvent {
  constructor(type: string, init: InputEventInit = {}) {
    super(type, init);
    if (init.data !== undefined) this.data = init.data;
    if (init.inputType !== undefined) this.inputType = init.inputType;
  }
}

/** Focus event. */
export class FocusEvent extends UIEvent {
  constructor(type: string, init: FocusEventInit = {}) {
    super(type, init);
  }
}

/** Clipboard event. */
export class ClipboardEvent extends BlitzEvent {
  constructor(type: string, init: ClipboardEventInit = {}) {
    super(type, null, null, 0, 0, 0, 0);
    initFlags(this, init);
    if (init.clipboardData !== undefined) this.clipboardData = init.clipboardData;
  }
}

/** Storage event fired when another document changes web storage. */
export class StorageEvent extends BlitzEvent {
  key: string | null = null;
  oldValue: string | null = null;
  newValue: string | null = null;
  url: string = "";
  constructor(type: string, init: StorageEventInit = {}) {
    super(type, null, null, 0, 0, 0, 0);
    initFlags(this, init);
    if (init.key !== undefined) this.key = init.key;
    if (init.oldValue !== undefined) this.oldValue = init.oldValue;
    if (init.newValue !== undefined) this.newValue = init.newValue;
    if (init.url !== undefined) this.url = init.url === null ? "" : init.url;
  }
}

/** Message event for cross-window / worker messaging. */
export class MessageEvent extends BlitzEvent {
  constructor(type: string, init: MessageEventInit = {}) {
    super(type, null, null, 0, 0, 0, 0);
    initFlags(this, init);
    if (init.data !== undefined) this.data = init.data;
    if (init.origin !== undefined) this.origin = init.origin;
    if (init.lastEventId !== undefined) this.lastEventId = init.lastEventId;
  }
}

/** Composition event for IME input. */
export class CompositionEvent extends UIEvent {
  constructor(type: string, init: CompositionEventInit = {}) {
    super(type, init);
    if (init.data !== undefined) this.data = init.data;
  }
}

/** Uncaught error event. */
export class ErrorEvent extends BlitzEvent {
  filename: string = "";
  lineno: number = 0;
  colno: number = 0;
  constructor(type: string, init: ErrorEventInit = {}) {
    super(type, null, null, 0, 0, 0, 0);
    initFlags(this, init);
    if (init.message !== undefined) this.message = init.message;
    if (init.filename !== undefined) this.filename = init.filename;
    if (init.lineno !== undefined) this.lineno = init.lineno;
    if (init.colno !== undefined) this.colno = init.colno;
    if (init.error !== undefined) this.error = init.error;
  }
}

/** Drag event. */
export class DragEvent extends MouseEvent {
  dataTransfer: unknown = null;
  constructor(type: string, init: DragEventInit = {}) {
    super(type, init);
    if (init.dataTransfer !== undefined) this.dataTransfer = init.dataTransfer;
  }
}

/** Translate modifier booleans into Blitz's bit flags. */
export function modifierFlags(init: MouseEventInit | KeyboardEventInit): number {
  let flags = 0;
  if (init.altKey === true) flags |= MOD_ALT;
  if (init.ctrlKey === true) flags |= MOD_CONTROL;
  if (init.metaKey === true) flags |= MOD_META;
  if (init.shiftKey === true) flags |= MOD_SHIFT;
  return flags;
}
