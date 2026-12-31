/**
 * Pure TypeScript Web URL / URLSearchParams / Headers / Response shims for
 * scriptc AOT. scriptc does not resolve bare identifiers against `globalThis`,
 * so `URL` and `URLSearchParams` must be imported explicitly.
 *
 * URL parsing reuses `@blitzts/dom`'s `parseUrl` (pure string manipulation),
 * and percent encoding/decoding is implemented without host globals.
 */
import { parseUrl } from "@blitzts/dom";

const HEX = "0123456789ABCDEF";

function hexValue(ch: string): number {
  const code = ch.charCodeAt(0);
  if (code >= 48 && code <= 57) return code - 48;
  if (code >= 65 && code <= 70) return code - 55;
  if (code >= 97 && code <= 102) return code - 87;
  return -1;
}

function utf8Bytes(s: string): number[] {
  const bytes: number[] = [];
  for (let i = 0; i < s.length; i++) {
    let cp = s.charCodeAt(i);
    if (cp >= 0xD800 && cp <= 0xDBFF && i + 1 < s.length) {
      const low = s.charCodeAt(i + 1);
      if (low >= 0xDC00 && low <= 0xDFFF) {
        cp = 0x10000 + ((cp - 0xD800) << 10) + (low - 0xDC00);
        i++;
      }
    }
    if (cp < 0x80) {
      bytes.push(cp);
    } else if (cp < 0x800) {
      bytes.push(0xC0 | (cp >> 6), 0x80 | (cp & 0x3F));
    } else if (cp < 0x10000) {
      bytes.push(
        0xE0 | (cp >> 12),
        0x80 | ((cp >> 6) & 0x3F),
        0x80 | (cp & 0x3F),
      );
    } else {
      bytes.push(
        0xF0 | (cp >> 18),
        0x80 | ((cp >> 12) & 0x3F),
        0x80 | ((cp >> 6) & 0x3F),
        0x80 | (cp & 0x3F),
      );
    }
  }
  return bytes;
}

function percentEncode(s: string, plusForSpace: boolean): string {
  const bytes = utf8Bytes(s);
  let out = "";
  for (let i = 0; i < bytes.length; i++) {
    const b = bytes[i];
    const unreserved =
      (b >= 0x41 && b <= 0x5A) ||
      (b >= 0x61 && b <= 0x7A) ||
      (b >= 0x30 && b <= 0x39) ||
      b === 0x2D || b === 0x5F || b === 0x2E || b === 0x7E;
    if (unreserved) out += String.fromCharCode(b);
    else if (plusForSpace && b === 0x20) out += "+";
    else out += "%" + HEX.charAt((b >> 4) & 0xF) + HEX.charAt(b & 0xF);
  }
  return out;
}

function percentDecode(s: string, plusAsSpace: boolean): string {
  const bytes: number[] = [];
  for (let i = 0; i < s.length; i++) {
    if (s.charAt(i) === "%" && i + 2 < s.length) {
      const hi = hexValue(s.charAt(i + 1));
      const lo = hexValue(s.charAt(i + 2));
      if (hi >= 0 && lo >= 0) {
        bytes.push(hi * 16 + lo);
        i += 2;
        continue;
      }
    }
    const ch = s.charAt(i);
    if (plusAsSpace && ch === "+") bytes.push(0x20);
    else {
      const encoded = utf8Bytes(ch);
      for (let j = 0; j < encoded.length; j++) bytes.push(encoded[j]);
    }
  }
  let out = "";
  let i = 0;
  while (i < bytes.length) {
    const b = bytes[i];
    let cp = 0;
    let extra = 0;
    if (b < 0x80) { cp = b; extra = 0; }
    else if ((b & 0xE0) === 0xC0) { cp = b & 0x1F; extra = 1; }
    else if ((b & 0xF0) === 0xE0) { cp = b & 0x0F; extra = 2; }
    else if ((b & 0xF8) === 0xF0) { cp = b & 0x07; extra = 3; }
    else { cp = b; extra = 0; }
    if (i + extra >= bytes.length) {
      out += String.fromCharCode(b);
      i++;
      continue;
    }
    for (let k = 1; k <= extra; k++) {
      cp = (cp << 6) | (bytes[i + k] & 0x3F);
    }
    if (cp > 0xFFFF) {
      cp -= 0x10000;
      out += String.fromCharCode(0xD800 + (cp >> 10), 0xDC00 + (cp & 0x3FF));
    } else {
      out += String.fromCharCode(cp);
    }
    i += extra + 1;
  }
  return out;
}

/** AOT-friendly URLSearchParams compatible with the subset used by React Router. */
export class URLSearchParams {
  private pairs: [string, string][] = [];

  constructor(
    init: string | [string, string][] | Record<string, string | string[]> | URLSearchParams = "",
  ) {
    if (typeof init === "string") {
      const raw = init.charAt(0) === "?" ? init.substring(1) : init;
      if (raw.length > 0) {
        const parts = raw.split("&");
        for (let i = 0; i < parts.length; i++) {
          const part = parts[i];
          if (part.length === 0) continue;
          const eq = part.indexOf("=");
          const name = eq < 0 ? part : part.substring(0, eq);
          const value = eq < 0 ? "" : part.substring(eq + 1);
          this.pairs.push([percentDecode(name, true), percentDecode(value, true)]);
        }
      }
    } else if (init instanceof URLSearchParams) {
      for (let i = 0; i < init.pairs.length; i++) {
        const p = init.pairs[i];
        this.pairs.push([p[0], p[1]]);
      }
    } else if (Array.isArray(init)) {
      for (let i = 0; i < init.length; i++) {
        const p = init[i];
        this.pairs.push([String(p[0]), String(p[1])]);
      }
    } else {
      const keys = Object.keys(init);
      for (let i = 0; i < keys.length; i++) {
        const key = keys[i];
        const value = init[key];
        if (Array.isArray(value)) {
          for (let j = 0; j < value.length; j++) this.pairs.push([key, String(value[j])]);
        } else {
          this.pairs.push([key, String(value)]);
        }
      }
    }
  }

  append(name: string, value: string): void {
    this.pairs.push([String(name), String(value)]);
  }

  delete(name: string): void {
    const next: [string, string][] = [];
    for (let i = 0; i < this.pairs.length; i++) {
      if (this.pairs[i][0] !== name) next.push(this.pairs[i]);
    }
    this.pairs = next;
  }

  get(name: string): string | null {
    for (let i = 0; i < this.pairs.length; i++) {
      if (this.pairs[i][0] === name) return this.pairs[i][1];
    }
    return null;
  }

  getAll(name: string): string[] {
    const out: string[] = [];
    for (let i = 0; i < this.pairs.length; i++) {
      if (this.pairs[i][0] === name) out.push(this.pairs[i][1]);
    }
    return out;
  }

  has(name: string): boolean {
    for (let i = 0; i < this.pairs.length; i++) {
      if (this.pairs[i][0] === name) return true;
    }
    return false;
  }

  set(name: string, value: string): void {
    const next: [string, string][] = [];
    let inserted = false;
    for (let i = 0; i < this.pairs.length; i++) {
      if (this.pairs[i][0] === name) {
        if (!inserted) {
          next.push([name, String(value)]);
          inserted = true;
        }
      } else {
        next.push(this.pairs[i]);
      }
    }
    if (!inserted) next.push([name, String(value)]);
    this.pairs = next;
  }

  sort(): void {
    this.pairs.sort((a, b) => {
      if (a[0] < b[0]) return -1;
      if (a[0] > b[0]) return 1;
      return 0;
    });
  }

  forEach(callback: (value: string, key: string, parent: URLSearchParams) => void): void {
    for (let i = 0; i < this.pairs.length; i++) {
      const p = this.pairs[i];
      callback(p[1], p[0], this);
    }
  }

  toString(): string {
    const parts: string[] = [];
    for (let i = 0; i < this.pairs.length; i++) {
      const p = this.pairs[i];
      parts.push(percentEncode(p[0], true) + "=" + percentEncode(p[1], true));
    }
    return parts.join("&");
  }
}

/** AOT-friendly URL built on `@blitzts/dom`'s pure string `parseUrl`. */
export class URL {
  readonly href: string;
  readonly origin: string;
  readonly protocol: string;
  readonly host: string;
  readonly hostname: string;
  readonly port: string;
  readonly pathname: string;
  readonly search: string;
  readonly hash: string;
  readonly username: string;
  readonly password: string;
  readonly searchParams: URLSearchParams;

  constructor(url: string, base?: string | URL) {
    const baseHref = typeof base === "string" ? base : base !== undefined ? base.href : undefined;
    const parts = baseHref !== undefined ? parseUrl(String(url), baseHref) : parseUrl(String(url));
    this.href = parts.href;
    this.origin = parts.origin;
    this.protocol = parts.protocol;
    this.host = parts.host;
    this.hostname = parts.hostname;
    this.port = parts.port;
    this.pathname = parts.pathname;
    this.search = parts.search;
    this.hash = parts.hash;
    this.username = parts.username;
    this.password = parts.password;
    this.searchParams = new URLSearchParams(this.search);
  }

  toString(): string {
    return this.href;
  }

  toJSON(): string {
    return this.href;
  }
}

/** Minimal Headers implementation for `redirect()` on SPA-only builds. */
export class Headers {
  private entriesList: [string, string][] = [];

  constructor(init?: unknown) {
    if (init instanceof Headers) {
      for (let i = 0; i < init.entriesList.length; i++) {
        const e = init.entriesList[i];
        this.entriesList.push([e[0], e[1]]);
      }
    } else if (Array.isArray(init)) {
      for (let i = 0; i < init.length; i++) {
        const pair = init[i] as [string, string];
        this.entriesList.push([pair[0], pair[1]]);
      }
    } else if (init !== null && typeof init === "object") {
      const obj = init as Record<string, string>;
      const keys = Object.keys(obj);
      for (let i = 0; i < keys.length; i++) this.entriesList.push([keys[i], obj[keys[i]]]);
    }
  }

  private find(name: string): number {
    const lower = name.toLowerCase();
    for (let i = 0; i < this.entriesList.length; i++) {
      if (this.entriesList[i][0].toLowerCase() === lower) return i;
    }
    return -1;
  }

  append(name: string, value: string): void {
    const i = this.find(name);
    if (i < 0) this.entriesList.push([name, value]);
    else this.entriesList[i][1] += ", " + value;
  }

  delete(name: string): void {
    const i = this.find(name);
    if (i >= 0) this.entriesList.splice(i, 1);
  }

  get(name: string): string | null {
    const i = this.find(name);
    return i < 0 ? null : this.entriesList[i][1];
  }

  has(name: string): boolean {
    return this.find(name) >= 0;
  }

  set(name: string, value: string): void {
    const i = this.find(name);
    if (i < 0) this.entriesList.push([name, value]);
    else this.entriesList[i] = [name, value];
  }
}

/** Minimal Response shape for `redirect()` on SPA-only builds. */
export class Response {
  readonly status: number;
  readonly statusText: string;
  readonly ok: boolean;
  readonly headers: Headers;
  readonly url: string;
  readonly redirected: boolean;

  constructor(
    body: unknown = null,
    init: { status?: number; statusText?: string; headers?: unknown } = {},
  ) {
    this.status = init.status !== undefined ? init.status : 200;
    this.statusText = init.statusText !== undefined ? init.statusText : "";
    this.ok = this.status >= 200 && this.status < 300;
    this.headers = new Headers(init.headers);
    this.url = "";
    this.redirected = false;
  }
}
