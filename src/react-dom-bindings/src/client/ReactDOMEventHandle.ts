import { DOMEventName } from '../events/DOMEventNames';
import { ReactScopeInstance } from 'shared/ReactTypes';
import { ReactDOMEventHandle, ReactDOMEventHandleListener } from './ReactDOMEventHandleTypes';
import { allNativeEvents } from '../events/EventRegistry';
import { getEventHandlerListeners, setEventHandlerListeners, doesTargetHaveEventHandle, addEventHandleToTarget } from './ReactDOMComponentTree';
import { ELEMENT_NODE } from './HTMLNodeType';
import { listenToNativeEventForNonManagedEventTarget } from '../events/DOMPluginEventSystem';
import { enableScopeAPI, enableCreateEventHandleAPI } from 'shared/ReactFeatureFlags';
import { SyntheticEvent } from '../events/SyntheticEvent';
type EventHandleOptions = {
  capture?: boolean;
};
function isValidEventTarget(target: EventTarget | ReactScopeInstance): boolean {
  return typeof (target as unknown).addEventListener === 'function';
}
function isReactScope(target: EventTarget | ReactScopeInstance): boolean {
  return typeof (target as unknown).getChildContextValues === 'function';
}
function createEventHandleListener(type: DOMEventName, isCapturePhaseListener: boolean, callback: (arg0: SyntheticEvent) => void): ReactDOMEventHandleListener {
  return {
    callback,
    capture: isCapturePhaseListener,
    type
  };
}
function registerReactDOMEvent(target: EventTarget | ReactScopeInstance, domEventName: DOMEventName, isCapturePhaseListener: boolean): void {
  if ((target as unknown).nodeType === ELEMENT_NODE) {} else if (enableScopeAPI && isReactScope(target)) {} else if (isValidEventTarget(target)) {
    const eventTarget = target as unknown as EventTarget;
    listenToNativeEventForNonManagedEventTarget(domEventName, isCapturePhaseListener, eventTarget);
  } else {
    throw new Error('ReactDOM.createEventHandle: setter called on an invalid ' + 'target. Provide a valid EventTarget or an element managed by React.');
  }
}
export function createEventHandle(type: string, options?: EventHandleOptions): ReactDOMEventHandle {
  if (enableCreateEventHandleAPI) {
    const domEventName = type as unknown as DOMEventName;
    if (!allNativeEvents.has(domEventName)) {
      throw new Error(`Cannot call unstable_createEventHandle with "${domEventName}", as it is not an event known to React.`);
    }
    let isCapturePhaseListener = false;
    if (options != null) {
      const optionsCapture = options.capture;
      if (typeof optionsCapture === 'boolean') {
        isCapturePhaseListener = optionsCapture;
      }
    }
    const eventHandle: ReactDOMEventHandle = (target: EventTarget | ReactScopeInstance, callback: (arg0: SyntheticEvent) => void) => {
      if (typeof callback !== 'function') {
        throw new Error('ReactDOM.createEventHandle: setter called with an invalid ' + 'callback. The callback must be a function.');
      }
      if (!doesTargetHaveEventHandle(target, eventHandle)) {
        addEventHandleToTarget(target, eventHandle);
        registerReactDOMEvent(target, domEventName, isCapturePhaseListener);
      }
      const listener = createEventHandleListener(domEventName, isCapturePhaseListener, callback);
      let targetListeners = getEventHandlerListeners(target);
      if (targetListeners === null) {
        targetListeners = new Set();
        setEventHandlerListeners(target, targetListeners);
      }
      targetListeners.add(listener);
      return () => {
        (targetListeners as unknown as Set<ReactDOMEventHandleListener>).delete(listener);
      };
    };
    return eventHandle;
  }
  return null as unknown;
}