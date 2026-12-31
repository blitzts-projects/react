import { EventPriority } from 'react-reconciler/src/ReactEventPriorities';
import { HostDispatcher } from './shared/ReactDOMTypes';
import { NoEventPriority } from 'react-reconciler/src/ReactEventPriorities';
import noop from 'shared/noop';
type ReactDOMInternals = {
  Events: [unknown, unknown, unknown, unknown, unknown, unknown];
  d: HostDispatcher;
  p: EventPriority;
  findDOMNode: null | ((componentOrElement: unknown) => null | Element | Text);
};
const DefaultDispatcher: HostDispatcher = {
  f: noop,
  r: noop,
  D: noop,
  C: noop,
  L: noop,
  m: noop,
  X: noop,
  S: noop,
  M: noop
};
const Internals: ReactDOMInternals = {
  Events: null as unknown,
  d: DefaultDispatcher,
  p: NoEventPriority,
  findDOMNode: null
};
export default Internals;