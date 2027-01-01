/**
 * Minimal native global surface matching scriptc's type world for
 * `tsc --noEmit -p tsconfig.native.json`. The browser DOM lib is intentionally
 * excluded so `@blitzts/dom/globals` can declare the native Web globals.
 */
export {};

declare global {
  interface Event {
    readonly type: string;
    readonly isTrusted: boolean;
    readonly bubbles: boolean;
    readonly cancelable: boolean;
    readonly composed: boolean;
    readonly defaultPrevented: boolean;
    preventDefault(): void;
    stopPropagation(): void;
    stopImmediatePropagation(): void;
  }

  interface CustomEvent<T = unknown> extends Event {
    readonly detail: T;
  }

  interface AbortSignal extends Event {
    readonly aborted: boolean;
    readonly reason: unknown;
    onabort: ((this: AbortSignal, event: Event) => unknown) | null;
    throwIfAborted(): void;
  }

  // FormData is declared and installed by `@blitzts/dom/globals`.
  var Event: { new (type: string, init?: unknown): Event };
  var CustomEvent: { new <T = unknown>(type: string, init?: unknown): CustomEvent<T> };
  var AbortSignal: {
    new (): AbortSignal;
    abort(reason?: unknown): AbortSignal;
    timeout(ms: number): AbortSignal;
  };
  var console: {
    log(...args: unknown[]): void;
    error(...args: unknown[]): void;
    warn(...args: unknown[]): void;
    info(...args: unknown[]): void;
    debug(...args: unknown[]): void;
    timeStamp(...args: unknown[]): void;
  };
  var performance: {
    now(): number;
    timeOrigin: number;
    mark(name?: string, options?: unknown): void;
    measure(name: string, startOrOptions?: string | number | PerformanceMeasureOptions, end?: string | number): unknown;
    clearMarks(name?: string): void;
    clearMeasures(name?: string): void;
    getEntriesByName(name: string, type?: string): unknown[];
    getEntriesByType(type: string): unknown[];
  };
  var TextEncoder: { new (): { encode(input?: string): Uint8Array; encodeInto(source: string, dest: Uint8Array): unknown } };
  var TextDecoder: { new (label?: string, options?: unknown): { decode(input?: Uint8Array | ArrayBuffer, options?: unknown): string } };
  function setTimeout(callback: () => void, ms?: number): number;
  function clearTimeout(handle?: number): void;
  function setInterval(callback: () => void, ms?: number): number;
  function clearInterval(handle?: number): void;
  function queueMicrotask(callback: () => void): void;
}
