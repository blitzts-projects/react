import { HostContext, HostContextDev } from './ReactFiberConfigDOM';
import { HostContextNamespaceNone } from './ReactFiberConfigDOM';
import { registrationNameDependencies, possibleRegistrationNames } from '../events/EventRegistry';
import { checkHtmlStringCoercion } from 'shared/CheckStringCoercion';
import { checkAttributeStringCoercion } from 'shared/CheckStringCoercion';
import { checkControlledValueProps } from '../shared/ReactControlledValuePropTypes';
import { getValueForAttribute, getValueForAttributeOnCustomComponent, setValueForPropertyOnCustomComponent, setValueForKnownAttribute, setValueForAttribute, setValueForNamespacedAttribute } from './DOMPropertyOperations';
import { validateInputProps, initInput, updateInput, restoreControlledInputState } from './ReactDOMInput';
import { validateOptionProps } from './ReactDOMOption';
import { validateSelectProps, initSelect, restoreControlledSelectState, updateSelect } from './ReactDOMSelect';
import { validateTextareaProps, initTextarea, updateTextarea, restoreControlledTextareaState } from './ReactDOMTextarea';
import { setSrcObject } from './ReactDOMSrcObject';
import { validateTextNesting } from './validateDOMNesting';
import setTextContent from './setTextContent';
import { createDangerousStringForStyles, setValueForStyles } from './CSSPropertyOperations';
import { SVG_NAMESPACE, MATH_NAMESPACE } from './DOMNamespaces';
import isCustomElement from '../shared/isCustomElement';
import getAttributeAlias from '../shared/getAttributeAlias';
import possibleStandardNames from '../shared/possibleStandardNames';
import { validateProperties as validateARIAProperties } from '../shared/ReactDOMInvalidARIAHook';
import { validateProperties as validateInputProperties } from '../shared/ReactDOMNullInputValuePropHook';
import { validateProperties as validateUnknownProperties } from '../shared/ReactDOMUnknownPropertyHook';
import sanitizeURL from '../shared/sanitizeURL';
import noop from 'shared/noop';
import { trackHostMutation } from 'react-reconciler/src/ReactFiberMutationTracking';
import { enableHydrationChangeEvent, enableScrollEndPolyfill, enableSrcObject, enableViewTransition, enableViewTransitionParentEnterExit } from 'shared/ReactFeatureFlags';
import { mediaEventTypes, listenToNonDelegatedEvent } from '../events/DOMPluginEventSystem';
let didWarnControlledToUncontrolled = false;
let didWarnUncontrolledToControlled = false;
let didWarnFormActionType = false;
let didWarnFormActionName = false;
let didWarnFormActionTarget = false;
let didWarnFormActionMethod = false;
let didWarnForNewBooleanPropsWithEmptyValue: {
  [key: string]: boolean;
};
let didWarnPopoverTargetObject = false;
function validatePropertiesInDevelopment(type: string, props: unknown) {}
function validateFormActionInDevelopment(tag: string, key: string, value: unknown, props: unknown) {}
function warnForPropDifference(propName: string, serverValue: unknown, clientValue: unknown, serverDifferences: {
  [propName: string]: unknown;
}): void {}
function hasViewTransition(htmlElement: HTMLElement): boolean {
  return !!(htmlElement.getAttribute('vt-share') || htmlElement.getAttribute('vt-exit') || htmlElement.getAttribute('vt-enter') || htmlElement.getAttribute('vt-update') || enableViewTransitionParentEnterExit && (htmlElement.getAttribute('vt-parent-enter') || htmlElement.getAttribute('vt-parent-exit')));
}
function isExpectedViewTransitionName(htmlElement: HTMLElement): boolean {
  if (!hasViewTransition(htmlElement)) {
    return false;
  }
  const expectedVtName = htmlElement.getAttribute('vt-name');
  const actualVtName: string = (htmlElement.style as unknown)['view-transition-name'];
  if (expectedVtName) {
    return expectedVtName === actualVtName;
  } else {
    return actualVtName.startsWith('_T_');
  }
}
function warnForExtraAttributes(domElement: Element, attributeNames: Set<string>, serverDifferences: {
  [propName: string]: unknown;
}) {}
function warnForInvalidEventListener(registrationName: string, listener: unknown) {}
function normalizeHTML(parent: Element, html: string) {}
const NORMALIZE_NEWLINES_REGEX = /\r\n?/g;
const NORMALIZE_NULL_AND_REPLACEMENT_REGEX = /\u0000|\uFFFD/g;
function normalizeMarkupForTextOrAttribute(markup: unknown): string {
  const markupString = typeof markup === 'string' ? markup : '' + (markup as unknown);
  return markupString.replace(NORMALIZE_NEWLINES_REGEX, '\n').replace(NORMALIZE_NULL_AND_REPLACEMENT_REGEX, '');
}
function checkForUnmatchedText(serverText: string, clientText: string | number | bigint) {
  const normalizedClientText = normalizeMarkupForTextOrAttribute(clientText);
  const normalizedServerText = normalizeMarkupForTextOrAttribute(serverText);
  if (normalizedServerText === normalizedClientText) {
    return true;
  }
  return false;
}
export function trapClickOnNonInteractiveElement(node: HTMLElement) {
  node.onclick = noop;
}
export function clearClickListener(node: HTMLElement) {
  if (node.onclick === noop) {
    node.onclick = null;
  }
}
const xlinkNamespace = 'http://www.w3.org/1999/xlink';
const xmlNamespace = 'http://www.w3.org/XML/1998/namespace';
function setProp(domElement: Element, tag: string, key: string, value: unknown, props: unknown, prevValue: unknown): void {
  switch (key) {
    case 'children':
      {
        if (typeof value === 'string') {
          const canSetTextContent = tag !== 'body' && (tag !== 'textarea' || value !== '');
          if (canSetTextContent) {
            setTextContent(domElement, value);
          }
        } else if (typeof value === 'number' || typeof value === 'bigint') {
          const canSetTextContent = tag !== 'body';
          if (canSetTextContent) {
            setTextContent(domElement, '' + value);
          }
        } else {
          return;
        }
        break;
      }
    case 'className':
      setValueForKnownAttribute(domElement, 'class', value);
      break;
    case 'tabIndex':
      setValueForKnownAttribute(domElement, 'tabindex', value);
      break;
    case 'dir':
    case 'role':
    case 'viewBox':
    case 'width':
    case 'height':
      {
        setValueForKnownAttribute(domElement, key, value);
        break;
      }
    case 'style':
      {
        setValueForStyles(domElement, value, prevValue);
        return;
      }
    case 'data':
      if (tag !== 'object') {
        setValueForKnownAttribute(domElement, 'data', value);
        break;
      }
    case 'src':
      {
        if (enableSrcObject && typeof value === 'object' && value !== null) {
          if (tag === 'img' || tag === 'video' || tag === 'audio') {
            try {
              setSrcObject(domElement, tag, value);
              break;
            } catch (x) {}
          } else {}
        }
      }
    case 'href':
      {
        if (value === '' && !(tag === 'a' && key === 'href')) {
          domElement.removeAttribute(key);
          break;
        }
        if (value == null || typeof value === 'function' || typeof value === 'symbol' || typeof value === 'boolean') {
          domElement.removeAttribute(key);
          break;
        }
        const sanitizedValue = sanitizeURL(value) as unknown;
        domElement.setAttribute(key, sanitizedValue);
        break;
      }
    case 'action':
    case 'formAction':
      {
        if (typeof value === 'function') {
          domElement.setAttribute(key, "javascript:throw new Error('" + 'A React form was unexpectedly submitted. If you called form.submit() manually, ' + "consider using form.requestSubmit() instead. If you\\'re trying to use " + 'event.stopPropagation() in a submit event handler, consider also calling ' + 'event.preventDefault().' + "')");
          break;
        } else if (typeof prevValue === 'function') {
          if (key === 'formAction') {
            if (tag !== 'input') {
              setProp(domElement, tag, 'name', props.name, props, null);
            }
            setProp(domElement, tag, 'formEncType', props.formEncType, props, null);
            setProp(domElement, tag, 'formMethod', props.formMethod, props, null);
            setProp(domElement, tag, 'formTarget', props.formTarget, props, null);
          } else {
            setProp(domElement, tag, 'encType', props.encType, props, null);
            setProp(domElement, tag, 'method', props.method, props, null);
            setProp(domElement, tag, 'target', props.target, props, null);
          }
        }
        if (value == null || typeof value === 'symbol' || typeof value === 'boolean') {
          domElement.removeAttribute(key);
          break;
        }
        const sanitizedValue = sanitizeURL(value) as unknown;
        domElement.setAttribute(key, sanitizedValue);
        break;
      }
    case 'onClick':
      {
        if (value != null) {
          trapClickOnNonInteractiveElement(domElement as unknown as HTMLElement);
        }
        return;
      }
    case 'onScroll':
      {
        if (value != null) {
          listenToNonDelegatedEvent('scroll', domElement);
        }
        return;
      }
    case 'onScrollEnd':
      {
        if (value != null) {
          listenToNonDelegatedEvent('scrollend', domElement);
          if (enableScrollEndPolyfill) {
            listenToNonDelegatedEvent('scroll', domElement);
          }
        }
        return;
      }
    case 'dangerouslySetInnerHTML':
      {
        if (value != null) {
          if (typeof value !== 'object' || !('__html' in value)) {
            throw new Error('`props.dangerouslySetInnerHTML` must be in the form `{__html: ...}`. ' + 'Please visit https://react.dev/link/dangerously-set-inner-html ' + 'for more information.');
          }
          const nextHtml: unknown = value.__html;
          if (nextHtml != null) {
            if (props.children != null) {
              throw new Error('Can only set one of `children` or `props.dangerouslySetInnerHTML`.');
            }
            const lastHtml: unknown = prevValue != null ? (prevValue as unknown).__html : undefined;
            if (lastHtml !== nextHtml) {
              domElement.innerHTML = nextHtml;
            }
          }
        }
        break;
      }
    case 'multiple':
      {
        (domElement as unknown).multiple = value && typeof value !== 'function' && typeof value !== 'symbol';
        break;
      }
    case 'muted':
      {
        (domElement as unknown).muted = value && typeof value !== 'function' && typeof value !== 'symbol';
        break;
      }
    case 'suppressContentEditableWarning':
    case 'suppressHydrationWarning':
    case 'defaultValue':
    case 'defaultChecked':
    case 'innerHTML':
    case 'ref':
      {
        break;
      }
    case 'autoFocus':
      {
        break;
      }
    case 'xlinkHref':
      {
        if (value == null || typeof value === 'function' || typeof value === 'boolean' || typeof value === 'symbol') {
          domElement.removeAttribute('xlink:href');
          break;
        }
        const sanitizedValue = sanitizeURL(value) as unknown;
        domElement.setAttributeNS(xlinkNamespace, 'xlink:href', sanitizedValue);
        break;
      }
    case 'contentEditable':
    case 'spellCheck':
    case 'draggable':
    case 'value':
    case 'autoReverse':
    case 'externalResourcesRequired':
    case 'focusable':
    case 'preserveAlpha':
      {
        if (value != null && typeof value !== 'function' && typeof value !== 'symbol') {
          domElement.setAttribute(key, value as unknown);
        } else {
          domElement.removeAttribute(key);
        }
        break;
      }
    case 'inert':
      {}
    case 'allowFullScreen':
    case 'async':
    case 'autoPlay':
    case 'controls':
    case 'credentialless':
    case 'default':
    case 'defer':
    case 'disabled':
    case 'disablePictureInPicture':
    case 'disableRemotePlayback':
    case 'formNoValidate':
    case 'hidden':
    case 'loop':
    case 'noModule':
    case 'noValidate':
    case 'open':
    case 'playsInline':
    case 'readOnly':
    case 'required':
    case 'reversed':
    case 'scoped':
    case 'seamless':
    case 'itemScope':
      {
        if (value && typeof value !== 'function' && typeof value !== 'symbol') {
          domElement.setAttribute(key, '');
        } else {
          domElement.removeAttribute(key);
        }
        break;
      }
    case 'capture':
    case 'download':
      {
        if (value === true) {
          domElement.setAttribute(key, '');
        } else if (value !== false && value != null && typeof value !== 'function' && typeof value !== 'symbol') {
          domElement.setAttribute(key, value as unknown);
        } else {
          domElement.removeAttribute(key);
        }
        break;
      }
    case 'cols':
    case 'rows':
    case 'size':
    case 'span':
      {
        if (value != null && typeof value !== 'function' && typeof value !== 'symbol' && !isNaN(value) && value as unknown >= 1) {
          domElement.setAttribute(key, value as unknown);
        } else {
          domElement.removeAttribute(key);
        }
        break;
      }
    case 'rowSpan':
    case 'start':
      {
        if (value != null && typeof value !== 'function' && typeof value !== 'symbol' && !isNaN(value)) {
          domElement.setAttribute(key, value as unknown);
        } else {
          domElement.removeAttribute(key);
        }
        break;
      }
    case 'popover':
      listenToNonDelegatedEvent('beforetoggle', domElement);
      listenToNonDelegatedEvent('toggle', domElement);
      setValueForAttribute(domElement, 'popover', value);
      break;
    case 'xlinkActuate':
      setValueForNamespacedAttribute(domElement, xlinkNamespace, 'xlink:actuate', value);
      break;
    case 'xlinkArcrole':
      setValueForNamespacedAttribute(domElement, xlinkNamespace, 'xlink:arcrole', value);
      break;
    case 'xlinkRole':
      setValueForNamespacedAttribute(domElement, xlinkNamespace, 'xlink:role', value);
      break;
    case 'xlinkShow':
      setValueForNamespacedAttribute(domElement, xlinkNamespace, 'xlink:show', value);
      break;
    case 'xlinkTitle':
      setValueForNamespacedAttribute(domElement, xlinkNamespace, 'xlink:title', value);
      break;
    case 'xlinkType':
      setValueForNamespacedAttribute(domElement, xlinkNamespace, 'xlink:type', value);
      break;
    case 'xmlBase':
      setValueForNamespacedAttribute(domElement, xmlNamespace, 'xml:base', value);
      break;
    case 'xmlLang':
      setValueForNamespacedAttribute(domElement, xmlNamespace, 'xml:lang', value);
      break;
    case 'xmlSpace':
      setValueForNamespacedAttribute(domElement, xmlNamespace, 'xml:space', value);
      break;
    case 'is':
      {
        setValueForAttribute(domElement, 'is', value);
        break;
      }
    case 'innerText':
    case 'textContent':
      return;
    case 'popoverTarget':
    default:
      {
        if (key.length > 2 && (key[0] === 'o' || key[0] === 'O') && (key[1] === 'n' || key[1] === 'N')) {
          return;
        } else {
          const attributeName = getAttributeAlias(key);
          setValueForAttribute(domElement, attributeName, value);
        }
      }
  }
  trackHostMutation();
}
function setPropOnCustomElement(domElement: Element, tag: string, key: string, value: unknown, props: unknown, prevValue: unknown): void {
  switch (key) {
    case 'style':
      {
        setValueForStyles(domElement, value, prevValue);
        return;
      }
    case 'dangerouslySetInnerHTML':
      {
        if (value != null) {
          if (typeof value !== 'object' || !('__html' in value)) {
            throw new Error('`props.dangerouslySetInnerHTML` must be in the form `{__html: ...}`. ' + 'Please visit https://react.dev/link/dangerously-set-inner-html ' + 'for more information.');
          }
          const nextHtml: unknown = value.__html;
          if (nextHtml != null) {
            if (props.children != null) {
              throw new Error('Can only set one of `children` or `props.dangerouslySetInnerHTML`.');
            }
            const lastHtml: unknown = prevValue != null ? (prevValue as unknown).__html : undefined;
            if (lastHtml !== nextHtml) {
              domElement.innerHTML = nextHtml;
            }
          }
        }
        break;
      }
    case 'children':
      {
        if (typeof value === 'string') {
          setTextContent(domElement, value);
        } else if (typeof value === 'number' || typeof value === 'bigint') {
          setTextContent(domElement, '' + value);
        } else {
          return;
        }
        break;
      }
    case 'onScroll':
      {
        if (value != null) {
          listenToNonDelegatedEvent('scroll', domElement);
        }
        return;
      }
    case 'onScrollEnd':
      {
        if (value != null) {
          listenToNonDelegatedEvent('scrollend', domElement);
          if (enableScrollEndPolyfill) {
            listenToNonDelegatedEvent('scroll', domElement);
          }
        }
        return;
      }
    case 'onClick':
      {
        if (value != null) {
          trapClickOnNonInteractiveElement(domElement as unknown as HTMLElement);
        }
        return;
      }
    case 'suppressContentEditableWarning':
    case 'suppressHydrationWarning':
    case 'innerHTML':
    case 'ref':
      {
        return;
      }
    case 'innerText':
    case 'textContent':
      return;
    default:
      {
        if (registrationNameDependencies.hasOwnProperty(key)) {
          return;
        } else {
          setValueForPropertyOnCustomComponent(domElement, key, value);
          return;
        }
      }
  }
  trackHostMutation();
}
export function setInitialProperties(domElement: Element, tag: string, props: unknown): void {
  switch (tag) {
    case 'div':
    case 'span':
    case 'svg':
    case 'path':
    case 'a':
    case 'g':
    case 'p':
    case 'li':
      {
        break;
      }
    case 'img':
      {
        listenToNonDelegatedEvent('error', domElement);
        listenToNonDelegatedEvent('load', domElement);
        let hasSrc = false;
        let hasSrcSet = false;
        for (const propKey in props) {
          if (!props.hasOwnProperty(propKey)) {
            continue;
          }
          const propValue = props[propKey];
          if (propValue == null) {
            continue;
          }
          switch (propKey) {
            case 'src':
              hasSrc = true;
              break;
            case 'srcSet':
              hasSrcSet = true;
              break;
            case 'children':
            case 'dangerouslySetInnerHTML':
              {
                throw new Error(`${tag} is a void element tag and must neither have \`children\` nor ` + 'use `dangerouslySetInnerHTML`.');
              }
            default:
              {
                setProp(domElement, tag, propKey, propValue, props, null);
              }
          }
        }
        if (hasSrcSet) {
          setProp(domElement, tag, 'srcSet', props.srcSet, props, null);
        }
        if (hasSrc) {
          setProp(domElement, tag, 'src', props.src, props, null);
        }
        return;
      }
    case 'input':
      {
        listenToNonDelegatedEvent('invalid', domElement);
        let name = null;
        let type = null;
        let value = null;
        let defaultValue = null;
        let checked = null;
        let defaultChecked = null;
        for (const propKey in props) {
          if (!props.hasOwnProperty(propKey)) {
            continue;
          }
          const propValue = props[propKey];
          if (propValue == null) {
            continue;
          }
          switch (propKey) {
            case 'name':
              {
                name = propValue;
                break;
              }
            case 'type':
              {
                type = propValue;
                break;
              }
            case 'checked':
              {
                checked = propValue;
                break;
              }
            case 'defaultChecked':
              {
                defaultChecked = propValue;
                break;
              }
            case 'value':
              {
                value = propValue;
                break;
              }
            case 'defaultValue':
              {
                defaultValue = propValue;
                break;
              }
            case 'children':
            case 'dangerouslySetInnerHTML':
              {
                if (propValue != null) {
                  throw new Error(`${tag} is a void element tag and must neither have \`children\` nor ` + 'use `dangerouslySetInnerHTML`.');
                }
                break;
              }
            default:
              {
                setProp(domElement, tag, propKey, propValue, props, null);
              }
          }
        }
        validateInputProps(domElement, props);
        initInput(domElement, value, defaultValue, checked, defaultChecked, type, name, false);
        return;
      }
    case 'select':
      {
        listenToNonDelegatedEvent('invalid', domElement);
        let value = null;
        let defaultValue = null;
        let multiple = null;
        for (const propKey in props) {
          if (!props.hasOwnProperty(propKey)) {
            continue;
          }
          const propValue = props[propKey];
          if (propValue == null) {
            continue;
          }
          switch (propKey) {
            case 'value':
              {
                value = propValue;
                break;
              }
            case 'defaultValue':
              {
                defaultValue = propValue;
                break;
              }
            case 'multiple':
              {
                multiple = propValue;
              }
            default:
              {
                setProp(domElement, tag, propKey, propValue, props, null);
              }
          }
        }
        validateSelectProps(domElement, props);
        initSelect(domElement, value, defaultValue, multiple);
        return;
      }
    case 'textarea':
      {
        listenToNonDelegatedEvent('invalid', domElement);
        let value = null;
        let defaultValue = null;
        let children = null;
        for (const propKey in props) {
          if (!props.hasOwnProperty(propKey)) {
            continue;
          }
          const propValue = props[propKey];
          if (propValue == null) {
            continue;
          }
          switch (propKey) {
            case 'value':
              {
                value = propValue;
                break;
              }
            case 'defaultValue':
              {
                defaultValue = propValue;
                break;
              }
            case 'children':
              {
                children = propValue;
                break;
              }
            case 'dangerouslySetInnerHTML':
              {
                if (propValue != null) {
                  throw new Error('`dangerouslySetInnerHTML` does not make sense on <textarea>.');
                }
                break;
              }
            default:
              {
                setProp(domElement, tag, propKey, propValue, props, null);
              }
          }
        }
        validateTextareaProps(domElement, props);
        initTextarea(domElement, value, defaultValue, children);
        return;
      }
    case 'option':
      {
        validateOptionProps(domElement, props);
        for (const propKey in props) {
          if (!props.hasOwnProperty(propKey)) {
            continue;
          }
          const propValue = props[propKey];
          if (propValue == null) {
            continue;
          }
          switch (propKey) {
            case 'selected':
              {
                (domElement as unknown).selected = propValue && typeof propValue !== 'function' && typeof propValue !== 'symbol';
                break;
              }
            default:
              {
                setProp(domElement, tag, propKey, propValue, props, null);
              }
          }
        }
        return;
      }
    case 'dialog':
      {
        listenToNonDelegatedEvent('beforetoggle', domElement);
        listenToNonDelegatedEvent('toggle', domElement);
        listenToNonDelegatedEvent('cancel', domElement);
        listenToNonDelegatedEvent('close', domElement);
        break;
      }
    case 'iframe':
    case 'object':
      {
        listenToNonDelegatedEvent('load', domElement);
        break;
      }
    case 'video':
    case 'audio':
      {
        for (let i = 0; i < mediaEventTypes.length; i++) {
          listenToNonDelegatedEvent(mediaEventTypes[i], domElement);
        }
        break;
      }
    case 'image':
      {
        listenToNonDelegatedEvent('error', domElement);
        listenToNonDelegatedEvent('load', domElement);
        break;
      }
    case 'details':
      {
        listenToNonDelegatedEvent('toggle', domElement);
        break;
      }
    case 'embed':
    case 'source':
    case 'link':
      {
        listenToNonDelegatedEvent('error', domElement);
        listenToNonDelegatedEvent('load', domElement);
      }
    case 'area':
    case 'base':
    case 'br':
    case 'col':
    case 'hr':
    case 'keygen':
    case 'meta':
    case 'param':
    case 'track':
    case 'wbr':
    case 'menuitem':
      {
        for (const propKey in props) {
          if (!props.hasOwnProperty(propKey)) {
            continue;
          }
          const propValue = props[propKey];
          if (propValue == null) {
            continue;
          }
          switch (propKey) {
            case 'children':
            case 'dangerouslySetInnerHTML':
              {
                throw new Error(`${tag} is a void element tag and must neither have \`children\` nor ` + 'use `dangerouslySetInnerHTML`.');
              }
            default:
              {
                setProp(domElement, tag, propKey, propValue, props, null);
              }
          }
        }
        return;
      }
    default:
      {
        if (isCustomElement(tag, props)) {
          for (const propKey in props) {
            if (!props.hasOwnProperty(propKey)) {
              continue;
            }
            const propValue = props[propKey];
            if (propValue === undefined) {
              continue;
            }
            setPropOnCustomElement(domElement, tag, propKey, propValue, props, undefined);
          }
          return;
        }
      }
  }
  for (const propKey in props) {
    if (!props.hasOwnProperty(propKey)) {
      continue;
    }
    const propValue = props[propKey];
    if (propValue == null) {
      continue;
    }
    setProp(domElement, tag, propKey, propValue, props, null);
  }
}
export type SingletonType = "html" | "head" | "body";
const emptyProps = {};
export function clearSingletonProperties(domElement: Element, tag: SingletonType, props: unknown): void {
  for (const propKey in props) {
    const propValue = props[propKey];
    if (props.hasOwnProperty(propKey) && propValue != null) {
      setProp(domElement, tag, propKey, null, emptyProps, propValue);
    }
  }
}
export function updateProperties(domElement: Element, tag: string, lastProps: unknown, nextProps: unknown): void {
  switch (tag) {
    case 'div':
    case 'span':
    case 'svg':
    case 'path':
    case 'a':
    case 'g':
    case 'p':
    case 'li':
      {
        break;
      }
    case 'input':
      {
        let name = null;
        let type = null;
        let value = null;
        let defaultValue = null;
        let lastDefaultValue = null;
        let checked = null;
        let defaultChecked = null;
        for (const propKey in lastProps) {
          const lastProp = lastProps[propKey];
          if (lastProps.hasOwnProperty(propKey) && lastProp != null) {
            switch (propKey) {
              case 'checked':
                {
                  break;
                }
              case 'value':
                {
                  break;
                }
              case 'defaultValue':
                {
                  lastDefaultValue = lastProp;
                }
              default:
                {
                  if (!nextProps.hasOwnProperty(propKey)) setProp(domElement, tag, propKey, null, nextProps, lastProp);
                }
            }
          }
        }
        for (const propKey in nextProps) {
          const nextProp = nextProps[propKey];
          const lastProp = lastProps[propKey];
          if (nextProps.hasOwnProperty(propKey) && (nextProp != null || lastProp != null)) {
            switch (propKey) {
              case 'type':
                {
                  if (nextProp !== lastProp) {
                    trackHostMutation();
                  }
                  type = nextProp;
                  break;
                }
              case 'name':
                {
                  if (nextProp !== lastProp) {
                    trackHostMutation();
                  }
                  name = nextProp;
                  break;
                }
              case 'checked':
                {
                  if (nextProp !== lastProp) {
                    trackHostMutation();
                  }
                  checked = nextProp;
                  break;
                }
              case 'defaultChecked':
                {
                  if (nextProp !== lastProp) {
                    trackHostMutation();
                  }
                  defaultChecked = nextProp;
                  break;
                }
              case 'value':
                {
                  if (nextProp !== lastProp) {
                    trackHostMutation();
                  }
                  value = nextProp;
                  break;
                }
              case 'defaultValue':
                {
                  if (nextProp !== lastProp) {
                    trackHostMutation();
                  }
                  defaultValue = nextProp;
                  break;
                }
              case 'children':
              case 'dangerouslySetInnerHTML':
                {
                  if (nextProp != null) {
                    throw new Error(`${tag} is a void element tag and must neither have \`children\` nor ` + 'use `dangerouslySetInnerHTML`.');
                  }
                  break;
                }
              default:
                {
                  if (nextProp !== lastProp) setProp(domElement, tag, propKey, nextProp, nextProps, lastProp);
                }
            }
          }
        }
        updateInput(domElement, value, defaultValue, lastDefaultValue, checked, defaultChecked, type, name);
        return;
      }
    case 'select':
      {
        let value = null;
        let defaultValue = null;
        let multiple = null;
        let wasMultiple = null;
        for (const propKey in lastProps) {
          const lastProp = lastProps[propKey];
          if (lastProps.hasOwnProperty(propKey) && lastProp != null) {
            switch (propKey) {
              case 'value':
                {
                  break;
                }
              case 'multiple':
                {
                  wasMultiple = lastProp;
                }
              default:
                {
                  if (!nextProps.hasOwnProperty(propKey)) {
                    setProp(domElement, tag, propKey, null, nextProps, lastProp);
                  }
                }
            }
          }
        }
        for (const propKey in nextProps) {
          const nextProp = nextProps[propKey];
          const lastProp = lastProps[propKey];
          if (nextProps.hasOwnProperty(propKey) && (nextProp != null || lastProp != null)) {
            switch (propKey) {
              case 'value':
                {
                  if (nextProp !== lastProp) {
                    trackHostMutation();
                  }
                  value = nextProp;
                  break;
                }
              case 'defaultValue':
                {
                  if (nextProp !== lastProp) {
                    trackHostMutation();
                  }
                  defaultValue = nextProp;
                  break;
                }
              case 'multiple':
                {
                  if (nextProp !== lastProp) {
                    trackHostMutation();
                  }
                  multiple = nextProp;
                }
              default:
                {
                  if (nextProp !== lastProp) setProp(domElement, tag, propKey, nextProp, nextProps, lastProp);
                }
            }
          }
        }
        updateSelect(domElement, value, defaultValue, multiple, wasMultiple);
        return;
      }
    case 'textarea':
      {
        let value = null;
        let defaultValue = null;
        for (const propKey in lastProps) {
          const lastProp = lastProps[propKey];
          if (lastProps.hasOwnProperty(propKey) && lastProp != null && !nextProps.hasOwnProperty(propKey)) {
            switch (propKey) {
              case 'value':
                {
                  break;
                }
              case 'children':
                {
                  break;
                }
              default:
                {
                  setProp(domElement, tag, propKey, null, nextProps, lastProp);
                }
            }
          }
        }
        for (const propKey in nextProps) {
          const nextProp = nextProps[propKey];
          const lastProp = lastProps[propKey];
          if (nextProps.hasOwnProperty(propKey) && (nextProp != null || lastProp != null)) {
            switch (propKey) {
              case 'value':
                {
                  if (nextProp !== lastProp) {
                    trackHostMutation();
                  }
                  value = nextProp;
                  break;
                }
              case 'defaultValue':
                {
                  if (nextProp !== lastProp) {
                    trackHostMutation();
                  }
                  defaultValue = nextProp;
                  break;
                }
              case 'children':
                {
                  break;
                }
              case 'dangerouslySetInnerHTML':
                {
                  if (nextProp != null) {
                    throw new Error('`dangerouslySetInnerHTML` does not make sense on <textarea>.');
                  }
                  break;
                }
              default:
                {
                  if (nextProp !== lastProp) setProp(domElement, tag, propKey, nextProp, nextProps, lastProp);
                }
            }
          }
        }
        updateTextarea(domElement, value, defaultValue);
        return;
      }
    case 'option':
      {
        for (const propKey in lastProps) {
          const lastProp = lastProps[propKey];
          if (lastProps.hasOwnProperty(propKey) && lastProp != null && !nextProps.hasOwnProperty(propKey)) {
            switch (propKey) {
              case 'selected':
                {
                  (domElement as unknown).selected = false;
                  break;
                }
              default:
                {
                  setProp(domElement, tag, propKey, null, nextProps, lastProp);
                }
            }
          }
        }
        for (const propKey in nextProps) {
          const nextProp = nextProps[propKey];
          const lastProp = lastProps[propKey];
          if (nextProps.hasOwnProperty(propKey) && nextProp !== lastProp && (nextProp != null || lastProp != null)) {
            switch (propKey) {
              case 'selected':
                {
                  if (nextProp !== lastProp) {
                    trackHostMutation();
                  }
                  (domElement as unknown).selected = nextProp && typeof nextProp !== 'function' && typeof nextProp !== 'symbol';
                  break;
                }
              default:
                {
                  setProp(domElement, tag, propKey, nextProp, nextProps, lastProp);
                }
            }
          }
        }
        return;
      }
    case 'img':
    case 'link':
    case 'area':
    case 'base':
    case 'br':
    case 'col':
    case 'embed':
    case 'hr':
    case 'keygen':
    case 'meta':
    case 'param':
    case 'source':
    case 'track':
    case 'wbr':
    case 'menuitem':
      {
        for (const propKey in lastProps) {
          const lastProp = lastProps[propKey];
          if (lastProps.hasOwnProperty(propKey) && lastProp != null && !nextProps.hasOwnProperty(propKey)) {
            setProp(domElement, tag, propKey, null, nextProps, lastProp);
          }
        }
        for (const propKey in nextProps) {
          const nextProp = nextProps[propKey];
          const lastProp = lastProps[propKey];
          if (nextProps.hasOwnProperty(propKey) && nextProp !== lastProp && (nextProp != null || lastProp != null)) {
            switch (propKey) {
              case 'children':
              case 'dangerouslySetInnerHTML':
                {
                  if (nextProp != null) {
                    throw new Error(`${tag} is a void element tag and must neither have \`children\` nor ` + 'use `dangerouslySetInnerHTML`.');
                  }
                  break;
                }
              default:
                {
                  setProp(domElement, tag, propKey, nextProp, nextProps, lastProp);
                }
            }
          }
        }
        return;
      }
    default:
      {
        if (isCustomElement(tag, nextProps)) {
          for (const propKey in lastProps) {
            const lastProp = lastProps[propKey];
            if (lastProps.hasOwnProperty(propKey) && lastProp !== undefined && !nextProps.hasOwnProperty(propKey)) {
              setPropOnCustomElement(domElement, tag, propKey, undefined, nextProps, lastProp);
            }
          }
          for (const propKey in nextProps) {
            const nextProp = nextProps[propKey];
            const lastProp = lastProps[propKey];
            if (nextProps.hasOwnProperty(propKey) && nextProp !== lastProp && (nextProp !== undefined || lastProp !== undefined)) {
              setPropOnCustomElement(domElement, tag, propKey, nextProp, nextProps, lastProp);
            }
          }
          return;
        }
      }
  }
  for (const propKey in lastProps) {
    const lastProp = lastProps[propKey];
    if (lastProps.hasOwnProperty(propKey) && lastProp != null && !nextProps.hasOwnProperty(propKey)) {
      setProp(domElement, tag, propKey, null, nextProps, lastProp);
    }
  }
  for (const propKey in nextProps) {
    const nextProp = nextProps[propKey];
    const lastProp = lastProps[propKey];
    if (nextProps.hasOwnProperty(propKey) && nextProp !== lastProp && (nextProp != null || lastProp != null)) {
      setProp(domElement, tag, propKey, nextProp, nextProps, lastProp);
    }
  }
}
function getPossibleStandardName(propName: string): string | null {
  return null;
}
function getPropNameFromAttributeName(attrName: string): string {
  switch (attrName) {
    case 'class':
      return 'className';
    case 'for':
      return 'htmlFor';
    default:
      return attrName;
  }
}
export function getPropsFromElement(domElement: Element): unknown {
  const serverDifferences: {
    [propName: string]: unknown;
  } = {};
  const attributes = domElement.attributes;
  for (let i = 0; i < attributes.length; i++) {
    const attr = attributes[i];
    serverDifferences[getPropNameFromAttributeName(attr.name)] = attr.name.toLowerCase() === 'style' ? getStylesObjectFromElement(domElement) : attr.value;
  }
  return serverDifferences;
}
function getStylesObjectFromElement(domElement: Element): {
  [styleName: string]: string;
} {
  const serverValueInObjectForm: {
    [prop: string]: string;
  } = {};
  const htmlElement: HTMLElement = domElement as unknown;
  const style = htmlElement.style;
  for (let i = 0; i < style.length; i++) {
    const styleName: string = style[i];
    if (styleName === 'view-transition-name' && isExpectedViewTransitionName(htmlElement)) {} else {
      serverValueInObjectForm[styleName] = style.getPropertyValue(styleName);
    }
  }
  return serverValueInObjectForm;
}
function diffHydratedStyles(domElement: Element, value: unknown, serverDifferences: {
  [propName: string]: unknown;
}): void {
  if (value != null && typeof value !== 'object') {
    return;
  }
  const clientValue = createDangerousStringForStyles(value);
  const serverValue = domElement.getAttribute('style');
  if (serverValue === clientValue) {
    return;
  }
  const normalizedClientValue = normalizeMarkupForTextOrAttribute(clientValue);
  const normalizedServerValue = normalizeMarkupForTextOrAttribute(serverValue);
  if (normalizedServerValue === normalizedClientValue) {
    return;
  }
  if (normalizedServerValue[normalizedServerValue.length - 1] === ';' && hasViewTransition(domElement as unknown)) {
    return;
  }
  serverDifferences.style = getStylesObjectFromElement(domElement);
}
function hydrateAttribute(domElement: Element, propKey: string, attributeName: string, value: unknown, extraAttributes: Set<string>, serverDifferences: {
  [propName: string]: unknown;
}): void {
  extraAttributes.delete(attributeName);
  const serverValue = domElement.getAttribute(attributeName);
  if (serverValue === null) {
    switch (typeof value) {
      case 'undefined':
      case 'function':
      case 'symbol':
      case 'boolean':
        return;
    }
  } else {
    if (value == null) {} else {
      switch (typeof value) {
        case 'function':
        case 'symbol':
        case 'boolean':
          break;
        default:
          {
            if (serverValue === '' + value) {
              return;
            }
          }
      }
    }
  }
  warnForPropDifference(propKey, serverValue, value, serverDifferences);
}
function hydrateBooleanAttribute(domElement: Element, propKey: string, attributeName: string, value: unknown, extraAttributes: Set<string>, serverDifferences: {
  [propName: string]: unknown;
}): void {
  extraAttributes.delete(attributeName);
  const serverValue = domElement.getAttribute(attributeName);
  if (serverValue === null) {
    switch (typeof value) {
      case 'function':
      case 'symbol':
        return;
    }
    if (!value) {
      return;
    }
  } else {
    switch (typeof value) {
      case 'function':
      case 'symbol':
        break;
      default:
        {
          if (value) {
            return;
          }
        }
    }
  }
  warnForPropDifference(propKey, serverValue, value, serverDifferences);
}
function hydrateOverloadedBooleanAttribute(domElement: Element, propKey: string, attributeName: string, value: unknown, extraAttributes: Set<string>, serverDifferences: {
  [propName: string]: unknown;
}): void {
  extraAttributes.delete(attributeName);
  const serverValue = domElement.getAttribute(attributeName);
  if (serverValue === null) {
    switch (typeof value) {
      case 'undefined':
      case 'function':
      case 'symbol':
        return;
      default:
        if (value === false) {
          return;
        }
    }
  } else {
    if (value == null) {} else {
      switch (typeof value) {
        case 'function':
        case 'symbol':
          break;
        case 'boolean':
          if (value === true && serverValue === '') {
            return;
          }
          break;
        default:
          {
            if (serverValue === '' + value) {
              return;
            }
          }
      }
    }
  }
  warnForPropDifference(propKey, serverValue, value, serverDifferences);
}
function hydrateBooleanishAttribute(domElement: Element, propKey: string, attributeName: string, value: unknown, extraAttributes: Set<string>, serverDifferences: {
  [propName: string]: unknown;
}): void {
  extraAttributes.delete(attributeName);
  const serverValue = domElement.getAttribute(attributeName);
  if (serverValue === null) {
    switch (typeof value) {
      case 'undefined':
      case 'function':
      case 'symbol':
        return;
    }
  } else {
    if (value == null) {} else {
      switch (typeof value) {
        case 'function':
        case 'symbol':
          break;
        default:
          {
            if (serverValue === '' + (value as unknown)) {
              return;
            }
          }
      }
    }
  }
  warnForPropDifference(propKey, serverValue, value, serverDifferences);
}
function hydrateNumericAttribute(domElement: Element, propKey: string, attributeName: string, value: unknown, extraAttributes: Set<string>, serverDifferences: {
  [propName: string]: unknown;
}): void {
  extraAttributes.delete(attributeName);
  const serverValue = domElement.getAttribute(attributeName);
  if (serverValue === null) {
    switch (typeof value) {
      case 'undefined':
      case 'function':
      case 'symbol':
      case 'boolean':
        return;
      default:
        if (isNaN(value)) {
          return;
        }
    }
  } else {
    if (value == null) {} else {
      switch (typeof value) {
        case 'function':
        case 'symbol':
        case 'boolean':
          break;
        default:
          {
            if (isNaN(value)) {
              break;
            }
            if (serverValue === '' + value) {
              return;
            }
          }
      }
    }
  }
  warnForPropDifference(propKey, serverValue, value, serverDifferences);
}
function hydratePositiveNumericAttribute(domElement: Element, propKey: string, attributeName: string, value: unknown, extraAttributes: Set<string>, serverDifferences: {
  [propName: string]: unknown;
}): void {
  extraAttributes.delete(attributeName);
  const serverValue = domElement.getAttribute(attributeName);
  if (serverValue === null) {
    switch (typeof value) {
      case 'undefined':
      case 'function':
      case 'symbol':
      case 'boolean':
        return;
      default:
        if (isNaN(value) || value < 1) {
          return;
        }
    }
  } else {
    if (value == null) {} else {
      switch (typeof value) {
        case 'function':
        case 'symbol':
        case 'boolean':
          break;
        default:
          {
            if (isNaN(value) || value < 1) {
              break;
            }
            if (serverValue === '' + value) {
              return;
            }
          }
      }
    }
  }
  warnForPropDifference(propKey, serverValue, value, serverDifferences);
}
function hydrateSanitizedAttribute(domElement: Element, propKey: string, attributeName: string, value: unknown, extraAttributes: Set<string>, serverDifferences: {
  [propName: string]: unknown;
}): void {
  extraAttributes.delete(attributeName);
  const serverValue = domElement.getAttribute(attributeName);
  if (serverValue === null) {
    switch (typeof value) {
      case 'undefined':
      case 'function':
      case 'symbol':
      case 'boolean':
        return;
    }
  } else {
    if (value == null) {} else {
      switch (typeof value) {
        case 'function':
        case 'symbol':
        case 'boolean':
          break;
        default:
          {
            const sanitizedValue = sanitizeURL('' + value);
            if (serverValue === sanitizedValue) {
              return;
            }
          }
      }
    }
  }
  warnForPropDifference(propKey, serverValue, value, serverDifferences);
}
function hydrateSrcObjectAttribute(domElement: Element, value: Blob, extraAttributes: Set<string>, serverDifferences: {
  [propName: string]: unknown;
}): void {
  const attributeName = 'src';
  extraAttributes.delete(attributeName);
  const serverValue = domElement.getAttribute(attributeName);
  if (serverValue != null && value != null) {
    const size = value.size;
    const type = value.type;
    if (typeof size === 'number' && typeof type === 'string') {
      if (serverValue.indexOf('data:' + type + ';base64,') === 0) {
        const prefixLength = 5 + type.length + 8;
        let byteLength = (serverValue.length - prefixLength) / 4 * 3;
        if (serverValue[serverValue.length - 1] === '=') {
          byteLength--;
        }
        if (serverValue[serverValue.length - 2] === '=') {
          byteLength--;
        }
        if (byteLength === size) {
          return;
        }
      }
    }
  }
  warnForPropDifference('src', serverValue, value, serverDifferences);
}
function diffHydratedCustomComponent(domElement: Element, tag: string, props: unknown, hostContext: HostContext, extraAttributes: Set<string>, serverDifferences: {
  [propName: string]: unknown;
}) {
  for (const propKey in props) {
    if (!props.hasOwnProperty(propKey)) {
      continue;
    }
    const value = props[propKey];
    if (value == null) {
      continue;
    }
    if (registrationNameDependencies.hasOwnProperty(propKey)) {
      if (typeof value !== 'function') {
        warnForInvalidEventListener(propKey, value);
      }
      continue;
    }
    if (props.suppressHydrationWarning === true) {
      continue;
    }
    switch (propKey) {
      case 'children':
        {
          if (typeof value === 'string' || typeof value === 'number') {
            warnForPropDifference('children', domElement.textContent, value, serverDifferences);
          }
          continue;
        }
      case 'suppressContentEditableWarning':
      case 'suppressHydrationWarning':
      case 'defaultValue':
      case 'defaultChecked':
      case 'innerHTML':
      case 'ref':
        continue;
      case 'dangerouslySetInnerHTML':
        const serverHTML = domElement.innerHTML;
        const nextHtml = value ? value.__html : undefined;
        if (nextHtml != null) {
          const expectedHTML = normalizeHTML(domElement, nextHtml);
          warnForPropDifference(propKey, serverHTML, expectedHTML, serverDifferences);
        }
        continue;
      case 'style':
        extraAttributes.delete(propKey);
        diffHydratedStyles(domElement, value, serverDifferences);
        continue;
      case 'offsetParent':
      case 'offsetTop':
      case 'offsetLeft':
      case 'offsetWidth':
      case 'offsetHeight':
      case 'isContentEditable':
      case 'outerText':
      case 'outerHTML':
        extraAttributes.delete(propKey.toLowerCase());
        continue;
      case 'className':
        extraAttributes.delete('class');
        const serverValue = getValueForAttributeOnCustomComponent(domElement, 'class', value);
        warnForPropDifference('className', serverValue, value, serverDifferences);
        continue;
      default:
        {
          const hostContextDev: HostContextDev = hostContext as unknown;
          const hostContextProd = hostContextDev.context;
          if (hostContextProd === HostContextNamespaceNone && tag !== 'svg' && tag !== 'math') {
            extraAttributes.delete(propKey.toLowerCase());
          } else {
            extraAttributes.delete(propKey);
          }
          const valueOnCustomComponent = getValueForAttributeOnCustomComponent(domElement, propKey, value);
          warnForPropDifference(propKey, valueOnCustomComponent, value, serverDifferences);
        }
    }
  }
}
const EXPECTED_FORM_ACTION_URL = "javascript:throw new Error('React form unexpectedly submitted.')";
function diffHydratedGenericElement(domElement: Element, tag: string, props: unknown, hostContext: HostContext, extraAttributes: Set<string>, serverDifferences: {
  [propName: string]: unknown;
}) {
  for (const propKey in props) {
    if (!props.hasOwnProperty(propKey)) {
      continue;
    }
    const value = props[propKey];
    if (value == null) {
      continue;
    }
    if (registrationNameDependencies.hasOwnProperty(propKey)) {
      if (typeof value !== 'function') {
        warnForInvalidEventListener(propKey, value);
      }
      continue;
    }
    if (props.suppressHydrationWarning === true) {
      continue;
    }
    switch (propKey) {
      case 'children':
        {
          if (typeof value === 'string' || typeof value === 'number') {
            warnForPropDifference('children', domElement.textContent, value, serverDifferences);
          }
          continue;
        }
      case 'suppressContentEditableWarning':
      case 'suppressHydrationWarning':
      case 'value':
      case 'checked':
      case 'selected':
      case 'defaultValue':
      case 'defaultChecked':
      case 'innerHTML':
      case 'ref':
        continue;
      case 'dangerouslySetInnerHTML':
        const serverHTML = domElement.innerHTML;
        const nextHtml = value ? value.__html : undefined;
        if (nextHtml != null) {
          const expectedHTML = normalizeHTML(domElement, nextHtml);
          if (serverHTML !== expectedHTML) {
            serverDifferences[propKey] = {
              __html: serverHTML
            };
          }
        }
        continue;
      case 'className':
        hydrateAttribute(domElement, propKey, 'class', value, extraAttributes, serverDifferences);
        continue;
      case 'tabIndex':
        hydrateAttribute(domElement, propKey, 'tabindex', value, extraAttributes, serverDifferences);
        continue;
      case 'style':
        extraAttributes.delete(propKey);
        diffHydratedStyles(domElement, value, serverDifferences);
        continue;
      case 'multiple':
        {
          extraAttributes.delete(propKey);
          const serverValue = (domElement as unknown).multiple;
          warnForPropDifference(propKey, serverValue, value, serverDifferences);
          continue;
        }
      case 'muted':
        {
          extraAttributes.delete(propKey);
          const serverValue = (domElement as unknown).muted;
          warnForPropDifference(propKey, serverValue, value, serverDifferences);
          continue;
        }
      case 'autoFocus':
        {
          extraAttributes.delete('autofocus');
          const serverValue = (domElement as unknown).autofocus;
          warnForPropDifference(propKey, serverValue, value, serverDifferences);
          continue;
        }
      case 'data':
        if (tag !== 'object') {
          extraAttributes.delete(propKey);
          const serverValue = (domElement as unknown).getAttribute('data');
          warnForPropDifference(propKey, serverValue, value, serverDifferences);
          continue;
        }
      case 'src':
        {
          if (enableSrcObject && typeof value === 'object' && value !== null) {
            if (tag === 'img' || tag === 'video' || tag === 'audio') {
              try {
                URL.revokeObjectURL(URL.createObjectURL(value as unknown));
                hydrateSrcObjectAttribute(domElement, value, extraAttributes, serverDifferences);
                continue;
              } catch (x) {}
            } else {}
          }
        }
      case 'href':
        if (value === '' && !(tag === 'a' && propKey === 'href') && !(tag === 'object' && propKey === 'data')) {
          continue;
        }
        hydrateSanitizedAttribute(domElement, propKey, propKey, value, extraAttributes, serverDifferences);
        continue;
      case 'action':
      case 'formAction':
        {
          const serverValue = domElement.getAttribute(propKey);
          if (typeof value === 'function') {
            extraAttributes.delete(propKey.toLowerCase());
            if (propKey === 'formAction') {
              extraAttributes.delete('name');
              extraAttributes.delete('formenctype');
              extraAttributes.delete('formmethod');
              extraAttributes.delete('formtarget');
            } else {
              extraAttributes.delete('enctype');
              extraAttributes.delete('method');
              extraAttributes.delete('target');
            }
            continue;
          } else if (serverValue === EXPECTED_FORM_ACTION_URL) {
            extraAttributes.delete(propKey.toLowerCase());
            warnForPropDifference(propKey, 'function', value, serverDifferences);
            continue;
          }
          hydrateSanitizedAttribute(domElement, propKey, propKey.toLowerCase(), value, extraAttributes, serverDifferences);
          continue;
        }
      case 'xlinkHref':
        hydrateSanitizedAttribute(domElement, propKey, 'xlink:href', value, extraAttributes, serverDifferences);
        continue;
      case 'contentEditable':
        {
          hydrateBooleanishAttribute(domElement, propKey, 'contenteditable', value, extraAttributes, serverDifferences);
          continue;
        }
      case 'spellCheck':
        {
          hydrateBooleanishAttribute(domElement, propKey, 'spellcheck', value, extraAttributes, serverDifferences);
          continue;
        }
      case 'draggable':
      case 'autoReverse':
      case 'externalResourcesRequired':
      case 'focusable':
      case 'preserveAlpha':
        {
          hydrateBooleanishAttribute(domElement, propKey, propKey, value, extraAttributes, serverDifferences);
          continue;
        }
      case 'allowFullScreen':
      case 'async':
      case 'autoPlay':
      case 'controls':
      case 'credentialless':
      case 'default':
      case 'defer':
      case 'disabled':
      case 'disablePictureInPicture':
      case 'disableRemotePlayback':
      case 'formNoValidate':
      case 'hidden':
      case 'loop':
      case 'noModule':
      case 'noValidate':
      case 'open':
      case 'playsInline':
      case 'readOnly':
      case 'required':
      case 'reversed':
      case 'scoped':
      case 'seamless':
      case 'itemScope':
        {
          hydrateBooleanAttribute(domElement, propKey, propKey.toLowerCase(), value, extraAttributes, serverDifferences);
          continue;
        }
      case 'capture':
      case 'download':
        {
          hydrateOverloadedBooleanAttribute(domElement, propKey, propKey, value, extraAttributes, serverDifferences);
          continue;
        }
      case 'cols':
      case 'rows':
      case 'size':
      case 'span':
        {
          hydratePositiveNumericAttribute(domElement, propKey, propKey, value, extraAttributes, serverDifferences);
          continue;
        }
      case 'rowSpan':
        {
          hydrateNumericAttribute(domElement, propKey, 'rowspan', value, extraAttributes, serverDifferences);
          continue;
        }
      case 'start':
        {
          hydrateNumericAttribute(domElement, propKey, propKey, value, extraAttributes, serverDifferences);
          continue;
        }
      case 'xHeight':
        hydrateAttribute(domElement, propKey, 'x-height', value, extraAttributes, serverDifferences);
        continue;
      case 'xlinkActuate':
        hydrateAttribute(domElement, propKey, 'xlink:actuate', value, extraAttributes, serverDifferences);
        continue;
      case 'xlinkArcrole':
        hydrateAttribute(domElement, propKey, 'xlink:arcrole', value, extraAttributes, serverDifferences);
        continue;
      case 'xlinkRole':
        hydrateAttribute(domElement, propKey, 'xlink:role', value, extraAttributes, serverDifferences);
        continue;
      case 'xlinkShow':
        hydrateAttribute(domElement, propKey, 'xlink:show', value, extraAttributes, serverDifferences);
        continue;
      case 'xlinkTitle':
        hydrateAttribute(domElement, propKey, 'xlink:title', value, extraAttributes, serverDifferences);
        continue;
      case 'xlinkType':
        hydrateAttribute(domElement, propKey, 'xlink:type', value, extraAttributes, serverDifferences);
        continue;
      case 'xmlBase':
        hydrateAttribute(domElement, propKey, 'xml:base', value, extraAttributes, serverDifferences);
        continue;
      case 'xmlLang':
        hydrateAttribute(domElement, propKey, 'xml:lang', value, extraAttributes, serverDifferences);
        continue;
      case 'xmlSpace':
        hydrateAttribute(domElement, propKey, 'xml:space', value, extraAttributes, serverDifferences);
        continue;
      case 'inert':
        hydrateBooleanAttribute(domElement, propKey, propKey, value, extraAttributes, serverDifferences);
        continue;
      default:
        {
          if (propKey.length > 2 && (propKey[0] === 'o' || propKey[0] === 'O') && (propKey[1] === 'n' || propKey[1] === 'N')) {
            continue;
          }
          const attributeName = getAttributeAlias(propKey);
          let isMismatchDueToBadCasing = false;
          const hostContextDev: HostContextDev = hostContext as unknown;
          const hostContextProd = hostContextDev.context;
          if (hostContextProd === HostContextNamespaceNone && tag !== 'svg' && tag !== 'math') {
            extraAttributes.delete(attributeName.toLowerCase());
          } else {
            const standardName = getPossibleStandardName(propKey);
            if (standardName !== null && standardName !== propKey) {
              isMismatchDueToBadCasing = true;
              extraAttributes.delete(standardName);
            }
            extraAttributes.delete(attributeName);
          }
          const serverValue = getValueForAttribute(domElement, attributeName, value);
          if (!isMismatchDueToBadCasing) {
            warnForPropDifference(propKey, serverValue, value, serverDifferences);
          }
        }
    }
  }
}
export function hydrateProperties(domElement: Element, tag: string, props: unknown, hostContext: HostContext): boolean {
  switch (tag) {
    case 'dialog':
      listenToNonDelegatedEvent('beforetoggle', domElement);
      listenToNonDelegatedEvent('toggle', domElement);
      listenToNonDelegatedEvent('cancel', domElement);
      listenToNonDelegatedEvent('close', domElement);
      break;
    case 'iframe':
    case 'object':
    case 'embed':
      listenToNonDelegatedEvent('load', domElement);
      break;
    case 'video':
    case 'audio':
      for (let i = 0; i < mediaEventTypes.length; i++) {
        listenToNonDelegatedEvent(mediaEventTypes[i], domElement);
      }
      break;
    case 'source':
      listenToNonDelegatedEvent('error', domElement);
      break;
    case 'img':
    case 'image':
    case 'link':
      listenToNonDelegatedEvent('error', domElement);
      listenToNonDelegatedEvent('load', domElement);
      break;
    case 'details':
      listenToNonDelegatedEvent('toggle', domElement);
      break;
    case 'input':
      listenToNonDelegatedEvent('invalid', domElement);
      validateInputProps(domElement, props);
      if (!enableHydrationChangeEvent) {
        initInput(domElement, props.value, props.defaultValue, props.checked, props.defaultChecked, props.type, props.name, true);
      }
      break;
    case 'option':
      validateOptionProps(domElement, props);
      break;
    case 'select':
      listenToNonDelegatedEvent('invalid', domElement);
      validateSelectProps(domElement, props);
      break;
    case 'textarea':
      listenToNonDelegatedEvent('invalid', domElement);
      validateTextareaProps(domElement, props);
      if (!enableHydrationChangeEvent) {
        initTextarea(domElement, props.value, props.defaultValue, props.children);
      }
      break;
  }
  const children = props.children;
  if (typeof children === 'string' || typeof children === 'number' || typeof children === 'bigint') {
    if (domElement.textContent !== '' + children && props.suppressHydrationWarning !== true && !checkForUnmatchedText(domElement.textContent, children)) {
      return false;
    }
  }
  if (props.popover != null) {
    listenToNonDelegatedEvent('beforetoggle', domElement);
    listenToNonDelegatedEvent('toggle', domElement);
  }
  if (props.onScroll != null) {
    listenToNonDelegatedEvent('scroll', domElement);
  }
  if (props.onScrollEnd != null) {
    listenToNonDelegatedEvent('scrollend', domElement);
    if (enableScrollEndPolyfill) {
      listenToNonDelegatedEvent('scroll', domElement);
    }
  }
  if (props.onClick != null) {
    trapClickOnNonInteractiveElement(domElement as unknown as HTMLElement);
  }
  return true;
}
export function diffHydratedProperties(domElement: Element, tag: string, props: unknown, hostContext: HostContext): null | unknown {
  const serverDifferences: {
    [propName: string]: unknown;
  } = {};
  if (Object.keys(serverDifferences).length === 0) {
    return null;
  }
  return serverDifferences;
}
export function hydrateText(textNode: Text, text: string, parentProps: null | unknown): boolean {
  const isDifferent = textNode.nodeValue !== text;
  if (isDifferent && (parentProps === null || parentProps.suppressHydrationWarning !== true) && !checkForUnmatchedText(textNode.nodeValue, text)) {
    return false;
  }
  return true;
}
export function diffHydratedText(textNode: Text, text: string): null | string {
  if (textNode.nodeValue === text) {
    return null;
  }
  const normalizedClientText = normalizeMarkupForTextOrAttribute(text);
  const normalizedServerText = normalizeMarkupForTextOrAttribute(textNode.nodeValue);
  if (normalizedServerText === normalizedClientText) {
    return null;
  }
  return textNode.nodeValue;
}
export function restoreControlledState(domElement: Element, tag: string, props: unknown): void {
  switch (tag) {
    case 'input':
      restoreControlledInputState(domElement, props);
      return;
    case 'textarea':
      restoreControlledTextareaState(domElement, props);
      return;
    case 'select':
      restoreControlledSelectState(domElement, props);
      return;
  }
}