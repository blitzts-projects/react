import { EventPriority } from 'react-reconciler/src/ReactEventPriorities';
import { HostDispatcher } from './shared/ReactDOMTypes';
import noop from 'shared/noop';
export const NoEventPriority: EventPriority = 0 as unknown;
type ReactDOMInternals = {
  d: HostDispatcher;
  p: EventPriority;
  findDOMNode: null | ((componentOrElement: unknown) => null | Element | Text);
};
function requestFormReset(element: HTMLFormElement) {
  throw new Error('Invalid form element. requestFormReset must be passed a form that was ' + 'rendered by React.');
}
const DefaultDispatcher: HostDispatcher = {
  f: noop,
  r: requestFormReset,
  D: noop,
  C: noop,
  L: noop,
  m: noop,
  X: noop,
  S: noop,
  M: noop
};
const Internals: ReactDOMInternals = {
  d: DefaultDispatcher,
  p: NoEventPriority,
  findDOMNode: null
};
export default Internals;