import { AsyncLocalStorage, AsyncResource } from 'async_hooks';
import { Request, RequestContext } from 'react-server/src/ReactFizzServer';
export * from 'react-dom-bindings/src/server/ReactFizzConfigDOM';
export * from 'react-client/src/ReactClientConsoleConfigServer';
export const isWorkLoopExternallyDriven = false;
export const supportsRequestStorage = true;
export const requestStorage: AsyncLocalStorage<Request | void> = new AsyncLocalStorage();
export function captureRequestContext(request: Request): RequestContext {
  if (typeof AsyncLocalStorage.snapshot === 'function') {
    return requestStorage.run(request, () => AsyncLocalStorage.snapshot());
  }
  return requestStorage.run(request, () => AsyncResource.bind(<A, R>(callback: (req: Request, arg: A) => R, req: Request, arg: A): R => callback(req, arg)));
}