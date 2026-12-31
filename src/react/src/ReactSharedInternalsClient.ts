import { Dispatcher, AsyncDispatcher } from 'react-reconciler/src/ReactInternalTypes';
import { OutsideRenderCacheCall } from 'react-reconciler/src/ReactFiberClientCache';
import { FizzAsyncContext } from 'react-server/src/ReactFizzServer';
import { Transition } from './ReactStartTransition';
import { GestureProvider, GestureOptions } from 'shared/ReactTypes';
import { enableGestureTransition } from 'shared/ReactFeatureFlags';
type onStartTransitionFinish = (arg0: Transition, arg1: unknown) => void;
type onStartGestureTransitionFinish = (arg0: Transition, arg1: GestureProvider, arg2: GestureOptions | null | undefined) => () => void;
export type SharedStateClient = {
  H: null | Dispatcher;
  A: null | AsyncDispatcher;
  T: null | Transition;
  S: null | onStartTransitionFinish;
  G: null | onStartGestureTransitionFinish;
  asyncContext: null | FizzAsyncContext;
  C: null | OutsideRenderCacheCall;
  actQueue: null | Array<RendererTask>;
  asyncTransitions: number;
  isBatchingLegacy: boolean;
  didScheduleLegacyUpdate: boolean;
  didUsePromise: boolean;
  thrownErrors: Array<unknown>;
  getCurrentStack: null | (() => string);
  recentlyCreatedOwnerStacks: 0;
};
export type RendererTask = (arg0: boolean) => RendererTask | null;
const ReactSharedInternals: SharedStateClient = {
  H: null,
  A: null,
  T: null,
  S: null,
  C: null,
  asyncContext: null
} as unknown;
if (enableGestureTransition) {
  ReactSharedInternals.G = null;
}
export default ReactSharedInternals;