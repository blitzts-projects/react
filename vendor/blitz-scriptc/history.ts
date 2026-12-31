/// <reference path="./blitz.d.ts" />
//! Web-compatible Location / History layer over Blitz's document URL C ABI.
//!
//! The native side stores a single `url` string per document
//! (`blitzDocumentSetBaseUrl` / `blitzDocumentUrl`). The full history entry
//! stack (URL + state) is maintained here on the scriptc side and committed
//! back to the document on every navigation, so `document.URL` / `document.baseURI`
//! and any relative resource resolution always see the active entry.
//!
//! URL parsing is pure string manipulation (no reliance on a `URL` host global),
//! which keeps the module AOT-friendly and deterministic under scriptc.

export interface URLParts {
  href: string;
  origin: string;
  protocol: string;
  host: string;
  hostname: string;
  port: string;
  pathname: string;
  search: string;
  hash: string;
  username: string;
  password: string;
}

export interface HistoryEntry {
  url: string;
  state: unknown;
}

export type HistoryEventType = "popstate" | "hashchange";

export interface HistoryEventPayload {
  type: HistoryEventType;
  state: unknown;
  oldURL: string;
  newURL: string;
}

export type HistoryEventDispatcher = (payload: HistoryEventPayload) => void;

/** Default document URL: loopback origin so `pushState({}, "", "/path")` works out of the box. */
export const DEFAULT_BASE_URL = "http://localhost/";

const SPECIAL_PROTOCOLS = ["http:", "https:", "ws:", "wss:", "ftp:", "file:"];

function splitAt(s: string, ch: string): [string, string] {
  const i = s.indexOf(ch);
  return i < 0 ? [s, ""] : [s.substring(0, i), s.substring(i)];
}

function schemeOf(s: string): string {
  let i = 0;
  while (i < s.length) {
    const c = s.charAt(i);
    if (i === 0) {
      if (!((c >= "a" && c <= "z") || (c >= "A" && c <= "Z"))) return "";
    } else if (!(
      (c >= "a" && c <= "z") || (c >= "A" && c <= "Z") ||
      (c >= "0" && c <= "9") || c === "+" || c === "-" || c === "."
    )) {
      return c === ":" ? s.substring(0, i + 1).toLowerCase() : "";
    }
    i++;
  }
  return "";
}

function normalizePath(path: string, absoluteBasePath: string): string {
  if (path.length === 0) return absoluteBasePath.length === 0 ? "/" : absoluteBasePath;
  const trailingSlash = path.charAt(path.length - 1) === "/";
  let combined: string;
  if (path.charAt(0) === "/") {
    combined = path;
  } else {
    const dir = absoluteBasePath.substring(0, absoluteBasePath.lastIndexOf("/") + 1);
    combined = dir + path;
  }
  const parts = combined.split("/");
  const out: string[] = [];
  for (let i = 0; i < parts.length; i++) {
    const p = parts[i];
    if (p === ".") continue;
    if (p === "..") {
      if (out.length > 0 && out[out.length - 1] !== "") out.pop();
      continue;
    }
    out.push(p);
  }
  let result = out.join("/");
  if (result.length === 0 || result.charAt(0) !== "/") result = "/" + result;
  if (trailingSlash && !result.endsWith("/")) result += "/";
  return result;
}

function parseAuthority(authority: string): {
  username: string;
  password: string;
  hostname: string;
  port: string;
} {
  let rest = authority;
  let username = "";
  let password = "";
  const at = rest.lastIndexOf("@");
  if (at >= 0) {
    const userinfo = rest.substring(0, at);
    rest = rest.substring(at + 1);
    const colon = userinfo.indexOf(":");
    if (colon >= 0) {
      username = userinfo.substring(0, colon);
      password = userinfo.substring(colon + 1);
    } else {
      username = userinfo;
    }
  }
  let hostname = rest;
  let port = "";
  if (rest.charAt(0) === "[") {
    const close = rest.indexOf("]");
    if (close >= 0) {
      hostname = rest.substring(0, close + 1);
      const colon = rest.indexOf(":", close + 1);
      if (colon >= 0) port = rest.substring(colon + 1);
    }
  } else {
    const colon = rest.lastIndexOf(":");
    if (colon >= 0) {
      hostname = rest.substring(0, colon);
      port = rest.substring(colon + 1);
    }
  }
  return { username, password, hostname, port };
}

/** Parse an absolute or base-relative URL into its Location components. */
export function parseUrl(raw: string, baseHref: string = DEFAULT_BASE_URL): URLParts {
  const base = parseAbsoluteUrl(baseHref);
  const [withoutHash, hash] = splitAt(raw, "#");
  const scheme = schemeOf(withoutHash);

  // Opaque URL (`about:blank`, `data:...`, `mailto:...`, etc.)
  if (scheme.length > 0 && !withoutHash.substring(scheme.length).startsWith("//")) {
    return {
      href: raw,
      origin: "null",
      protocol: scheme,
      host: "",
      hostname: "",
      port: "",
      pathname: withoutHash.substring(scheme.length),
      search: "",
      hash,
      username: "",
      password: "",
    };
  }

  let protocol = base.protocol;
  let rest = withoutHash;
  if (scheme.length > 0) {
    protocol = scheme;
    rest = withoutHash.substring(scheme.length);
  } else if (rest.startsWith("//")) {
    // Protocol-relative URL: inherit base scheme.
  } else if (base.origin === "null") {
    // Cannot resolve a relative URL against an opaque base; fall back to loopback.
    return parseUrl(raw, DEFAULT_BASE_URL);
  }

  let authority = base.host;
  let username = base.username;
  let password = base.password;
  let pathAndQuery = rest;
  if (rest.startsWith("//")) {
    const afterSlashes = rest.substring(2);
    const slash = afterSlashes.indexOf("/");
    const query = afterSlashes.indexOf("?");
    const end = slash < 0 ? (query < 0 ? afterSlashes.length : query)
      : (query < 0 ? slash : Math.min(slash, query));
    const parsed = parseAuthority(afterSlashes.substring(0, end));
    authority = parsed.hostname + (parsed.port.length > 0 ? ":" + parsed.port : "");
    username = parsed.username;
    password = parsed.password;
    pathAndQuery = afterSlashes.substring(end);
  }

  const isRelative = scheme.length === 0 && !rest.startsWith("//");
  const [pathPart, queryPart] = splitAt(pathAndQuery, "?");
  const pathname = pathPart.length === 0
    ? (isRelative ? base.pathname : normalizePath("", base.pathname))
    : normalizePath(pathPart, base.pathname);
  const search = queryPart.length > 0
    ? queryPart
    : (isRelative && pathPart.length === 0 ? base.search : "");
  const host = authority;
  const special = SPECIAL_PROTOCOLS.indexOf(protocol) >= 0;
  const origin = special && host.length > 0 ? protocol + "//" + host : "null";
  const userinfo = username.length > 0
    ? username + (password.length > 0 ? ":" + password : "") + "@"
    : "";
  const href = special
    ? protocol + "//" + userinfo + host + pathname + search + hash
    : protocol + userinfo + host + pathname + search + hash;

  return {
    href,
    origin,
    protocol,
    host,
    hostname: parseAuthority(host).hostname,
    port: parseAuthority(host).port,
    pathname,
    search,
    hash,
    username,
    password,
  };
}

function parseAbsoluteUrl(raw: string): URLParts {
  const scheme = schemeOf(raw);
  const rest = raw.substring(scheme.length);
  if (scheme.length === 0 || !rest.startsWith("//")) {
    return {
      href: raw,
      origin: "null",
      protocol: scheme,
      host: "",
      hostname: "",
      port: "",
      pathname: rest,
      search: "",
      hash: "",
      username: "",
      password: "",
    };
  }
  const afterSlashes = rest.substring(2);
  const slash = afterSlashes.indexOf("/");
  const query = afterSlashes.indexOf("?");
  const fragment = afterSlashes.indexOf("#");
  const separators = [slash, query, fragment].filter((i) => i >= 0);
  const end = separators.length === 0 ? afterSlashes.length : Math.min(...separators);
  const parsed = parseAuthority(afterSlashes.substring(0, end));
  const host = parsed.hostname + (parsed.port.length > 0 ? ":" + parsed.port : "");
  const [pathAndQuery, hash] = splitAt(afterSlashes.substring(end), "#");
  const [pathPart, search] = splitAt(pathAndQuery, "?");
  const pathname = normalizePath(pathPart, "/");
  const special = SPECIAL_PROTOCOLS.indexOf(scheme) >= 0;
  const origin = special && host.length > 0 ? scheme + "//" + host : "null";
  const userinfo = parsed.username.length > 0
    ? parsed.username + (parsed.password.length > 0 ? ":" + parsed.password : "") + "@"
    : "";
  return {
    href: scheme + "//" + userinfo + host + pathname + search + hash,
    origin,
    protocol: scheme,
    host,
    hostname: parsed.hostname,
    port: parsed.port,
    pathname,
    search,
    hash,
    username: parsed.username,
    password: parsed.password,
  };
}

function composeHref(parts: URLParts): string {
  if (parts.origin === "null" && !parts.protocol.endsWith("//")) {
    return parts.protocol + parts.pathname + parts.search + parts.hash;
  }
  const userinfo = parts.username.length > 0
    ? parts.username + (parts.password.length > 0 ? ":" + parts.password : "") + "@"
    : "";
  return parts.protocol + "//" + userinfo + parts.host + parts.pathname + parts.search + parts.hash;
}

/** Web `Location` for a single Blitz document. */
export class BlitzLocation {
  private readonly nav: NavigationState;
  constructor(nav: NavigationState) { this.nav = nav; }

  get href(): string { return this.nav.current.url; }
  set href(value: string) { this.nav.navigate(value, null, true, true); }
  get origin(): string { return parseUrl(this.href).origin; }
  get protocol(): string { return parseUrl(this.href).protocol; }
  set protocol(value: string) {
    this.nav.setPart("protocol", value.endsWith(":") ? value : value + ":");
  }
  get host(): string { return parseUrl(this.href).host; }
  set host(value: string) { this.nav.setPart("host", value); }
  get hostname(): string { return parseUrl(this.href).hostname; }
  set hostname(value: string) { this.nav.setPart("hostname", value); }
  get port(): string { return parseUrl(this.href).port; }
  set port(value: string) { this.nav.setPart("port", value); }
  get pathname(): string { return parseUrl(this.href).pathname; }
  set pathname(value: string) { this.nav.setPart("pathname", value); }
  get search(): string { return parseUrl(this.href).search; }
  set search(value: string) {
    this.nav.setPart("search", value.length === 0 || value.startsWith("?") ? value : "?" + value);
  }
  get hash(): string { return parseUrl(this.href).hash; }
  set hash(value: string) {
    this.nav.setPart("hash", value.length === 0 || value.startsWith("#") ? value : "#" + value);
  }
  get username(): string { return parseUrl(this.href).username; }
  set username(value: string) { this.nav.setPart("username", value); }
  get password(): string { return parseUrl(this.href).password; }
  set password(value: string) { this.nav.setPart("password", value); }

  assign(url: string): void { this.nav.navigate(url, null, true, true); }
  replace(url: string): void { this.nav.navigate(url, null, false, true); }
  /** No network loader in Blitz; emits `popstate` so a router can re-render the current entry. */
  reload(): void { this.nav.emitCurrent("popstate"); }
  toString(): string { return this.href; }
}

/** Web `History` for a single Blitz document. */
export class BlitzHistory {
  private readonly nav: NavigationState;
  constructor(nav: NavigationState) { this.nav = nav; }

  get length(): number { return this.nav.entries.length; }
  get state(): unknown { return this.nav.current.state; }
  scrollRestoration: "auto" | "manual" = "auto";

  pushState(state: unknown, unused: string, url?: string | null): void {
    this.nav.pushState(state, url);
  }
  replaceState(state: unknown, unused: string, url?: string | null): void {
    this.nav.replaceState(state, url);
  }
  back(): void { this.nav.go(-1); }
  forward(): void { this.nav.go(1); }
  go(delta: number = 0): void { this.nav.go(Math.trunc(delta)); }
}

/** Coordinates entries, C ABI URL sync and `popstate` / `hashchange` dispatch. */
export class NavigationState {
  readonly entries: HistoryEntry[];
  index: number;
  readonly location: BlitzLocation;
  readonly history: BlitzHistory;
  private readonly doc: number;
  private readonly emit: HistoryEventDispatcher;

  constructor(doc: number, initialUrl: string, emit: HistoryEventDispatcher) {
    this.doc = doc;
    this.emit = emit;
    const url = parseUrl(initialUrl, DEFAULT_BASE_URL).href;
    this.entries = [{ url, state: null }];
    this.index = 0;
    this.location = new BlitzLocation(this);
    this.history = new BlitzHistory(this);
    blitzDocumentSetBaseUrl(this.doc, url);
  }

  get current(): HistoryEntry { return this.entries[this.index]; }

  private commit(url: string, state: unknown, push: boolean): void {
    const oldURL = this.current.url;
    const parsed = parseUrl(url, oldURL);
    if (push) {
      this.entries.splice(this.index + 1);
      this.entries.push({ url: parsed.href, state });
      this.index = this.entries.length - 1;
    } else {
      this.entries[this.index] = { url: parsed.href, state };
    }
    blitzDocumentSetBaseUrl(this.doc, parsed.href);
  }

  private notifyNavigation(oldURL: string): void {
    const newURL = this.current.url;
    this.emit({ type: "popstate", state: this.current.state, oldURL, newURL });
    if (parseUrl(oldURL).hash !== parseUrl(newURL).hash) {
      this.emit({ type: "hashchange", state: null, oldURL, newURL });
    }
  }

  /** `location.href = ...`, `assign`, `replace`. */
  navigate(url: string, state: unknown, push: boolean, notify: boolean): void {
    const oldURL = this.current.url;
    this.commit(url, state, push);
    if (notify) this.notifyNavigation(oldURL);
  }

  setPart(part: keyof URLParts, value: string): void {
    const oldURL = this.current.url;
    const oldHash = parseUrl(oldURL).hash;
    const parts = parseUrl(oldURL);
    if (part === "pathname") {
      parts.pathname = parseUrl(value, oldURL).pathname;
    } else if (part === "host") {
      const parsed = parseAuthority(value);
      parts.host = parsed.hostname + (parsed.port.length > 0 ? ":" + parsed.port : "");
      parts.hostname = parsed.hostname;
      parts.port = parsed.port;
    } else if (part === "hostname" || part === "port") {
      parts[part] = value;
      parts.host = parts.port.length > 0 ? parts.hostname + ":" + parts.port : parts.hostname;
    } else if (part === "protocol" || part === "username" || part === "password" ||
               part === "search" || part === "hash") {
      parts[part] = value;
    }
    this.commit(composeHref(parts), this.current.state, true);
    const newURL = this.current.url;
    const newHash = parseUrl(newURL).hash;
    if (part === "hash") {
      if (oldHash !== newHash) this.emit({ type: "hashchange", state: null, oldURL, newURL });
    } else {
      this.emit({ type: "popstate", state: this.current.state, oldURL, newURL });
      if (oldHash !== newHash) this.emit({ type: "hashchange", state: null, oldURL, newURL });
    }
  }

  pushState(state: unknown, url?: string | null): void {
    const target = url === undefined || url === null ? this.current.url : url;
    const resolved = parseUrl(target, this.current.url);
    if (resolved.origin !== parseUrl(this.current.url).origin) {
      throw new Error("SecurityError: pushState URL must be same-origin");
    }
    this.commit(resolved.href, state, true);
  }

  replaceState(state: unknown, url?: string | null): void {
    const target = url === undefined || url === null ? this.current.url : url;
    const resolved = parseUrl(target, this.current.url);
    if (resolved.origin !== parseUrl(this.current.url).origin) {
      throw new Error("SecurityError: replaceState URL must be same-origin");
    }
    this.commit(resolved.href, state, false);
  }

  go(delta: number): void {
    if (delta === 0) {
      this.emitCurrent("popstate");
      return;
    }
    const target = this.index + delta;
    if (target < 0 || target >= this.entries.length) return;
    const oldURL = this.current.url;
    this.index = target;
    blitzDocumentSetBaseUrl(this.doc, this.current.url);
    this.notifyNavigation(oldURL);
  }

  emitCurrent(type: HistoryEventType): void {
    this.emit({ type, state: this.current.state, oldURL: this.current.url, newURL: this.current.url });
  }
}

const historyStates = new Map<number, NavigationState>();

/** Create and retain the navigation state for a document handle. */
export function createNavigation(
  doc: number,
  initialUrl: string,
  emit: HistoryEventDispatcher,
): NavigationState {
  const nav = new NavigationState(doc, initialUrl, emit);
  historyStates.set(doc, nav);
  return nav;
}

/** Drop one document's navigation state (called when a window is closed). */
export function clearNavigationState(doc: number): void {
  historyStates.delete(doc);
}

/** Drop all retained navigation states (called when `init()` resets the engine). */
export function clearHistoryStates(): void {
  historyStates.clear();
}

