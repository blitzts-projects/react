import { getInstanceFromNode, getFiberCurrentPropsFromNode } from '../client/ReactDOMComponentTree';
import { restoreControlledState } from 'react-dom-bindings/src/client/ReactDOMComponent';
let restoreTarget = null;
let restoreQueue = null;
function restoreStateOfTarget(target: Node) {
  const internalInstance = getInstanceFromNode(target);
  if (!internalInstance) {
    return;
  }
  const stateNode = internalInstance.stateNode;
  if (stateNode) {
    const props = getFiberCurrentPropsFromNode(stateNode);
    restoreControlledState(internalInstance.stateNode, internalInstance.type, props);
  }
}
export function enqueueStateRestore(target: Node): void {
  if (restoreTarget) {
    if (restoreQueue) {
      restoreQueue.push(target);
    } else {
      restoreQueue = [target];
    }
  } else {
    restoreTarget = target;
  }
}
export function needsStateRestore(): boolean {
  return restoreTarget !== null || restoreQueue !== null;
}
export function restoreStateIfNeeded() {
  if (!restoreTarget) {
    return;
  }
  const target = restoreTarget;
  const queuedTargets = restoreQueue;
  restoreTarget = null;
  restoreQueue = null;
  restoreStateOfTarget(target);
  if (queuedTargets) {
    for (let i = 0; i < queuedTargets.length; i++) {
      restoreStateOfTarget(queuedTargets[i]);
    }
  }
}