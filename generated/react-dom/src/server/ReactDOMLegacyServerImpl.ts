import ReactVersion from 'shared/ReactVersion';
import { ReactNodeList } from 'shared/ReactTypes';
import { createRequest, startWork, startFlowing, abort } from 'react-server/src/ReactFizzServer';
import { createResumableState, createRenderState, createRootFormatContext } from 'react-dom-bindings/src/server/ReactFizzConfigDOMLegacy';
type ServerOptions = {
  identifierPrefix?: string;
};
function onError() {}
function renderToStringImpl(children: ReactNodeList, options: void | ServerOptions, generateStaticMarkup: boolean, abortReason: string): string {
  let didFatal = false;
  let fatalError = null;
  let result = '';
  const destination = {
    push(chunk) {
      if (chunk !== null) {
        result += chunk;
      }
      return true;
    },
    destroy(error) {
      didFatal = true;
      fatalError = error;
    }
  };
  let readyToStream = false;
  function onShellReady() {
    readyToStream = true;
  }
  const resumableState = createResumableState(options ? options.identifierPrefix : undefined, undefined);
  const request = createRequest(children, resumableState, createRenderState(resumableState, generateStaticMarkup), createRootFormatContext(), Infinity, onError, undefined, undefined, onShellReady, undefined, undefined, undefined);
  startWork(request);
  abort(request, abortReason);
  startFlowing(request, destination);
  if (didFatal && fatalError !== abortReason) {
    throw fatalError;
  }
  if (!readyToStream) {
    throw new Error('A component suspended while responding to synchronous input. This ' + 'will cause the UI to be replaced with a loading indicator. To fix, ' + 'updates that suspend should be wrapped with startTransition.');
  }
  return result;
}
export { renderToStringImpl, ReactVersion as version };