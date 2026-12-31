const EventListenerWWW = require('EventListener');
import * as EventListenerType from '../EventListener';
import * as EventListenerShimType from './EventListener-www';
export function addEventBubbleListener(target: EventTarget, eventType: string, listener: unknown): unknown {
  return EventListenerWWW.listen(target, eventType, listener);
}
export function addEventCaptureListener(target: EventTarget, eventType: string, listener: unknown): unknown {
  return EventListenerWWW.capture(target, eventType, listener);
}
export function addEventCaptureListenerWithPassiveFlag(target: EventTarget, eventType: string, listener: unknown, passive: boolean): unknown {
  return EventListenerWWW.captureWithPassiveFlag(target, eventType, listener, passive);
}
export function addEventBubbleListenerWithPassiveFlag(target: EventTarget, eventType: string, listener: unknown, passive: boolean): unknown {
  return EventListenerWWW.bubbleWithPassiveFlag(target, eventType, listener, passive);
}
export function removeEventListener(target: EventTarget, eventType: string, listener: unknown, capture: boolean) {
  listener.remove();
}
null as unknown as EventListenerType as EventListenerShimType as EventListenerType;