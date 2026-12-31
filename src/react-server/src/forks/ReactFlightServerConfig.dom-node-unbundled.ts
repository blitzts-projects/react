import { AsyncLocalStorage, AsyncResource } from 'async_hooks';
import { Request, RequestContext } from 'react-server/src/ReactFlightServer';
import { ReactComponentInfo } from 'shared/ReactTypes';
export * from 'react-server-dom-unbundled/src/server/ReactFlightServerConfigUnbundledBundler';
export * from 'react-dom-bindings/src/server/ReactFlightServerConfigDOM';
export const supportsRequestStorage = true;
export const requestStorage: AsyncLocalStorage<Request | void> = new AsyncLocalStorage();
export function captureRequestContext(request: Request): RequestContext {
  if (typeof AsyncLocalStorage.snapshot === 'function') {
    return requestStorage.run(request, () => AsyncLocalStorage.snapshot());
  }
  return requestStorage.run(request, () => AsyncResource.bind(<R,>(callback: (req: Request) => R, req: Request): R => callback(req)));
}
export const supportsComponentStorage = false;
export const componentStorage: AsyncLocalStorage<ReactComponentInfo | void> = supportsComponentStorage ? new AsyncLocalStorage() : null as unknown;
export * from '../ReactFlightServerConfigDebugNode';
export * from '../ReactFlightStackConfigV8';
export * from '../ReactServerConsoleConfigServer';