import { ReactNodeList } from 'shared/ReactTypes';
import ReactVersion from 'shared/ReactVersion';
import { isValidContainer } from 'react-dom-bindings/src/client/ReactDOMContainer';
import { createPortal as createPortalImpl } from 'react-reconciler/src/ReactPortal';
import { flushSync } from './ReactDOMFlushSync';
import { prefetchDNS, preconnect, preload, preloadModule, preinit, preinitModule } from './ReactDOMFloat';
import { requestFormReset, useFormStatus, useFormState } from 'react-dom-bindings/src/shared/ReactDOMFormActions';
import { browser } from './ReactDOMBrowser';
function batchedUpdates<A, R>(fn: (a: A) => R, a: A): R {
  return fn(a);
}
function createPortal(children: ReactNodeList, container: Element | DocumentFragment, key: string | null | undefined = null): React$Portal {
  if (!isValidContainer(container)) {
    throw new Error('Target container is not a DOM element.');
  }
  return createPortalImpl(children, container, null, key);
}
export { ReactVersion as version, browser, createPortal, flushSync, batchedUpdates as unstable_batchedUpdates, prefetchDNS, preconnect, preload, preloadModule, preinit, preinitModule, requestFormReset, useFormStatus, useFormState };