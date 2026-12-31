import { disableLegacyContext } from 'shared/ReactFeatureFlags';
import getComponentNameFromType from 'shared/getComponentNameFromType';
let warnedAboutMissingGetChildContext;
export const emptyContextObject: {} = {};
export function getMaskedContext(type: unknown, unmaskedContext: unknown): unknown {
  if (disableLegacyContext) {
    return emptyContextObject;
  } else {
    const contextTypes = type.contextTypes;
    if (!contextTypes) {
      return emptyContextObject;
    }
    const context: {
      [key: string]: unknown;
    } = {};
    for (const key in contextTypes) {
      context[key] = unmaskedContext[key];
    }
    return context;
  }
}
export function processChildContext(instance: unknown, type: unknown, parentContext: unknown, childContextTypes: unknown): unknown {
  if (disableLegacyContext) {
    return parentContext;
  } else {
    if (typeof instance.getChildContext !== 'function') {
      return parentContext;
    }
    const childContext = instance.getChildContext();
    for (const contextKey in childContext) {
      if (!(contextKey in childContextTypes)) {
        throw new Error(`${getComponentNameFromType(type) || 'Unknown'}.getChildContext(): key "${contextKey}" is not defined in childContextTypes.`);
      }
    }
    return {
      ...parentContext,
      ...childContext
    };
  }
}