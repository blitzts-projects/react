import isAttributeNameSafe from '../shared/isAttributeNameSafe';
import { checkAttributeStringCoercion } from 'shared/CheckStringCoercion';
import { getFiberCurrentPropsFromNode } from './ReactDOMComponentTree';
import { trackHostMutation } from 'react-reconciler/src/ReactFiberMutationTracking';
export function getValueForAttribute(node: Element, name: string, expected: unknown): unknown {}
export function getValueForAttributeOnCustomComponent(node: Element, name: string, expected: unknown): unknown {}
export function setValueForAttribute(node: Element, name: string, value: unknown) {
  if (isAttributeNameSafe(name)) {
    if (value === null) {
      node.removeAttribute(name);
      return;
    }
    switch (typeof value) {
      case 'undefined':
      case 'function':
      case 'symbol':
        node.removeAttribute(name);
        return;
      case 'boolean':
        {
          const prefix = name.toLowerCase().slice(0, 5);
          if (prefix !== 'data-' && prefix !== 'aria-') {
            node.removeAttribute(name);
            return;
          }
        }
    }
    node.setAttribute(name, value as unknown);
  }
}
export function setValueForKnownAttribute(node: Element, name: string, value: unknown) {
  if (value === null) {
    node.removeAttribute(name);
    return;
  }
  switch (typeof value) {
    case 'undefined':
    case 'function':
    case 'symbol':
    case 'boolean':
      {
        node.removeAttribute(name);
        return;
      }
  }
  node.setAttribute(name, value as unknown);
}
export function setValueForNamespacedAttribute(node: Element, namespace: string, name: string, value: unknown) {
  if (value === null) {
    node.removeAttribute(name);
    return;
  }
  switch (typeof value) {
    case 'undefined':
    case 'function':
    case 'symbol':
    case 'boolean':
      {
        node.removeAttribute(name);
        return;
      }
  }
  node.setAttributeNS(namespace, name, value as unknown);
}
export function setValueForPropertyOnCustomComponent(node: Element, name: string, value: unknown) {
  if (name[0] === 'o' && name[1] === 'n') {
    const useCapture = name.endsWith('Capture');
    const eventName = name.slice(2, useCapture ? name.length - 7 : undefined);
    const prevProps = getFiberCurrentPropsFromNode(node);
    const prevValue = prevProps != null ? prevProps[name] : null;
    if (typeof prevValue === 'function') {
      node.removeEventListener(eventName, prevValue, useCapture);
    }
    if (typeof value === 'function') {
      if (typeof prevValue !== 'function' && prevValue !== null) {
        if (name in (node as unknown)) {
          (node as unknown)[name] = null;
        } else if (node.hasAttribute(name)) {
          node.removeAttribute(name);
        }
      }
      node.addEventListener(eventName, value as EventListener, useCapture);
      return;
    }
  }
  trackHostMutation();
  if (name in (node as unknown)) {
    (node as unknown)[name] = value;
    return;
  }
  if (value === true) {
    node.setAttribute(name, '');
    return;
  }
  setValueForAttribute(node, name, value);
}