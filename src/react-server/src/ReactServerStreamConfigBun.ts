import { Writable } from 'stream';
type BunReadableStreamController = ReadableStreamController & {
  end: () => unknown;
  write: (data: Chunk | BinaryChunk) => void;
  error: (error: Error) => void;
  flush?: () => void;
};
interface MightBeFlushable {
  flush?: () => void;
}
export type Destination = BunReadableStreamController | Writable & MightBeFlushable;
export type PrecomputedChunk = string;
export type Chunk = string;
export type BinaryChunk = $ArrayBufferView;
export function scheduleWork(callback: () => void) {
  setTimeout(callback, 0);
}
export const scheduleMicrotask = queueMicrotask;
export function flushBuffered(destination: Destination) {
  if (typeof destination.flush === 'function') {
    destination.flush();
  }
}
export function beginWriting(destination: Destination) {}
export function writeChunk(destination: Destination, chunk: PrecomputedChunk | Chunk | BinaryChunk): void {
  if (chunk.length === 0) {
    return;
  }
  destination.write(chunk);
}
export function writeChunkAndReturn(destination: Destination, chunk: PrecomputedChunk | Chunk | BinaryChunk): boolean {
  return !!destination.write(chunk);
}
export function completeWriting(destination: Destination) {}
export function close(destination: Destination) {
  destination.end();
}
export function stringToChunk(content: string): Chunk {
  return content;
}
export function stringToPrecomputedChunk(content: string): PrecomputedChunk {
  return content;
}
export function typedArrayToBinaryChunk(content: $ArrayBufferView): BinaryChunk {
  return content;
}
export function byteLengthOfChunk(chunk: Chunk | PrecomputedChunk): number {
  return Buffer.byteLength(chunk, 'utf8');
}
export function byteLengthOfBinaryChunk(chunk: BinaryChunk): number {
  return chunk.byteLength;
}
export function closeWithError(destination: Destination, error: unknown): void {
  if (typeof destination.error === 'function') {
    destination.error(error);
  } else if (typeof destination.destroy === 'function') {
    destination.destroy(error);
  } else if (typeof destination.close === 'function') {
    destination.close();
  }
}
export function createFastHash(input: string): number {
  return Bun.hash(input);
}
export function readAsDataURL(blob: Blob): Promise<string> {
  return blob.arrayBuffer().then(arrayBuffer => {
    const encoded = Buffer.from(arrayBuffer).toString('base64');
    const mimeType = blob.type || 'application/octet-stream';
    return 'data:' + mimeType + ';base64,' + encoded;
  });
}