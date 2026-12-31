import { ReactNodeList } from 'shared/ReactTypes';
import { RootType, CreateRootOptions, HydrateRootOptions } from './ReactDOMRoot';
import { Container, PublicInstance } from 'react-dom-bindings/src/client/ReactFiberConfigDOM';
import { createRoot as createRootImpl, hydrateRoot as hydrateRootImpl } from './ReactDOMRoot';
import { ELEMENT_NODE } from 'react-dom-bindings/src/client/HTMLNodeType';
import { batchedUpdates, findHostInstance, findHostInstanceWithWarning, defaultOnUncaughtError, defaultOnCaughtError } from 'react-reconciler/src/ReactFiberReconciler';
import getComponentNameFromType from 'shared/getComponentNameFromType';
import { current as currentOwner, isRendering } from 'react-reconciler/src/ReactCurrentFiber';
import assign from 'shared/assign';
import noop from 'shared/noop';
const ReactFiberErrorDialogWWW = require('ReactFiberErrorDialog');
if (typeof ReactFiberErrorDialogWWW.showErrorDialog !== 'function') {
  throw new Error('Expected ReactFiberErrorDialog.showErrorDialog to be a function.');
}
function wwwOnUncaughtError(error: unknown, errorInfo: {
  componentStack?: string | null | undefined;
}): void {
  const componentStack = errorInfo.componentStack != null ? errorInfo.componentStack : '';
  const logError = ReactFiberErrorDialogWWW.showErrorDialog({
    errorBoundary: null,
    error,
    componentStack
  });
  if (logError === false) {
    return;
  }
  defaultOnUncaughtError(error, errorInfo);
}
function wwwOnCaughtError(error: unknown, errorInfo: {
  componentStack?: string | null | undefined;
  errorBoundary?: unknown | null | undefined;
}): void {
  const errorBoundary = errorInfo.errorBoundary;
  const componentStack = errorInfo.componentStack != null ? errorInfo.componentStack : '';
  const logError = ReactFiberErrorDialogWWW.showErrorDialog({
    errorBoundary,
    error,
    componentStack
  });
  if (logError === false) {
    return;
  }
  defaultOnCaughtError(error, errorInfo);
}
const noopOnDefaultTransitionIndicator = noop;
export function createRoot(container: Element | Document | DocumentFragment, options?: CreateRootOptions): RootType {
  return createRootImpl(container, assign({
    onUncaughtError: wwwOnUncaughtError,
    onCaughtError: wwwOnCaughtError,
    onDefaultTransitionIndicator: noopOnDefaultTransitionIndicator
  } as unknown, options));
}
export function hydrateRoot(container: Document | Element, initialChildren: ReactNodeList, options?: HydrateRootOptions): RootType {
  return hydrateRootImpl(container, initialChildren, assign({
    onUncaughtError: wwwOnUncaughtError,
    onCaughtError: wwwOnCaughtError,
    onDefaultTransitionIndicator: noopOnDefaultTransitionIndicator
  } as unknown, options));
}
export function findDOMNode(componentOrElement: Element | unknown | null | undefined): null | Element | Text {
  if (componentOrElement == null) {
    return null;
  }
  if ((componentOrElement as unknown).nodeType === ELEMENT_NODE) {
    return componentOrElement as unknown;
  }
  return findHostInstance(componentOrElement);
}
export function render(element: React$Element<unknown>, container: Container, callback: unknown | null | undefined): unknown | PublicInstance | null {
  throw new Error('ReactDOM: Unsupported Legacy Mode API.');
}
export function unmountComponentAtNode(container: Container): boolean {
  throw new Error('ReactDOM: Unsupported Legacy Mode API.');
}
export { batchedUpdates as unstable_batchedUpdates };