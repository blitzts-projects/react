import { ReactNodeList } from 'shared/ReactTypes';
import { BootstrapScriptDescriptor, HeadersDescriptor } from 'react-dom-bindings/src/server/ReactFizzConfigDOM';
import { PostponedState, ErrorInfo } from 'react-server/src/ReactFizzServer';
import { ImportMap } from '../shared/ReactDOMTypes';
import ReactVersion from 'shared/ReactVersion';
import { createPrerenderRequest, resumeAndPrerenderRequest, startWork, startFlowing, stopFlowing, abort, attachAbortSignal, getPostponedState } from 'react-server/src/ReactFizzServer';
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
  bootstrapScriptContent?: string;
  bootstrapScripts?: Array<string | BootstrapScriptDescriptor>;
  bootstrapModules?: Array<string | BootstrapScriptDescriptor>;
  progressiveChunkSize?: number;
  signal?: AbortSignal;
  onError?: (error: unknown, errorInfo: ErrorInfo) => string | null | undefined;
  onBrowserBailout?: (error: unknown, errorInfo: ErrorInfo) => void;
  unstable_externalRuntimeSrc?: string | BootstrapScriptDescriptor;
  importMap?: ImportMap;
  onHeaders?: (headers: Headers) => void;
  maxHeadersLength?: number;
  unstable_suspenseThrottle?: number;
};
type StaticResult = {
  postponed: null | PostponedState;
  prelude: ReadableStream;
};
function prerender(children: ReactNodeList, options?: Options): Promise<StaticResult> {
  return new Promise((resolve, reject) => {
    const onFatalError = reject;
    function onAllReady() {
      const stream = new ReadableStream({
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
      });
      const result: StaticResult = {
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
  onError?: (error: unknown) => string | null | undefined;
  onBrowserBailout?: (error: unknown, errorInfo: ErrorInfo) => void;
  unstable_externalRuntimeSrc?: string | BootstrapScriptDescriptor;
};
function resumeAndPrerender(children: ReactNodeList, postponedState: PostponedState, options?: Omit<ResumeOptions, "nonce">): Promise<StaticResult> {
  return new Promise((resolve, reject) => {
    const onFatalError = reject;
    function onAllReady() {
      const stream = new ReadableStream({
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
export { prerender, resumeAndPrerender, ReactVersion as version };