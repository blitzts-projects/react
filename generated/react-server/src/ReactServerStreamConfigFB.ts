export type Destination = {
  buffer: string;
  done: boolean;
  fatal: boolean;
  error: unknown;
};
export type PrecomputedChunk = string;
export type Chunk = string;
export type BinaryChunk = string;
export function scheduleMicrotask(callback: () => void) {
  callback();
}
export function scheduleWork(callback: () => void) {
  callback();
}
export function flushBuffered(destination: Destination) {}
export const supportsRequestStorage = false;
export const requestStorage: AsyncLocalStorage<Request | void> = null as unknown;
export function beginWriting(destination: Destination) {}
export function writeChunk(destination: Destination, chunk: Chunk | PrecomputedChunk | BinaryChunk): void {
  destination.buffer += chunk;
}
export function writeChunkAndReturn(destination: Destination, chunk: Chunk | PrecomputedChunk | BinaryChunk): boolean {
  destination.buffer += chunk;
  return true;
}
export function completeWriting(destination: Destination) {}
export function close(destination: Destination) {
  destination.done = true;
}
export function stringToChunk(content: string): Chunk {
  return content;
}
export function stringToPrecomputedChunk(content: string): PrecomputedChunk {
  return content;
}
export function typedArrayToBinaryChunk(content: $ArrayBufferView): BinaryChunk {
  throw new Error('Not implemented.');
}
export const byteLengthOfChunk: null | ((chunk: Chunk | PrecomputedChunk) => number) = null;
export function byteLengthOfBinaryChunk(chunk: BinaryChunk): number {
  throw new Error('Not implemented.');
}
export function closeWithError(destination: Destination, error: unknown): void {
  destination.done = true;
  destination.fatal = true;
  destination.error = error;
}
export { createFastHashJS as createFastHash } from './createFastHashJS';
export function readAsDataURL(blob: Blob): Promise<string> {
  throw new Error('Not implemented.');
}