import { AnyNativeEvent } from '../events/PluginModuleType';
let currentReplayingEvent = null;
export function setReplayingEvent(event: AnyNativeEvent): void {
  currentReplayingEvent = event;
}
export function resetReplayingEvent(): void {
  currentReplayingEvent = null;
}
export function isReplayingEvent(event: AnyNativeEvent): boolean {
  return event === currentReplayingEvent;
}