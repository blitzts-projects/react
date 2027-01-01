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
    addEventListener(type: string, listener: () => void): void;
    removeEventListener(type: string, listener: () => void): void;
    throwIfAborted(): void;
  }

  interface Headers {
    append(name: string, value: string): void;
    delete(name: string): void;
    get(name: string): string | null;
    has(name: string): boolean;
    set(name: string, value: string): void;
    forEach(callback: (value: string, key: string) => void): void;
    entries(): IterableIterator<[string, string]>;
    keys(): IterableIterator<string>;
    values(): IterableIterator<string>;
  }

  var Headers: { new (init?: Headers | Record<string, string> | [string, string][]): Headers };

  interface Response {
    readonly ok: boolean;
    readonly status: number;
    readonly statusText: string;
    readonly headers: Headers;
    text(): Promise<string>;
    json(): Promise<unknown>;
    bytes(): Promise<Uint8Array>;
    arrayBuffer(): Promise<ArrayBuffer>;
    clone(): Response;
  }

  interface RequestInit {
    method?: string;
    headers?: Headers | Record<string, string> | [string, string][];
    body?: string | Uint8Array | null;
    signal?: AbortSignal | null;
  }

  declare function fetch(input: string, init?: RequestInit): Promise<Response>;

  interface FormData {
    append(name: string, value: unknown): void;
    delete(name: string): void;
    get(name: string): unknown;
    getAll(name: string): unknown[];
    has(name: string): boolean;
    set(name: string, value: unknown): void;
    forEach(callback: (value: unknown, key: string, parent: FormData) => void): void;
    entries(): IterableIterator<[string, unknown]>;
    keys(): IterableIterator<string>;
    values(): IterableIterator<unknown>;
    [Symbol.iterator](): IterableIterator<[string, unknown]>;
  }

  var Event: { new (type: string, init?: unknown): Event };
  var CustomEvent: { new <T = unknown>(type: string, init?: unknown): CustomEvent<T> };
  var AbortController: { new (): { readonly signal: AbortSignal; abort(reason?: unknown): void } };
  var AbortSignal: {
    new (): AbortSignal;
    abort(reason?: unknown): AbortSignal;
    any(signals: readonly AbortSignal[]): AbortSignal;
    timeout(ms: number): AbortSignal;
  };
  // `FormData` is a Node global (SC2020) that ScriptC native code cannot
  // construct. The codemod rewrites bare and `window.FormData` references to
  // an import from `@blitzts/dom`; `AbortController`/`AbortSignal` are native
  // host globals and stay global.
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
