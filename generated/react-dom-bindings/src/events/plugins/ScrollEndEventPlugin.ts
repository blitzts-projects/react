import { AnyNativeEvent } from '../PluginModuleType';
import { DOMEventName } from '../DOMEventNames';
import { DispatchQueue } from '../DOMPluginEventSystem';
import { EventSystemFlags } from '../EventSystemFlags';
import { Fiber } from 'react-reconciler/src/ReactInternalTypes';
import { ReactSyntheticEvent } from '../ReactSyntheticEventType';
import { registerTwoPhaseEvent } from '../EventRegistry';
import { SyntheticUIEvent } from '../SyntheticEvent';
import { canUseDOM } from 'shared/ExecutionEnvironment';
import isEventSupported from '../isEventSupported';
import { IS_CAPTURE_PHASE } from '../EventSystemFlags';
import { batchedUpdates } from '../ReactDOMUpdateBatching';
import { processDispatchQueue, accumulateSinglePhaseListeners, accumulateTwoPhaseListeners } from '../DOMPluginEventSystem';
import { getScrollEndTimer, setScrollEndTimer, clearScrollEndTimer } from '../../client/ReactDOMComponentTree';
import { enableScrollEndPolyfill } from 'shared/ReactFeatureFlags';
const isScrollEndEventSupported = enableScrollEndPolyfill && canUseDOM && isEventSupported('scrollend');
let isTouchStarted = false;
let isMouseDown = false;
function registerEvents() {
  registerTwoPhaseEvent('onScrollEnd', ['scroll', 'scrollend', 'touchstart', 'touchcancel', 'touchend', 'mousedown', 'mouseup']);
}
function manualDispatchScrollEndEvent(inst: Fiber, nativeEvent: AnyNativeEvent, target: EventTarget) {
  const dispatchQueue: DispatchQueue = [];
  const listeners = accumulateTwoPhaseListeners(inst, 'onScrollEnd');
  if (listeners.length > 0) {
    const event: ReactSyntheticEvent = new SyntheticUIEvent('onScrollEnd', 'scrollend', null, nativeEvent, target);
    dispatchQueue.push({
      event,
      listeners
    });
  }
  batchedUpdates(runEventInBatch, dispatchQueue);
}
function runEventInBatch(dispatchQueue: DispatchQueue) {
  processDispatchQueue(dispatchQueue, 0);
}
function fireScrollEnd(targetInst: Fiber, nativeEvent: AnyNativeEvent, nativeEventTarget: EventTarget): void {
  clearScrollEndTimer(nativeEventTarget);
  if (isMouseDown || isTouchStarted) {
    debounceScrollEnd(targetInst, nativeEvent, nativeEventTarget);
    return;
  }
  manualDispatchScrollEndEvent(targetInst, nativeEvent, nativeEventTarget);
}
const DEBOUNCE_TIMEOUT = 200;
function debounceScrollEnd(targetInst: null | Fiber, nativeEvent: AnyNativeEvent, nativeEventTarget: EventTarget) {
  const existingTimer = getScrollEndTimer(nativeEventTarget);
  if (existingTimer != null) {
    clearTimeout(existingTimer);
  }
  if (targetInst !== null) {
    const newTimer = setTimeout(fireScrollEnd.bind(null, targetInst, nativeEvent, nativeEventTarget), DEBOUNCE_TIMEOUT);
    setScrollEndTimer(nativeEventTarget, newTimer);
  }
}
function extractEvents(dispatchQueue: DispatchQueue, domEventName: DOMEventName, targetInst: null | Fiber, nativeEvent: AnyNativeEvent, nativeEventTarget: null | EventTarget, eventSystemFlags: EventSystemFlags, targetContainer: null | EventTarget) {
  if (!enableScrollEndPolyfill) {
    return;
  }
  const inCapturePhase = (eventSystemFlags & IS_CAPTURE_PHASE) !== 0;
  if (domEventName !== 'scrollend') {
    if (!isScrollEndEventSupported && inCapturePhase) {
      switch (domEventName) {
        case 'scroll':
          {
            if (nativeEventTarget !== null) {
              debounceScrollEnd(targetInst, nativeEvent, nativeEventTarget);
            }
            break;
          }
        case 'touchstart':
          {
            isTouchStarted = true;
            break;
          }
        case 'touchcancel':
        case 'touchend':
          {
            isTouchStarted = false;
            break;
          }
        case 'mousedown':
          {
            isMouseDown = true;
            break;
          }
        case 'mouseup':
          {
            isMouseDown = false;
            break;
          }
      }
    }
    return;
  }
  if (!isScrollEndEventSupported && nativeEventTarget !== null) {
    const existingTimer = getScrollEndTimer(nativeEventTarget);
    if (existingTimer != null) {
      clearTimeout(existingTimer);
      clearScrollEndTimer(nativeEventTarget);
    } else {
      return;
    }
  }
  const accumulateTargetOnly = !inCapturePhase;
  const listeners = accumulateSinglePhaseListeners(targetInst, 'onScrollEnd', 'scrollend', inCapturePhase, accumulateTargetOnly, nativeEvent);
  if (listeners.length > 0) {
    const event: ReactSyntheticEvent = new SyntheticUIEvent('onScrollEnd', 'scrollend', null, nativeEvent, nativeEventTarget);
    dispatchQueue.push({
      event,
      listeners
    });
  }
}
export { registerEvents, extractEvents };