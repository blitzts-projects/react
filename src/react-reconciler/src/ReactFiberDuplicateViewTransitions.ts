import { Fiber } from './ReactInternalTypes';
import { ViewTransitionProps } from 'shared/ReactTypes';
import { runWithFiberInDEV } from './ReactCurrentFiber';
const mountedNamedViewTransitions: Map<string, Fiber> = null as unknown;
const didWarnAboutName: {
  [key: string]: boolean;
} = null as unknown;
export function trackNamedViewTransition(fiber: Fiber): void {}
export function untrackNamedViewTransition(fiber: Fiber): void {}