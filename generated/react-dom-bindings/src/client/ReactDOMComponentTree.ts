import { Fiber } from 'react-reconciler/src/ReactInternalTypes';
import { ReactScopeInstance } from 'shared/ReactTypes';
import { ReactDOMEventHandle, ReactDOMEventHandleListener } from './ReactDOMEventHandleTypes';
import { Container, TextInstance, Instance, ActivityInstance, SuspenseInstance, Props, HoistableRoot, RootResources } from './ReactFiberConfigDOM';
import { HostComponent, HostHoistable, HostSingleton, HostText, HostRoot, SuspenseComponent, ActivityComponent } from 'react-reconciler/src/ReactWorkTags';
import { getParentHydrationBoundary } from './ReactFiberConfigDOM';
import { enableScopeAPI } from 'shared/ReactFeatureFlags';
import { enableInternalInstanceMap } from 'shared/ReactFeatureFlags';
const randomKey = Math.random().toString(36).slice(2);
const internalInstanceKey = '__reactFiber$' + randomKey;
const internalPropsKey = '__reactProps$' + randomKey;
const internalContainerInstanceKey = '__reactContainer$' + randomKey;
const internalEventHandlersKey = '__reactEvents$' + randomKey;
const internalEventHandlerListenersKey = '__reactListeners$' + randomKey;
const internalEventHandlesSetKey = '__reactHandles$' + randomKey;
const internalRootNodeResourcesKey = '__reactResources$' + randomKey;
const internalHoistableMarker = '__reactMarker$' + randomKey;
const internalScrollTimer = '__reactScroll$' + randomKey;
const internalLoadPendingKey = '__reactLoad$' + randomKey;
type InstanceUnion = Instance | TextInstance | SuspenseInstance | ActivityInstance | ReactScopeInstance | Container;
const PossiblyWeakMap = typeof WeakMap === 'function' ? WeakMap : Map;
const internalInstanceMap: WeakMap<InstanceUnion, Fiber> | Map<InstanceUnion, Fiber> = new PossiblyWeakMap();
const internalPropsMap: WeakMap<InstanceUnion, Props> | Map<InstanceUnion, Props> = new PossiblyWeakMap();
export function detachDeletedInstance(node: Instance): void {
  if (enableInternalInstanceMap) {
    internalInstanceMap.delete(node);
    internalPropsMap.delete(node);
    delete (node as unknown)[internalEventHandlerListenersKey];
    delete (node as unknown)[internalEventHandlesSetKey];
    delete (node as unknown)[internalRootNodeResourcesKey];
    return;
  }
  delete (node as unknown)[internalInstanceKey];
  delete (node as unknown)[internalPropsKey];
  delete (node as unknown)[internalEventHandlerListenersKey];
  delete (node as unknown)[internalEventHandlesSetKey];
}
export function precacheFiberNode(hostInst: Fiber, node: Instance | TextInstance | SuspenseInstance | ActivityInstance | ReactScopeInstance): void {
  if (enableInternalInstanceMap) {
    internalInstanceMap.set(node, hostInst);
    return;
  }
  (node as unknown)[internalInstanceKey] = hostInst;
}
export function markContainerAsRoot(hostRoot: Fiber, node: Container): void {
  node[internalContainerInstanceKey] = hostRoot;
}
export function unmarkContainerAsRoot(node: Container): void {
  node[internalContainerInstanceKey] = null;
}
export function isContainerMarkedAsRoot(node: Container): boolean {
  return !!node[internalContainerInstanceKey];
}
export function getClosestInstanceFromNode(targetNode: Node): null | Fiber {
  let targetInst: void | Fiber;
  if (enableInternalInstanceMap) {
    targetInst = internalInstanceMap.get(targetNode as unknown as InstanceUnion);
  } else {
    targetInst = (targetNode as unknown)[internalInstanceKey];
  }
  if (targetInst) {
    return targetInst;
  }
  let parentNode = targetNode.parentNode;
  while (parentNode) {
    if (enableInternalInstanceMap) {
      targetInst = (parentNode as unknown)[internalContainerInstanceKey] || internalInstanceMap.get(parentNode as unknown as InstanceUnion);
    } else {
      targetInst = (parentNode as unknown)[internalContainerInstanceKey] || (parentNode as unknown)[internalInstanceKey];
    }
    if (targetInst) {
      const alternate = targetInst.alternate;
      if (targetInst.child !== null || alternate !== null && alternate.child !== null) {
        let hydrationInstance = getParentHydrationBoundary(targetNode);
        while (hydrationInstance !== null) {
          const targetFiber = enableInternalInstanceMap ? internalInstanceMap.get(hydrationInstance) : hydrationInstance[internalInstanceKey];
          if (targetFiber) {
            return targetFiber;
          }
          hydrationInstance = getParentHydrationBoundary(hydrationInstance);
        }
      }
      return targetInst;
    }
    targetNode = parentNode;
    parentNode = targetNode.parentNode;
  }
  return null;
}
export function getInstanceFromNode(node: Node): Fiber | null {
  let inst: void | null | Fiber;
  if (enableInternalInstanceMap) {
    inst = internalInstanceMap.get(node as unknown as InstanceUnion) || (node as unknown)[internalContainerInstanceKey];
  } else {
    inst = (node as unknown)[internalInstanceKey] || (node as unknown)[internalContainerInstanceKey];
  }
  if (inst) {
    const tag = inst.tag;
    if (tag === HostComponent || tag === HostText || tag === SuspenseComponent || tag === ActivityComponent || tag === HostHoistable || tag === HostSingleton || tag === HostRoot) {
      return inst;
    } else {
      return null;
    }
  }
  return null;
}
export function getNodeFromInstance(inst: Fiber): Instance | TextInstance {
  const tag = inst.tag;
  if (tag === HostComponent || tag === HostHoistable || tag === HostSingleton || tag === HostText) {
    return inst.stateNode;
  }
  throw new Error('getNodeFromInstance: Invalid argument.');
}
export function getFiberCurrentPropsFromNode(node: Container | Instance | TextInstance | SuspenseInstance | ActivityInstance): Props | null {
  if (enableInternalInstanceMap) {
    return internalPropsMap.get(node) || null;
  }
  return (node as unknown)[internalPropsKey] || null;
}
export function updateFiberProps(node: Instance, props: Props): void {
  if (enableInternalInstanceMap) {
    internalPropsMap.set(node, props);
    return;
  }
  (node as unknown)[internalPropsKey] = props;
}
export function getEventListenerSet(node: EventTarget): Set<string> {
  let elementListenerSet: Set<string> | void = (node as unknown)[internalEventHandlersKey];
  if (elementListenerSet === undefined) {
    elementListenerSet = (node as unknown)[internalEventHandlersKey] = new Set();
  }
  return elementListenerSet;
}
export function getFiberFromScopeInstance(scope: ReactScopeInstance): null | Fiber {
  if (enableScopeAPI) {
    if (enableInternalInstanceMap) {
      return internalInstanceMap.get(scope as unknown as InstanceUnion) || null;
    }
    return (scope as unknown)[internalInstanceKey] || null;
  }
  return null;
}
export function setEventHandlerListeners(scope: EventTarget | ReactScopeInstance, listeners: Set<ReactDOMEventHandleListener>): void {
  (scope as unknown)[internalEventHandlerListenersKey] = listeners;
}
export function getEventHandlerListeners(scope: EventTarget | ReactScopeInstance): null | Set<ReactDOMEventHandleListener> {
  return (scope as unknown)[internalEventHandlerListenersKey] || null;
}
export function addEventHandleToTarget(target: EventTarget | ReactScopeInstance, eventHandle: ReactDOMEventHandle): void {
  let eventHandles = (target as unknown)[internalEventHandlesSetKey];
  if (eventHandles === undefined) {
    eventHandles = (target as unknown)[internalEventHandlesSetKey] = new Set();
  }
  eventHandles.add(eventHandle);
}
export function doesTargetHaveEventHandle(target: EventTarget | ReactScopeInstance, eventHandle: ReactDOMEventHandle): boolean {
  const eventHandles = (target as unknown)[internalEventHandlesSetKey];
  if (eventHandles === undefined) {
    return false;
  }
  return eventHandles.has(eventHandle);
}
export function getResourcesFromRoot(root: HoistableRoot): RootResources {
  let resources = (root as unknown)[internalRootNodeResourcesKey];
  if (!resources) {
    resources = (root as unknown)[internalRootNodeResourcesKey] = {
      hoistableStyles: new Map(),
      hoistableScripts: new Map()
    };
  }
  return resources;
}
export function isMarkedHoistable(node: Node): boolean {
  return !!(node as unknown)[internalHoistableMarker];
}
export function markNodeAsHoistable(node: Node) {
  (node as unknown)[internalHoistableMarker] = true;
}
export function getScrollEndTimer(node: EventTarget): TimeoutID | null | undefined {
  return (node as unknown)[internalScrollTimer];
}
export function setScrollEndTimer(node: EventTarget, timer: TimeoutID): void {
  (node as unknown)[internalScrollTimer] = timer;
}
export function clearScrollEndTimer(node: EventTarget): void {
  (node as unknown)[internalScrollTimer] = undefined;
}
export function markNodeAsPendingLoad(node: Node): void {
  (node as unknown)[internalLoadPendingKey] = true;
}
export function clearPendingLoadOnNode(node: Node): void {
  (node as unknown)[internalLoadPendingKey] = undefined;
}
export function isNodePendingLoad(node: Node): boolean {
  return (node as unknown)[internalLoadPendingKey] === true;
}
export function isOwnedInstance(node: Node): boolean {
  if (enableInternalInstanceMap) {
    return !!((node as unknown)[internalHoistableMarker] || internalInstanceMap.has(node as unknown));
  }
  return !!((node as unknown)[internalHoistableMarker] || (node as unknown)[internalInstanceKey]);
}