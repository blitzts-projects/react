/**
 * `react-dom` / `react-dom/client` for scriptc + Blitz DOM.
 *
 * Renders ReactElement trees directly onto the Blitz DOM C ABI exposed by
 * `vendor/blitz-scriptc/dom.ts`. Strict TypeScript: no `any`, no reflection.
 */

import { BlitzElement, BlitzNode, BlitzText, document } from "../vendor/blitz-scriptc/dom.ts";
import {
  Children,
  Component,
  ComponentContext,
  Fragment,
  Props,
  ReactElement,
  ReactNode,
  drainEffects,
  removeComponentUpdater,
  setComponentUpdater,
  withActiveComponent,
} from "./react.ts";

export { version } from "./react.ts";

function kebabCase(name: string): string {
  let out = "";
  for (let i = 0; i < name.length; i++) {
    const ch = name.charAt(i);
    if (ch >= "A" && ch <= "Z") out += "-" + ch.toLowerCase();
    else out += ch;
  }
  return out;
}

function isEventProp(name: string): boolean {
  return name.length > 2 && name.slice(0, 2) === "on" && name.charAt(2) >= "A" && name.charAt(2) <= "Z";
}

function eventName(prop: string): string {
  const rest = prop.slice(2);
  if (rest === "DoubleClick") return "dblclick";
  return rest.toLowerCase();
}

function applyStyle(el: BlitzElement, value: unknown): void {
  if (value === null || value === undefined) return;
  const style = value as Record<string, unknown>;
  const keys = Object.keys(style);
  for (let i = 0; i < keys.length; i++) {
    const key = keys[i];
    const v = style[key];
    if (v === null || v === undefined) continue;
    const cssKey = kebabCase(key);
    if (typeof v === "number") {
      const unitless = key === "opacity" || key === "zIndex" || key === "flex" || key === "flexGrow" || key === "flexShrink" || key === "fontWeight" || key === "lineHeight" || key === "order";
      el.style.setProperty(cssKey, unitless ? String(v) : String(v) + "px");
    } else {
      el.style.setProperty(cssKey, String(v));
    }
  }
}

function applyProps(el: BlitzElement, props: Props): void {
  const keys = Object.keys(props);
  for (let i = 0; i < keys.length; i++) {
    const name = keys[i];
    const value = props[name];
    if (name === "children" || name === "key" || name === "ref") continue;
    if (isEventProp(name)) {
      if (typeof value === "function") {
        const handler = value as (event: unknown) => void;
        el.addEventListener(eventName(name), (event) => handler(event));
      }
      continue;
    }
    if (name === "style") {
      applyStyle(el, value);
      continue;
    }
    if (name === "className") {
      if (value !== null && value !== undefined && value !== false) el.setAttribute("class", String(value));
      continue;
    }
    if (name === "htmlFor") {
      if (value !== null && value !== undefined && value !== false) el.setAttribute("for", String(value));
      continue;
    }
    if (value === null || value === undefined || value === false) continue;
    if (value === true) el.setAttribute(name, "");
    else el.setAttribute(name, String(value));
  }
}

function insertBefore(parent: BlitzNode, node: BlitzNode, before: BlitzNode | null): void {
  if (before === null) parent.appendChild(node);
  else parent.insertBefore(node, before);
}

class ComponentHost implements ComponentContext {
  readonly id: number;
  readonly instance: Component | null;
  readonly fn: ((props: Props) => ReactNode) | null;
  readonly props: Props;
  readonly anchor: BlitzText;
  readonly parent: BlitzNode;
  hooks: unknown[] = [];
  cursor = 0;
  children: ComponentHost[] = [];
  parentContext: ComponentHost | null;
  rendered: BlitzNode[] = [];
  dirty = false;
  mount: () => void;

  constructor(
    id: number,
    instance: Component | null,
    fn: ((props: Props) => ReactNode) | null,
    props: Props,
    parent: BlitzNode,
    anchor: BlitzText,
    parentContext: ComponentHost | null,
    mount: () => void,
  ) {
    this.id = id;
    this.instance = instance;
    this.fn = fn;
    this.props = props;
    this.parent = parent;
    this.anchor = anchor;
    this.parentContext = parentContext;
    this.mount = mount;
  }

  markDirty(): void {
    if (this.dirty) return;
    this.dirty = true;
    this.mount();
    drainEffects();
    this.dirty = false;
  }
}

let nextHostId = 1;

function clearRendered(host: ComponentHost): void {
  for (let i = 0; i < host.rendered.length; i++) {
    host.parent.removeChild(host.rendered[i]);
  }
  host.rendered = [];
  for (let i = 0; i < host.children.length; i++) {
    removeComponentUpdater(host.children[i].id);
  }
  host.children = [];
}

function renderNode(
  node: ReactNode,
  parent: BlitzNode,
  before: BlitzNode | null,
  owner: ComponentHost | null,
  out: BlitzNode[],
): void {
  if (node === null || node === undefined || typeof node === "boolean") return;
  if (typeof node === "string" || typeof node === "number") {
    const text = document.createTextNode(String(node));
    insertBefore(parent, text, before);
    out.push(text);
    return;
  }
  if (Array.isArray(node)) {
    for (let i = 0; i < node.length; i++) {
      renderNode(node[i], parent, before, owner, out);
    }
    return;
  }
  if (!(node instanceof ReactElement)) return;

  if (node.type === Fragment) {
    renderNode(node.props.children as ReactNode, parent, before, owner, out);
    return;
  }

  if (typeof node.type === "function") {
    const anchor = document.createTextNode("");
    insertBefore(parent, anchor, before);
    const host = new ComponentHost(
      nextHostId++,
      null,
      node.type,
      node.props,
      parent,
      anchor,
      owner,
      () => renderComponent(host),
    );
    setComponentUpdater(host.id, () => host.markDirty());
    if (owner !== null) owner.children.push(host);
    renderComponent(host);
    return;
  }

  const el = document.createElement(node.type);
  applyProps(el, node.props);
  renderNode(node.props.children as ReactNode, el, null, owner, []);
  insertBefore(parent, el, before);
  out.push(el);
}

function renderComponent(host: ComponentHost): void {
  clearRendered(host);
  let result: ReactNode;
  if (host.instance !== null) {
    result = withActiveComponent(host, () => host.instance!.render());
  } else if (host.fn !== null) {
    result = withActiveComponent(host, () => host.fn!(host.props));
  } else {
    result = null;
  }
  renderNode(result, host.parent, host.anchor, host, host.rendered);
}

export interface Root {
  render(children: ReactNode): void;
  unmount(): void;
}

export interface RootOptions {
  identifierPrefix?: string;
  onUncaughtError?: (error: unknown, info: { readonly componentStack?: string | null | undefined }) => void;
  onCaughtError?: (error: unknown, info: { readonly componentStack?: string | null | undefined }) => void;
  onRecoverableError?: (error: unknown, info: { readonly componentStack?: string | null | undefined }) => void;
}

export function createRoot(container: BlitzNode, _options?: RootOptions): Root {
  let mounted = true;
  return {
    render(children: ReactNode): void {
      if (!mounted) throw new Error("Cannot render an unmounted root");
      const childrenNodes = container.childNodes;
      for (let i = childrenNodes.length - 1; i >= 0; i--) container.removeChild(childrenNodes[i]);
      renderNode(children, container, null, null, []);
      drainEffects();
    },
    unmount(): void {
      if (!mounted) return;
      mounted = false;
      const childrenNodes = container.childNodes;
      for (let i = childrenNodes.length - 1; i >= 0; i--) container.removeChild(childrenNodes[i]);
    },
  };
}

export function hydrateRoot(container: BlitzNode, children: ReactNode, options?: RootOptions): Root {
  const root = createRoot(container, options);
  root.render(children);
  return root;
}

export function flushSync<R>(fn: () => R): R {
  const result = fn();
  drainEffects();
  return result;
}

export function render(children: ReactNode, container: BlitzNode): Root {
  const root = createRoot(container);
  root.render(children);
  return root;
}

export function unmountComponentAtNode(container: BlitzNode): boolean {
  const childrenNodes = container.childNodes;
  for (let i = childrenNodes.length - 1; i >= 0; i--) container.removeChild(childrenNodes[i]);
  return true;
}

export function findDOMNode(componentOrElement: unknown): BlitzNode | null {
  if (componentOrElement instanceof BlitzNode) return componentOrElement;
  return null;
}

export function createPortal(children: ReactNode, _container: BlitzNode): ReactNode {
  return children;
}
