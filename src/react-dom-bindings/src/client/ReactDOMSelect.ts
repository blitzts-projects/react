import { getCurrentFiberOwnerNameInDevOrNull } from 'react-reconciler/src/ReactCurrentFiber';
import { getToStringValue, toString } from './ToStringValue';
import isArray from 'shared/isArray';
import { queueChangeEvent } from '../events/ReactDOMEventReplaying';
let didWarnValueDefaultValue;
function getDeclarationErrorAddendum() {
  const ownerName = getCurrentFiberOwnerNameInDevOrNull();
  if (ownerName) {
    return '\n\nCheck the render method of `' + ownerName + '`.';
  }
  return '';
}
const valuePropNames = ['value', 'defaultValue'];
function checkSelectPropTypes(props: unknown) {}
function updateOptions(node: HTMLSelectElement, multiple: boolean, propValue: unknown, setDefaultSelected: boolean) {
  const options: HTMLOptionsCollection = node.options;
  if (multiple) {
    const selectedValues = propValue as Array<string>;
    const selectedValue: {
      [key: string]: boolean;
    } = {};
    for (let i = 0; i < selectedValues.length; i++) {
      selectedValue['$' + selectedValues[i]] = true;
    }
    for (let i = 0; i < options.length; i++) {
      const selected = selectedValue.hasOwnProperty('$' + options[i].value);
      if (options[i].selected !== selected) {
        options[i].selected = selected;
      }
      if (selected && setDefaultSelected) {
        options[i].defaultSelected = true;
      }
    }
  } else {
    const selectedValue = toString(getToStringValue(propValue));
    let defaultSelected = null;
    for (let i = 0; i < options.length; i++) {
      if (options[i].value === selectedValue) {
        options[i].selected = true;
        if (setDefaultSelected) {
          options[i].defaultSelected = true;
        }
        return;
      }
      if (defaultSelected === null && !options[i].disabled) {
        defaultSelected = options[i];
      }
    }
    if (defaultSelected !== null) {
      defaultSelected.selected = true;
    }
  }
}
export function validateSelectProps(element: Element, props: unknown) {}
export function initSelect(element: Element, value: string | null | undefined, defaultValue: string | null | undefined, multiple: boolean | null | undefined) {
  const node: HTMLSelectElement = element as unknown;
  node.multiple = !!multiple;
  if (value != null) {
    updateOptions(node, !!multiple, value, false);
  } else if (defaultValue != null) {
    updateOptions(node, !!multiple, defaultValue, true);
  }
}
export function hydrateSelect(element: Element, value: string | null | undefined, defaultValue: string | null | undefined, multiple: boolean | null | undefined): void {
  const node: HTMLSelectElement = element as unknown;
  const options: HTMLOptionsCollection = node.options;
  const propValue: unknown = value != null ? value : defaultValue;
  let changed = false;
  if (multiple) {
    const selectedValues = propValue as Array<string> | null | undefined;
    const selectedValue: {
      [key: string]: boolean;
    } = {};
    if (selectedValues != null) {
      for (let i = 0; i < selectedValues.length; i++) {
        selectedValue['$' + selectedValues[i]] = true;
      }
    }
    for (let i = 0; i < options.length; i++) {
      const expectedSelected = selectedValue.hasOwnProperty('$' + options[i].value);
      if (options[i].selected !== expectedSelected) {
        changed = true;
        break;
      }
    }
  } else {
    let selectedValue = propValue == null ? null : toString(getToStringValue(propValue));
    for (let i = 0; i < options.length; i++) {
      if (selectedValue == null && !options[i].disabled) {
        selectedValue = options[i].value;
      }
      const expectedSelected = options[i].value === selectedValue;
      if (options[i].selected !== expectedSelected) {
        changed = true;
        break;
      }
    }
  }
  if (changed) {
    queueChangeEvent(node);
  }
}
export function updateSelect(element: Element, value: string | null | undefined, defaultValue: string | null | undefined, multiple: boolean | null | undefined, wasMultiple: boolean | null | undefined) {
  const node: HTMLSelectElement = element as unknown;
  if (value != null) {
    updateOptions(node, !!multiple, value, false);
  } else if (!!wasMultiple !== !!multiple) {
    if (defaultValue != null) {
      updateOptions(node, !!multiple, defaultValue, true);
    } else {
      updateOptions(node, !!multiple, multiple ? [] : '', false);
    }
  }
}
export function restoreControlledSelectState(element: Element, props: unknown) {
  const node: HTMLSelectElement = element as unknown;
  const value = props.value;
  if (value != null) {
    updateOptions(node, !!props.multiple, value, false);
  }
}