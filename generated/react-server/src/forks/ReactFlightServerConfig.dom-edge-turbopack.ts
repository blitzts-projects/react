import { Request, RequestContext } from 'react-server/src/ReactFlightServer';
import { ReactComponentInfo } from 'shared/ReactTypes';
export * from 'react-server-dom-turbopack/src/server/ReactFlightServerConfigTurbopackBundler';
export * from 'react-dom-bindings/src/server/ReactFlightServerConfigDOM';
export const supportsRequestStorage = typeof AsyncLocalStorage === 'function';
export const requestStorage: AsyncLocalStorage<Request | void> = supportsRequestStorage ? new AsyncLocalStorage() : null as unknown;
export function captureRequestContext(request: Request): RequestContext {
  if (typeof AsyncLocalStorage.snapshot === 'function') {
    return requestStorage.run(request, () => AsyncLocalStorage.snapshot());
  }
  return (callback, req) => requestStorage.run(request, callback, req);
}
export const supportsComponentStorage: boolean = false;
export const componentStorage: AsyncLocalStorage<ReactComponentInfo | void> = supportsComponentStorage ? new AsyncLocalStorage() : null as unknown;
export * from '../ReactFlightServerConfigDebugNoop';
export * from '../ReactFlightStackConfigV8';
export * from '../ReactServerConsoleConfigServer';