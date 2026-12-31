import { ReactScopeInstance } from 'shared/ReactTypes';
import { DOMEventName } from '../events/DOMEventNames';
import { SyntheticEvent } from '../events/SyntheticEvent';
export type ReactDOMEventHandle = (target: EventTarget | ReactScopeInstance, callback: (arg0: SyntheticEvent) => void) => () => void;
export type ReactDOMEventHandleListener = {
  callback: (arg0: SyntheticEvent) => void;
  capture: boolean;
  type: DOMEventName;
};