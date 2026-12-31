import { getCurrentFiberOwnerNameInDevOrNull } from 'react-reconciler/src/ReactCurrentFiber';
import { getFiberCurrentPropsFromNode } from './ReactDOMComponentTree';
import { getToStringValue, toString } from './ToStringValue';
import { track, trackHydrated, updateValueIfChanged } from './inputValueTracking';
import { disableInputAttributeSyncing, enableHydrationChangeEvent } from 'shared/ReactFeatureFlags';
import { checkAttributeStringCoercion } from 'shared/CheckStringCoercion';
import { ToStringValue } from './ToStringValue';
import escapeSelectorAttributeValueInsideDoubleQuotes from './escapeSelectorAttributeValueInsideDoubleQuotes';
import { queueChangeEvent } from '../events/ReactDOMEventReplaying';
let didWarnValueDefaultValue = false;
let didWarnCheckedDefaultChecked = false;
export function validateInputProps(element: Element, props: unknown) {}
export function updateInput(element: Element, value: string | null | undefined, defaultValue: string | null | undefined, lastDefaultValue: string | null | undefined, checked: boolean | null | undefined, defaultChecked: boolean | null | undefined, type: string | null | undefined, name: string | null | undefined) {
  const node: HTMLInputElement = element as unknown;
  node.name = '';
  if (type != null && typeof type !== 'function' && typeof type !== 'symbol' && typeof type !== 'boolean') {
    node.type = type;
  } else {
    node.removeAttribute('type');
  }
  if (value != null) {
    if (type === 'number') {
      if (value === 0 && node.value === '' || node.value != value as unknown) {
        node.value = toString(getToStringValue(value));
      }
    } else if (node.value !== toString(getToStringValue(value))) {
      node.value = toString(getToStringValue(value));
    }
  } else if (type === 'submit' || type === 'reset') {
    node.removeAttribute('value');
  }
  if (disableInputAttributeSyncing) {
    if (defaultValue != null) {
      setDefaultValue(node, getToStringValue(defaultValue));
    } else if (lastDefaultValue != null) {
      node.removeAttribute('value');
    }
  } else {
    if (value != null) {
      if (type === 'number' && node.value == value as unknown) {
        setDefaultValue(node, getToStringValue(node.value));
      } else {
        setDefaultValue(node, getToStringValue(value));
      }
    } else if (defaultValue != null) {
      setDefaultValue(node, getToStringValue(defaultValue));
    } else if (lastDefaultValue != null) {
      node.removeAttribute('value');
    }
  }
  if (disableInputAttributeSyncing) {
    if (defaultChecked == null) {
      node.removeAttribute('checked');
    } else {
      node.defaultChecked = !!defaultChecked;
    }
  } else {
    if (checked == null && defaultChecked != null) {
      node.defaultChecked = !!defaultChecked;
    }
  }
  if (checked != null) {
    node.checked = checked && typeof checked !== 'function' && typeof checked !== 'symbol';
  }
  if (name != null && typeof name !== 'function' && typeof name !== 'symbol' && typeof name !== 'boolean') {
    node.name = toString(getToStringValue(name));
  } else {
    node.removeAttribute('name');
  }
}
export function initInput(element: Element, value: string | null | undefined, defaultValue: string | null | undefined, checked: boolean | null | undefined, defaultChecked: boolean | null | undefined, type: string | null | undefined, name: string | null | undefined, isHydrating: boolean) {
  const node: HTMLInputElement = element as unknown;
  if (type != null && typeof type !== 'function' && typeof type !== 'symbol' && typeof type !== 'boolean') {
    node.type = type;
  }
  if (value != null || defaultValue != null) {
    const isButton = type === 'submit' || type === 'reset';
    if (isButton && (value === undefined || value === null)) {
      track(element as unknown);
      return;
    }
    const defaultValueStr = defaultValue != null ? toString(getToStringValue(defaultValue)) : '';
    const initialValue = value != null ? toString(getToStringValue(value)) : defaultValueStr;
    if (!isHydrating || enableHydrationChangeEvent) {
      if (disableInputAttributeSyncing) {
        if (value != null) {
          if (isButton || toString(getToStringValue(value)) !== node.value) {
            node.value = toString(getToStringValue(value));
          }
        }
      } else {
        if (initialValue !== node.value) {
          node.value = initialValue;
        }
      }
    }
    if (disableInputAttributeSyncing) {
      if (defaultValue != null) {
        node.defaultValue = defaultValueStr;
      }
    } else {
      node.defaultValue = initialValue;
    }
  }
  const checkedOrDefault = checked != null ? checked : defaultChecked;
  const initialChecked = typeof checkedOrDefault !== 'function' && typeof checkedOrDefault !== 'symbol' && !!checkedOrDefault;
  if (isHydrating && !enableHydrationChangeEvent) {
    node.checked = node.checked;
  } else {
    node.checked = !!initialChecked;
  }
  if (disableInputAttributeSyncing) {
    if (defaultChecked != null) {
      node.defaultChecked = !node.defaultChecked;
      node.defaultChecked = !!defaultChecked;
    }
  } else {
    node.defaultChecked = !node.defaultChecked;
    node.defaultChecked = !!initialChecked;
  }
  if (name != null && typeof name !== 'function' && typeof name !== 'symbol' && typeof name !== 'boolean') {
    node.name = name;
  }
  track(element as unknown);
}
export function hydrateInput(element: Element, value: string | null | undefined, defaultValue: string | null | undefined, checked: boolean | null | undefined, defaultChecked: boolean | null | undefined): void {
  const node: HTMLInputElement = element as unknown;
  const defaultValueStr = defaultValue != null ? toString(getToStringValue(defaultValue)) : '';
  const initialValue = value != null ? toString(getToStringValue(value)) : defaultValueStr;
  const checkedOrDefault = checked != null ? checked : defaultChecked;
  const initialChecked = typeof checkedOrDefault !== 'function' && typeof checkedOrDefault !== 'symbol' && !!checkedOrDefault;
  node.checked = node.checked;
  const changed = trackHydrated(node as unknown, initialValue, initialChecked);
  if (changed) {
    if (node.type !== 'radio' || node.checked) {
      queueChangeEvent(node);
    }
  }
}
export function restoreControlledInputState(element: Element, props: unknown) {
  const rootNode: HTMLInputElement = element as unknown;
  updateInput(rootNode, props.value, props.defaultValue, props.defaultValue, props.checked, props.defaultChecked, props.type, props.name);
  const name = props.name;
  if (props.type === 'radio' && name != null) {
    let queryRoot: Element = rootNode;
    while (queryRoot.parentNode) {
      queryRoot = queryRoot.parentNode as unknown as Element;
    }
    const group = queryRoot.querySelectorAll('input[name="' + escapeSelectorAttributeValueInsideDoubleQuotes('' + name) + '"][type="radio"]');
    for (let i = 0; i < group.length; i++) {
      const otherNode = group[i] as unknown as HTMLInputElement;
      if (otherNode === rootNode || otherNode.form !== rootNode.form) {
        continue;
      }
      const otherProps: unknown = getFiberCurrentPropsFromNode(otherNode);
      if (!otherProps) {
        throw new Error('ReactDOMInput: Mixing React and non-React radio inputs with the ' + 'same `name` is not supported.');
      }
      updateInput(otherNode, otherProps.value, otherProps.defaultValue, otherProps.defaultValue, otherProps.checked, otherProps.defaultChecked, otherProps.type, otherProps.name);
    }
    for (let i = 0; i < group.length; i++) {
      const otherNode = group[i] as unknown as HTMLInputElement;
      if (otherNode.form !== rootNode.form) {
        continue;
      }
      updateValueIfChanged(otherNode);
    }
  }
}
function setDefaultValue(node: HTMLInputElement, value: ToStringValue) {
  if (node.defaultValue !== toString(value)) {
    node.defaultValue = toString(value);
  }
}