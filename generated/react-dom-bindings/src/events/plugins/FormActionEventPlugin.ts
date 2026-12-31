import { AnyNativeEvent } from '../PluginModuleType';
import { DOMEventName } from '../DOMEventNames';
import { DispatchQueue } from '../DOMPluginEventSystem';
import { EventSystemFlags } from '../EventSystemFlags';
import { Fiber } from 'react-reconciler/src/ReactInternalTypes';
import { FormStatus } from 'react-dom-bindings/src/shared/ReactDOMFormActions';
import { getFiberCurrentPropsFromNode } from '../../client/ReactDOMComponentTree';
import { startHostTransition } from 'react-reconciler/src/ReactFiberReconciler';
import { didCurrentEventScheduleTransition } from 'react-reconciler/src/ReactFiberRootScheduler';
import sanitizeURL from 'react-dom-bindings/src/shared/sanitizeURL';
import { checkAttributeStringCoercion } from 'shared/CheckStringCoercion';
import { SyntheticEvent } from '../SyntheticEvent';
function coerceFormActionProp(actionProp: unknown): string | ((arg0: FormData) => void | Promise<void>) | null {
  if (actionProp == null || typeof actionProp === 'symbol' || typeof actionProp === 'boolean') {
    return null;
  } else if (typeof actionProp === 'function') {
    return actionProp as unknown;
  } else {
    return sanitizeURL(actionProp) as unknown;
  }
}
function extractEvents(dispatchQueue: DispatchQueue, domEventName: DOMEventName, maybeTargetInst: null | Fiber, nativeEvent: AnyNativeEvent, nativeEventTarget: null | EventTarget, eventSystemFlags: EventSystemFlags, targetContainer: EventTarget) {
  if (domEventName !== 'submit') {
    return;
  }
  if (!maybeTargetInst || maybeTargetInst.stateNode !== nativeEventTarget) {
    return;
  }
  const formInst = maybeTargetInst;
  const form: HTMLFormElement = nativeEventTarget as unknown;
  let action = coerceFormActionProp((getFiberCurrentPropsFromNode(form) as unknown).action);
  let submitter: null | void | HTMLInputElement | HTMLButtonElement = (nativeEvent as unknown).submitter;
  let submitterAction;
  if (submitter) {
    const submitterProps = getFiberCurrentPropsFromNode(submitter);
    submitterAction = submitterProps ? coerceFormActionProp((submitterProps as unknown).formAction) : submitter.getAttribute('formAction') as unknown as string | null;
    if (submitterAction !== null) {
      action = submitterAction;
      submitter = null;
    }
  }
  const event = new SyntheticEvent('action', 'action', null, nativeEvent, nativeEventTarget);
  function submitForm() {
    if (nativeEvent.defaultPrevented) {
      if (didCurrentEventScheduleTransition()) {
        const formData = new FormData(form, submitter);
        const pendingState: FormStatus = {
          pending: true,
          data: formData,
          method: form.method,
          action: action
        };
        startHostTransition(formInst, pendingState, null, formData);
      } else {}
    } else if (typeof action === 'function') {
      event.preventDefault();
      const formData = new FormData(form, submitter);
      const pendingState: FormStatus = {
        pending: true,
        data: formData,
        method: form.method,
        action: action
      };
      startHostTransition(formInst, pendingState, action, formData);
    } else {}
  }
  dispatchQueue.push({
    event,
    listeners: [{
      instance: null,
      listener: submitForm,
      currentTarget: form
    }]
  });
}
export { extractEvents };
export function dispatchReplayedFormAction(formInst: Fiber, form: HTMLFormElement, action: (arg0: FormData) => void | Promise<void>, formData: FormData): void {
  const pendingState: FormStatus = {
    pending: true,
    data: formData,
    method: form.method,
    action: action
  };
  startHostTransition(formInst, pendingState, action, formData);
}