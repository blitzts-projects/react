import { createRoot, hydrateRoot } from './ReactDOMRoot';
import { injectIntoDevTools, findHostInstance } from 'react-reconciler/src/ReactFiberReconciler';
import { canUseDOM } from 'shared/ExecutionEnvironment';
import ReactVersion from 'shared/ReactVersion';
import Internals from 'shared/ReactDOMSharedInternals';
import { ensureCorrectIsomorphicReactVersion } from '../shared/ensureCorrectIsomorphicReactVersion';
ensureCorrectIsomorphicReactVersion();
function findDOMNode(componentOrElement: unknown): null | Element | Text {
  return findHostInstance(componentOrElement);
}
Internals.findDOMNode = findDOMNode;
export { ReactVersion as version, createRoot, hydrateRoot };
const foundDevTools = injectIntoDevTools();