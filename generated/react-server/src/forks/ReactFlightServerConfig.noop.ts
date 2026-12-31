import { Request, RequestContext } from 'react-server/src/ReactFlightServer';
import { ReactComponentInfo } from 'shared/ReactTypes';
export * from '../ReactFlightServerConfigBundlerCustom';
export * from '../ReactFlightServerConfigDebugNoop';
export * from '../ReactFlightStackConfigV8';
export * from '../ReactServerConsoleConfigPlain';
export type Hints = null;
export type HintCode = string;
export type HintModel<T extends HintCode> = null;
export const supportsRequestStorage = false;
export const requestStorage: AsyncLocalStorage<Request | void> = null as unknown;
export const captureRequestContext: (request: Request) => RequestContext = null as unknown;
export const supportsComponentStorage = false;
export const componentStorage: AsyncLocalStorage<ReactComponentInfo | void> = null as unknown;
export function createHints(): Hints {
  return null;
}
export type FormatContext = null;
export function createRootFormatContext(): FormatContext {
  return null;
}
export function getChildFormatContext(parentContext: FormatContext, type: string, props: unknown): FormatContext {
  return parentContext;
}