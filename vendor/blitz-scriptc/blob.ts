/// <reference path="./blitz.d.ts" />
//! Binary Blob base class shared by `Blob` and `File`.

const blobDecoder = new TextDecoder();
const blobEncoder = new TextEncoder();

function bytesOf(value: string | Uint8Array | Blob): Uint8Array {
  if (typeof value === "string") return blobEncoder.encode(value);
  if (value instanceof Uint8Array) return value;
  return value._bytes();
}

/** Binary data blob with `size`, `type`, `text()`, `arrayBuffer()` and `slice()`. */
export class Blob {
  size: number;
  readonly type: string;
  protected bytesData: Uint8Array;

  constructor(parts: (string | Uint8Array | Blob)[], options?: { type?: string }) {
    const chunks: Uint8Array[] = [];
    let total = 0;
    for (let i = 0; i < parts.length; i++) {
      const chunk = bytesOf(parts[i]);
      chunks.push(chunk);
      total += chunk.length;
    }
    const merged = new Uint8Array(total);
    let offset = 0;
    for (let i = 0; i < chunks.length; i++) {
      merged.set(chunks[i], offset);
      offset += chunks[i].length;
    }
    this.bytesData = merged;
    this.size = total;
    this.type = options !== undefined && options.type !== undefined ? options.type.toLowerCase() : "";
  }

  text(): Promise<string> {
    return Promise.resolve(blobDecoder.decode(this._bytes()));
  }
  arrayBuffer(): Promise<ArrayBuffer> {
    const bytes = this._bytes();
    const copy = new Uint8Array(bytes.length);
    copy.set(bytes);
    return Promise.resolve(copy.buffer as ArrayBuffer);
  }
  slice(start?: number, end?: number, contentType?: string): Blob {
    const bytes = this._bytes();
    const from = start === undefined || start < 0 ? 0 : start;
    const to = end === undefined || end > bytes.length ? bytes.length : end;
    return new Blob([bytes.subarray(from, to)], { type: contentType === undefined ? this.type : contentType });
  }
  /** @internal */
  _bytes(): Uint8Array {
    return this.bytesData;
  }
}
