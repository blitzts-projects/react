import { ActivityInstance } from './ReactFiberConfig';
import { CapturedValue } from './ReactCapturedValue';
import { HeldLaneStorage } from './ReactFiberLaneStorage';
import { Lane } from './ReactFiberLane';
import { TreeContext } from './ReactFiberTreeContext';
export type ActivityState = {
  dehydrated: ActivityInstance;
  treeContext: null | TreeContext;
  retryLane: Lane;
  hydrationErrors: Array<CapturedValue<unknown>> | null;
  laneStorage: HeldLaneStorage | null;
};