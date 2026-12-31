import { Request, RequestContext } from 'react-server/src/ReactFizzServer';
export * from 'react-markup/src/ReactFizzConfigMarkup.js';
export * from 'react-client/src/ReactClientConsoleConfigPlain';
export const isWorkLoopExternallyDriven = false;
export const supportsRequestStorage = false;
export const requestStorage: AsyncLocalStorage<Request | void> = null as unknown;
export const captureRequestContext: (request: Request) => RequestContext = null as unknown;