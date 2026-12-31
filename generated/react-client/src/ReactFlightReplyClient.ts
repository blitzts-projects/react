import { Thenable, PendingThenable, FulfilledThenable, RejectedThenable, ReactCustomFormAction, ReactFunctionLocation } from 'shared/ReactTypes';
import { LazyComponent } from 'react/src/ReactLazy';
import { TemporaryReferenceSet } from './ReactFlightTemporaryReferences';
import { REACT_ELEMENT_TYPE, REACT_LAZY_TYPE, REACT_CONTEXT_TYPE, getIteratorFn, ASYNC_ITERATOR } from 'shared/ReactSymbols';
import { describeObjectForErrorMessage, isSimpleObject, objectName } from 'shared/ReactSerializationErrors';
import { writeTemporaryReference } from './ReactFlightTemporaryReferences';
import isArray from 'shared/isArray';
import getPrototypeOf from 'shared/getPrototypeOf';
import { enableFlightObjectReferences } from 'shared/ReactFeatureFlags';
const ObjectPrototype = Object.prototype;
const REPLY_ENDED = 'The reply ended.';
import { usedWithSSR, checkEvalAvailabilityOnceDev } from './ReactFlightClientConfig';
type ReactJSONValue = string | boolean | number | null | ReactJSONValue[] | ReactServerObject;
export type ServerReference<T> = T;
export type CallServerCallback = <A, T>(id: unknown, args: A) => Promise<T>;
export type EncodeFormActionCallback = <A>(id: unknown, args: Promise<A>) => ReactCustomFormAction;
export type ServerReferenceId = unknown;
type ServerReferenceClosure = {
  id: ServerReferenceId;
  originalBind: unknown;
  bound: null | Thenable<Array<unknown>>;
};
const knownServerReferences: WeakMap<unknown, ServerReferenceClosure> = new WeakMap();
const knownServerObjectReferences: WeakMap<unknown, ServerReferenceId> = new WeakMap();
export type ReactServerValue = ServerReference<unknown> | string | boolean | number | null | void | bigint | $AsyncIterable<ReactServerValue, ReactServerValue, void> | $AsyncIterator<ReactServerValue, ReactServerValue, void> | ReactServerValue[] | Iterator<ReactServerValue> | Array<ReactServerValue> | Map<ReactServerValue, ReactServerValue> | Set<ReactServerValue> | FormData | Date | ReactServerObject | Promise<ReactServerValue>;
type ReactServerObject = {
  [key: string]: ReactServerValue;
};
const __PROTO__ = '__proto__';
function serializeByValueID(id: number): string {
  return '$' + id.toString(16);
}
function serializePromiseID(id: number): string {
  return '$@' + id.toString(16);
}
function serializeServerReferenceID(id: number): string {
  return '$h' + id.toString(16);
}
function serializeServerObjectReferenceID(id: number): string {
  return '$H' + id.toString(16);
}
function serializeTemporaryReferenceMarker(): string {
  return '$T';
}
function serializeFormDataReference(id: number): string {
  return '$K' + id.toString(16);
}
function serializeNumber(number: number): string | number {
  if (Number.isFinite(number)) {
    if (number === 0 && 1 / number === -Infinity) {
      return '$-0';
    } else {
      return number;
    }
  } else {
    if (number === Infinity) {
      return '$Infinity';
    } else if (number === -Infinity) {
      return '$-Infinity';
    } else {
      return '$NaN';
    }
  }
}
function serializeUndefined(): string {
  return '$undefined';
}
function serializeDateFromDateJSON(dateJSON: string): string {
  return '$D' + dateJSON;
}
function serializeBigInt(n: bigint): string {
  return '$n' + n.toString(10);
}
function serializeMapID(id: number): string {
  return '$Q' + id.toString(16);
}
function serializeSetID(id: number): string {
  return '$W' + id.toString(16);
}
function serializeBlobID(id: number): string {
  return '$B' + id.toString(16);
}
function serializeIteratorID(id: number): string {
  return '$i' + id.toString(16);
}
function escapeStringValue(value: string): string {
  if (value[0] === '$') {
    return '$' + value;
  } else {
    return value;
  }
}
interface Reference {}
export function processReply(root: ReactServerValue, formFieldPrefix: string, temporaryReferences: void | TemporaryReferenceSet, onResolve: (arg0: string | FormData) => void, onReject: (error: unknown) => void, signal: void | AbortSignal): void {
  let nextPartId = 1;
  let pendingParts = 0;
  let formData: null | FormData = null;
  const writtenObjects: WeakMap<Reference, string> = new WeakMap();
  let modelRoot: null | ReactServerValue = root;
  let settled = false;
  let replyLifetimeController: null | AbortController = null;
  function endReplyLifetime(): void {
    if (replyLifetimeController !== null) {
      replyLifetimeController.abort(REPLY_ENDED);
    }
  }
  function resolve(value: string | FormData): void {
    settled = true;
    endReplyLifetime();
    onResolve(value);
  }
  function reject(error: unknown): void {
    settled = true;
    endReplyLifetime();
    onReject(error);
  }
  function attachAbortSignal(abortSignal: AbortSignal): void {
    if (abortSignal.aborted) {
      abort(abortSignal.reason);
      return;
    }
    replyLifetimeController = new AbortController();
    abortSignal.addEventListener('abort', () => {
      abort(abortSignal.reason);
    }, {
      signal: replyLifetimeController.signal
    });
  }
  function serializeTypedArray(tag: string, typedArray: $ArrayBufferView): string {
    const blob = new Blob([new Uint8Array(typedArray.buffer, typedArray.byteOffset, typedArray.byteLength)]);
    const blobId = nextPartId++;
    if (formData === null) {
      formData = new FormData();
    }
    formData.append(formFieldPrefix + blobId, blob);
    return '$' + tag + blobId.toString(16);
  }
  function serializeBinaryReader(reader: unknown): string {
    if (formData === null) {
      formData = new FormData();
    }
    const data = formData;
    pendingParts++;
    const streamId = nextPartId++;
    const buffer = [];
    const streamPrefix = formFieldPrefix + 'S' + streamId;
    function progress(entry: {
      done: boolean;
      value: ReactServerValue;
    }) {
      if (entry.done) {
        const blobId = nextPartId++;
        data.append(formFieldPrefix + blobId, new Blob(buffer));
        data.append(streamPrefix, '"$o' + blobId.toString(16) + '"');
        data.append(streamPrefix, 'C');
        pendingParts--;
        if (pendingParts === 0) {
          resolve(data);
        }
      } else {
        buffer.push(entry.value);
        reader.read(new Uint8Array(1024)).then(progress, reject);
      }
    }
    reader.read(new Uint8Array(1024)).then(progress, reject);
    return '$r' + streamId.toString(16);
  }
  function serializeReader(reader: ReadableStreamReader): string {
    if (formData === null) {
      formData = new FormData();
    }
    const data = formData;
    pendingParts++;
    const streamId = nextPartId++;
    const streamPrefix = formFieldPrefix + 'S' + streamId;
    function progress(entry: {
      done: boolean;
      value: ReactServerValue;
    }) {
      if (entry.done) {
        data.append(streamPrefix, 'C');
        pendingParts--;
        if (pendingParts === 0) {
          resolve(data);
        }
      } else {
        try {
          const partJSON: string = JSON.stringify(entry.value, resolveToJSON);
          data.append(streamPrefix, partJSON);
          reader.read().then(progress, reject);
        } catch (x) {
          reject(x);
        }
      }
    }
    reader.read().then(progress, reject);
    return '$R' + streamId.toString(16);
  }
  function serializeReadableStream(stream: ReadableStream): string {
    let binaryReader;
    try {
      binaryReader = stream.getReader({
        mode: 'byob'
      });
    } catch (x) {
      return serializeReader(stream.getReader());
    }
    return serializeBinaryReader(binaryReader);
  }
  function serializeAsyncIterable(iterable: $AsyncIterable<ReactServerValue, ReactServerValue, void>, iterator: $AsyncIterator<ReactServerValue, ReactServerValue, void>): string {
    if (formData === null) {
      formData = new FormData();
    }
    const data = formData;
    pendingParts++;
    const streamId = nextPartId++;
    const isIterator = iterable === iterator;
    const streamPrefix = formFieldPrefix + 'S' + streamId;
    function progress(entry: {
      done: false;
      value: ReactServerValue;
    } | {
      done: true;
      value: ReactServerValue;
    }) {
      if (entry.done) {
        if (entry.value === undefined) {
          data.append(streamPrefix, 'C');
        } else {
          try {
            const partJSON: string = JSON.stringify(entry.value, resolveToJSON);
            data.append(streamPrefix, 'C' + partJSON);
          } catch (x) {
            reject(x);
            return;
          }
        }
        pendingParts--;
        if (pendingParts === 0) {
          resolve(data);
        }
      } else {
        try {
          const partJSON: string = JSON.stringify(entry.value, resolveToJSON);
          data.append(streamPrefix, partJSON);
          iterator.next().then(progress, reject);
        } catch (x) {
          reject(x);
          return;
        }
      }
    }
    iterator.next().then(progress, reject);
    return '$' + (isIterator ? 'x' : 'X') + streamId.toString(16);
  }
  function resolveToJSON(key: string, value: ReactServerValue): ReactJSONValue {
    const parent = this;
    if (value === null) {
      return null;
    }
    if (typeof value === 'object') {
      if (enableFlightObjectReferences) {
        const objectReferenceId = knownServerObjectReferences.get(value);
        if (objectReferenceId !== undefined) {
          const existingReference = writtenObjects.get(value);
          if (existingReference !== undefined) {
            if (modelRoot === value) {
              modelRoot = null;
            } else {
              return existingReference;
            }
          }
          const referenceJSON = JSON.stringify({
            id: objectReferenceId
          }, resolveToJSON);
          if (formData === null) {
            formData = new FormData();
          }
          const refId = nextPartId++;
          formData.set(formFieldPrefix + refId, referenceJSON);
          const serverObjectReferenceId = serializeServerObjectReferenceID(refId);
          writtenObjects.set(value, serverObjectReferenceId);
          return serverObjectReferenceId;
        }
      }
      switch ((value as unknown).$$typeof) {
        case REACT_ELEMENT_TYPE:
          {
            if (temporaryReferences !== undefined && key.indexOf(':') === -1) {
              const parentReference = writtenObjects.get(parent);
              if (parentReference !== undefined) {
                const reference = parentReference + ':' + key;
                writeTemporaryReference(temporaryReferences, reference, value);
                return serializeTemporaryReferenceMarker();
              }
            }
            if (temporaryReferences !== undefined && modelRoot === value) {
              modelRoot = null;
              return serializeTemporaryReferenceMarker();
            }
            throw new Error('React Element cannot be passed to Server Functions from the Client without a ' + 'temporary reference set. Pass a TemporaryReferenceSet to the options.' + '');
          }
        case REACT_LAZY_TYPE:
          {
            const lazy: LazyComponent<unknown, unknown> = value as unknown;
            const payload = lazy._payload;
            const init = lazy._init;
            if (formData === null) {
              formData = new FormData();
            }
            pendingParts++;
            try {
              const resolvedModel = init(payload);
              const lazyId = nextPartId++;
              const partJSON = serializeModel(resolvedModel, lazyId);
              const data: FormData = formData;
              data.append(formFieldPrefix + lazyId, partJSON);
              return serializeByValueID(lazyId);
            } catch (x) {
              if (typeof x === 'object' && x !== null && typeof x.then === 'function') {
                pendingParts++;
                const lazyId = nextPartId++;
                const thenable: Thenable<unknown> = x as unknown;
                const retry = function () {
                  try {
                    const partJSON = serializeModel(value, lazyId);
                    const data: FormData = formData;
                    data.append(formFieldPrefix + lazyId, partJSON);
                    pendingParts--;
                    if (pendingParts === 0) {
                      resolve(data);
                    }
                  } catch (reason) {
                    reject(reason);
                  }
                };
                thenable.then(retry, retry);
                return serializeByValueID(lazyId);
              } else {
                reject(x);
                return null;
              }
            } finally {
              pendingParts--;
            }
          }
      }
      const existingReference = writtenObjects.get(value);
      if (typeof value.then === 'function') {
        if (existingReference !== undefined) {
          if (modelRoot === value) {
            modelRoot = null;
          } else {
            return existingReference;
          }
        }
        if (formData === null) {
          formData = new FormData();
        }
        pendingParts++;
        const promiseId = nextPartId++;
        const promiseReference = serializePromiseID(promiseId);
        writtenObjects.set(value, promiseReference);
        const thenable: Thenable<unknown> = value as unknown;
        thenable.then(partValue => {
          try {
            const previousReference = writtenObjects.get(partValue);
            let partJSON;
            if (previousReference !== undefined) {
              partJSON = JSON.stringify(previousReference);
            } else {
              partJSON = serializeModel(partValue, promiseId);
            }
            const data: FormData = formData;
            data.append(formFieldPrefix + promiseId, partJSON);
            pendingParts--;
            if (pendingParts === 0) {
              resolve(data);
            }
          } catch (reason) {
            reject(reason);
          }
        }, reject);
        return promiseReference;
      }
      if (existingReference !== undefined) {
        if (modelRoot === value) {
          modelRoot = null;
        } else {
          return existingReference;
        }
      } else if (key.indexOf(':') === -1) {
        const parentReference = writtenObjects.get(parent);
        if (parentReference !== undefined) {
          const reference = parentReference + ':' + key;
          writtenObjects.set(value, reference);
          if (temporaryReferences !== undefined) {
            writeTemporaryReference(temporaryReferences, reference, value);
          }
        }
      }
      if (isArray(value)) {
        return value;
      }
      if (value instanceof FormData) {
        if (formData === null) {
          formData = new FormData();
        }
        const data: FormData = formData;
        const refId = nextPartId++;
        const prefix = formFieldPrefix + '_' + refId + '_';
        value.forEach((originalValue: string | File, originalKey: string) => {
          data.append(prefix + originalKey, originalValue);
        });
        return serializeFormDataReference(refId);
      }
      if (value instanceof Map) {
        const mapId = nextPartId++;
        const partJSON = serializeModel(Array.from(value), mapId);
        if (formData === null) {
          formData = new FormData();
        }
        formData.append(formFieldPrefix + mapId, partJSON);
        return serializeMapID(mapId);
      }
      if (value instanceof Set) {
        const setId = nextPartId++;
        const partJSON = serializeModel(Array.from(value), setId);
        if (formData === null) {
          formData = new FormData();
        }
        formData.append(formFieldPrefix + setId, partJSON);
        return serializeSetID(setId);
      }
      if (value instanceof ArrayBuffer) {
        const blob = new Blob([value]);
        const blobId = nextPartId++;
        if (formData === null) {
          formData = new FormData();
        }
        formData.append(formFieldPrefix + blobId, blob);
        return '$' + 'A' + blobId.toString(16);
      }
      if (value instanceof Int8Array) {
        return serializeTypedArray('O', value);
      }
      if (value instanceof Uint8Array) {
        return serializeTypedArray('o', value);
      }
      if (value instanceof Uint8ClampedArray) {
        return serializeTypedArray('U', value);
      }
      if (value instanceof Int16Array) {
        return serializeTypedArray('S', value);
      }
      if (value instanceof Uint16Array) {
        return serializeTypedArray('s', value);
      }
      if (value instanceof Int32Array) {
        return serializeTypedArray('L', value);
      }
      if (value instanceof Uint32Array) {
        return serializeTypedArray('l', value);
      }
      if (value instanceof Float32Array) {
        return serializeTypedArray('G', value);
      }
      if (value instanceof Float64Array) {
        return serializeTypedArray('g', value);
      }
      if (value instanceof BigInt64Array) {
        return serializeTypedArray('M', value);
      }
      if (value instanceof BigUint64Array) {
        return serializeTypedArray('m', value);
      }
      if (value instanceof DataView) {
        return serializeTypedArray('V', value);
      }
      if (typeof Blob === 'function' && value instanceof Blob) {
        if (formData === null) {
          formData = new FormData();
        }
        const blobId = nextPartId++;
        formData.append(formFieldPrefix + blobId, value);
        return serializeBlobID(blobId);
      }
      const iteratorFn = getIteratorFn(value);
      if (iteratorFn) {
        const iterator = iteratorFn.call(value);
        if (iterator === value) {
          const iteratorId = nextPartId++;
          const partJSON = serializeModel(Array.from(iterator as unknown), iteratorId);
          if (formData === null) {
            formData = new FormData();
          }
          formData.append(formFieldPrefix + iteratorId, partJSON);
          return serializeIteratorID(iteratorId);
        }
        return Array.from(iterator as unknown);
      }
      if (typeof ReadableStream === 'function' && value instanceof ReadableStream) {
        return serializeReadableStream(value);
      }
      const getAsyncIterator: void | (() => $AsyncIterator<unknown, unknown, unknown>) = (value as unknown)[ASYNC_ITERATOR];
      if (typeof getAsyncIterator === 'function') {
        return serializeAsyncIterable(value as unknown, getAsyncIterator.call(value as unknown));
      }
      const proto = getPrototypeOf(value);
      if (proto !== ObjectPrototype && (proto === null || getPrototypeOf(proto) !== null)) {
        if (temporaryReferences === undefined) {
          throw new Error('Only plain objects, and a few built-ins, can be passed to Server Functions. ' + 'Classes or null prototypes are not supported.' + '');
        }
        return serializeTemporaryReferenceMarker();
      }
      return value;
    }
    if (typeof value === 'string') {
      if (value[value.length - 1] === 'Z') {
        const originalValue = parent[key];
        if (originalValue instanceof Date) {
          return serializeDateFromDateJSON(value);
        }
      }
      return escapeStringValue(value);
    }
    if (typeof value === 'boolean') {
      return value;
    }
    if (typeof value === 'number') {
      return serializeNumber(value);
    }
    if (typeof value === 'undefined') {
      return serializeUndefined();
    }
    if (typeof value === 'function') {
      const referenceClosure = knownServerReferences.get(value);
      if (referenceClosure !== undefined) {
        const existingReference = writtenObjects.get(value);
        if (existingReference !== undefined) {
          return existingReference;
        }
        const {
          id,
          bound
        } = referenceClosure;
        const referenceClosureJSON = JSON.stringify({
          id,
          bound
        }, resolveToJSON);
        if (formData === null) {
          formData = new FormData();
        }
        const refId = nextPartId++;
        formData.set(formFieldPrefix + refId, referenceClosureJSON);
        const serverReferenceId = serializeServerReferenceID(refId);
        writtenObjects.set(value, serverReferenceId);
        return serverReferenceId;
      }
      if (temporaryReferences !== undefined && key.indexOf(':') === -1) {
        const parentReference = writtenObjects.get(parent);
        if (parentReference !== undefined) {
          const reference = parentReference + ':' + key;
          writeTemporaryReference(temporaryReferences, reference, value);
          return serializeTemporaryReferenceMarker();
        }
      }
      throw new Error('Client Functions cannot be passed directly to Server Functions. ' + 'Only Functions passed from the Server can be passed back again.');
    }
    if (typeof value === 'symbol') {
      if (temporaryReferences !== undefined && key.indexOf(':') === -1) {
        const parentReference = writtenObjects.get(parent);
        if (parentReference !== undefined) {
          const reference = parentReference + ':' + key;
          writeTemporaryReference(temporaryReferences, reference, value);
          return serializeTemporaryReferenceMarker();
        }
      }
      throw new Error('Symbols cannot be passed to a Server Function without a ' + 'temporary reference set. Pass a TemporaryReferenceSet to the options.' + '');
    }
    if (typeof value === 'bigint') {
      return serializeBigInt(value);
    }
    throw new Error(`Type ${typeof value} is not supported as an argument to a Server Function.`);
  }
  function serializeModel(model: ReactServerValue, id: number): string {
    if (typeof model === 'object' && model !== null) {
      const reference = serializeByValueID(id);
      writtenObjects.set(model, reference);
      if (temporaryReferences !== undefined) {
        writeTemporaryReference(temporaryReferences, reference, model);
      }
    }
    modelRoot = model;
    return JSON.stringify(model, resolveToJSON);
  }
  function abort(reason: unknown): void {
    endReplyLifetime();
    if (pendingParts > 0) {
      pendingParts = 0;
      if (formData === null) {
        resolve(json);
      } else {
        resolve(formData);
      }
    }
  }
  const json = serializeModel(root, 0);
  if (formData === null) {
    resolve(json);
  } else {
    formData.set(formFieldPrefix + '0', json);
    if (pendingParts === 0) {
      resolve(formData);
    }
  }
  if (signal !== undefined && !settled) {
    attachAbortSignal(signal);
  }
}
const boundCache: WeakMap<ServerReferenceClosure, Thenable<FormData>> = new WeakMap();
function encodeFormData(reference: unknown): Thenable<FormData> {
  let resolve, reject;
  const thenable: Thenable<FormData> = new Promise((res, rej) => {
    resolve = res;
    reject = rej;
  });
  processReply(reference, '', undefined, (body: string | FormData) => {
    if (typeof body === 'string') {
      const data = new FormData();
      data.append('0', body);
      body = data;
    }
    const fulfilled: FulfilledThenable<FormData> = thenable as unknown;
    fulfilled.status = 'fulfilled';
    fulfilled.value = body;
    resolve(body);
  }, e => {
    const rejected: RejectedThenable<FormData> = thenable as unknown;
    rejected.status = 'rejected';
    rejected.reason = e;
    reject(e);
  });
  return thenable;
}
function defaultEncodeFormAction(identifierPrefix: string): ReactCustomFormAction {
  const referenceClosure = knownServerReferences.get(this);
  if (!referenceClosure) {
    throw new Error('Tried to encode a Server Action from a different instance than the encoder is from. ' + 'This is a bug in React.');
  }
  let data: null | FormData = null;
  let name;
  const boundPromise = referenceClosure.bound;
  if (boundPromise !== null) {
    let thenable = boundCache.get(referenceClosure);
    if (!thenable) {
      const {
        id,
        bound
      } = referenceClosure;
      thenable = encodeFormData({
        id,
        bound
      });
      boundCache.set(referenceClosure, thenable);
    }
    if (thenable.status === 'rejected') {
      throw thenable.reason;
    } else if (thenable.status !== 'fulfilled') {
      throw thenable;
    }
    const encodedFormData = thenable.value;
    const prefixedData = new FormData();
    encodedFormData.forEach((value: string | File, key: string) => {
      prefixedData.append('$ACTION_' + identifierPrefix + ':' + key, value);
    });
    data = prefixedData;
    name = '$ACTION_REF_' + identifierPrefix;
  } else {
    name = '$ACTION_ID_' + referenceClosure.id;
  }
  return {
    name: name,
    method: 'POST',
    encType: 'multipart/form-data',
    data: data
  };
}
function customEncodeFormAction(reference: (arg0: unknown) => Promise<unknown>, identifierPrefix: string, encodeFormAction: EncodeFormActionCallback): ReactCustomFormAction {
  const referenceClosure = knownServerReferences.get(reference);
  if (!referenceClosure) {
    throw new Error('Tried to encode a Server Action from a different instance than the encoder is from. ' + 'This is a bug in React.');
  }
  let boundPromise: Promise<Array<unknown>> = referenceClosure.bound as unknown;
  if (boundPromise === null) {
    boundPromise = Promise.resolve([]);
  }
  return encodeFormAction(referenceClosure.id, boundPromise);
}
function isSignatureEqual(referenceId: ServerReferenceId, numberOfBoundArgs: number): boolean {
  const referenceClosure = knownServerReferences.get(this);
  if (!referenceClosure) {
    throw new Error('Tried to encode a Server Action from a different instance than the encoder is from. ' + 'This is a bug in React.');
  }
  if (referenceClosure.id !== referenceId) {
    return false;
  }
  const boundPromise = referenceClosure.bound;
  if (boundPromise === null) {
    return numberOfBoundArgs === 0;
  }
  switch (boundPromise.status) {
    case 'fulfilled':
      {
        const boundArgs = boundPromise.value;
        return boundArgs.length === numberOfBoundArgs;
      }
    case 'pending':
      {
        throw boundPromise;
      }
    case 'rejected':
      {
        throw boundPromise.reason;
      }
    default:
      {
        if (typeof boundPromise.status === 'string') {} else {
          const pendingThenable: PendingThenable<Array<unknown>> = boundPromise as unknown;
          pendingThenable.status = 'pending';
          pendingThenable.then((boundArgs: Array<unknown>) => {
            const fulfilledThenable: FulfilledThenable<Array<unknown>> = boundPromise as unknown;
            fulfilledThenable.status = 'fulfilled';
            fulfilledThenable.value = boundArgs;
          }, (error: unknown) => {
            const rejectedThenable: RejectedThenable<number> = boundPromise as unknown;
            rejectedThenable.status = 'rejected';
            rejectedThenable.reason = error;
          });
        }
        throw boundPromise;
      }
  }
}
let fakeServerFunctionIdx = 0;
function createFakeServerFunction<A extends unknown[], T>(name: string, filename: string, sourceMap: null | string, line: number, col: number, environmentName: string, innerFunction: (...args) => Promise<T>): (...args) => Promise<T> {
  const comment = '/* This module is a proxy to a Server Action. Turn on Source Maps to see the server source. */';
  if (!name) {
    name = '<anonymous>';
  }
  const encodedName = JSON.stringify(name);
  let code;
  if (line <= 1) {
    const minSize = encodedName.length + 7;
    code = 's=>({' + encodedName + ' '.repeat(col < minSize ? 0 : col - minSize) + ':' + '(...args) => s(...args)' + '})\n' + comment;
  } else {
    code = comment + '\n'.repeat(line - 2) + 'server=>({' + encodedName + ':\n' + ' '.repeat(col < 1 ? 0 : col - 1) + '(...args) => server(...args)' + '})';
  }
  if (filename.startsWith('/')) {
    filename = 'file://' + filename;
  }
  if (sourceMap) {
    code += '\n//# sourceURL=about://React/' + encodeURIComponent(environmentName) + '/' + encodeURI(filename) + '?s' + fakeServerFunctionIdx++;
    code += '\n//# sourceMappingURL=' + sourceMap;
  } else if (filename) {
    code += '\n//# sourceURL=' + filename;
  }
  try {
    return (0, eval)(code)(innerFunction)[name];
  } catch (x) {
    return innerFunction;
  }
}
export function registerBoundServerReference<T extends unknown>(reference: T, id: ServerReferenceId, bound: null | Thenable<Array<unknown>>, encodeFormAction: void | EncodeFormActionCallback): void {
  if (knownServerReferences.has(reference)) {
    return;
  }
  knownServerReferences.set(reference, {
    id,
    originalBind: reference.bind,
    bound
  });
  if (usedWithSSR) {
    const $$FORM_ACTION = encodeFormAction === undefined ? defaultEncodeFormAction : function (identifierPrefix: string): ReactCustomFormAction {
      return customEncodeFormAction(this, identifierPrefix, encodeFormAction);
    };
    Object.defineProperties(reference as unknown, {
      $$FORM_ACTION: {
        value: $$FORM_ACTION
      },
      $$IS_SIGNATURE_EQUAL: {
        value: isSignatureEqual
      },
      bind: {
        value: bind
      }
    });
  }
}
export function registerServerReference<T extends unknown>(reference: T, id: ServerReferenceId, encodeFormAction?: EncodeFormActionCallback): ServerReference<T> {
  registerBoundServerReference(reference, id, null, encodeFormAction);
  return reference;
}
const serverObjectReferenceProxyHandlers: Proxy$traps<unknown> = {
  get: function (target: unknown, name: string | symbol) {
    switch (name) {
      case '$$typeof':
        return target.$$typeof;
      case 'name':
        return undefined;
      case 'displayName':
        return undefined;
      case 'defaultProps':
        return undefined;
      case '_debugInfo':
        return undefined;
      case ASYNC_ITERATOR:
        return undefined;
      case 'toJSON':
        return undefined;
      case Symbol.toPrimitive:
        return Object.prototype[Symbol.toPrimitive];
      case Symbol.toStringTag:
        return Object.prototype[Symbol.toStringTag];
      case 'then':
        return undefined;
    }
    throw new Error(`Cannot access ${String(name)} on the client. ` + 'You cannot read a Server Reference to an object on the client. ' + 'You can only pass it back to the server.');
  },
  set: function () {
    throw new Error('Cannot assign to a Server Reference to an object on the client.');
  }
};
export function createServerObjectReference(id: ServerReferenceId): unknown {
  const reference = new Proxy({}, serverObjectReferenceProxyHandlers);
  knownServerObjectReferences.set(reference, id);
  return reference;
}
const FunctionBind = Function.prototype.bind;
const ArraySlice = Array.prototype.slice;
function bind(): unknown {
  const referenceClosure = knownServerReferences.get(this);
  if (!referenceClosure) {
    return FunctionBind.apply(this, arguments);
  }
  const newFn = referenceClosure.originalBind.apply(this, arguments);
  const args = ArraySlice.call(arguments, 1);
  let boundPromise = null;
  if (referenceClosure.bound !== null) {
    boundPromise = Promise.resolve(referenceClosure.bound as unknown).then(boundArgs => boundArgs.concat(args));
  } else {
    boundPromise = Promise.resolve(args);
  }
  knownServerReferences.set(newFn, {
    id: referenceClosure.id,
    originalBind: newFn.bind,
    bound: boundPromise
  });
  if (usedWithSSR) {
    Object.defineProperties(newFn as unknown, {
      $$FORM_ACTION: {
        value: this.$$FORM_ACTION
      },
      $$IS_SIGNATURE_EQUAL: {
        value: isSignatureEqual
      },
      bind: {
        value: bind
      }
    });
  }
  return newFn;
}
export type FindSourceMapURLCallback = (fileName: string, environmentName: string) => null | string;
export function createBoundServerReference<A extends unknown[], T>(metaData: {
  id: ServerReferenceId;
  bound: null | Thenable<Array<unknown>>;
  name?: string;
  env?: string;
  location?: ReactFunctionLocation;
}, callServer: CallServerCallback, encodeFormAction?: EncodeFormActionCallback, findSourceMapURL?: FindSourceMapURLCallback): (...args) => Promise<T> {
  const id = metaData.id;
  const bound = metaData.bound;
  let action = function (): Promise<T> {
    const args = Array.prototype.slice.call(arguments);
    const p = bound;
    if (!p) {
      return callServer(id, args);
    }
    if (p.status === 'fulfilled') {
      const boundArgs = p.value;
      return callServer(id, boundArgs.concat(args));
    }
    return (Promise.resolve(p) as unknown as Promise<Array<unknown>>).then(function (boundArgs) {
      return callServer(id, boundArgs.concat(args));
    });
  };
  registerBoundServerReference(action, id, bound, encodeFormAction);
  return action;
}
const v8FrameRegExp = /^ {3} at (?:(.+) \((.+):(\d+):(\d+)\)|(?:async )?(.+):(\d+):(\d+))$/;
const jscSpiderMonkeyFrameRegExp = /(?:(.*)@)?(.*):(\d+):(\d+)/;
function parseStackLocation(error: Error): null | ReactFunctionLocation {
  let stack = error.stack;
  if (stack.startsWith('Error: react-stack-top-frame\n')) {
    stack = stack.slice(29);
  }
  const endOfFirst = stack.indexOf('\n');
  let secondFrame;
  if (endOfFirst !== -1) {
    const endOfSecond = stack.indexOf('\n', endOfFirst + 1);
    if (endOfSecond === -1) {
      secondFrame = stack.slice(endOfFirst + 1);
    } else {
      secondFrame = stack.slice(endOfFirst + 1, endOfSecond);
    }
  } else {
    secondFrame = stack;
  }
  let parsed = v8FrameRegExp.exec(secondFrame);
  if (!parsed) {
    parsed = jscSpiderMonkeyFrameRegExp.exec(secondFrame);
    if (!parsed) {
      return null;
    }
  }
  let name = parsed[1] || '';
  if (name === '<anonymous>') {
    name = '';
  }
  let filename = parsed[2] || parsed[5] || '';
  if (filename === '<anonymous>') {
    filename = '';
  }
  const line = +(parsed[3] || parsed[6]);
  const col = +(parsed[4] || parsed[7]);
  return [name, filename, line, col];
}
export function createServerReference<A extends unknown[], T>(id: ServerReferenceId, callServer: CallServerCallback, encodeFormAction?: EncodeFormActionCallback, findSourceMapURL?: FindSourceMapURLCallback, functionName?: string): (...args) => Promise<T> {
  let action = function (): Promise<T> {
    const args = Array.prototype.slice.call(arguments);
    return callServer(id, args);
  };
  registerBoundServerReference(action, id, null, encodeFormAction);
  return action;
}