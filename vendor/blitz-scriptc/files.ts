/// <reference path="./blitz.d.ts" />
//! File selection API for `<input type="file">` over the Blitz C ABI.

import { Blob } from "./blob.ts";

const fileDecoder = new TextDecoder();
const fileEncoder = new TextEncoder();

/** Extract the final path component (works with both '/' and '\\'). */
export function basename(path: string): string {
  let start = 0;
  for (let i = 0; i < path.length; i++) {
    if (path.charAt(i) === "/" || path.charAt(i) === "\\") start = i + 1;
  }
  return path.substring(start);
}

/** Best-effort MIME type inference from a filename, matching common browser values. */
export function mimeFromFilename(name: string): string {
  const dot = name.lastIndexOf(".");
  if (dot < 0) return "";
  const ext = name.substring(dot + 1).toLowerCase();
  switch (ext) {
    case "txt": case "md": case "csv": return "text/plain";
    case "html": case "htm": return "text/html";
    case "css": return "text/css";
    case "js": case "mjs": return "text/javascript";
    case "ts": case "tsx": return "text/typescript";
    case "json": return "application/json";
    case "xml": return "application/xml";
    case "svg": return "image/svg+xml";
    case "png": return "image/png";
    case "jpg": case "jpeg": return "image/jpeg";
    case "gif": return "image/gif";
    case "webp": return "image/webp";
    case "bmp": return "image/bmp";
    case "ico": return "image/x-icon";
    case "pdf": return "application/pdf";
    case "zip": return "application/zip";
    case "mp3": return "audio/mpeg";
    case "wav": return "audio/wav";
    case "ogg": return "audio/ogg";
    case "mp4": return "video/mp4";
    case "webm": return "video/webm";
    default: return "";
  }
}

/** A selected or FormData file; lazily reads disk bytes from the C ABI on demand. */
export class File extends Blob {
  readonly name: string;
  readonly lastModified: number;
  readonly webkitRelativePath: string = "";
  private node: number;
  private index: number;
  private memoryBytes: Uint8Array | null;

  constructor(
    node: number,
    index: number,
    path: string,
    size: number,
    lastModified: number,
    bytes?: Uint8Array | null,
    mime?: string,
  ) {
    const name = basename(path);
    const memory = bytes === undefined || bytes === null ? null : bytes;
    super(memory === null ? [new Uint8Array(0)] : [memory], {
      type: mime !== undefined ? mime : mimeFromFilename(name),
    });
    this.node = node;
    this.index = index;
    this.name = name;
    this.size = size;
    this.lastModified = lastModified;
    this.memoryBytes = memory;
  }

  /** @internal Synchronous byte access for FormData multipart encoding. */
  _bytes(): Uint8Array {
    if (this.memoryBytes !== null) return this.memoryBytes;
    const out = new Uint8Array(Math.max(4096, this.size));
    const len = blitzNodeReadFile(this.node, this.index, out);
    if (len < 0) return new Uint8Array(0);
    return out.subarray(0, len);
  }
}

/** Web-style `FileList` with numeric indexing and `item()`. */
export class FileList {
  readonly length: number;
  [index: number]: File;
  constructor(files: File[]) {
    this.length = files.length;
    for (let i = 0; i < files.length; i++) this[i] = files[i];
  }
  item(index: number): File | null {
    return index >= 0 && index < this.length ? this[index] : null;
  }
}

/** Read the current selection of an `<input type="file">` node. */
export function selectedFiles(node: number): FileList {
  const count = blitzNodeGetFileCount(node);
  const files: File[] = [];
  const pathBuf = new Uint8Array(4096);
  const metaBuf = new Uint8Array(16);
  for (let i = 0; i < count; i++) {
    const len = blitzNodeGetFilePath(node, i, pathBuf);
    if (len < 0) continue;
    const path = fileDecoder.decode(pathBuf.subarray(0, len));
    let size = 0;
    let lastModified = 0;
    if (blitzNodeGetFileMeta(node, i, metaBuf)) {
      const values = new Float64Array(metaBuf.buffer);
      size = values[0];
      lastModified = values[1];
    }
    files.push(new File(node, i, path, size, lastModified));
  }
  return new FileList(files);
}

/** Override the native file dialog with fixed paths (or `null` to restore it). */
export function setFileDialogResult(paths: string[] | null): void {
  if (paths === null) blitzSetFileDialogResult("");
  else blitzSetFileDialogResult(JSON.stringify(paths));
}

/** Register in-memory bytes for a virtual selected file path. */
export function registerVirtualFile(path: string, content: string | Uint8Array): void {
  const bytes = typeof content === "string" ? fileEncoder.encode(content) : content;
  blitzRegisterVirtualFile(path, bytes);
}
