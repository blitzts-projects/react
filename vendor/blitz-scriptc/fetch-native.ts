/// <reference path="./blitz.d.ts" />
//! Direct bridge to the scriptc host's native fetch. Lives in its own module so
//! `fetch` resolves to the host global instead of the `@blitzts/dom` wrapper.

/** Init shape accepted by the host fetch without depending on ambient DOM typings. */
export interface HostFetchInit {
  method?: string;
  headers?: unknown;
  body?: Uint8Array | null;
  signal?: unknown;
}

/** @internal Call the host-provided native fetch implementation. */
export function hostFetch(input: string, init?: HostFetchInit): Promise<Response> {
  return fetch(input, init as unknown as RequestInit);
}
