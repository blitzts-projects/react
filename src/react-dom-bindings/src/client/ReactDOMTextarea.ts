import isArray from 'shared/isArray';
import { getCurrentFiberOwnerNameInDevOrNull } from 'react-reconciler/src/ReactCurrentFiber';
import { getToStringValue, toString } from './ToStringValue';
import { disableTextareaChildren } from 'shared/ReactFeatureFlags';
import { track, trackHydrated } from './inputValueTracking';
import { queueChangeEvent } from '../events/ReactDOMEventReplaying';
let didWarnValDefaultVal = false;
export function validateTextareaProps(element: Element, props: unknown) {}
export function updateTextarea(element: Element, value: string | null | undefined, defaultValue: string | null | undefined) {
  const node: HTMLTextAreaElement = element as unknown;
  if (value != null) {
    const newValue = toString(getToStringValue(value));
    if (newValue !== node.value) {
      node.value = newValue;
    }
    if (defaultValue == null) {
      if (node.defaultValue !== newValue) {
        node.defaultValue = newValue;
      }
      return;
    }
  }
  if (defaultValue != null) {
    node.defaultValue = toString(getToStringValue(defaultValue));
  } else {
    node.defaultValue = '';
  }
}
export function initTextarea(element: Element, value: string | null | undefined, defaultValue: string | null | undefined, children: string | null | undefined) {
  const node: HTMLTextAreaElement = element as unknown;
  let initialValue = value;
  if (initialValue == null) {
    if (children != null) {
      if (!disableTextareaChildren) {
        if (defaultValue != null) {
          throw new Error('If you supply `defaultValue` on a <textarea>, do not pass children.');
        }
        if (isArray(children)) {
          if (children.length > 1) {
            throw new Error('<textarea> can only have at most one child.');
          }
          children = children[0];
        }
        defaultValue = children;
      }
    }
    if (defaultValue == null) {
      defaultValue = '';
    }
    initialValue = defaultValue;
  }
  const stringValue = getToStringValue(initialValue);
  node.defaultValue = stringValue as unknown;
  const textContent = node.textContent;
  if (textContent === stringValue) {
    if (textContent !== '' && textContent !== null) {
      node.value = textContent;
    }
  }
  track(element as unknown);
}
export function hydrateTextarea(element: Element, value: string | null | undefined, defaultValue: string | null | undefined): void {
  const node: HTMLTextAreaElement = element as unknown;
  let initialValue = value;
  if (initialValue == null) {
    if (defaultValue == null) {
      defaultValue = '';
    }
    initialValue = defaultValue;
  }
  const stringValue = toString(getToStringValue(initialValue));
  const changed = trackHydrated(node as unknown, stringValue, false);
  if (changed) {
    queueChangeEvent(node);
  }
}
export function restoreControlledTextareaState(element: Element, props: unknown) {
  updateTextarea(element, props.value, props.defaultValue);
}