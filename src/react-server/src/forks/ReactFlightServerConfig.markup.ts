import { Request, RequestContext } from 'react-server/src/ReactFlightServer';
import { ReactComponentInfo } from 'shared/ReactTypes';
import { ReactClientValue } from 'react-server/src/ReactFlightServer';
export type HintCode = string;
export type HintModel<T extends HintCode> = null;
export type Hints = null;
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
export const supportsRequestStorage = false;
export const requestStorage: AsyncLocalStorage<Request | void> = null as unknown;
export const captureRequestContext: (request: Request) => RequestContext = null as unknown;
export const supportsComponentStorage = false;
export const componentStorage: AsyncLocalStorage<ReactComponentInfo | void> = null as unknown;
export * from '../ReactFlightServerConfigDebugNoop';
export * from '../ReactFlightStackConfigV8';
export * from '../ReactServerConsoleConfigPlain';
export type ClientManifest = null;
export type ClientReference<T> = null;
export type ServerReference<T> = null;
export type ClientReferenceMetadata = null;
export type ServerReferenceId = string;
export type ClientReferenceKey = string;
const CLIENT_REFERENCE_TAG = Symbol.for('react.client.reference');
const SERVER_REFERENCE_TAG = Symbol.for('react.server.reference');
export function isClientReference(reference: unknown): boolean {
  return reference.$$typeof === CLIENT_REFERENCE_TAG;
}
export function isServerReference(reference: unknown): boolean {
  return reference.$$typeof === SERVER_REFERENCE_TAG;
}
export function getClientReferenceKey(reference: ClientReference<unknown>): ClientReferenceKey {
  throw new Error('Attempted to render a Client Component from renderToHTML. ' + 'This is not supported since it will never hydrate. ' + 'Only render Server Components with renderToHTML.');
}
export function resolveClientReferenceMetadata<T>(config: ClientManifest, clientReference: ClientReference<T>): ClientReferenceMetadata {
  throw new Error('Attempted to render a Client Component from renderToHTML. ' + 'This is not supported since it will never hydrate. ' + 'Only render Server Components with renderToHTML.');
}
export function getServerReferenceId<T>(config: ClientManifest, serverReference: ServerReference<T>): ServerReferenceId {
  throw new Error('Attempted to render a Server Action from renderToHTML. ' + 'This is not supported since it varies by version of the app. ' + 'Use a fixed URL for any forms instead.');
}
export function getServerReferenceBoundArguments<T>(config: ClientManifest, serverReference: ServerReference<T>): null | Array<ReactClientValue> {
  throw new Error('Attempted to render a Server Action from renderToHTML. ' + 'This is not supported since it varies by version of the app. ' + 'Use a fixed URL for any forms instead.');
}
export function getServerReferenceLocation<T>(config: ClientManifest, serverReference: ServerReference<T>): void {
  return undefined;
}