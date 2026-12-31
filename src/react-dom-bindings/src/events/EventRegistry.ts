import { DOMEventName } from './DOMEventNames';
import { enableCreateEventHandleAPI } from 'shared/ReactFeatureFlags';
export const allNativeEvents: Set<DOMEventName> = new Set();
if (enableCreateEventHandleAPI) {
  allNativeEvents.add('beforeblur');
  allNativeEvents.add('afterblur');
}
export const registrationNameDependencies: {
  [registrationName: string]: Array<DOMEventName>;
} = {};
export const possibleRegistrationNames: {
  [lowerCasedName: string]: string;
} = null as unknown;
export function registerTwoPhaseEvent(registrationName: string, dependencies: Array<DOMEventName>): void {
  registerDirectEvent(registrationName, dependencies);
  registerDirectEvent(registrationName + 'Capture', dependencies);
}
export function registerDirectEvent(registrationName: string, dependencies: Array<DOMEventName>) {
  registrationNameDependencies[registrationName] = dependencies;
  for (let i = 0; i < dependencies.length; i++) {
    allNativeEvents.add(dependencies[i]);
  }
}