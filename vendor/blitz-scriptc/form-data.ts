/// <reference path="./blitz.d.ts" />
//! FormData for `fetch()` request bodies and DOM form construction.

import { Blob } from "./blob.ts";
import { File } from "./files.ts";

export { Blob };

const formDataEncoder = new TextEncoder();
const formDataDecoder = new TextDecoder();

/** Structural type of a DOM form element (avoids a circular import with dom.ts). */
export interface FormElementLike {
  readonly doc: number;
  readonly handle: number;
}

interface RawFormEntry {
  name: string;
  kind: string;
  value?: string;
  filename?: string;
  type?: string;
  bytes?: string;
}

function hexDigit(code: number): number {
  if (code >= 48 && code <= 57) return code - 48;
  if (code >= 65 && code <= 70) return code - 55;
  if (code >= 97 && code <= 102) return code - 87;
  return 0;
}

function decodeHex(hex: string): Uint8Array {
  const out = new Uint8Array(Math.floor(hex.length / 2));
  for (let i = 0; i < out.length; i++) {
    out[i] = (hexDigit(hex.substring(i * 2, i * 2 + 1).charCodeAt(0)) << 4)
      | hexDigit(hex.substring(i * 2 + 1, i * 2 + 2).charCodeAt(0));
  }
  return out;
}

function asFile(value: string | Blob, filename?: string): File | null {
  if (typeof value === "string") return null;
  if (value instanceof File) {
    if (filename === undefined || filename === value.name) return value;
    return new File(0, 0, filename, value.size, value.lastModified, value._bytes(), value.type);
  }
  const name = filename === undefined ? "blob" : filename;
  return new File(0, 0, name, value.size, 0, value._bytes(), value.type);
}

export type FormDataEntryValue = string | File;

interface FormDataEntry {
  name: string;
  value: FormDataEntryValue;
}

/** Web-style ordered name/value pairs, optionally initialized from a DOM `<form>`. */
export class FormData {
  private items: FormDataEntry[] = [];

  constructor(form?: FormElementLike | null, submitter?: FormElementLike | null) {
    if (form === undefined || form === null) return;
    const out = new Uint8Array(262144);
    const len = blitzDocumentFormEntries(form.doc, form.handle, submitter?.handle ?? 0, out);
    if (len < 0) return;
    const parsed = JSON.parse(formDataDecoder.decode(out.subarray(0, len))) as unknown;
    if (!Array.isArray(parsed)) return;
    for (let i = 0; i < parsed.length; i++) {
      const item = parsed[i] as RawFormEntry;
      if (item.kind === "file") {
        const bytes = decodeHex(item.bytes === undefined ? "" : item.bytes);
        const file = new File(0, 0, item.filename === undefined ? "" : item.filename, bytes.length, 0, bytes, item.type);
        this.items.push({ name: item.name, value: file });
      } else {
        this.items.push({ name: item.name, value: item.value === undefined ? "" : item.value });
      }
    }
  }

  append(name: string, value: string | Blob, filename?: string): void {
    const file = asFile(value, filename);
    this.items.push({ name, value: file === null ? value as string : file });
  }
  set(name: string, value: string | Blob, filename?: string): void {
    this.delete(name);
    this.append(name, value, filename);
  }
  get(name: string): FormDataEntryValue | null {
    for (let i = 0; i < this.items.length; i++) {
      if (this.items[i].name === name) return this.items[i].value;
    }
    return null;
  }
  getAll(name: string): FormDataEntryValue[] {
    const out: FormDataEntryValue[] = [];
    for (let i = 0; i < this.items.length; i++) {
      if (this.items[i].name === name) out.push(this.items[i].value);
    }
    return out;
  }
  has(name: string): boolean {
    for (let i = 0; i < this.items.length; i++) {
      if (this.items[i].name === name) return true;
    }
    return false;
  }
  delete(name: string): void {
    const kept: FormDataEntry[] = [];
    for (let i = 0; i < this.items.length; i++) {
      if (this.items[i].name !== name) kept.push(this.items[i]);
    }
    this.items = kept;
  }
  forEach(callback: (value: FormDataEntryValue, key: string, parent: FormData) => void): void {
    const copy = this.items.slice();
    for (let i = 0; i < copy.length; i++) callback(copy[i].value, copy[i].name, this);
  }
  entries(): [string, FormDataEntryValue][] {
    const out: [string, FormDataEntryValue][] = [];
    for (let i = 0; i < this.items.length; i++) out.push([this.items[i].name, this.items[i].value]);
    return out;
  }
  keys(): string[] {
    const out: string[] = [];
    for (let i = 0; i < this.items.length; i++) out.push(this.items[i].name);
    return out;
  }
  values(): FormDataEntryValue[] {
    const out: FormDataEntryValue[] = [];
    for (let i = 0; i < this.items.length; i++) out.push(this.items[i].value);
    return out;
  }
  toString(): string {
    return "[object FormData]";
  }
}

let multipartSeq = 0;

/** Generate a unique multipart boundary for a FormData request body. */
export function formDataBoundary(): string {
  multipartSeq++;
  return "----BlitzFormBoundary" + String(Date.now()) + "-" + String(multipartSeq);
}

function escapeQuotes(value: string): string {
  let out = "";
  for (let i = 0; i < value.length; i++) {
    const ch = value.charAt(i);
    out += ch === '"' ? "%22" : (ch === "\r" || ch === "\n" ? "%0D%0A" : ch);
  }
  return out;
}

/** Encode FormData as `multipart/form-data` bytes using the given boundary. */
export function encodeFormData(data: FormData, boundary: string): Uint8Array {
  const pairs = data.entries();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (let i = 0; i < pairs.length; i++) {
    const name = escapeQuotes(pairs[i][0]);
    const value = pairs[i][1];
    let header: string;
    let bytes: Uint8Array;
    if (typeof value === "string") {
      header = "--" + boundary + "\r\nContent-Disposition: form-data; name=\"" + name + "\"\r\n\r\n";
      bytes = formDataEncoder.encode(value);
    } else {
      const type = value.type === "" ? "application/octet-stream" : value.type;
      header = "--" + boundary + "\r\nContent-Disposition: form-data; name=\"" + name
        + "\"; filename=\"" + escapeQuotes(value.name) + "\"\r\nContent-Type: " + type + "\r\n\r\n";
      bytes = value._bytes();
    }
    const headBytes = formDataEncoder.encode(header);
    chunks.push(headBytes, bytes, formDataEncoder.encode("\r\n"));
    total += headBytes.length + bytes.length + 2;
  }
  const footer = formDataEncoder.encode("--" + boundary + "--\r\n");
  chunks.push(footer);
  total += footer.length;
  const out = new Uint8Array(total);
  let offset = 0;
  for (let i = 0; i < chunks.length; i++) {
    out.set(chunks[i], offset);
    offset += chunks[i].length;
  }
  return out;
}
