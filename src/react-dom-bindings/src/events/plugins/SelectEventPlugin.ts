import { AnyNativeEvent } from '../PluginModuleType';
import { DOMEventName } from '../DOMEventNames';
import { DispatchQueue } from '../DOMPluginEventSystem';
import { EventSystemFlags } from '../EventSystemFlags';
import { Fiber } from 'react-reconciler/src/ReactInternalTypes';
import { ReactSyntheticEvent } from '../ReactSyntheticEventType';
import { canUseDOM } from 'shared/ExecutionEnvironment';
import { SyntheticEvent } from '../../events/SyntheticEvent';
import isTextInputElement from '../isTextInputElement';
import shallowEqual from 'shared/shallowEqual';
import { registerTwoPhaseEvent } from '../EventRegistry';
import getActiveElement from '../../client/getActiveElement';
import { getNodeFromInstance } from '../../client/ReactDOMComponentTree';
import { hasSelectionCapabilities } from '../../client/ReactInputSelection';
import { DOCUMENT_NODE } from '../../client/HTMLNodeType';
import { accumulateTwoPhaseListeners } from '../DOMPluginEventSystem';
const skipSelectionChangeEvent = canUseDOM && 'documentMode' in document && document.documentMode <= 11;
function registerEvents() {
  registerTwoPhaseEvent('onSelect', ['focusout', 'contextmenu', 'dragend', 'focusin', 'keydown', 'keyup', 'mousedown', 'mouseup', 'selectionchange']);
}
let activeElement = null;
let activeElementInst = null;
let lastSelection = null;
let mouseDown = false;
function getSelection(node: unknown) {
  if ('selectionStart' in node && hasSelectionCapabilities(node)) {
    return {
      start: node.selectionStart,
      end: node.selectionEnd
    };
  } else {
    const win = node.ownerDocument && node.ownerDocument.defaultView || window;
    const selection = win.getSelection();
    return {
      anchorNode: selection.anchorNode,
      anchorOffset: selection.anchorOffset,
      focusNode: selection.focusNode,
      focusOffset: selection.focusOffset
    };
  }
}
function getEventTargetDocument(eventTarget: unknown) {
  return eventTarget.window === eventTarget ? eventTarget.document : eventTarget.nodeType === DOCUMENT_NODE ? eventTarget : eventTarget.ownerDocument;
}
function constructSelectEvent(dispatchQueue: DispatchQueue, nativeEvent: AnyNativeEvent, nativeEventTarget: null | EventTarget) {
  const doc = getEventTargetDocument(nativeEventTarget);
  if (mouseDown || activeElement == null || activeElement !== getActiveElement(doc)) {
    return;
  }
  const currentSelection = getSelection(activeElement);
  if (!lastSelection || !shallowEqual(lastSelection, currentSelection)) {
    lastSelection = currentSelection;
    const listeners = accumulateTwoPhaseListeners(activeElementInst, 'onSelect');
    if (listeners.length > 0) {
      const event: ReactSyntheticEvent = new SyntheticEvent('onSelect', 'select', null, nativeEvent, nativeEventTarget);
      dispatchQueue.push({
        event,
        listeners
      });
      event.target = activeElement;
    }
  }
}
function extractEvents(dispatchQueue: DispatchQueue, domEventName: DOMEventName, targetInst: null | Fiber, nativeEvent: AnyNativeEvent, nativeEventTarget: null | EventTarget, eventSystemFlags: EventSystemFlags, targetContainer: EventTarget) {
  const targetNode = targetInst ? getNodeFromInstance(targetInst) : window;
  switch (domEventName) {
    case 'focusin':
      if (isTextInputElement(targetNode as unknown) || targetNode.contentEditable === 'true') {
        activeElement = targetNode;
        activeElementInst = targetInst;
        lastSelection = null;
      }
      break;
    case 'focusout':
      activeElement = null;
      activeElementInst = null;
      lastSelection = null;
      break;
    case 'mousedown':
      mouseDown = true;
      break;
    case 'contextmenu':
    case 'mouseup':
    case 'dragend':
      mouseDown = false;
      constructSelectEvent(dispatchQueue, nativeEvent, nativeEventTarget);
      break;
    case 'selectionchange':
      if (skipSelectionChangeEvent) {
        break;
      }
    case 'keydown':
    case 'keyup':
      constructSelectEvent(dispatchQueue, nativeEvent, nativeEventTarget);
  }
}
export { registerEvents, extractEvents };