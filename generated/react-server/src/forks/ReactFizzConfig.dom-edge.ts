import { Request, RequestContext } from 'react-server/src/ReactFizzServer';
export * from 'react-dom-bindings/src/server/ReactFizzConfigDOM';
export * from 'react-client/src/ReactClientConsoleConfigServer';
export const isWorkLoopExternallyDriven = false;
export const supportsRequestStorage = typeof AsyncLocalStorage === 'function';
export const requestStorage: AsyncLocalStorage<Request | void> = supportsRequestStorage ? new AsyncLocalStorage() : null as unknown;
export function captureRequestContext(request: Request): RequestContext {
  if (typeof AsyncLocalStorage.snapshot === 'function') {
    return requestStorage.run(request, () => AsyncLocalStorage.snapshot());
  }
  return (callback, req, arg) => requestStorage.run(request, callback, req, arg);
}