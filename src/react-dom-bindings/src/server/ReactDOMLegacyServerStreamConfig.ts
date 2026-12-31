export interface Destination {
  push: (chunk: string | null) => boolean;
  destroy: (error: Error) => unknown;
}
export type PrecomputedChunk = string;
export type Chunk = string;
export type BinaryChunk = string;
export function scheduleWork(callback: () => void) {
  callback();
}
export function scheduleMicrotask(callback: () => void) {
  callback();
}
export function flushBuffered(destination: Destination) {}
export function beginWriting(destination: Destination) {}
export function writeChunk(destination: Destination, chunk: Chunk | PrecomputedChunk | BinaryChunk): void {
  writeChunkAndReturn(destination, chunk);
}
export function writeChunkAndReturn(destination: Destination, chunk: Chunk | PrecomputedChunk | BinaryChunk): boolean {
  return destination.push(chunk);
}
export function completeWriting(destination: Destination) {}
export function close(destination: Destination) {
  destination.push(null);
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
  destination.destroy(error);
}
export { createFastHashJS as createFastHash } from 'react-server/src/createFastHashJS';
export function readAsDataURL(blob: Blob): Promise<string> {
  return blob.arrayBuffer().then(arrayBuffer => {
    const encoded = typeof Buffer === 'function' && typeof Buffer.from === 'function' ? Buffer.from(arrayBuffer).toString('base64') : btoa(String.fromCharCode.apply(String, new Uint8Array(arrayBuffer)));
    const mimeType = blob.type || 'application/octet-stream';
    return 'data:' + mimeType + ';base64,' + encoded;
  });
}