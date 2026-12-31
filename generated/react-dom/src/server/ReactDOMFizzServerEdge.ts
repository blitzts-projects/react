import { PostponedState, ErrorInfo } from 'react-server/src/ReactFizzServer';
import { ReactNodeList, ReactFormState } from 'shared/ReactTypes';
import { BootstrapScriptDescriptor, HeadersDescriptor } from 'react-dom-bindings/src/server/ReactFizzConfigDOM';
import { ImportMap } from '../shared/ReactDOMTypes';
import ReactVersion from 'shared/ReactVersion';
import { createRequest, resumeRequest, startWork, startFlowing, stopFlowing, abort, attachAbortSignal } from 'react-server/src/ReactFizzServer';
import { enableSuspenseThrottleConfig } from 'shared/ReactFeatureFlags';
import { createResumableState, setResumableStateSuspenseThrottle, createRenderState, resumeRenderState, createRootFormatContext } from 'react-dom-bindings/src/server/ReactFizzConfigDOM';
import { ensureCorrectIsomorphicReactVersion } from '../shared/ensureCorrectIsomorphicReactVersion';
ensureCorrectIsomorphicReactVersion();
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
  signal?: AbortSignal;
  onError?: (error: unknown, errorInfo: ErrorInfo) => string | null | undefined;
  onBrowserBailout?: (error: unknown, errorInfo: ErrorInfo) => void;
  unstable_externalRuntimeSrc?: string | BootstrapScriptDescriptor;
  importMap?: ImportMap;
  formState?: ReactFormState<unknown, unknown> | null;
  onHeaders?: (headers: Headers) => void;
  maxHeadersLength?: number;
  unstable_suspenseThrottle?: number;
};
type ResumeOptions = {
  nonce?: NonceOption;
  signal?: AbortSignal;
  onError?: (error: unknown) => string | null | undefined;
  onBrowserBailout?: (error: unknown, errorInfo: ErrorInfo) => void;
  unstable_externalRuntimeSrc?: string | BootstrapScriptDescriptor;
};
type ReactDOMServerReadableStream = ReadableStream & {
  allReady: Promise<void>;
};
function renderToReadableStream(children: ReactNodeList, options?: Options): Promise<ReactDOMServerReadableStream> {
  return new Promise((resolve, reject) => {
    let onFatalError;
    let onAllReady;
    const allReady = new Promise<void>((res, rej) => {
      onAllReady = res;
      onFatalError = rej;
    });
    function onShellReady() {
      const stream: ReactDOMServerReadableStream = new ReadableStream({
        type: 'bytes',
        pull: (controller): Promise<void> | null | undefined => {
          startFlowing(request, controller);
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
function resume(children: ReactNodeList, postponedState: PostponedState, options?: ResumeOptions): Promise<ReactDOMServerReadableStream> {
  return new Promise((resolve, reject) => {
    let onFatalError;
    let onAllReady;
    const allReady = new Promise<void>((res, rej) => {
      onAllReady = res;
      onFatalError = rej;
    });
    function onShellReady() {
      const stream: ReactDOMServerReadableStream = new ReadableStream({
        type: 'bytes',
        pull: (controller): Promise<void> | null | undefined => {
          startFlowing(request, controller);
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
export { renderToReadableStream, resume, ReactVersion as version };