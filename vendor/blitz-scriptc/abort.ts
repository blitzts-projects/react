/// <reference path="./blitz.d.ts" />
//! AbortError for `fetch()` cancellation. `AbortController` / `AbortSignal` are
//! provided natively by the scriptc host and are used directly.

/** Error thrown when an aborted signal is passed to `fetch` or `throwIfAborted`. */
export class AbortError extends Error {
  readonly name: string = "AbortError";
  constructor(message: string = "The operation was aborted.") {
    super(message);
  }
}

export function isAbortError(err: unknown): boolean {
  return err instanceof AbortError || (err instanceof Error && err.name === "AbortError");
}
