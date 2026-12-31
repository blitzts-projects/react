import { ReactNodeList } from 'shared/ReactTypes';
import { BootstrapScriptDescriptor, HeadersDescriptor } from 'react-dom-bindings/src/server/ReactFizzConfigDOM';
import { PostponedState, ErrorInfo } from 'react-server/src/ReactFizzServer';
import { ImportMap } from '../shared/ReactDOMTypes';
import { Writable, Readable } from 'stream';
import ReactVersion from 'shared/ReactVersion';
import { createPrerenderRequest, resumeAndPrerenderRequest, startWork, startFlowing, stopFlowing, abort, attachAbortSignal, getPostponedState } from 'react-server/src/ReactFizzServer';
import { enableSuspenseThrottleConfig } from 'shared/ReactFeatureFlags';
import { createResumableState, setResumableStateSuspenseThrottle, createRenderState, resumeRenderState, createRootFormatContext } from 'react-dom-bindings/src/server/ReactFizzConfigDOM';
import { textEncoder } from 'react-server/src/ReactServerStreamConfigNode';
import { ensureCorrectIsomorphicReactVersion } from '../shared/ensureCorrectIsomorphicReactVersion';
ensureCorrectIsomorphicReactVersion();
type NonceOption = string | {
  script?: string;
  style?: string;
};
type Options = {
  identifierPrefix?: string;
  namespaceURI?: string;
  bootstrapScriptContent?: string;
  bootstrapScripts?: Array<string | BootstrapScriptDescriptor>;
  bootstrapModules?: Array<string | BootstrapScriptDescriptor>;
  progressiveChunkSize?: number;
  signal?: AbortSignal;
  onError?: (error: unknown, errorInfo: ErrorInfo) => string | null | undefined;
  onBrowserBailout?: (error: unknown, errorInfo: ErrorInfo) => void;
  unstable_externalRuntimeSrc?: string | BootstrapScriptDescriptor;
  importMap?: ImportMap;
  onHeaders?: (headers: HeadersDescriptor) => void;
  maxHeadersLength?: number;
  unstable_suspenseThrottle?: number;
};
type StaticResult = {
  postponed: null | PostponedState;
  prelude: Readable;
};
function createFakeWritableFromReadableStreamController(controller: ReadableStreamController): Writable {
  return {
    write(chunk: string | Uint8Array) {
      if (typeof chunk === 'string') {
        chunk = textEncoder.encode(chunk);
      }
      controller.enqueue(chunk);
      return true;
    },
    end() {
      controller.close();
    },
    destroy(error) {
      if (typeof controller.error === 'function') {
        controller.error(error);
      } else {
        controller.close();
      }
    }
  } as unknown;
}
function createFakeWritableFromReadable(readable: unknown): Writable {
  return {
    write(chunk) {
      return readable.push(chunk);
    },
    end() {
      readable.push(null);
    },
    destroy(error) {
      readable.destroy(error);
    }
  } as unknown;
}
function prerenderToNodeStream(children: ReactNodeList, options?: Options): Promise<StaticResult> {
  return new Promise((resolve, reject) => {
    const onFatalError = reject;
    function onAllReady() {
      const readable: Readable = new Readable({
        read() {
          startFlowing(request, writable);
        }
      });
      const writable = createFakeWritableFromReadable(readable);
      const result: StaticResult = {
        postponed: getPostponedState(request),
        prelude: readable
      };
      resolve(result);
    }
    const resumableState = createResumableState(options ? options.identifierPrefix : undefined, options ? options.unstable_externalRuntimeSrc : undefined, options ? options.bootstrapScriptContent : undefined, options ? options.bootstrapScripts : undefined, options ? options.bootstrapModules : undefined);
    if (enableSuspenseThrottleConfig && options) {
      setResumableStateSuspenseThrottle(resumableState, options.unstable_suspenseThrottle);
    }
    const request = createPrerenderRequest(children, resumableState, createRenderState(resumableState, undefined, options ? options.unstable_externalRuntimeSrc : undefined, options ? options.importMap : undefined, options ? options.onHeaders : undefined, options ? options.maxHeadersLength : undefined), createRootFormatContext(options ? options.namespaceURI : undefined), options ? options.progressiveChunkSize : undefined, options ? options.onError : undefined, options ? options.onBrowserBailout : undefined, onAllReady, undefined, undefined, onFatalError);
    if (options && options.signal) {
      attachAbortSignal(request, options.signal);
    }
    startWork(request);
  });
}
function prerender(children: ReactNodeList, options?: Omit<Options, "onHeaders"> & {
  onHeaders?: (headers: Headers) => void;
}): Promise<{
  postponed: null | PostponedState;
  prelude: ReadableStream;
}> {
  return new Promise((resolve, reject) => {
    const onFatalError = reject;
    function onAllReady() {
      let writable: Writable;
      const stream = new ReadableStream({
        type: 'bytes',
        start: (controller): Promise<void> | null | undefined => {
          writable = createFakeWritableFromReadableStreamController(controller);
        },
        pull: (controller): Promise<void> | null | undefined => {
          startFlowing(request, writable);
        },
        cancel: (reason): Promise<void> | null | undefined => {
          stopFlowing(request);
          abort(request, reason);
        }
      }, {
        highWaterMark: 0
      });
      const result = {
        postponed: getPostponedState(request),
        prelude: stream
      };
      resolve(result);
    }
    const onHeaders = options ? options.onHeaders : undefined;
    let onHeadersImpl;
    if (onHeaders) {
      onHeadersImpl = (headersDescriptor: HeadersDescriptor) => {
        onHeaders(new Headers(headersDescriptor));
      };
    }
    const resources = createResumableState(options ? options.identifierPrefix : undefined, options ? options.unstable_externalRuntimeSrc : undefined, options ? options.bootstrapScriptContent : undefined, options ? options.bootstrapScripts : undefined, options ? options.bootstrapModules : undefined);
    if (enableSuspenseThrottleConfig && options) {
      setResumableStateSuspenseThrottle(resources, options.unstable_suspenseThrottle);
    }
    const request = createPrerenderRequest(children, resources, createRenderState(resources, undefined, options ? options.unstable_externalRuntimeSrc : undefined, options ? options.importMap : undefined, onHeadersImpl, options ? options.maxHeadersLength : undefined), createRootFormatContext(options ? options.namespaceURI : undefined), options ? options.progressiveChunkSize : undefined, options ? options.onError : undefined, options ? options.onBrowserBailout : undefined, onAllReady, undefined, undefined, onFatalError);
    if (options && options.signal) {
      attachAbortSignal(request, options.signal);
    }
    startWork(request);
  });
}
type ResumeOptions = {
  nonce?: NonceOption;
  signal?: AbortSignal;
  onError?: (error: unknown, errorInfo: ErrorInfo) => string | null | undefined;
  onBrowserBailout?: (error: unknown, errorInfo: ErrorInfo) => void;
};
function resumeAndPrerenderToNodeStream(children: ReactNodeList, postponedState: PostponedState, options?: Omit<ResumeOptions, "nonce">): Promise<StaticResult> {
  return new Promise((resolve, reject) => {
    const onFatalError = reject;
    function onAllReady() {
      const readable: Readable = new Readable({
        read() {
          startFlowing(request, writable);
        }
      });
      const writable = createFakeWritableFromReadable(readable);
      const result = {
        postponed: getPostponedState(request),
        prelude: readable
      };
      resolve(result);
    }
    const request = resumeAndPrerenderRequest(children, postponedState, resumeRenderState(postponedState.resumableState, undefined), options ? options.onError : undefined, options ? options.onBrowserBailout : undefined, onAllReady, undefined, undefined, onFatalError);
    if (options && options.signal) {
      attachAbortSignal(request, options.signal);
    }
    startWork(request);
  });
}
function resumeAndPrerender(children: ReactNodeList, postponedState: PostponedState, options?: Omit<ResumeOptions, "nonce">): Promise<{
  postponed: null | PostponedState;
  prelude: ReadableStream;
}> {
  return new Promise((resolve, reject) => {
    const onFatalError = reject;
    function onAllReady() {
      let writable: Writable;
      const stream = new ReadableStream({
        type: 'bytes',
        start: (controller): Promise<void> | null | undefined => {
          writable = createFakeWritableFromReadableStreamController(controller);
        },
        pull: (controller): Promise<void> | null | undefined => {
          startFlowing(request, writable);
        },
        cancel: (reason): Promise<void> | null | undefined => {
          stopFlowing(request);
          abort(request, reason);
        }
      }, {
        highWaterMark: 0
      });
      const result = {
        postponed: getPostponedState(request),
        prelude: stream
      };
      resolve(result);
    }
    const request = resumeAndPrerenderRequest(children, postponedState, resumeRenderState(postponedState.resumableState, undefined), options ? options.onError : undefined, options ? options.onBrowserBailout : undefined, onAllReady, undefined, undefined, onFatalError);
    if (options && options.signal) {
      attachAbortSignal(request, options.signal);
    }
    startWork(request);
  });
}
export { prerender, prerenderToNodeStream, resumeAndPrerender, resumeAndPrerenderToNodeStream, ReactVersion as version };