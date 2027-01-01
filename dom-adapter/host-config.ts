/**
 * DOM host configuration for the statically compiled React 19 reconciler,
 * backed by @blitzts/dom (Blitz C ABI).
 *
 * The reconciler's host nodes are numeric-id handles (`HostNode`, `HostTextNode`);
 * this module maps those ids to real Blitz DOM nodes and implements the
 * `HostConfig` mutation protocol via `configureHostConfig`.
 */
import { document, BlitzElement, BlitzNode, BlitzText } from "@blitzts/dom";
import type { BlitzEvent } from "@blitzts/dom";
import type { HostContext, HostNode, HostTextNode, PanContainer, Props, Type } from "@blitzts/react/host-config";

const nodeById = new Map<number, BlitzNode>();
const listenersById = new Map<number, Map<string, (event: BlitzEvent) => void>>();
let nextId = 1;
// Event priorities mirror ReactEventPriorities (SyncLane / InputContinuousLane / DefaultLane).
// The reconciler calls resolveUpdatePriority() during dispatch; without setting it per
// event, requestUpdateLane() returns NoLane (0) and state updates are silently dropped.
const DiscreteEventPriority = 2;
const ContinuousEventPriority = 4;
const DefaultEventPriority = 16;
const DISCRETE_EVENTS = new Set([
  "click", "dblclick", "mousedown", "mouseup", "keydown", "keyup", "keypress",
  "submit", "change", "reset", "contextmenu", "focusin", "focusout",
  "pointerdown", "pointerup", "touchstart", "touchend", "dragstart", "dragend", "drop",
  "compositionstart", "compositionend", "beforeinput", "select",
]);
const CONTINUOUS_EVENTS = new Set([
  "mousemove", "mouseover", "mouseout", "pointermove", "pointerover", "pointerout",
  "scroll", "wheel", "touchmove", "drag", "dragover", "dragenter", "dragleave", "input",
]);
function priorityForEvent(name: string): number {
  if (DISCRETE_EVENTS.has(name)) return DiscreteEventPriority;
  if (CONTINUOUS_EVENTS.has(name)) return ContinuousEventPriority;
  return DefaultEventPriority;
}
let currentUpdatePriority = 0;
let hostTransitionContext: null = null;

function register(node: BlitzNode): number {
  const id = nextId++;
  nodeById.set(id, node);
  return id;
}

function nodeOf(id: number): BlitzNode {
  const node = nodeById.get(id);
  if (node === undefined) throw new Error("React DOM: unknown host node id " + id);
  return node;
}

function stringValue(value: unknown): string {
  if (typeof value === "string") return value;
  if (typeof value === "number" || typeof value === "boolean" || typeof value === "bigint") return String(value);
  return "";
}

function hyphenate(name: string): string {
  return name.replace(/[A-Z]/g, (m) => "-" + m.toLowerCase());
}

function applyStyle(el: BlitzElement, value: unknown): void {
  if (value === null || value === undefined || typeof value !== "object") return;
  const entries = Object.entries(value as Record<string, unknown>);
  for (let i = 0; i < entries.length; i++) {
    const [name, v] = entries[i];
    if (v === null || v === undefined || v === false) {
      el.style.removeProperty(hyphenate(name));
    } else {
      el.style.setProperty(hyphenate(name), stringValue(v));
    }
  }
}

function applyProp(el: BlitzElement, name: string, value: unknown, prev: unknown): void {
  if (name === "children" || name === "key" || name === "ref") return;
  if (name === "style") {
    applyStyle(el, value);
    return;
  }
  if (name === "dangerouslySetInnerHTML") {
    const html = value !== null && value !== undefined && typeof value === "object"
      ? (value as { __html?: string }).__html
      : undefined;
    if (typeof html === "string") el.innerHTML = html;
    return;
  }
  if (name.startsWith("on") && name.length > 2) {
    let eventName = name.slice(2).toLowerCase();
    // React's `onChange` on text inputs follows the DOM `input` event;
    // checkbox/radio and other controls keep `change`.
    if (eventName === "change") {
      const type = el.getAttribute("type");
      const textControl = el.tagName === "TEXTAREA" ||
        (el.tagName === "INPUT" && type !== "checkbox" && type !== "radio");
      if (textControl) eventName = "input";
    }
    let map = listenersById.get(el.handle);
    if (map === undefined) {
      map = new Map<string, (event: BlitzEvent) => void>();
      listenersById.set(el.handle, map);
    }
    const old = map.get(eventName);
    if (old !== undefined && typeof prev === "function") {
      el.removeEventListener(eventName, old);
    }
    if (typeof value === "function") {
      const listener = (event: BlitzEvent): void => {
        const prevPriority = currentUpdatePriority;
        currentUpdatePriority = priorityForEvent(eventName);
        try {
          (value as (e: unknown) => void)(event);
        } finally {
          currentUpdatePriority = prevPriority;
        }
      };
      map.set(eventName, listener);
      el.addEventListener(eventName, listener);
    } else {
      map.delete(eventName);
    }
    return;
  }
  if (name === "className") {
    if (value === null || value === undefined || value === false) el.removeAttribute("class");
    else el.setAttribute("class", stringValue(value));
    return;
  }
  if (value === null || value === undefined || value === false) {
    el.removeAttribute(name);
  } else if (value === true) {
    el.setAttribute(name, "");
  } else {
    el.setAttribute(name, stringValue(value));
  }
}

function applyProps(el: BlitzElement, props: Props | null | undefined, prev: Props | null | undefined): void {
  if (props !== null && props !== undefined) {
    const keys = Object.keys(props);
    for (let i = 0; i < keys.length; i++) {
      const name = keys[i];
      applyProp(el, name, props[name], prev === null || prev === undefined ? undefined : prev[name]);
    }
  }
  if (prev !== null && prev !== undefined) {
    const prevKeys = Object.keys(prev);
    for (let i = 0; i < prevKeys.length; i++) {
      const name = prevKeys[i];
      if (props === null || props === undefined || props[name] === undefined) {
        applyProp(el, name, undefined, prev[name]);
      }
    }
  }
}

function appendAt(parent: BlitzNode, child: BlitzNode, before: BlitzNode | null): void {
  parent.insertBefore(child, before);
}

const rootNodeByContainer = new Map<PanContainer, BlitzNode>();

const SVG_NAMESPACE = "http://www.w3.org/2000/svg";
const SVG_TAGS = new Set([
  "svg", "g", "defs", "symbol", "use", "image", "switch", "marker", "pattern",
  "path", "rect", "circle", "ellipse", "line", "polyline", "polygon",
  "text", "tspan", "textPath", "clipPath", "mask", "foreignObject", "view",
  "linearGradient", "radialGradient", "stop", "filter", "feBlend",
  "feColorMatrix", "feComponentTransfer", "feComposite", "feConvolveMatrix",
  "feDiffuseLighting", "feDisplacementMap", "feDistantLight", "feDropShadow",
  "feFlood", "feFuncA", "feFuncB", "feFuncG", "feFuncR", "feGaussianBlur",
  "feImage", "feMerge", "feMergeNode", "feMorphology", "feOffset",
  "fePointLight", "feSpecularLighting", "feSpotLight", "feTile",
  "feTurbulence", "animate", "animateMotion", "animateTransform", "mpath", "set",
]);

function rootOf(container: PanContainer): BlitzNode {
  const root = rootNodeByContainer.get(container);
  if (root === undefined) throw new Error("React DOM: container not registered");
  return root;
}

/** Host configuration handed to ReactReconciler() / configureHostConfig(). */
export const DOMHostConfig = {

  createInstance(type: Type, props: Props, _rootContainer: PanContainer): HostNode {
    const el = SVG_TAGS.has(type)
      ? document.createElementNS(SVG_NAMESPACE, type)
      : document.createElement(type);
    applyProps(el, props, null);
    const id = register(el);
    return { id, type, props, name: type };
  },

  createTextInstance(text: string, _rootContainer: PanContainer): HostTextNode {
    const node = document.createTextNode(text);
    const id = register(node);
    return { id, text };
  },

  appendInitialChild(parent: HostNode, child: HostNode | HostTextNode): void {
    appendAt(nodeOf(parent.id), nodeOf(child.id), null);
  },

  appendChild(parent: HostNode, child: HostNode | HostTextNode): void {
    appendAt(nodeOf(parent.id), nodeOf(child.id), null);
  },

  appendChildToContainer(container: PanContainer, child: HostNode | HostTextNode): void {
    appendAt(rootOf(container), nodeOf(child.id), null);
  },

  insertBefore(parent: HostNode, child: HostNode | HostTextNode, beforeChild: HostNode | HostTextNode): void {
    appendAt(nodeOf(parent.id), nodeOf(child.id), nodeOf(beforeChild.id));
  },

  insertInContainerBefore(container: PanContainer, child: HostNode | HostTextNode, beforeChild: HostNode | HostTextNode): void {
    appendAt(rootOf(container), nodeOf(child.id), nodeOf(beforeChild.id));
  },

  removeChild(parent: HostNode, child: HostNode | HostTextNode): void {
    const handle = nodeOf(child.id).handle;
    nodeOf(parent.id).removeChild(nodeOf(child.id));
    nodeById.delete(child.id);
    listenersById.delete(handle);
  },

  removeChildFromContainer(container: PanContainer, child: HostNode | HostTextNode): void {
    rootOf(container).removeChild(nodeOf(child.id));
    nodeById.delete(child.id);
  },

  commitUpdate(instance: HostNode, _type: Type, prevProps: Props, nextProps: Props): void {
    const node = nodeOf(instance.id);
    if (node instanceof BlitzElement) applyProps(node, nextProps, prevProps);
    instance.props = nextProps;
  },

  commitTextUpdate(textInstance: HostTextNode, _oldText: string, newText: string): void {
    const node = nodeOf(textInstance.id);
    if (node instanceof BlitzText) node.data = newText;
    textInstance.text = newText;
  },

  clearContainer(container: PanContainer): void {
    const root = rootOf(container);
    const children = root.childNodes;
    for (let i = children.length - 1; i >= 0; i--) {
      root.removeChild(children[i]);
    }
  },

  shouldSetTextContent(): boolean {
    return false;
  },

  finalizeInitialChildren(): boolean {
    return false;
  },

  getRootHostContext(): HostContext {
    return { isInsideText: false };
  },

  getChildHostContext(): HostContext {
    return { isInsideText: false };
  },

  getPublicInstance(instance: HostNode): BlitzNode {
    return nodeOf(instance.id);
  },

  prepareForCommit(): null {
    return null;
  },

  resetAfterCommit(): void {},

  preparePortalMount(): void {},

  detachDeletedInstance(instance: HostNode): void {
    nodeById.delete(instance.id);
  },

  scheduleTimeout(fn: () => void, delay?: number): number {
    return setTimeout(fn, delay ?? 0) as unknown as number;
  },

  cancelTimeout(id: number): void {
    clearTimeout(id);
  },

  noTimeout: -1,

  supportsMicrotasks: true,

  scheduleMicrotask(fn: () => void): void {
    queueMicrotask(fn);
  },

  getCurrentUpdatePriority(): number {
    return currentUpdatePriority;
  },

  setCurrentUpdatePriority(priority: number): void {
    currentUpdatePriority = priority;
  },

  resolveUpdatePriority(): number {
    // Mirrors React DOM's `window.event ? getEventPriority(window.event) : DefaultEventPriority`:
    // outside an event handler there is no active update priority, so updates must
    // land on DefaultLane (16) rather than NoLane (0).
    return currentUpdatePriority === 0 ? DefaultEventPriority : currentUpdatePriority;
  },

  hideInstance(instance: HostNode): void {
    const node = nodeOf(instance.id);
    if (node instanceof BlitzElement) node.style.setProperty("display", "none");
  },

  unhideInstance(instance: HostNode, props: Props): void {
    const node = nodeOf(instance.id);
    if (node instanceof BlitzElement) {
      const style = props.style;
      const display = style !== null && style !== undefined && typeof style === "object"
        ? (style as Record<string, unknown>).display
        : undefined;
      node.style.setProperty("display", display === undefined ? "" : stringValue(display));
    }
  },

  hideTextInstance(textInstance: HostTextNode): void {
    const node = nodeOf(textInstance.id);
    if (node instanceof BlitzText) node.data = "";
  },

  unhideTextInstance(textInstance: HostTextNode, text: string): void {
    const node = nodeOf(textInstance.id);
    if (node instanceof BlitzText) node.data = text;
  },

  isPrimaryRenderer: true,
  warnsIfNotActing: false,
  supportsHydration: false,
};

const EMPTY_RENDERER = {
  createElement(_id: number, _type: string): void {},
  destroyElement(_id: number): number[] { return []; },
  appendChild(_parentId: number, _childId: number): void {},
  insertBefore(_parentId: number, _childId: number, _beforeId: number): void {},
  setStyle(_id: number, _style: unknown): void {},
  flushMutations(): void {},
};

/** Register a real Blitz DOM root and return the reconciler's container handle. */
export function createDOMContainer(root: BlitzNode): PanContainer {
  const container: PanContainer = { renderer: EMPTY_RENDERER, ids: { nextElementId: 0 }, portalTarget: undefined };
  rootNodeByContainer.set(container, root);
  return container;
}

export function setHostTransitionContext(context: null): void {
  hostTransitionContext = context;
}
