import { Request, RequestContext } from 'react-server/src/ReactFizzServer';
export * from 'react-dom-bindings/src/server/ReactFizzConfigDOM';
export * from 'react-client/src/ReactClientConsoleConfigBrowser';
export const isWorkLoopExternallyDriven = false;
export const supportsRequestStorage = false;
export const requestStorage: AsyncLocalStorage<Request | void> = null as unknown;
export const captureRequestContext: (request: Request) => RequestContext = null as unknown;