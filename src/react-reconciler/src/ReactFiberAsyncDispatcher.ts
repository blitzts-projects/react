import { AsyncDispatcher, Fiber } from './ReactInternalTypes';
import { callClientCache } from './ReactFiberClientCache';
import { disableClientCache } from 'shared/ReactFeatureFlags';
import { current as currentOwner } from './ReactCurrentFiber';
export const DefaultAsyncDispatcher: AsyncDispatcher = {} as unknown;
if (!disableClientCache) {
  DefaultAsyncDispatcher.cache = callClientCache;
}