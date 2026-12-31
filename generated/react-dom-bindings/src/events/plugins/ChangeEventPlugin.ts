import { TextInstance, Instance } from '../../client/ReactFiberConfigDOM';
import { AnyNativeEvent } from '../PluginModuleType';
import { DOMEventName } from '../DOMEventNames';
import { DispatchQueue } from '../DOMPluginEventSystem';
import { EventSystemFlags } from '../EventSystemFlags';
import { Fiber } from 'react-reconciler/src/ReactInternalTypes';
import { ReactSyntheticEvent } from '../ReactSyntheticEventType';
import { registerTwoPhaseEvent } from '../EventRegistry';
import { SyntheticEvent } from '../SyntheticEvent';
import isTextInputElement from '../isTextInputElement';
import { canUseDOM } from 'shared/ExecutionEnvironment';
import getEventTarget from '../getEventTarget';
import isEventSupported from '../isEventSupported';
import { getNodeFromInstance } from '../../client/ReactDOMComponentTree';
import { updateValueIfChanged } from '../../client/inputValueTracking';
import { enqueueStateRestore } from '../ReactDOMControlledComponent';
import { batchedUpdates } from '../ReactDOMUpdateBatching';
import { processDispatchQueue, accumulateTwoPhaseListeners } from '../DOMPluginEventSystem';
import isCustomElement from '../../shared/isCustomElement';
function registerEvents() {
  registerTwoPhaseEvent('onChange', ['change', 'click', 'focusin', 'focusout', 'input', 'keydown', 'keyup', 'selectionchange']);
}
function createAndAccumulateChangeEvent(dispatchQueue: DispatchQueue, inst: null | Fiber, nativeEvent: AnyNativeEvent, target: null | EventTarget) {
  enqueueStateRestore(target as unknown as Node);
  const listeners = accumulateTwoPhaseListeners(inst, 'onChange');
  if (listeners.length > 0) {
    const event: ReactSyntheticEvent = new SyntheticEvent('onChange', 'change', null, nativeEvent, target);
    dispatchQueue.push({
      event,
      listeners
    });
  }
}
let activeElement = null;
let activeElementInst = null;
function shouldUseChangeEvent(elem: Instance | TextInstance) {
  const nodeName = elem.nodeName && elem.nodeName.toLowerCase();
  return nodeName === 'select' || nodeName === 'input' && (elem as unknown).type === 'file';
}
function manualDispatchChangeEvent(nativeEvent: AnyNativeEvent) {
  const dispatchQueue: DispatchQueue = [];
  createAndAccumulateChangeEvent(dispatchQueue, activeElementInst, nativeEvent, getEventTarget(nativeEvent));
  batchedUpdates(runEventInBatch, dispatchQueue);
}
function runEventInBatch(dispatchQueue: DispatchQueue) {
  processDispatchQueue(dispatchQueue, 0);
}
function getInstIfValueChanged(targetInst: unknown) {
  const targetNode = getNodeFromInstance(targetInst);
  if (updateValueIfChanged(targetNode as unknown as HTMLInputElement)) {
    return targetInst;
  }
}
function getTargetInstForChangeEvent(domEventName: DOMEventName, targetInst: null | Fiber) {
  if (domEventName === 'change') {
    return targetInst;
  }
}
let isInputEventSupported = false;
if (canUseDOM) {
  isInputEventSupported = isEventSupported('input') && (!document.documentMode || document.documentMode > 9);
}
function startWatchingForValueChange(target: Instance | TextInstance, targetInst: null | Fiber) {
  activeElement = target;
  activeElementInst = targetInst;
  (activeElement as unknown).attachEvent('onpropertychange', handlePropertyChange);
}
function stopWatchingForValueChange() {
  if (!activeElement) {
    return;
  }
  (activeElement as unknown).detachEvent('onpropertychange', handlePropertyChange);
  activeElement = null;
  activeElementInst = null;
}
function handlePropertyChange(nativeEvent) {
  if (nativeEvent.propertyName !== 'value') {
    return;
  }
  if (getInstIfValueChanged(activeElementInst)) {
    manualDispatchChangeEvent(nativeEvent);
  }
}
function handleEventsForInputEventPolyfill(domEventName: DOMEventName, target: Instance | TextInstance, targetInst: null | Fiber) {
  if (domEventName === 'focusin') {
    stopWatchingForValueChange();
    startWatchingForValueChange(target, targetInst);
  } else if (domEventName === 'focusout') {
    stopWatchingForValueChange();
  }
}
function getTargetInstForInputEventPolyfill(domEventName: DOMEventName, targetInst: null | Fiber) {
  if (domEventName === 'selectionchange' || domEventName === 'keyup' || domEventName === 'keydown') {
    return getInstIfValueChanged(activeElementInst);
  }
}
function shouldUseClickEvent(elem: unknown) {
  const nodeName = elem.nodeName;
  return nodeName && nodeName.toLowerCase() === 'input' && (elem.type === 'checkbox' || elem.type === 'radio');
}
function getTargetInstForClickEvent(domEventName: DOMEventName, targetInst: null | Fiber) {
  if (domEventName === 'click') {
    return getInstIfValueChanged(targetInst);
  }
}
function getTargetInstForInputOrChangeEvent(domEventName: DOMEventName, targetInst: null | Fiber) {
  if (domEventName === 'input' || domEventName === 'change') {
    return getInstIfValueChanged(targetInst);
  }
}
function extractEvents(dispatchQueue: DispatchQueue, domEventName: DOMEventName, targetInst: null | Fiber, nativeEvent: AnyNativeEvent, nativeEventTarget: null | EventTarget, eventSystemFlags: EventSystemFlags, targetContainer: null | EventTarget) {
  const targetNode = targetInst ? getNodeFromInstance(targetInst) : window;
  let getTargetInstFunc, handleEventFunc;
  if (shouldUseChangeEvent(targetNode)) {
    getTargetInstFunc = getTargetInstForChangeEvent;
  } else if (isTextInputElement(targetNode as unknown as HTMLElement)) {
    if (isInputEventSupported) {
      getTargetInstFunc = getTargetInstForInputOrChangeEvent;
    } else {
      getTargetInstFunc = getTargetInstForInputEventPolyfill;
      handleEventFunc = handleEventsForInputEventPolyfill;
    }
  } else if (shouldUseClickEvent(targetNode)) {
    getTargetInstFunc = getTargetInstForClickEvent;
  } else if (targetInst && isCustomElement(targetInst.elementType, targetInst.memoizedProps)) {
    getTargetInstFunc = getTargetInstForChangeEvent;
  }
  if (getTargetInstFunc) {
    const inst = getTargetInstFunc(domEventName, targetInst);
    if (inst) {
      createAndAccumulateChangeEvent(dispatchQueue, inst, nativeEvent, nativeEventTarget);
      return;
    }
  }
  if (handleEventFunc) {
    handleEventFunc(domEventName, targetNode, targetInst);
  }
}
export { registerEvents, extractEvents };