/// <reference path="./blitz.d.ts" />
//! FileReader and URLSearchParams for Web front-ends.

import { Blob } from "./form-data.ts";
import { CSS } from "./css-utils.ts";

const readerDecoder = new TextDecoder();

/** Asynchronous reader for `Blob` / `File` objects. */
export class FileReader {
  result: string | ArrayBuffer | null = null;
  error: Error | null = null;
  readyState: number = 0;
  onload: (() => void) | null = null;
  onerror: (() => void) | null = null;

  private finish(value: string | ArrayBuffer | null): void {
    this.result = value;
    this.readyState = 2;
    const cb = this.onload;
    if (cb !== null) cb();
  }

  readAsText(blob: Blob): void {
    this.readyState = 1;
    Promise.resolve().then(() => {
      this.finish(readerDecoder.decode(blob._bytes()));
    });
  }

  readAsArrayBuffer(blob: Blob): void {
    this.readyState = 1;
    Promise.resolve().then(() => {
      const bytes = blob._bytes();
      const copy = new Uint8Array(bytes.length);
      copy.set(bytes);
      this.finish(copy.buffer as ArrayBuffer);
    });
  }

  readAsDataURL(blob: Blob): void {
    this.readyState = 1;
    Promise.resolve().then(() => {
      this.finish(CSS.dataUrl(blob._bytes(), blob.type));
    });
  }
}

/** Ordered URL query parameter list. */
export class URLSearchParams {
  private pairs: [string, string][] = [];

  constructor(init?: string | Record<string, string> | null) {
    if (init === undefined || init === null) return;
    if (typeof init === "string") {
      const query = init.charAt(0) === "?" ? init.substring(1) : init;
      const parts = query.split("&");
      for (let i = 0; i < parts.length; i++) {
        if (parts[i] === "") continue;
        const eq = parts[i].indexOf("=");
        const rawName = eq < 0 ? parts[i] : parts[i].substring(0, eq);
        const rawValue = eq < 0 ? "" : parts[i].substring(eq + 1);
        this.pairs.push([
          decodeURIComponent(rawName.replace(/\+/g, " ")),
          decodeURIComponent(rawValue.replace(/\+/g, " ")),
        ]);
      }
      return;
    }
    const keys = Object.keys(init);
    for (let i = 0; i < keys.length; i++) this.append(keys[i], init[keys[i]]);
  }

  append(name: string, value: string): void {
    this.pairs.push([name, value]);
  }
  set(name: string, value: string): void {
    const kept: [string, string][] = [];
    let inserted = false;
    for (let i = 0; i < this.pairs.length; i++) {
      if (this.pairs[i][0] === name) {
        if (!inserted) {
          kept.push([name, value]);
          inserted = true;
        }
      } else {
        kept.push(this.pairs[i]);
      }
    }
    if (!inserted) kept.push([name, value]);
    this.pairs = kept;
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
  delete(name: string): void {
    const kept: [string, string][] = [];
    for (let i = 0; i < this.pairs.length; i++) {
      if (this.pairs[i][0] !== name) kept.push(this.pairs[i]);
    }
    this.pairs = kept;
  }
  sort(): void {
    this.pairs.sort((a: [string, string], b: [string, string]) => {
      if (a[0] < b[0]) return -1;
      if (a[0] > b[0]) return 1;
      return 0;
    });
  }
  forEach(callback: (value: string, key: string, parent: URLSearchParams) => void): void {
    const copy = this.pairs.slice();
    for (let i = 0; i < copy.length; i++) callback(copy[i][1], copy[i][0], this);
  }
  entries(): [string, string][] {
    return this.pairs.slice();
  }
  keys(): string[] {
    const out: string[] = [];
    for (let i = 0; i < this.pairs.length; i++) out.push(this.pairs[i][0]);
    return out;
  }
  values(): string[] {
    const out: string[] = [];
    for (let i = 0; i < this.pairs.length; i++) out.push(this.pairs[i][1]);
    return out;
  }
  toString(): string {
    const parts: string[] = [];
    for (let i = 0; i < this.pairs.length; i++) {
      const key = encodeURIComponent(this.pairs[i][0]).replace(/%20/g, "+");
      const value = encodeURIComponent(this.pairs[i][1]).replace(/%20/g, "+");
      parts.push(key + "=" + value);
    }
    return parts.join("&");
  }
}
