import { ReactNodeList } from 'shared/ReactTypes';
import { isValidContainer } from 'react-dom-bindings/src/client/ReactDOMContainer';
import { createEventHandle } from 'react-dom-bindings/src/client/ReactDOMEventHandle';
import { runWithPriority } from 'react-dom-bindings/src/client/ReactDOMUpdatePriority';
import { flushSync } from '../shared/ReactDOMFlushSync';
import { injectIntoDevTools, findHostInstance } from 'react-reconciler/src/ReactFiberReconciler';
import { createPortal as createPortalImpl } from 'react-reconciler/src/ReactPortal';
import { canUseDOM } from 'shared/ExecutionEnvironment';
import ReactVersion from 'shared/ReactVersion';
import { ensureCorrectIsomorphicReactVersion } from '../shared/ensureCorrectIsomorphicReactVersion';
ensureCorrectIsomorphicReactVersion();
import { browser } from '../shared/ReactDOMBrowser';
import { getInstanceFromNode, getNodeFromInstance, getFiberCurrentPropsFromNode } from 'react-dom-bindings/src/client/ReactDOMComponentTree';
import { enqueueStateRestore, restoreStateIfNeeded } from 'react-dom-bindings/src/events/ReactDOMControlledComponent';
import Internals from '../ReactDOMSharedInternalsFB';
export { prefetchDNS, preconnect, preload, preloadModule, preinit, preinitModule } from '../shared/ReactDOMFloat';
export { useFormStatus, useFormState, requestFormReset } from 'react-dom-bindings/src/shared/ReactDOMFormActions';
function createPortal(children: ReactNodeList, container: Element | DocumentFragment, key: string | null | undefined = null): React$Portal {
  if (!isValidContainer(container)) {
    throw new Error('Target container is not a DOM element.');
  }
  return createPortalImpl(children, container, null, key);
}
function findDOMNode(componentOrElement: unknown): null | Element | Text {
  return findHostInstance(componentOrElement);
}
Internals.findDOMNode = findDOMNode;
function unstable_batchedUpdates<A, R>(fn: (a: A) => R, a: A): R {
  return fn(a);
}
export { browser, createPortal, unstable_batchedUpdates, flushSync, ReactVersion as version, createEventHandle as unstable_createEventHandle, runWithPriority as unstable_runWithPriority };
Internals.Events = [getInstanceFromNode, getNodeFromInstance, getFiberCurrentPropsFromNode, enqueueStateRestore, restoreStateIfNeeded, unstable_batchedUpdates];
const foundDevTools = injectIntoDevTools();