import { Request, PostponedState, ErrorInfo } from 'react-server/src/ReactFizzServer';
import { ReactNodeList, ReactFormState } from 'shared/ReactTypes';
import { Writable } from 'stream';
import { BootstrapScriptDescriptor, HeadersDescriptor } from 'react-dom-bindings/src/server/ReactFizzConfigDOM';
import { Destination } from 'react-server/src/ReactServerStreamConfigNode';
import { ImportMap } from '../shared/ReactDOMTypes';
import ReactVersion from 'shared/ReactVersion';
import { createRequest, resumeRequest, startWork, startFlowing, stopFlowing, abort, attachAbortSignal, prepareForStartFlowingIfBeforeAllReady } from 'react-server/src/ReactFizzServer';
import { enableSuspenseThrottleConfig } from 'shared/ReactFeatureFlags';
import { createResumableState, setResumableStateSuspenseThrottle, createRenderState, resumeRenderState, createRootFormatContext } from 'react-dom-bindings/src/server/ReactFizzConfigDOM';
import { textEncoder } from 'react-server/src/ReactServerStreamConfigNode';
import { ensureCorrectIsomorphicReactVersion } from '../shared/ensureCorrectIsomorphicReactVersion';
ensureCorrectIsomorphicReactVersion();
function createDrainHandler(destination: Destination, request: Request) {
  return () => startFlowing(request, destination);
}
function createCancelHandler(request: Request, reason: string) {
  return () => {
    stopFlowing(request);
    abort(request, new Error(reason));
  };
}
type NonceOption = string | {
  script?: string;
  style?: string;
};
type Options = {
  identifierPrefix?: string;
  namespaceURI?: string;
  nonce?: NonceOption;
  bootstrapScriptContent?: string;
  bootstrapScripts?: Array<string | BootstrapScriptDescriptor>;
  bootstrapModules?: Array<string | BootstrapScriptDescriptor>;
  progressiveChunkSize?: number;
  onShellReady?: () => void;
  onShellError?: (error: unknown) => void;
  onAllReady?: () => void;
  onError?: (error: unknown, errorInfo: ErrorInfo) => string | null | undefined;
  onBrowserBailout?: (error: unknown, errorInfo: ErrorInfo) => void;
  unstable_externalRuntimeSrc?: string | BootstrapScriptDescriptor;
  importMap?: ImportMap;
  formState?: ReactFormState<unknown, unknown> | null;
  onHeaders?: (headers: HeadersDescriptor) => void;
  maxHeadersLength?: number;
  unstable_suspenseThrottle?: number;
};
type ResumeOptions = {
  nonce?: NonceOption;
  onShellReady?: () => void;
  onShellError?: (error: unknown) => void;
  onAllReady?: () => void;
  onError?: (error: unknown, errorInfo: ErrorInfo) => string | null | undefined;
  onBrowserBailout?: (error: unknown, errorInfo: ErrorInfo) => void;
};
type PipeableStream = {
  abort: (reason: unknown) => void;
  pipe: <T extends Writable>(destination: T) => T;
};
function createRequestImpl(children: ReactNodeList, options: void | Options) {
  const resumableState = createResumableState(options ? options.identifierPrefix : undefined, options ? options.unstable_externalRuntimeSrc : undefined, options ? options.bootstrapScriptContent : undefined, options ? options.bootstrapScripts : undefined, options ? options.bootstrapModules : undefined);
  if (enableSuspenseThrottleConfig && options) {
    setResumableStateSuspenseThrottle(resumableState, options.unstable_suspenseThrottle);
  }
  return createRequest(children, resumableState, createRenderState(resumableState, options ? options.nonce : undefined, options ? options.unstable_externalRuntimeSrc : undefined, options ? options.importMap : undefined, options ? options.onHeaders : undefined, options ? options.maxHeadersLength : undefined), createRootFormatContext(options ? options.namespaceURI : undefined), options ? options.progressiveChunkSize : undefined, options ? options.onError : undefined, options ? options.onBrowserBailout : undefined, options ? options.onAllReady : undefined, options ? options.onShellReady : undefined, options ? options.onShellError : undefined, undefined, options ? options.formState : undefined);
}
function renderToPipeableStream(children: ReactNodeList, options?: Options): PipeableStream {
  const request = createRequestImpl(children, options);
  let hasStartedFlowing = false;
  startWork(request);
  return {
    pipe<T extends Writable>(destination: T): T {
      if (hasStartedFlowing) {
        throw new Error('React currently only supports piping to one writable stream.');
      }
      hasStartedFlowing = true;
      prepareForStartFlowingIfBeforeAllReady(request);
      startFlowing(request, destination);
      destination.on('drain', createDrainHandler(destination, request));
      destination.on('error', createCancelHandler(request, 'The destination stream errored while writing data.'));
      destination.on('close', createCancelHandler(request, 'The destination stream closed early.'));
      return destination;
    },
    abort(reason: unknown) {
      abort(request, reason);
    }
  };
}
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
type ReactDOMServerReadableStream = ReadableStream & {
  allReady: Promise<void>;
};
type WebStreamsOptions = Omit<Options, "onShellReady" | "onShellError" | "onAllReady" | "onHeaders"> & {
  signal: AbortSignal;
  onHeaders?: (headers: Headers) => void;
};
function renderToReadableStream(children: ReactNodeList, options?: WebStreamsOptions): Promise<ReactDOMServerReadableStream> {
  return new Promise((resolve, reject) => {
    let onFatalError;
    let onAllReady;
    const allReady = new Promise<void>((res, rej) => {
      onAllReady = res;
      onFatalError = rej;
    });
    function onShellReady() {
      let writable: Writable;
      const stream: ReactDOMServerReadableStream = new ReadableStream({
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
      }) as unknown;
      stream.allReady = allReady;
      resolve(stream);
    }
    function onShellError(error: unknown) {
      allReady.catch(() => {});
      reject(error);
    }
    const onHeaders = options ? options.onHeaders : undefined;
    let onHeadersImpl;
    if (onHeaders) {
      onHeadersImpl = (headersDescriptor: HeadersDescriptor) => {
        onHeaders(new Headers(headersDescriptor));
      };
    }
    const resumableState = createResumableState(options ? options.identifierPrefix : undefined, options ? options.unstable_externalRuntimeSrc : undefined, options ? options.bootstrapScriptContent : undefined, options ? options.bootstrapScripts : undefined, options ? options.bootstrapModules : undefined);
    if (enableSuspenseThrottleConfig && options) {
      setResumableStateSuspenseThrottle(resumableState, options.unstable_suspenseThrottle);
    }
    const request = createRequest(children, resumableState, createRenderState(resumableState, options ? options.nonce : undefined, options ? options.unstable_externalRuntimeSrc : undefined, options ? options.importMap : undefined, onHeadersImpl, options ? options.maxHeadersLength : undefined), createRootFormatContext(options ? options.namespaceURI : undefined), options ? options.progressiveChunkSize : undefined, options ? options.onError : undefined, options ? options.onBrowserBailout : undefined, onAllReady, onShellReady, onShellError, onFatalError, options ? options.formState : undefined);
    if (options && options.signal) {
      attachAbortSignal(request, options.signal);
    }
    startWork(request);
  });
}
function resumeRequestImpl(children: ReactNodeList, postponedState: PostponedState, options: void | ResumeOptions) {
  return resumeRequest(children, postponedState, resumeRenderState(postponedState.resumableState, options ? options.nonce : undefined), options ? options.onError : undefined, options ? options.onBrowserBailout : undefined, options ? options.onAllReady : undefined, options ? options.onShellReady : undefined, options ? options.onShellError : undefined, undefined);
}
function resumeToPipeableStream(children: ReactNodeList, postponedState: PostponedState, options?: ResumeOptions): PipeableStream {
  const request = resumeRequestImpl(children, postponedState, options);
  let hasStartedFlowing = false;
  startWork(request);
  return {
    pipe<T extends Writable>(destination: T): T {
      if (hasStartedFlowing) {
        throw new Error('React currently only supports piping to one writable stream.');
      }
      hasStartedFlowing = true;
      startFlowing(request, destination);
      destination.on('drain', createDrainHandler(destination, request));
      destination.on('error', createCancelHandler(request, 'The destination stream errored while writing data.'));
      destination.on('close', createCancelHandler(request, 'The destination stream closed early.'));
      return destination;
    },
    abort(reason: unknown) {
      abort(request, reason);
    }
  };
}
type WebStreamsResumeOptions = Omit<Options, "onShellReady" | "onShellError" | "onAllReady"> & {
  signal: AbortSignal;
};
function resume(children: ReactNodeList, postponedState: PostponedState, options?: WebStreamsResumeOptions): Promise<ReactDOMServerReadableStream> {
  return new Promise((resolve, reject) => {
    let onFatalError;
    let onAllReady;
    const allReady = new Promise<void>((res, rej) => {
      onAllReady = res;
      onFatalError = rej;
    });
    function onShellReady() {
      let writable: Writable;
      const stream: ReactDOMServerReadableStream = new ReadableStream({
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
      }) as unknown;
      stream.allReady = allReady;
      resolve(stream);
    }
    function onShellError(error: unknown) {
      allReady.catch(() => {});
      reject(error);
    }
    const request = resumeRequest(children, postponedState, resumeRenderState(postponedState.resumableState, options ? options.nonce : undefined), options ? options.onError : undefined, options ? options.onBrowserBailout : undefined, onAllReady, onShellReady, onShellError, onFatalError);
    if (options && options.signal) {
      attachAbortSignal(request, options.signal);
    }
    startWork(request);
  });
}
export { renderToPipeableStream, renderToReadableStream, resumeToPipeableStream, resume, ReactVersion as version };