import { FiberRoot } from './ReactInternalTypes';
import { RootState } from './ReactFiberRoot';
export function isRootDehydrated(root: FiberRoot): boolean {
  const currentState: RootState = root.current.memoizedState;
  return currentState.isDehydrated;
}