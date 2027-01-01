/// <reference path="./blitz.d.ts" />
//! Thin `fetch()` wrapper over the scriptc host's native fetch. It only encodes
//! Blitz `FormData` / `Blob` / `ArrayBuffer` bodies into bytes + Content-Type,
//! because the host fetch cannot construct our FormData [SC2020].

import { hostFetch } from "./fetch-native.ts";
import { Blob, FormData, encodeFormData, formDataBoundary } from "./form-data.ts";

const encoder = new TextEncoder();

export type BodyInit = string | object;

export interface RequestInit {
  method?: string;
  headers?: Headers | Record<string, string> | [string, string][];
  body?: BodyInit | null;
  signal?: AbortSignal | null;
}

interface EncodedBody {
  bytes: Uint8Array;
  contentType: string;
}

function encodeBody(body: BodyInit | null | undefined): EncodedBody {
  if (body === undefined || body === null) return { bytes: new Uint8Array(0), contentType: "" };
  if (typeof body === "string") return { bytes: encoder.encode(body), contentType: "text/plain;charset=UTF-8" };
  if (body instanceof ArrayBuffer) return { bytes: new Uint8Array(body as ArrayBuffer), contentType: "" };
  if (body instanceof Uint8Array) return { bytes: body as Uint8Array, contentType: "" };
  if (body instanceof FormData) {
    const boundary = formDataBoundary();
    return { bytes: encodeFormData(body, boundary), contentType: "multipart/form-data; boundary=" + boundary };
  }
  if (body instanceof Blob) {
    return { bytes: (body as Blob)._bytes(), contentType: (body as Blob).type === "" ? "" : (body as Blob).type };
  }
  throw new TypeError("Unsupported fetch body type");
}

/** Minimal Request carrying an already-encoded body for the host fetch. */
export class Request {
  readonly url: string;
  readonly method: string;
  readonly headers: Headers;
  readonly body: Uint8Array | null;
  readonly contentType: string;
  readonly signal: AbortSignal | null;

  constructor(input: string | Request, init?: RequestInit) {
    if (typeof input === "string") {
      this.url = input;
      this.method = init !== undefined && init.method !== undefined ? init.method.toUpperCase() : "GET";
      this.headers = new Headers(init !== undefined ? init.headers : undefined);
      const encoded = encodeBody(init !== undefined ? init.body : null);
      this.body = encoded.contentType === "" && encoded.bytes.length === 0 ? null : encoded.bytes;
      this.contentType = encoded.contentType;
      this.signal = init !== undefined && init.signal !== undefined ? init.signal : null;
    } else {
      this.url = input.url;
      this.method = init !== undefined && init.method !== undefined ? init.method.toUpperCase() : input.method;
      this.headers = new Headers(init !== undefined ? init.headers : input.headers);
      if (init !== undefined && init.body !== undefined && init.body !== null) {
        const encoded = encodeBody(init.body);
        this.body = encoded.bytes;
        this.contentType = encoded.contentType;
      } else {
        this.body = input.body;
        this.contentType = input.contentType;
      }
      this.signal = init !== undefined && init.signal !== undefined ? init.signal : input.signal;
    }
  }
}

/** Delegate the network request to the host fetch, with encoded body bytes. */
export function fetch(input: string | Request, init?: RequestInit): Promise<Response> {
  const request = new Request(input, init);
  if (request.contentType !== "" && !request.headers.has("content-type")) {
    request.headers.set("Content-Type", request.contentType);
  }
  return hostFetch(request.url, {
    method: request.method,
    headers: request.headers,
    body: request.body,
    signal: request.signal,
  });
}
