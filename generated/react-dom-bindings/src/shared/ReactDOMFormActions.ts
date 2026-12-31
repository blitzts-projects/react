import { Dispatcher } from 'react-reconciler/src/ReactInternalTypes';
import { Awaited } from 'shared/ReactTypes';
import ReactSharedInternals from 'shared/ReactSharedInternals';
import ReactDOMSharedInternals from 'shared/ReactDOMSharedInternals';
type FormStatusNotPending = {
  pending: false;
  data: null;
  method: null;
  action: null;
};
type FormStatusPending = {
  pending: true;
  data: FormData;
  method: string;
  action: string | ((arg0: FormData) => void | Promise<void>) | null;
};
export type FormStatus = FormStatusPending | FormStatusNotPending;
const sharedNotPendingObject: FormStatusNotPending = {
  pending: false,
  data: null,
  method: null,
  action: null
};
export const NotPending: FormStatus = sharedNotPendingObject;
function resolveDispatcher() {
  const dispatcher = ReactSharedInternals.H;
  return dispatcher as unknown as Dispatcher;
}
export function useFormStatus(): FormStatus {
  const dispatcher = resolveDispatcher();
  return dispatcher.useHostTransitionStatus();
}
export function useFormState<S, P>(action: (arg0: Awaited<S>, arg1: P) => S, initialState: Awaited<S>, permalink?: string): [Awaited<S>, (arg0: P) => void, boolean] {
  const dispatcher = resolveDispatcher();
  return dispatcher.useFormState(action, initialState, permalink);
}
export function requestFormReset(form: HTMLFormElement) {
  ReactDOMSharedInternals.d.r(form);
}