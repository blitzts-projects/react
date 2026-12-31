import hasOwnProperty from 'shared/hasOwnProperty';
export type Destination = ReadableStreamController;
export type PrecomputedChunk = Uint8Array;
export type Chunk = Uint8Array;
export type BinaryChunk = Uint8Array;
const channel = new MessageChannel();
const taskQueue = [];
channel.port1.onmessage = () => {
  const task = taskQueue.shift();
  if (task) {
    task();
  }
};
const supportsArrayBufferDetached = hasOwnProperty.call(ArrayBuffer.prototype, 'detached');
let didWarnAboutMissingArrayBufferDetached = false;
export function scheduleWork(callback: () => void) {
  taskQueue.push(callback);
  channel.port2.postMessage(null);
}
function handleErrorInNextTick(error: unknown) {
  setTimeout(() => {
    throw error;
  });
}
const LocalPromise = Promise;
export const scheduleMicrotask: (callback: () => void) => void = typeof queueMicrotask === 'function' ? queueMicrotask : callback => {
  LocalPromise.resolve(null).then(callback).catch(handleErrorInNextTick);
};
export function flushBuffered(destination: Destination) {}
const VIEW_SIZE = 2048;
let currentView = null;
let writtenBytes = 0;
export function beginWriting(destination: Destination) {
  currentView = new Uint8Array(VIEW_SIZE);
  writtenBytes = 0;
}
export function writeChunk(destination: Destination, chunk: PrecomputedChunk | Chunk | BinaryChunk): void {
  if (chunk.byteLength === 0) {
    if (supportsArrayBufferDetached) {
      if (chunk.buffer.detached) {
        throw new Error('Cannot transport a detached buffer. ' + 'This usually happens when trying to transport multiple buffer-spanning views on the same underyling buffer. ' + 'Either reuse the exact same view by identity or copy the underlying buffer manually via `view.slice()`.');
      }
    }
    return;
  }
  if (chunk.byteLength > VIEW_SIZE) {
    if (writtenBytes > 0) {
      destination.enqueue(new Uint8Array((currentView as unknown as Uint8Array).buffer, 0, writtenBytes));
      currentView = new Uint8Array(VIEW_SIZE);
      writtenBytes = 0;
    }
    destination.enqueue(chunk);
    return;
  }
  let bytesToWrite = chunk;
  const allowableBytes = (currentView as unknown as Uint8Array).length - writtenBytes;
  if (allowableBytes < bytesToWrite.byteLength) {
    if (allowableBytes === 0) {
      destination.enqueue(currentView);
    } else {
      (currentView as unknown as Uint8Array).set(bytesToWrite.subarray(0, allowableBytes), writtenBytes);
      destination.enqueue(currentView);
      bytesToWrite = bytesToWrite.subarray(allowableBytes);
    }
    currentView = new Uint8Array(VIEW_SIZE);
    writtenBytes = 0;
  }
  (currentView as unknown as Uint8Array).set(bytesToWrite, writtenBytes);
  writtenBytes += bytesToWrite.byteLength;
}
export function writeChunkAndReturn(destination: Destination, chunk: PrecomputedChunk | Chunk | BinaryChunk): boolean {
  writeChunk(destination, chunk);
  return true;
}
export function completeWriting(destination: Destination) {
  if (currentView && writtenBytes > 0) {
    destination.enqueue(new Uint8Array(currentView.buffer, 0, writtenBytes));
    currentView = null;
    writtenBytes = 0;
  }
}
export function close(destination: Destination) {
  destination.close();
}
const textEncoder = new TextEncoder();
export function stringToChunk(content: string): Chunk {
  return textEncoder.encode(content);
}
export function stringToPrecomputedChunk(content: string): PrecomputedChunk {
  const precomputedChunk = textEncoder.encode(content);
  return precomputedChunk;
}
export function typedArrayToBinaryChunk(content: $ArrayBufferView): BinaryChunk {
  const view = new Uint8Array(content.buffer, content.byteOffset, content.byteLength);
  if (content.byteLength > VIEW_SIZE) {
    const isViewBufferSpanning = content.byteOffset === 0 && content.byteLength === content.buffer.byteLength;
    if (!isViewBufferSpanning || content.buffer.resizable) {
      return view.slice();
    }
    if (!supportsArrayBufferDetached) {
      return view.slice();
    }
  }
  return view;
}
export function byteLengthOfChunk(chunk: Chunk | PrecomputedChunk): number {
  return chunk.byteLength;
}
export function byteLengthOfBinaryChunk(chunk: BinaryChunk): number {
  return chunk.byteLength;
}
export function closeWithError(destination: Destination, error: unknown): void {
  if (typeof destination.error === 'function') {
    destination.error(error);
  } else {
    destination.close();
  }
}
export { createFastHashJS as createFastHash } from 'react-server/src/createFastHashJS';
export function readAsDataURL(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}