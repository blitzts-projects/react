import { isEnabled } from 'react-dom-bindings/src/events/ReactDOMEventListener';
import Internals from './ReactDOMSharedInternalsFB';
Object.assign(Internals as unknown, {
  ReactBrowserEventEmitter: {
    isEnabled
  }
});
export { Internals as __DOM_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE };
export { browser, createPortal, flushSync, unstable_createEventHandle, unstable_runWithPriority, useFormStatus, useFormState, requestFormReset, prefetchDNS, preconnect, preload, preloadModule, preinit, preinitModule, version } from './client/ReactDOMClientFB';
export { createRoot, hydrateRoot, render, unstable_batchedUpdates, findDOMNode, unmountComponentAtNode } from './client/ReactDOMRootFB';