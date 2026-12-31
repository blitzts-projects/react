import { emptyContextObject } from './ReactFizzLegacyContext';
import { readContext } from './ReactFizzNewContext';
import { disableLegacyContext } from 'shared/ReactFeatureFlags';
import { get as getInstance, set as setInstance } from 'shared/ReactInstanceMap';
import getComponentNameFromType from 'shared/getComponentNameFromType';
import { REACT_CONTEXT_TYPE, REACT_CONSUMER_TYPE } from 'shared/ReactSymbols';
import assign from 'shared/assign';
import isArray from 'shared/isArray';
const didWarnAboutNoopUpdateForComponent: {
  [key: string]: boolean;
} = {};
const didWarnAboutDeprecatedWillMount: {
  [key: string]: boolean;
} = {};
let didWarnAboutUninitializedState;
let didWarnAboutGetSnapshotBeforeUpdateWithoutDidUpdate;
let didWarnAboutLegacyLifecyclesAndDerivedState;
let didWarnAboutUndefinedDerivedState;
let didWarnAboutDirectlyAssigningPropsToState;
let didWarnAboutContextTypeAndContextTypes;
let didWarnAboutContextTypes;
let didWarnAboutChildContextTypes;
let didWarnAboutInvalidateContextType;
let didWarnOnInvalidCallback;
function warnOnInvalidCallback(callback: unknown) {}
function warnOnUndefinedDerivedState(type: unknown, partialState: unknown) {}
function warnNoop(publicInstance: unknown, callerName: string) {}
type InternalInstance = {
  queue: null | Array<unknown>;
  replace: boolean;
};
const classComponentUpdater = {
  enqueueSetState(inst: unknown, payload: unknown, callback) {
    const internals: InternalInstance = getInstance(inst);
    if (internals.queue === null) {
      warnNoop(inst, 'setState');
    } else {
      internals.queue.push(payload);
    }
  },
  enqueueReplaceState(inst: unknown, payload: unknown, callback: null) {
    const internals: InternalInstance = getInstance(inst);
    internals.replace = true;
    internals.queue = [payload];
  },
  enqueueForceUpdate(inst: unknown, callback) {
    const internals: InternalInstance = getInstance(inst);
    if (internals.queue === null) {
      warnNoop(inst, 'forceUpdate');
    } else {}
  }
};
function applyDerivedStateFromProps(instance: unknown, ctor: unknown, getDerivedStateFromProps: (props: unknown, state: unknown) => unknown, prevState: unknown, nextProps: unknown) {
  const partialState = getDerivedStateFromProps(nextProps, prevState);
  const newState = partialState === null || partialState === undefined ? prevState : assign({}, prevState, partialState);
  return newState;
}
export function constructClassInstance(ctor: unknown, props: unknown, maskedLegacyContext: unknown): unknown {
  let context = emptyContextObject;
  const contextType = ctor.contextType;
  if (typeof contextType === 'object' && contextType !== null) {
    context = readContext(contextType as unknown);
  } else if (!disableLegacyContext) {
    context = maskedLegacyContext;
  }
  const instance = new ctor(props, context);
  return instance;
}
function checkClassInstance(instance: unknown, ctor: unknown, newProps: unknown) {}
function callComponentWillMount(type: unknown, instance: unknown) {
  const oldState = instance.state;
  if (typeof instance.componentWillMount === 'function') {
    instance.componentWillMount();
  }
  if (typeof instance.UNSAFE_componentWillMount === 'function') {
    instance.UNSAFE_componentWillMount();
  }
  if (oldState !== instance.state) {
    classComponentUpdater.enqueueReplaceState(instance, instance.state, null);
  }
}
function processUpdateQueue(internalInstance: InternalInstance, inst: unknown, props: unknown, maskedLegacyContext: unknown): void {
  if (internalInstance.queue !== null && internalInstance.queue.length > 0) {
    const oldQueue = internalInstance.queue;
    const oldReplace = internalInstance.replace;
    internalInstance.queue = null;
    internalInstance.replace = false;
    if (oldReplace && oldQueue.length === 1) {
      inst.state = oldQueue[0];
    } else {
      let nextState = oldReplace ? oldQueue[0] : inst.state;
      let dontMutate = true;
      for (let i = oldReplace ? 1 : 0; i < oldQueue.length; i++) {
        const partial = oldQueue[i];
        const partialState = typeof partial === 'function' ? partial.call(inst, nextState, props, maskedLegacyContext) : partial;
        if (partialState != null) {
          if (dontMutate) {
            dontMutate = false;
            nextState = assign({}, nextState, partialState);
          } else {
            assign(nextState, partialState);
          }
        }
      }
      inst.state = nextState;
    }
  } else {
    internalInstance.queue = null;
  }
}
export function mountClassInstance(instance: unknown, ctor: unknown, newProps: unknown, maskedLegacyContext: unknown): void {
  const initialState = instance.state !== undefined ? instance.state : null;
  instance.updater = classComponentUpdater;
  instance.props = newProps;
  instance.state = initialState;
  const internalInstance: InternalInstance = {
    queue: [],
    replace: false
  };
  setInstance(instance, internalInstance);
  const contextType = ctor.contextType;
  if (typeof contextType === 'object' && contextType !== null) {
    instance.context = readContext(contextType);
  } else if (disableLegacyContext) {
    instance.context = emptyContextObject;
  } else {
    instance.context = maskedLegacyContext;
  }
  const getDerivedStateFromProps = ctor.getDerivedStateFromProps;
  if (typeof getDerivedStateFromProps === 'function') {
    instance.state = applyDerivedStateFromProps(instance, ctor, getDerivedStateFromProps, initialState, newProps);
  }
  if (typeof ctor.getDerivedStateFromProps !== 'function' && typeof instance.getSnapshotBeforeUpdate !== 'function' && (typeof instance.UNSAFE_componentWillMount === 'function' || typeof instance.componentWillMount === 'function')) {
    callComponentWillMount(ctor, instance);
    processUpdateQueue(internalInstance, instance, newProps, maskedLegacyContext);
  }
}